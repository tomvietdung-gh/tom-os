import { DatabaseSync } from 'node:sqlite';
import { randomUUID, createHash } from 'node:crypto';

export const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const WORKFLOWS = Object.freeze({
  'repo-brief': { label: 'Kiểm tra trạng thái repo', approval: false, scheduled: true },
  'review-bundle': { label: 'Kiểm tra bộ tài liệu cần duyệt', approval: true, scheduled: false },
});
const validSlug = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(v);
const safeJson = (value, limit = 80_000) => {
  const json = JSON.stringify(value);
  if (typeof json !== 'string' || Buffer.byteLength(json) > limit) throw new Error('Invalid or oversized JSON');
  return json;
};

// Queue storage contract: enqueue, claim, complete, fail, approve, snapshot.
// Synchronous transactions are intentionally isolated here; a PostgreSQL adapter can replace
// them with transactions and SKIP LOCKED without changing domain workflows or frontends.
export class Queue {
  constructor(filename, { clock = Date.now } = {}) {
    this.clock = clock;
    this.db = new DatabaseSync(filename);
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA busy_timeout=5000;
      PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS jobs(
        id TEXT PRIMARY KEY, workspace TEXT NOT NULL, workflow TEXT NOT NULL,
        idem_key TEXT NOT NULL UNIQUE, status TEXT NOT NULL CHECK(status IN
          ('queued','running','awaiting_approval','approved','rejected','succeeded','failed')),
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
        available_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL DEFAULT 3, lease_token TEXT, lease_until INTEGER,
        result TEXT, result_digest TEXT, error TEXT, actor TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS jobs_ready ON jobs(status,available_at,created_at);
      CREATE INDEX IF NOT EXISTS jobs_workspace ON jobs(workspace,created_at DESC);
      CREATE TABLE IF NOT EXISTS job_events(
        seq INTEGER PRIMARY KEY AUTOINCREMENT, job_id TEXT NOT NULL REFERENCES jobs(id),
        kind TEXT NOT NULL, actor TEXT NOT NULL, at INTEGER NOT NULL, details TEXT NOT NULL DEFAULT '{}'
      );
      CREATE TABLE IF NOT EXISTS runtime_meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
  }
  tx(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); this.db.exec('COMMIT'); return result; }
    catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  event(id, kind, actor, details = {}) {
    this.db.prepare('INSERT INTO job_events(job_id,kind,actor,at,details) VALUES(?,?,?,?,?)')
      .run(id, kind, actor, this.clock(), safeJson(details, 4000));
  }
  enqueue({ workspace, workflow, key = randomUUID(), actor = 'owner', maxAttempts = 3 }) {
    if (!validSlug(workspace) || !Object.hasOwn(WORKFLOWS, workflow) ||
        typeof key !== 'string' || key.length > 150 || !key ||
        !Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5 ||
        typeof actor !== 'string' || !actor || actor.length > 80) throw new Error('Invalid job');
    return this.tx(() => {
      const idem = workspace + ':' + workflow + ':' + key;
      const old = this.db.prepare('SELECT id FROM jobs WHERE idem_key=?').get(idem);
      if (old) return { id: old.id, created: false };
      const id = randomUUID(), now = this.clock();
      this.db.prepare(`INSERT INTO jobs(id,workspace,workflow,idem_key,status,created_at,updated_at,
        available_at,max_attempts,actor) VALUES(?,?,?,?,'queued',?,?,?,?,?)`)
        .run(id, workspace, workflow, idem, now, now, now, maxAttempts, actor);
      this.event(id, 'queued', actor);
      return { id, created: true };
    });
  }
  recoverExpired(now) {
    const rows = this.db.prepare("SELECT id,attempts,max_attempts FROM jobs WHERE status='running' AND lease_until<=?").all(now);
    for (const row of rows) {
      const next = row.attempts >= row.max_attempts ? 'failed' : 'queued';
      this.db.prepare(`UPDATE jobs SET status=?,available_at=?,updated_at=?,lease_token=NULL,
        lease_until=NULL,error='Worker lease expired' WHERE id=?`).run(next, now, now, row.id);
      this.event(row.id, 'lease_expired', 'system', { next });
    }
  }
  claim({ worker = 'worker', leaseMs = 120_000 } = {}) {
    if (!Number.isInteger(leaseMs) || leaseMs < 100 || leaseMs > 600_000) throw new Error('Invalid lease length');
    return this.tx(() => {
      const now = this.clock();
      this.recoverExpired(now);
      const row = this.db.prepare(`SELECT * FROM jobs WHERE status='queued' AND available_at<=?
        ORDER BY created_at,id LIMIT 1`).get(now);
      if (!row) return null;
      const token = randomUUID();
      this.db.prepare(`UPDATE jobs SET status='running',attempts=attempts+1,lease_token=?,
        lease_until=?,updated_at=? WHERE id=?`).run(token, now + leaseMs, now, row.id);
      this.event(row.id, 'claimed', worker, { attempt: row.attempts + 1 });
      return { ...row, attempts: row.attempts + 1, lease_token: token };
    });
  }
  owned(id, token) {
    const row = this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id);
    if (!row || row.status !== 'running' || row.lease_token !== token || row.lease_until <= this.clock())
      throw new Error('Stale or invalid worker lease');
    return row;
  }
  complete(id, token, result) {
    const json = safeJson(result);
    return this.tx(() => {
      const row = this.owned(id, token), hash = digest(result);
      const status = WORKFLOWS[row.workflow].approval ? 'awaiting_approval' : 'succeeded';
      this.db.prepare(`UPDATE jobs SET status=?,result=?,result_digest=?,updated_at=?,
        lease_token=NULL,lease_until=NULL,error=NULL WHERE id=?`).run(status, json, hash, this.clock(), id);
      this.event(id, status, 'worker', { digest: hash });
      return { status, digest: hash };
    });
  }
  fail(id, token, message, { retryable = true } = {}) {
    return this.tx(() => {
      const row = this.owned(id, token);
      const status = retryable && row.attempts < row.max_attempts ? 'queued' : 'failed';
      const now = this.clock(), retryAt = now + Math.min(300_000, 5_000 * 2 ** (row.attempts - 1));
      this.db.prepare(`UPDATE jobs SET status=?,error=?,available_at=?,updated_at=?,
        lease_token=NULL,lease_until=NULL WHERE id=?`).run(status, String(message).slice(0, 500), retryAt, now, id);
      this.event(id, status === 'queued' ? 'retry_scheduled' : 'failed', 'worker', { attempt: row.attempts });
      return status;
    });
  }
  decide(id, expectedDigest, decision, actor = 'owner') {
    if (!['approved','rejected'].includes(decision) || !/^[a-f0-9]{64}$/.test(expectedDigest || '')) throw new Error('Invalid review');
    return this.tx(() => {
      const row = this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id);
      if (!row || row.status !== 'awaiting_approval' || row.result_digest !== expectedDigest)
        throw new Error('Review is no longer pending or digest differs');
      // Approval records a review of the exact evidence only. It never publishes content.
      this.db.prepare('UPDATE jobs SET status=?,updated_at=? WHERE id=?').run(decision, this.clock(), id);
      this.event(id, decision, actor, { digest: expectedDigest });
      return { status: decision };
    });
  }
  get(id) {
    const row = this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id);
    return row && this.publicRow(row);
  }
  publicRow(row) {
    const { lease_token, idem_key, result, ...rest } = row;
    return { ...rest, result: result ? JSON.parse(result) : null };
  }
  snapshot(limit = 50) {
    const jobs = this.db.prepare('SELECT * FROM jobs ORDER BY created_at DESC,id DESC LIMIT ?').all(Math.min(100, Math.max(1, limit))).map(r => this.publicRow(r));
    const counts = this.db.prepare('SELECT status,COUNT(*) AS n FROM jobs GROUP BY status').all();
    const events = this.db.prepare('SELECT * FROM job_events ORDER BY seq DESC LIMIT 60').all().map(x=>({...x,details:JSON.parse(x.details)}));
    return { jobs, counts: Object.fromEntries(counts.map(x=>[x.status,x.n])), events };
  }
  getMeta(key) { return this.db.prepare('SELECT value FROM runtime_meta WHERE key=?').get(key)?.value ?? null; }
  setMeta(key, value) { this.db.prepare('INSERT INTO runtime_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,String(value)); }
  close() { this.db.close(); }
}
