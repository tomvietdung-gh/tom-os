import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { TomStoreProvider } from '@tom-os/db';
import { TomUIProvider } from '@tom-os/ui';
import { CORE_SUITE_MANIFESTS } from './registry/appRegistry';
import { AppShell } from './shell/AppShell';
import { AppErrorBoundary } from './shell/AppErrorBoundary';
import { TomHubPage } from './pages/TomHubPage';

const GuestShellPage = lazy(() =>
  import('./shell/GuestShell').then((m) => ({ default: m.GuestShellPage }))
);
const AppStudioPage = lazy(() =>
  import('./pages/AppStudioPage').then((m) => ({ default: m.AppStudioPage }))
);
const AppRunnerPage = lazy(() =>
  import('./pages/AppRunnerPage').then((m) => ({ default: m.AppRunnerPage }))
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const AssistantPage = lazy(() =>
  import('./pages/AssistantAndVaultPages').then((m) => ({ default: m.AssistantPage }))
);
const VaultSettingsPage = lazy(() =>
  import('./pages/AssistantAndVaultPages').then((m) => ({ default: m.VaultSettingsPage }))
);

const RouteLoadingFallback: React.FC = () => (
  <div className="os-container" style={{ paddingTop: 28 }}>
    <div
      className="os-card"
      style={{
        padding: 24,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        color: 'var(--muted)',
        fontSize: 13.5,
      }}
    >
      <span className="os-badge brand">Đang nạp không gian…</span>
    </div>
  </div>
);

const ScrollManager: React.FC = () => {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  useEffect(() => {
    if (navType !== 'POP') {
      window.scrollTo(0, 0);
    }
  }, [pathname, navType]);
  return null;
};

const OwnerShellRoutes: React.FC = () => {
  const { pathname } = useLocation();
  return (
    <AppShell>
      <AppErrorBoundary resetKey={pathname}>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<TomHubPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/apps" element={<AppStudioPage />} />
            <Route path="/apps/run/:slug/*" element={<AppRunnerPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/settings" element={<VaultSettingsPage />} />

            {/* Dynamic Auto-Mounted Core & Discovered Native Apps */}
            {CORE_SUITE_MANIFESTS.map((manifest) => {
              const RootComp = manifest.RootComponent;
              return (
                <Route
                  key={manifest.id}
                  path={`/${manifest.slug}/*`}
                  element={<RootComp />}
                />
              );
            })}

            <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
        </Suspense>
      </AppErrorBoundary>
    </AppShell>
  );
};

export const App: React.FC = () => {
  return (
    <TomUIProvider>
      <TomStoreProvider>
        <BrowserRouter>
          <ScrollManager />
          <Routes>
            {/* Isolated Public / Shared Guest Sandbox Route — Zero Owner Shell Leakage */}
            <Route
              path="/s/:appSlug/*"
              element={
                <AppErrorBoundary>
                  <Suspense fallback={<RouteLoadingFallback />}>
                    <GuestShellPage />
                  </Suspense>
                </AppErrorBoundary>
              }
            />

            {/* Sovereign Owner OS Shell */}
            <Route path="/*" element={<OwnerShellRoutes />} />
          </Routes>
        </BrowserRouter>
      </TomStoreProvider>
    </TomUIProvider>
  );
};
