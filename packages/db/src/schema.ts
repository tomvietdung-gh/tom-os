import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  pgTableCreator,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type {
  AiProposalItem,
  AppIntegrationLevel,
  AppVisibility,
  KeyResult,
} from './types';

/**
 * Helper for Native Apps in `packages/apps/<slug>` to define isolated database tables
 * without colliding with Core OS tables (`app_<slug>_<table_name>`).
 */
export const createNativeAppTable = (appSlug: string) =>
  pgTableCreator((name) => `app_${appSlug.replace(/[^a-z0-9_]/gi, '_')}_${name}`);

export const osSnapshots = pgTable('os_snapshots', {
  ownerEmail: text('owner_email').primaryKey(),
  version: integer('version').notNull().default(1),
  payload: jsonb('payload').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const osGoals = pgTable('os_goals', {
  id: text('id').primaryKey(),
  ownerEmail: text('owner_email').notNull(),
  period: text('period').notNull(),
  pillar: text('pillar').notNull(),
  title: text('title').notNull(),
  whyItMatters: text('why_it_matters').notNull(),
  status: text('status').notNull().default('on_track'),
  keyResults: jsonb('key_results').$type<KeyResult[]>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const osTasks = pgTable('os_tasks', {
  id: text('id').primaryKey(),
  ownerEmail: text('owner_email').notNull(),
  title: text('title').notNull(),
  notes: text('notes'),
  leverageTier: text('leverage_tier').notNull(),
  domain: text('domain').notNull(),
  status: text('status').notNull().default('todo'),
  dueDate: text('due_date').notNull(),
  estimatedMinutes: integer('estimated_minutes').notNull().default(45),
  pinnedToday: boolean('pinned_today').notNull().default(false),
  linkedGoalId: text('linked_goal_id'),
  linkedVentureId: text('linked_venture_id'),
  linkedContactId: text('linked_contact_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const osTransactions = pgTable('os_transactions', {
  id: text('id').primaryKey(),
  ownerEmail: text('owner_email').notNull(),
  date: text('date').notNull(),
  type: text('type').notNull(),
  amountVnd: numeric('amount_vnd', { precision: 18, scale: 0 }).notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  note: text('note'),
  ventureId: text('venture_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const osKnowledgeNotes = pgTable('os_knowledge_notes', {
  id: text('id').primaryKey(),
  ownerEmail: text('owner_email').notNull(),
  title: text('title').notNull(),
  space: text('space').notNull(),
  summary: text('summary').notNull(),
  content: text('content').notNull(),
  tags: jsonb('tags').$type<string[]>().notNull(),
  pinned: boolean('pinned').notNull().default(false),
  readMinutes: integer('read_minutes').notNull().default(4),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const osPlatformApps = pgTable('os_platform_apps', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  ownerEmail: text('owner_email').notNull(),
  name: text('name').notNull(),
  tagline: text('tagline').notNull(),
  shortDesc: text('short_desc').notNull(),
  category: text('category').notNull(),
  integrationLevel: text('integration_level').$type<AppIntegrationLevel>().notNull(),
  url: text('url').notNull(),
  visibility: text('visibility').$type<AppVisibility>().notNull().default('private'),
  sharedEmails: jsonb('shared_emails').$type<string[]>().notNull(),
  pinnedTopbar: boolean('pinned_topbar').notNull().default(false),
  starred: boolean('starred').notNull().default(false),
  builtWithAI: boolean('built_with_ai').notNull().default(true),
  bridgeSecret: text('bridge_secret'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const osGuestAppSandbox = pgTable('os_guest_app_sandbox', {
  id: text('id').primaryKey(),
  appSlug: text('app_slug').notNull(),
  guestSessionId: text('guest_session_id').notNull(),
  statePayload: jsonb('state_payload').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const osAiLogs = pgTable('os_ai_logs', {
  id: text('id').primaryKey(),
  ownerEmail: text('owner_email').notNull(),
  role: text('role').notNull(),
  text: text('text').notNull(),
  proposals: jsonb('proposals').$type<AiProposalItem[]>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
