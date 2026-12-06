import React, { createContext, useContext } from 'react';
import type { LucideIcon } from 'lucide-react';
import type {
  AppCategory,
  AppVisibility,
  PresetColorKey,
  PresetIconKey,
  TodaySignalItem,
  TomOSDataSnapshot,
} from '@tom-os/db';
import type { CoreSuiteId } from '@tom-os/ui';

export interface AppNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: string | number;
  badgeTone?: 'urgent' | 'neutral';
  end?: boolean;
}

export interface AppNavSection {
  title?: string;
  items: AppNavItem[];
}

export interface QuickCommandItem {
  id: string;
  label: string;
  subtitle: string;
  route?: string;
  keywords?: string[];
}

export interface TomAppManifest {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  shortDesc: string;
  category: AppCategory;
  visibility: AppVisibility;
  vaultProtected?: boolean;
  coreSuiteId?: CoreSuiteId;
  presetIcon?: PresetIconKey;
  presetColor?: PresetColorKey;
  highlights?: string[];
  sidebar: (snapshot: TomOSDataSnapshot) => AppNavSection[];
  quickCommands?: QuickCommandItem[];
  todaySignals?: (snapshot: TomOSDataSnapshot) => TodaySignalItem[];
  RootComponent: React.ComponentType;
}

/**
 * Declarative contract for registering any Native App inside `packages/apps/*`.
 * Automatically mounts routes, dynamic context sidebar, Cmd+K commands, and Today Signals.
 */
export function defineTomApp(manifest: TomAppManifest): TomAppManifest {
  return manifest;
}

export interface FocusSessionRequest {
  title: string;
  minutes?: number;
  taskId?: string;
}

export interface TomShellRuntimeContext {
  isGuestMode: boolean;
  guestAppSlug?: string;
  openCommandPalette: () => void;
  openAiSpotlight: (prefillPrompt?: string) => void;
  startFocusSession: (request: FocusSessionRequest) => void;
}

export const TomShellContext = createContext<TomShellRuntimeContext>({
  isGuestMode: false,
  openCommandPalette: () => {},
  openAiSpotlight: () => {},
  startFocusSession: () => {},
});

export function useTomShell(): TomShellRuntimeContext {
  return useContext(TomShellContext);
}
