# DnD Character Sheet System

A React 19, TypeScript, and Vite app for creating and playing D&D 5e characters, and for browsing monsters, items, NPCs, and spellbooks. Rules content ships with the app. Characters sync to a signed-in Firebase account. The other libraries stay in IndexedDB on this browser.

## Features

- Character creation from level 1–20 for the 2014 and 2024 rules, including a step wizard and a personality generator. 2014 and 2024 stay separate records and separate code paths.
- A character sheet with four layouts. Classic D&D is the default. Paper Sheet, Mobile, and Modern are the others. A viewport narrower than 1024px always uses the modern layout. The choice lasts for the session only.
- The sheet is one long page with a sticky vertical index: Sheet, Features, Inventory, Spells (for casters), and Notes. The index scrolls to a section. It does not swap the page.
- Combat stats show AC, Initiative, Speed, and Passive Perception. Attacks & Actions lists equipped weapons, applicable class features, spells, and basic actions, and each group collapses.
- Inventory filters include a Magic filter. A +1 weapon or armor stored on a mundane item counts as magical, as do catalog magic items and items flagged magical.
- Experience is tracked on the sheet. Reaching the next level's XP opens the level-up wizard, which handles HP, class options, feats, spells, and the other choices for that level. One level-up raises the character one level.
- Monster Library with custom monsters, favorites, and an encounter builder.
- Item Library with gear and magic-item filters (edition, rarity, attunement, category, book, and price).
- NPC Library and a drag-and-drop Spellbook.
- 3D dice (`@3d-dice/dice-box`) and JSON import/export for characters.
- Themes: dark, light, and paper. The paper sheet keeps ink borders. Dark cards are filled gray panels, not white outlines.

## Building and running

Node.js 18+ and a browser with WebGL for the dice.

- `npm run dev` — Vite at http://localhost:3000
- `npm run build` — production build in `dist/`
- `npm run preview` — serve that build
- `npm run lint` — ESLint
- `npm test` — Vitest
- `npm run docker:build` and `npm run docker:run` — Docker on port 8080

Hosting deploy, when asked: `npm run build && firebase deploy --only hosting`.

## Conventions

- Styling is Tailwind CSS v4, configured in `src/index.css`. There is no `tailwind.config.js`.
- Providers are wired in `src/AppWithProviders.tsx`: theme, characters, monsters, NPCs, dice, modals, and layout.
- `src/services/dbService.ts` routes characters to Firebase (`src/services/firebase/characterCloud.ts`) unless an embedder injected another adapter. IndexedDB (`src/services/storage/IndexedDbAdapter.ts`, version 13) holds monsters, encounters, NPCs, and spellbooks.
- An empty local character store must not delete characters already saved on the account.
- The live character calculator is `calculateCharacterStats()` in `src/utils/characterCreationUtils.ts`. Spell slots come from `src/data/spellSlots.ts`.
- Large rule catalogs load lazily through `loadChunked()` from `src/data/content/`. Do not statically import them from `dataService.ts` or the app entry.
- Tests use Vitest and React Testing Library. Coverage gates are statements 80%, branches 75%, functions 80%, lines 80%.

## Key files

- `src/App.tsx` — tabs, the open character, rests, equipment, and the level-up wizard
- `src/components/CharacterSheet/CharacterSheet.tsx` — layout switch
- `src/components/CharacterSheet/SheetSections.tsx` — the vertical section index
- `src/components/LevelUpWizard/LevelUpWizard.tsx` — leveling up
- `src/components/MonsterLibrary/MonsterLibrary.tsx` — bestiary
- `src/components/ItemLibrary/ItemLibrary.tsx` — gear and magic items
- `src/components/DiceSystem/DiceBox3D.tsx` — 3D dice
