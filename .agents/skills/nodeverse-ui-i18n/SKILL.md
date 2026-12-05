---
name: nodeverse-ui-i18n
description: >-
  UI styling, theme tokens, modal reuse, and bilingual vi/en translation rules
  for NodeVerse. Use when adding or modifying React components, modals, CSS
  styles, or user-facing strings.
---

# NodeVerse UI & Bilingual (`vi`/`en`) Conventions

## 1. Theme Tokens (`src/index.css`)

Never hardcode light/dark hex colors in components when a theme token exists. Use `--nv-*` CSS variables from `src/index.css`:

- Surfaces & chrome: `--nv-canvas`, `--nv-surface`, `--nv-surface-elevated`, `--nv-chrome`, `--nv-muted`, `--nv-hover`, `--nv-backdrop`
- Borders & shadows: `--nv-border`, `--nv-border-strong`, `--nv-chrome-border`, `--nv-shadow-sm`, `--nv-shadow-md`
- Text: `--nv-text`, `--nv-text-muted`, `--nv-text-subtle`
- Accents & states: `--nv-accent`, `--nv-emerald`, `--nv-destructive`, `--nv-pressed-bg`, `--nv-pressed-border`, `--nv-pressed-text`

## 2. Modals & Responsive Shell

- Reuse `src/components/ui/NativeModal.tsx` for dialogs instead of building custom modal backdrops/focus traps.
- Respect all three viewport shells in `src/components/layout/`:
  - `DesktopSidebar.tsx`
  - `TabletFloatingBar.tsx`
  - `MobileBottomBar.tsx`

## 3. Bilingual Translations (`src/i18n/translations.ts`)

- `src/i18n/translations.ts` defines `TranslationSchema` and exports `vi` and `en` dictionaries (~1,555 lines).
- **Do not read the entire file.** Search for the section key with `Select-String` / `rg -n`, then read only that section.
- Every new user-facing string must be added to **both** `vi` and `en` in `TranslationSchema` (TypeScript will fail `npm run typecheck` if either locale is missing a key).
