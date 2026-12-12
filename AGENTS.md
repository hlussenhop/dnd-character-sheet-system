# Repository Guidelines

## What this app is

A D&D 5e sheet and creator (React 19, TypeScript, Vite) with five top-level areas: Characters, Monster Library, Item Library, NPC Library, and Spellbook. Characters belong to a signed-in account and sync through Firebase Realtime Database (`src/services/firebase/characterCloud.ts`). Monsters, favorites, encounters, NPCs, and spellbooks stay in IndexedDB (`src/services/storage/IndexedDbAdapter.ts`, database version 13). Rules content ships with the app.

`src/services/dbService.ts` is the storage facade. Character methods call Firebase unless `setStorageAdapter()` injected another adapter. Do not wipe remote characters because local IndexedDB is empty. Migration only uploads local ids that are missing on the account.

## Project structure

- `src/components/` — UI. Character work is split across `CharacterCreationWizard/`, `CharacterSheet/` (layouts, attacks, spells, inventory, notes), `LevelUpWizard/`, `MonsterLibrary/`, `ItemLibrary/`, `NPCLibrary/`, `SpellbookManager/`, and `DiceSystem/`.
- `src/hooks/`, `src/context/`, `src/services/`, `src/utils/`, `src/data/` — state, persistence, calculators, and rules content.
- Entry is `src/main.tsx`, which renders `AppWithProviders`.
- `public/` holds dice assets, sounds, and themes. Build output is `dist/`. Sourcebook generators live in `sourcebooks/`.

## Character sheet

`CharacterSheet` chooses a layout. Below 1024px it always uses `ModernStackedLayout`. Otherwise the session layout (`LayoutContext`, default `classic-dnd`) selects Classic D&D, Paper Sheet, Mobile, or Modern. The layout is not stored in localStorage.

`SheetSections` is a sticky vertical index (Sheet, Features, Inventory, Spells when the character casts, Notes) that scrolls one long page. It does not swap panels.

Classic combat stats are AC, Initiative, Speed, and Passive Perception. Attacks & Actions lists equipped weapons, applicable features, spells, and basic actions, with collapsible groups. The inventory Magic filter counts catalog magic items and gear marked magical or given a + bonus, including a +1 weapon stored on a mundane row. The XP box saves experience and, at the next threshold, opens `LevelUpWizard`. One level-up advances one level.

The live creation calculator is `calculateCharacterStats()` in `src/utils/characterCreationUtils.ts`. Sheet math that must match the books is in `src/utils/sheetStats.ts` and `src/utils/equipmentUtils.ts` (`recalculateAC`). Spell slots come from `src/data/spellSlots.ts`. 2014 and 2024 stay separate; the 2014 level-up resource scaler runs only when `edition === '2014'`.

Dark sheet cards use `bg-theme-secondary`. Inset rows use `bg-theme-tertiary` or `bg-theme-tertiary/50`. `border-theme-border` is not a real class and draws a white outline. The paper sheet keeps its ink borders.

Large catalogs under `src/data/content/` load through `loadChunked()`. Do not statically import them from `dataService.ts` or the app entry. Size limits: app entry 500 KB gzip, static game data 520 KB gzip.

## Build, test, and development

```bash
npm run dev        # Vite dev server on http://localhost:3000
npm run build      # Production bundle (build:dev for a faster debug bundle)
npm run preview    # Preview the production build
npm run lint       # ESLint
npm test           # Vitest (jsdom). Pass --run for a single pass
npm run test:ui    # Vitest UI
npm run size-limit # Bundle size guard
```

Docker: `npm run docker:build`, `docker:run`, `docker:logs`, `docker:restart`, `docker:stop`. The container listens on port 8080.

Hosting deploy, when asked: `npm run build && firebase deploy --only hosting`.

## Coding style

TypeScript and React 19. Functional components and hooks. ESLint covers typescript-eslint, react-hooks, and react-refresh: no console in production code, exhaustive deps, unused vars allowed only with an `_` prefix. Match the file you are editing (2-space indent). PascalCase for components, camelCase for utilities, SCREAMING_SNAKE_CASE for constants. Hooks start with `use`. Tests sit next to the source as `.test.ts` or `.test.tsx`.

Do not use `Array.at` or `== null`.

## Testing

Vitest with `jsdom` and Testing Library. Setup: `src/test/setup.ts`. Global coverage gates: statements 80%, branches 75%, functions 80%, lines 80%. Prefer behavior tests beside the feature. Mock browser APIs only when the real IndexedDB or dice path cannot run.

## Commits and pull requests

Use Conventional Commits (`feat:`, `fix:`, `chore:`). Keep a commit scoped. A PR needs a short summary, the key changes, and test evidence (`npm test` / `npm run lint`). Include a screenshot for UI changes. Do not commit `dist/` or local data exports. Keep JSON data additions validated and minimal. New sourcebook rows go through `sourcebooks/build_*.py`; do not hand-edit `sourcebooks/gap_report.md`.
