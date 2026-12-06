import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, RefreshCw, ShieldCheck } from 'lucide-react';
import type { InstalledPlatformApp, ThemeMode } from '@tom-os/db';

/**
 * PostMessage RPC Protocol between Tom's OS Shell and standalone Vercel apps (`@tom-os/bridge`).
 */
export type TomBridgeHostToClientMessage =
  | {
      source: 'tom-os-host';
      type: 'TOM_OS_SYNC_CONTEXT';
      payload: {
        theme: ThemeMode;
        privacyMasked: boolean;
        isGuestMode: boolean;
        appSlug: string;
        ownerDisplayName: string;
      };
    };

export type TomBridgeClientToHostMessage =
  | {
      source: 'tom-os-bridge-client';
      type: 'TOM_OS_CLIENT_READY';
      appSlug?: string;
    }
  | {
      source: 'tom-os-bridge-client';
      type: 'TOM_OS_TOAST';
      payload: { title: string; description?: string };
    };

/**
 * Lightweight client initializer to paste into any external web app built by Tom
 * so it automatically inherits Tom's OS active theme (`data-theme`), privacy mask, and communicates with the Shell.
 */
export function initTomBridgeClient(options?: {
  onThemeChange?: (theme: ThemeMode) => void;
  onPrivacyChange?: (privacyMasked: boolean) => void;
}) {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: MessageEvent) => {
    const msg = event.data as TomBridgeHostToClientMessage | undefined;
    if (!msg || msg.source !== 'tom-os-host') return;
    if (msg.type === 'TOM_OS_SYNC_CONTEXT') {
      document.documentElement.setAttribute('data-theme', msg.payload.theme);
      document.documentElement.setAttribute(
        'data-tom-privacy',
        msg.payload.privacyMasked ? 'masked' : 'visible'
      );
      options?.onThemeChange?.(msg.payload.theme);
      options?.onPrivacyChange?.(msg.payload.privacyMasked);
    }
  };
  window.addEventListener('message', handler);
  window.parent?.postMessage(
    { source: 'tom-os-bridge-client', type: 'TOM_OS_CLIENT_READY' } satisfies TomBridgeClientToHostMessage,
    '*'
  );
  return () => window.removeEventListener('message', handler);
}

function buildEmbedUrl(rawUrl: string, theme: ThemeMode): string {
  try {
    const u = new URL(rawUrl);
    if (!u.searchParams.has('embed')) u.searchParams.set('embed', 'tom-os');
    u.searchParams.set('tomTheme', theme);
    return u.toString();
  } catch {
    return rawUrl;
  }
}

function getTargetOrigin(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'https://localhost');
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fallback below
  }
  return '*';
}

export const BridgeAppViewport: React.FC<{
  app: InstalledPlatformApp;
  theme: ThemeMode;
  privacyMasked?: boolean;
  isGuestMode?: boolean;
  onToast?: (title: string, description?: string) => void;
}> = ({ app, theme, privacyMasked = false, isGuestMode = false, onToast }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [bridgeConnected, setBridgeConnected] = useState(false);

  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const targetOrigin = useMemo(() => getTargetOrigin(app.url), [app.url]);

  const iframeSrc = useMemo(
    () => buildEmbedUrl(app.url, themeRef.current),
    // Intentionally omit `theme` so switching themes syncs via postMessage without reloading the iframe
    [app.url, reloadKey]
  );

  useEffect(() => {
    setBridgeConnected(false);
  }, [app.url, reloadKey]);

  const syncContextToChild = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const msg: TomBridgeHostToClientMessage = {
      source: 'tom-os-host',
      type: 'TOM_OS_SYNC_CONTEXT',
      payload: {
        theme,
        privacyMasked,
        isGuestMode,
        appSlug: app.slug,
        ownerDisplayName: isGuestMode ? 'Guest' : 'Tom',
      },
    };
    win.postMessage(msg, targetOrigin);
  }, [app.slug, isGuestMode, privacyMasked, targetOrigin, theme]);

  const syncContextRef = useRef(syncContextToChild);
  syncContextRef.current = syncContextToChild;

  useEffect(() => {
    syncContextToChild();
  }, [syncContextToChild]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const iframeWindow = iframeRef.current?.contentWindow;
      if (iframeWindow && event.source !== iframeWindow) return;
      if (targetOrigin !== '*' && event.origin !== targetOrigin) return;
      const data = event.data as TomBridgeClientToHostMessage | undefined;
      if (!data || data.source !== 'tom-os-bridge-client') return;
      if (data.type === 'TOM_OS_CLIENT_READY') {
        setBridgeConnected(true);
        syncContextRef.current();
      } else if (data.type === 'TOM_OS_TOAST') {
        onToastRef.current?.(data.payload.title, data.payload.description);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [targetOrigin]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: expanded ? 'calc(100vh - 80px)' : 'calc(100vh - var(--nav-height) - 48px)',
        minHeight: 560,
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-card)',
        overflow: 'hidden',
        background: 'var(--surface)',
        boxShadow: 'var(--shadow)',
      }}
    >
      {/* Quiet Frameless Bridge Sub-bar */}
      <div
        style={{
          height: 42,
          padding: '0 14px',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          background: 'var(--surface)',
          fontSize: 12.5,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ fontWeight: 600, color: 'var(--text)' }}>{app.name}</span>
          <span className={`os-badge ${bridgeConnected ? 'ok' : 'info'}`}>
            <ShieldCheck size={11} />
            {bridgeConnected ? 'Bridge SDK Live' : 'Embedded Viewport'}
          </span>
          <span
            style={{
              color: 'var(--muted)',
              fontFamily: 'var(--font-code)',
              fontSize: 11.5,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {app.url}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="btn-icon"
            style={{ width: 28, height: 28 }}
            title="Tải lại ứng dụng"
            onClick={() => setReloadKey((k) => k + 1)}
          >
            <RefreshCw size={13.5} />
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ width: 28, height: 28 }}
            title={expanded ? 'Thu gọn khung' : 'Mở rộng khung'}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? <Minimize2 size={13.5} /> : <Maximize2 size={13.5} />}
          </button>
          <a
            href={app.url}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-sm"
            title="Mở ở tab độc lập"
          >
            Tab mới <ExternalLink size={12} />
          </a>
        </div>
      </div>

      <iframe
        key={`${app.id}-${reloadKey}`}
        ref={iframeRef}
        src={iframeSrc}
        title={app.name}
        onLoad={syncContextToChild}
        style={{
          flex: 1,
          width: '100%',
          border: 0,
          background: 'var(--page)',
        }}
        allow="clipboard-read; clipboard-write; camera"
      />
    </div>
  );
};
