---
name: tom-os-app-builder
description: Design and build Native Apps (Level 3 via @tom-os/app-kit) or Embedded Bridge Apps (Level 2 via @tom-os/bridge) for Tom's OS. Enforces Quiet Hub editorial aesthetics, 4 emotional themes (Light Crisp, Dark Obsidian, Warm Sunset, Deep Forest), Vietnamese 8-role typography with tabular-nums, Privacy Mask (<PrivacyValue />) on financial metrics, and strict Guest Sandbox isolation (/s/:slug).
---

# Tom's OS App Builder Skill (`@tom-os/app-kit`)

Use this skill whenever building, extending, or styling a module or mini-app for **Tom's OS**.

## 1. Visual & UX Guardrails (Quiet Hub + 4 Emotional Themes)

- **Never hardcode hex colors** for backgrounds, cards, text, or borders. Always use semantic CSS tokens from `@tom-os/ui`:
  - Surfaces: `var(--page)`, `var(--surface)`, `var(--surface-2)`, `var(--surface-hover)`
  - Text: `var(--text)`, `var(--text-2)`, `var(--muted)`
  - Brand: `var(--primary)`, `var(--primary-cta)`, `var(--primary-text)`, `var(--primary-light)`, `var(--primary-border)`
  - Borders & Radii: `var(--border)`, `var(--border-strong)`, `var(--radius-card)`, `var(--radius-sm)`, `var(--radius-pill)`
  - Semantic Status: `.os-badge.ok`, `.os-badge.info`, `.os-badge.warn`, `.os-badge.urgent`, `.os-badge.brand`
- **Tabular numbers mandatory:** Add `className="tabular"` on all KPI figures, dates, percentages, and currency columns.
- **Financial Privacy Contract:** Wrap every personal VND balance/income figure in `<PrivacyValue amountVnd={...} />` from `@tom-os/ui` so `Alt+P` Privacy Mask hides sensitive numbers immediately at the office.
- **Standard Layout Primitives:** Compose screens with `.os-container`, `<PageHeader />`, `<KpiStrip />`, `.os-asymmetric`, `.os-grid-2`, `.os-grid-3`, `.os-card`, `.os-table-wrap`, `<Modal />`, and `<EmptyState />`.

## 2. Creating a Level 3 Native App (Zero Shell Edits Required)

1. Run `npm run create-tom-app <app-slug> "Tên Ứng Dụng"` or create `packages/apps/<app-slug>/src/manifest.tsx`.
2. Export `default defineTomApp({ ... })` from `src/manifest.tsx` — Vite's `import.meta.glob` in `apps/web/src/registry/appRegistry.ts` automatically mounts it at `/apps/run/<app-slug>` and `/s/<app-slug>`!
3. **Guest Isolation Rule:** If `visibility` is `'public'` or `'shared'`, check `const { isGuestMode } = useTomShell();` and NEVER read or display Tom's private store records (`useTomStore().data`) when `isGuestMode === true`.

## 3. Connecting an External Vercel Web App (Level 2 Bridge)

1. In the standalone app, listen to Tom's OS host theme & context messages using `initTomBridgeClient()` from `@tom-os/bridge`.
2. Register the deployed Vercel URL in **Tom App Studio (`/apps`)** under **Mức 2 · Bridge In-Shell**.
