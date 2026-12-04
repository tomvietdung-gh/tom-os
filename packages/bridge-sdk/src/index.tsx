import React, { useEffect, useRef, useState } from 'react';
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
 * so it automatically inherits Tom's OS active theme (`data-theme`) and communicates with the Shell.
 */
export function initTomBridgeClient(options?: {
  onThemeChange?: (theme: ThemeMode) => void;
}) {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: MessageEvent) => {
    const msg = event.data as TomBridgeHostToClientMessage | undefined;
    if (!msg || msg.source !== 'tom-os-host') return;
    if (msg.type === 'TOM_OS_SYNC_CONTEXT') {
      document.documentElement.setAttribute('data-theme', msg.payload.theme);
      options?.onThemeChange?.(msg.payload.theme);
    }
  };
  window.addEventListener('message', handler);
  window.parent?.postMessage(
    { source: 'tom-os-bridge-client', type: 'TOM_OS_CLIENT_READY' } satisfies TomBridgeClientToHostMessage,
    '*'
  );
  return () => window.removeEventListener('message', handler);
}

export const BridgeAppViewport: React.FC<{
  app: InstalledPlatformApp;
  theme: ThemeMode;
  isGuestMode?: boolean;
  onToast?: (title: string, description?: string) => void;
}> = ({ app, theme, isGuestMode = false, onToast }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [bridgeConnected, setBridgeConnected] = useState(false);

  const syncContextToChild = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const msg: TomBridgeHostToClientMessage = {
      source: 'tom-os-host',
      type: 'TOM_OS_SYNC_CONTEXT',
      payload: {
        theme,
        isGuestMode,
        appSlug: app.slug,
        ownerDisplayName: isGuestMode ? 'Guest' : 'Tom',
      },
    };
    win.postMessage(msg, '*');
  };

  useEffect(() => {
    syncContextToChild();
  }, [theme, isGuestMode, app.slug]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as TomBridgeClientToHostMessage | undefined;
      if (!data || data.source !== 'tom-os-bridge-client') return;
      if (data.type === 'TOM_OS_CLIENT_READY') {
        setBridgeConnected(true);
        syncContextToChild();
      } else if (data.type === 'TOM_OS_TOAST') {
        onToast?.(data.payload.title, data.payload.description);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onToast, theme]);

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
        src={app.url}
        title={app.name}
        onLoad={syncContextToChild}
        style={{
          flex: 1,
          width: '100%',
          border: 0,
          background: '#FFFFFF',
        }}
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
};
