import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { TomStoreProvider } from '@tom-os/db';
import { TomUIProvider } from '@tom-os/ui';
import { CORE_SUITE_MANIFESTS } from './registry/appRegistry';
import { AppShell } from './shell/AppShell';
import { GuestShellPage } from './shell/GuestShell';
import { TomHubPage } from './pages/TomHubPage';
import { AppStudioPage } from './pages/AppStudioPage';
import { AppRunnerPage } from './pages/AppRunnerPage';
import { AssistantPage, VaultSettingsPage } from './pages/AssistantAndVaultPages';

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

export const App: React.FC = () => {
  return (
    <TomUIProvider>
      <TomStoreProvider>
        <BrowserRouter>
          <ScrollManager />
          <Routes>
            {/* Isolated Public / Shared Guest Sandbox Route — Zero Owner Shell Leakage */}
            <Route path="/s/:appSlug/*" element={<GuestShellPage />} />

            {/* Sovereign Owner OS Shell */}
            <Route
              path="/*"
              element={
                <AppShell>
                  <Routes>
                    <Route path="/" element={<Navigate to="/home" replace />} />
                    <Route path="/home" element={<TomHubPage />} />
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
                </AppShell>
              }
            />
          </Routes>
        </BrowserRouter>
      </TomStoreProvider>
    </TomUIProvider>
  );
};
