import type { TomAppManifest } from '@tom-os/app-kit';
import { tomCompassManifest } from '@tom-os/app-compass';
import { tomWealthManifest } from '@tom-os/app-wealth';
import { tomLifeManifest } from '@tom-os/app-life';
import { builtInShareableApps, tomBrainManifest } from '@tom-os/app-brain';

/**
 * Auto-discovery glob for any future Native Apps created via:
 * `npm run create-tom-app <slug>` (which generates `packages/apps/<slug>/src/manifest.tsx`)
 */
const discoveredModules = import.meta.glob<{ default?: TomAppManifest }>(
  '../../../../packages/apps/*/src/manifest.{ts,tsx}',
  { eager: true }
);

const extraDiscoveredApps: TomAppManifest[] = Object.values(discoveredModules)
  .map((mod) => mod.default)
  .filter((m): m is TomAppManifest => Boolean(m && m.id && m.slug && m.RootComponent));

export const CORE_SUITE_MANIFESTS: TomAppManifest[] = [
  tomCompassManifest,
  tomWealthManifest,
  tomLifeManifest,
  tomBrainManifest,
];

export const ALL_NATIVE_MANIFESTS: TomAppManifest[] = (() => {
  const map = new Map<string, TomAppManifest>();
  for (const item of [
    ...CORE_SUITE_MANIFESTS,
    ...builtInShareableApps,
    ...extraDiscoveredApps,
  ]) {
    if (!map.has(item.slug)) {
      map.set(item.slug, item);
    }
  }
  return Array.from(map.values());
})();

export function findNativeManifestByPath(pathname: string): TomAppManifest | undefined {
  const seg = pathname.split('/').filter(Boolean)[0];
  if (!seg) return undefined;
  if (seg === 'apps' && pathname.startsWith('/apps/run/')) {
    const runSlug = pathname.split('/').filter(Boolean)[2];
    return ALL_NATIVE_MANIFESTS.find((m) => m.slug === runSlug);
  }
  return CORE_SUITE_MANIFESTS.find((m) => m.slug === seg);
}

export function findNativeManifestBySlug(slug: string): TomAppManifest | undefined {
  return ALL_NATIVE_MANIFESTS.find((m) => m.slug === slug);
}
