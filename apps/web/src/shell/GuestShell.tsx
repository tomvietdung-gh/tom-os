import React, { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Lock, Palette, ShieldCheck } from 'lucide-react';
import { useTomStore } from '@tom-os/db';
import { TomShellContext } from '@tom-os/app-kit';
import { BridgeAppViewport } from '@tom-os/bridge';
import { EmptyState, THEME_OPTIONS, ToastStack, TomBrandMark, useTomUI } from '@tom-os/ui';
import { findNativeManifestBySlug } from '../registry/appRegistry';

/**
 * Isolated Guest Shell (`/s/:appSlug`).
 * Strictly enforces `visibility === 'public' | 'shared'` and NEVER mounts
 * Tom's private navigation, Cmd+K, AI Copilot, or personal vault pages.
 */
export const GuestShellPage: React.FC = () => {
  const { appSlug = '' } = useParams<{ appSlug: string }>();
  const { data } = useTomStore();
  const { theme, setTheme, pushToast } = useTomUI();

  const customRecord = data.customApps.find((a) => a.slug === appSlug);
  const nativeManifest = findNativeManifestBySlug(appSlug);

  const effectiveVisibility = customRecord?.visibility ?? nativeManifest?.visibility ?? 'private';
  const appTitle = customRecord?.name ?? nativeManifest?.name ?? appSlug;

  if ((!customRecord && !nativeManifest) || effectiveVisibility === 'private') {
    return (
      <div className="os-guest-shell" style={{ justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <div style={{ maxWidth: 460, width: '100%' }}>
          <EmptyState
            icon={<Lock size={32} />}
            title="Ứng dụng Riêng tư hoặc Không tồn tại"
            description="Ứng dụng này hiện đang đặt ở chế độ Riêng tư (Private) chỉ dành cho chính chủ trên Tom’s OS."
          />
        </div>
      </div>
    );
  }

  const NativeRoot = nativeManifest?.RootComponent;
  const guestShellValue = useMemo(
    () => ({
      isGuestMode: true,
      guestAppSlug: appSlug,
      openCommandPalette: () => {},
      openAiSpotlight: () => {},
      startFocusSession: () => {},
    }),
    [appSlug]
  );

  return (
    <TomShellContext.Provider value={guestShellValue}>
      <div className="os-guest-shell">
        <header className="os-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <TomBrandMark size={26} />
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{appTitle}</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                Chạy độc lập trên nền tảng Tom’s OS · Chế độ Khách mời An toàn
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="os-badge ok">
              <ShieldCheck size={12} /> Guest Sandbox Isolated
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={(e) => {
                const idx = THEME_OPTIONS.findIndex((t) => t.id === theme);
                const next = THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length];
                setTheme(next.id, { clientX: e.clientX, clientY: e.clientY });
              }}
            >
              <Palette size={14} /> Đổi giao diện
            </button>
          </div>
        </header>

        <main style={{ flex: 1, padding: '24px 20px' }}>
          <div className="os-container">
            {NativeRoot ? (
              <NativeRoot />
            ) : customRecord ? (
              <BridgeAppViewport
                app={customRecord}
                theme={theme}
                isGuestMode
                onToast={(title, description) => pushToast({ title, description })}
              />
            ) : null}
          </div>
        </main>

        <ToastStack />
      </div>
    </TomShellContext.Provider>
  );
};
