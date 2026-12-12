# CLAUDE.md

Guidance for working in this repository. The app is a D&D 5e character creator and sheet, plus libraries for monsters, items, NPCs, and spellbooks. It is a React 19, TypeScript, and Vite single-page app.

## What the app does

The top navigation is Characters, Monster Library, Item Library, NPC Library, and Spellbook.

- **Characters.** Create a character with the step wizard or the personality generator, at level 1–20, under 2014 or 2024 rules. The sheet is the place to roll, track HP and spell slots, manage gear, level up, rest, and write notes. Characters can be exported and imported as JSON.
- **Monster Library and encounters.** Browse the bestiary, save custom monsters and favorites, and build encounters. Encounter records stay in IndexedDB.
- **Item Library.** Search mundane gear and magic items. Filters cover kind (gear or magic), edition, rarity, attunement, category, source book, and a gold cap.
- **NPC Library.** Saved NPCs stay in IndexedDB.
- **Spellbook.** A separate drag-and-drop spellbook (`@dnd-kit/core`), not the wizard's in-character spellbook.

An account is required for characters. Signed-in characters live in Firebase Realtime Database and stay live on that account. Monsters, favorites, encounters, NPCs, and spellbooks stay in IndexedDB on this browser. Rules text ships with the app and is not fetched per character. After the first load, rules content works offline. Character sync needs the network.

`setStorageAdapter()` in `src/services/dbService.ts` lets an embedder such as NexusVTT replace storage. Until that happens, character reads and writes go through `src/services/firebase/characterCloud.ts`.

## Key constraints

- Do not statically import the large catalogs from `dataService.ts` or the app entry. Small tables live in `/src/data/` and `/src/data/srd/`. Large catalogs are one JSON file per book under `/src/data/content/<lane>/` and load through `loadChunked()`.
- Size limits: app entry 500 KB gzip, static game data (`dataService-*.js`) 520 KB gzip.
- 2014 and 2024 are separate records and separate code paths. The 2014 level-up resource scaler runs only when `edition === '2014'`. Do not fold that path into the 2024 one.
- The live creation calculator is `calculateCharacterStats()` in `src/utils/characterCreationUtils.ts`. `src/services/characterService.ts` still has an older calculator; do not treat it as the path the wizard or the sheet uses.
- Spell slots come from `src/data/spellSlots.ts` (`slotsForClass`, `SPELL_SLOT_TABLES`). Do not regenerate that module from `src/data/spellSlots.json`.
- Empty local IndexedDB must not delete remote characters. `migrateLocalCharacters` only uploads local ids that are missing on the account, then removes those local copies.
- Layout choice is session state in `LayoutContext` (default `'classic-dnd'`), not localStorage. `useIsMobile()` is `(max-width: 1023px)` and always renders `ModernStackedLayout`, even when Classic D&D is selected.
- On the dark sheet, cards are `bg-theme-secondary` with no light perimeter. Inset panels use `bg-theme-tertiary` or the defined `bg-theme-tertiary/50`. The class `border-theme-border` is not defined, so `border border-theme-border` paints the page text color and looks white. `bg-theme-tertiary/40` and `bg-theme-quaternary/40` are not defined either. The paper sheet keeps its ink rules (`border-[#1e140a]` and similar).
- Do not use `Array.at` or `== null`. `no-console` is a warning.

## Development commands

```bash
npm run dev          # Vite on http://localhost:3000
npm run build        # TypeScript compile + production build into dist/
npm run build:dev    # Faster debug bundle
npm run preview      # Serve the production build
npm run lint         # ESLint
npm test             # Vitest, watch mode
npm test -- --run    # Vitest once
npm run test:ui      # Vitest UI
npm run size-limit   # Bundle size guard
```

Docker listens on 8080: `npm run docker:build`, `docker:run`, `docker:logs`, `docker:restart`, `docker:stop`.

Hosting deploy, when asked: `npm run build && firebase deploy --only hosting`. The Firebase project is `dnd-character-sheet-system` and hosting serves `dist/`. Hosting-only does not push `database.rules.json`.

Coverage gates in `vitest.config.ts`: statements 80%, branches 75%, functions 80%, lines 80%. Tests are co-located `*.test.ts` / `*.test.tsx`, Vitest plus Testing Library, setup in `src/test/setup.ts`.

## Architecture

`src/main.tsx` renders `AppWithProviders` inside `BrowserRouter`. Providers, outermost first:

```tsx
<ThemeProvider>
  <CharacterProvider>
    <MonsterProvider>
      <NPCProvider>
        <DiceProvider>
          <ModalProvider>
            <LayoutProvider>
              <App />
            </LayoutProvider>
          </ModalProvider>
        </DiceProvider>
      </NPCProvider>
    </MonsterProvider>
  </CharacterProvider>
</ThemeProvider>
```

`App.tsx` owns the open character, the level-up wizard, rests, equipment changes, and the library tabs.

```
User action
  → component
  → hook in src/hooks/
  → service in src/services/
  → Firebase characters, IndexedDB (IndexedDbAdapter), static tables (dataService), or a lazy book chunk (contentChunks)
```

### Services

- `dbService.ts` — storage facade. Characters go to Firebase unless an adapter was injected. Everything else goes to IndexedDB.
- `firebase/characterCloud.ts` — auth, live character list, save, delete, and the one-time local migration.
- `storage/IndexedDbAdapter.ts` — database `DnD Character Sheet System`, version 13. Stores: `characters`, `customMonsters`, `favoriteMonsters`, `encounters`, `npcs`, `spellbooks`. New schema changes increment `DB_VERSION` and run in `onupgradeneeded` here, not in a removed `dbService` migration.
- `dataService.ts` — static rules tables. `MONSTER_DATABASE` is only the 2014 SRD slug set used by the SRD Only filter.
- `contentChunks.ts` — lazy loader for `src/data/content/<lane>/<SOURCE>.json`.
- `magicItems.ts` — magic-item index, then one source chunk at a time.
- `monsters.ts` — `monsterIndex.json`, then one bestiary chunk at a time.
- `themeService.ts` — `dark-colorful`, `light`, and `paper`.

### Character sheet

`CharacterSheet` picks a layout:

| Condition | Layout |
|---|---|
| Viewport max-width 1023px | `ModernStackedLayout` |
| `classic-dnd` | `ClassicDndLayout` |
| `paper-sheet` | `PaperSheetLayout` |
| `mobile` | `MobileLayout` |
| `modern-stacked` or anything else | `ModernStackedLayout` |

`SheetSections` is a sticky vertical index beside one long page, not a panel that swaps content. Labels are Sheet, Features, Inventory, Spells (only when the character has a spell page), and Notes. A click smooth-scrolls to that section, and the highlight follows scroll position. The selected label is red. On the dark theme the others match the sheet cards. On paper they stay parchment with an ink outline.

Classic combat stats are four boxes: AC, Initiative, Speed, and Passive Perception. Passive Perception is `passiveScore(character, 'Perception')` in `src/utils/sheetStats.ts` (10 + the Perception bonus, +5 when the 2014 Observant feat is selected).

Attacks & Actions is built by `buildCombatOptions` in `src/utils/combatOptions.ts`. It lists equipped weapons, applicable class features, spells, and basic actions. Groups collapse. Features come before spells. Attack rows use the red kind color. A collapsed row is `bg-theme-tertiary` inside the `bg-theme-secondary` card.

Inventory filters are All, Equipped, Weapons, Armor, Gear/Tools, Magic, and Custom. Magic includes a catalog magic item, an artificer replication, a custom item marked magical, and a weapon or armor given a magic bonus or the magical flag (`inventoryRowIsMagic` in `src/utils/weaponAttack.ts`). A +1 longbow stored as a mundane longbow plus `weaponCustom.magicBonus` counts.

The progression card stores `character.experiencePoints` and, once the total reaches the next level threshold, opens the same level-up wizard as the header button. The wizard walks HP, class, subclass, ASI or feat, spells, fighting style, expertise, weapon mastery, spell mastery, signature spells, mystic arcanum, and optional class features. `applyLevelUp` in `src/utils/levelUpUtils.ts` writes the new level. One click advances one level; extra XP stays on the character so the next level can be taken after that.

Other sheet surfaces: currency, attunement slots, hit dice, death saves, conditions, active equipment, proficiencies and languages, features and traits (including species, background, class, subclass, and artificer choices), and notes with a 1–3 column layout stored in localStorage.

### Creation, edition, and stats

`CharacterCreationData` becomes a `Character` through `calculateCharacterStats()` in `characterCreationUtils.ts`. Edition is `'2014' | '2024'` on both types. The wizard default is `'2024'` from `src/data/wizardConfig.json`. Class tables are loaded with `loadClasses(edition)`.

2024 backgrounds grant an origin feat and ability bonuses. Species bonuses are not the 2014 racial array. The 2024 cleric chooses Divine Order at level 1 (`Character.divineOrder` of `'protector'` or `'thaumaturge'`) and a domain at level 3. A 2014 cleric chooses a domain at level 1 and has no Divine Order. Thaumaturge adds a cantrip; the Wisdom bonus to Arcana and Religion is not applied by the live calculator.

Multiclass characters store `character.classes`. Spell slots, prepared limits, and the level-up class step go through `src/utils/multiclass.ts`. Sheet numbers that must match the books live in `src/utils/sheetStats.ts`: Jack of All Trades, initiative proficiency, save proficiency, spell save DC, spell attack, and passive scores. AC is `recalculateAC` in `src/utils/equipmentUtils.ts`. Hide armor is medium armor with stealth disadvantage.

Known casters (bard, sorcerer, warlock, ranger) keep `spellsKnown`. Prepared casters (cleric, druid, paladin, artificer) prepare from the class list. The wizard keeps a `spellbook` and prepares from it. Spell text is a lazy chunk. The merged spell list in `dataService.ts` is `SPELL_DATABASE`, and each spell keeps its edition.

### Sourcebook catalogs

Generated by `sourcebooks/build_*.py` from `sourcebooks/content_inventory.json`. Regenerate the gap with `python3 sourcebooks/build_gap_report.py`. Do not hand-edit `gap_report.md`.

| Catalog | Records | Where | Loader |
|---|---|---|---|
| Species | 147 present, 12 missing | `species.json` / enhanced species data | `dataService` |
| Backgrounds | 146 | `backgrounds.json` plus flavor chunks | `dataService`, `loadBackgroundFlavor` |
| Feats | 292 present, 1 missing | `feats.json` plus description chunks | `loadFeats` |
| Classes | 26 present, 3 missing | SRD class files | `loadClasses(edition)` |
| Subclasses | 193 | `subclasses.json` | `loadSubclasses` |
| Optional class features | 221 | `optionalFeatures.json` | creation and level-up pickers |
| Spells | 963 | `srd/5e-SRD-Spells-Merged.json` plus text chunks | `SPELL_DATABASE` |
| Mundane gear | 730, merged into equipment | `mundaneGear.json` | `loadEquipment()` |
| Magic items | 2,243 | index plus `content/magic-items/` | `magicItems.ts` |
| Monsters | 2,414 (2,239 inventory names) | `monsterIndex.json` plus `content/monsters/` | `monsters.ts` |

`SHOW_MONSTROUS_PLAYER_SPECIES` in `src/data/contentFlags.ts` is on. Turning it off hides the eight 2014 DMG monstrous species from creation and leaves saved characters intact. The missing species rows are older names already playable on another record. The missing feat is the 2024 Ability Score Improvement, which the wizard handles as an ASI step. The three missing classes are the Tasha's sidekicks, skipped on purpose.

New rows for an existing lane go through that lane's `sourcebooks/build_*.py`. A large list is a chunk under `src/data/content/`, not a new static import.

### Dice

`@3d-dice/dice-box` v1.1.4 is configured in `src/components/DiceSystem/DiceBox3D.tsx`. The dev server sends `Cross-Origin-Embedder-Policy: require-corp` and `Cross-Origin-Opener-Policy: same-origin`. Roll history is localStorage key `5e-forge-rolls`, capped at 10. Sounds live in `src/utils/diceSounds.ts`.

## Adding a character field

1. Update `Character` in `src/types/dnd.ts`.
2. Update `CharacterCreationData` when creation needs the field.
3. Apply it in `calculateCharacterStats()` in `characterCreationUtils.ts`.
4. Show it from the sheet layout or the wizard step that owns it.
5. If old saves need a default, normalize it where characters are loaded (`normalizeCharacter`) rather than assuming every row already has the field.
