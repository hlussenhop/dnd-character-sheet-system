/**
 * Level-Up Utilities
 *
 * Core calculation logic for character level advancement.
 * Handles HP increases, spell slot progression, feature grants, and player choices.
 */

import { resolveSpeciesGrants, speciesMovement } from './speciesGrantUtils';
import { subclassFeaturesUpToLevel, type SubclassFeatureMenu } from './subclassCatalog';
import { applyOptionalFeatureGrants, getOptionalFeature, levelUpNeedsOptionalFeatures, resolveOptionalFeatureSlug } from './optionalFeatures';
import { applyFeatAbilityIncreases, resolveFeatGrants } from './featGrantUtils';
import { jackOfAllTradesBonus } from './sheetStats';
import { AbilityName, Character, CharacterClassEntry, LevelUpChoices, SkillName } from '../types/dnd';
import {
  ClassProgression,
  LevelUpData,
  LevelUpRecord,
  FeatureChoice,
  ResourceTracker,
  grantsASI,
  showsOnFeatureSheet,
} from '../data/classProgression';
import { fighter2024Progression } from '../data/progressions/fighter2024';
import { paladin2024Progression } from '../data/progressions/paladin2024';
import { ranger2024Progression } from '../data/progressions/ranger2024';
import { wizard2024Progression } from '../data/progressions/wizard2024';
import { barbarian2024Progression } from '../data/progressions/barbarian2024';
import { monk2024Progression } from '../data/progressions/monk2024';
import { rogue2024Progression } from '../data/progressions/rogue2024';
import { sorcerer2024Progression } from '../data/progressions/sorcerer2024';
import { bard2024Progression } from '../data/progressions/bard2024';
import { cleric2024Progression } from '../data/progressions/cleric2024';
import { druid2024Progression } from '../data/progressions/druid2024';
import { warlock2024Progression } from '../data/progressions/warlock2024';
import { artificer2024Progression } from '../data/progressions/artificer2024';
import { artificer2014Progression } from '../data/progressions/artificer2014';
import { PROFICIENCY_BONUSES, CANTRIPS_KNOWN_BY_CLASS, editionSpellSlug, findSpeciesByName, getFeaturesByClass, loadSpells, getFeatBySlug, getHitDieForClass, resolveFeatSlug, type AppSpell } from '../services/dataService';
import { BARD_SPELLS_KNOWN_2024, SPELL_LEARNING_RULES } from '../data/spellLearning';
import { SPELL_SLOTS_BY_CLASS, slotsForClass } from '../data/spellSlots';
import { normalizeSpellSlots } from './spellSlotUtils';
import {
  classCastingAbility,
  classCastingType,
  classCastsAtLevel,
  findClassData,
  getClassEntries,
  hitDicePools,
  multiclassProficiencies,
  multiclassSpellSlots,
  primaryClassSlug,
  projectCharacterForClass,
  withHitDicePools,
} from './multiclass';
import { asList, asNumberList } from './normalizeCharacter';
import { refreshDerivedStats } from './derivedStats';
import { applySubclassProficiencies, artificerPreparedLimit, ensureArtificerResources, subclassGrantedSpells } from './artificer';

/**
 * Get the class progression data for a given class
 */
export function getClassProgression(classSlug: string, edition: '2014' | '2024' = '2024'): ClassProgression | null {
  // Implemented class progressions
  if (classSlug === 'barbarian' && edition === '2024') {
    return barbarian2024Progression;
  }
  if (classSlug === 'fighter' && edition === '2024') {
    return fighter2024Progression;
  }
  if (classSlug === 'monk' && edition === '2024') {
    return monk2024Progression;
  }
  if (classSlug === 'rogue' && edition === '2024') {
    return rogue2024Progression;
  }
  if (classSlug === 'sorcerer' && edition === '2024') {
    return sorcerer2024Progression;
  }
  if (classSlug === 'bard' && edition === '2024') {
    return bard2024Progression;
  }
  if (classSlug === 'cleric' && edition === '2024') {
    return cleric2024Progression;
  }
  if (classSlug === 'druid' && edition === '2024') {
    return druid2024Progression;
  }
  if (classSlug === 'warlock' && edition === '2024') {
    return warlock2024Progression;
  }
  if (classSlug === 'artificer' && edition === '2024') {
    return artificer2024Progression;
  }
  if (classSlug === 'artificer' && edition === '2014') {
    return artificer2014Progression;
  }
  if (classSlug === 'paladin' && edition === '2024') {
    return paladin2024Progression;
  }
  if (classSlug === 'ranger' && edition === '2024') {
    return ranger2024Progression;
  }
  if (classSlug === 'wizard' && edition === '2024') {
    return wizard2024Progression;
  }

  // TODO: Add other class progressions as they are implemented
  return null;
}

/** Description of a base class feature, from that class's progression. */
export function classFeatureDescription(classSlug: string, edition: '2014' | '2024', name: string): string | undefined {
  return getClassProgression(classSlug, edition)?.features.find(feature => feature.name === name)?.description;
}

/** The catalog step is separate from the 2024 progression's invocation and metamagic lines. */
function finishLevelUpData(character: Character, toLevel: number, data: LevelUpData): LevelUpData {
  const classSlug = (character.classSlug || character.class).toLowerCase()
  const needs = levelUpNeedsOptionalFeatures(
    classSlug,
    character.edition,
    toLevel,
    character.subclass,
    data.choices.some(choice => choice.type === 'subclass'),
  )
  if (!needs) return data
  return { ...data, optionalFeaturePicks: true, requiresChoices: true }
}

/** Class level at which a 2014 class picks its subclass (2024 progressions carry their own). */
const SUBCLASS_LEVEL_2014: Record<string, number> = {
  cleric: 1, sorcerer: 1, warlock: 1, wizard: 2, druid: 2,
};

/**
 * Calculate all data needed for a level-up.
 *
 * `targetClassSlug` is the class gaining the level: one the character already has, or a new class
 * when multiclassing. It defaults to the starting class.
 */
export function calculateLevelUpData(character: Character, targetClassSlug?: string): LevelUpData | null {
  const fromLevel = character.level;
  const toLevel = fromLevel + 1;

  if (toLevel > 20) {
    return null; // Max level reached
  }

  const entries = getClassEntries(character);
  const classSlug = (targetClassSlug || entries[0].classSlug).toLowerCase();
  const entry = entries.find(item => item.classSlug === classSlug);
  const isNewClass = !entry;
  const fromClassLevel = entry?.level ?? 0;
  const toClassLevel = fromClassLevel + 1;
  const multiclass = entries.length > 1 || isNewClass;

  const view = projectCharacterForClass(character, classSlug);
  const data = classLevelUpData(view, fromClassLevel, toClassLevel, multiclass);

  if (multiclass) {
    addMulticlassSpellChoices(view, fromClassLevel, toClassLevel, data);
    const before = multiclassSpellSlots(character) ?? asNumberList(character.spellcasting?.spellSlots);
    const after = multiclassSpellSlots({ ...character, level: toLevel, classes: nextClassEntries(character, classSlug) }) ?? [];
    const gained: Record<string, number> = {};
    after.forEach((count, level) => {
      if (level > 0 && count > (before[level] || 0)) gained[`level${level}`] = count;
    });
    data.newSpellSlots = Object.keys(gained).length > 0 ? gained : undefined;
  }

  const withSubclass = addFallbackSubclassChoice(view, toClassLevel, data);

  return finishLevelUpData(view, toClassLevel, {
    ...withSubclass,
    fromLevel,
    toLevel,
    classSlug,
    className: view.class,
    fromClassLevel,
    toClassLevel,
    isNewClass,
    newProficiencyBonus: PROFICIENCY_BONUSES[toLevel - 1],
    requiresChoices: withSubclass.choices.length > 0 || isNewClass,
  });
}

/** Class entries after `classSlug` gains a level. */
export function nextClassEntries(character: Character, classSlug: string): CharacterClassEntry[] {
  const slug = classSlug.toLowerCase();
  const entries = getClassEntries(character);
  if (entries.some(entry => entry.classSlug === slug)) {
    return entries.map(entry => (entry.classSlug === slug ? { ...entry, level: entry.level + 1 } : entry));
  }
  const view = projectCharacterForClass(character, slug);
  const classData = findClassData(slug, character.edition);
  return [...entries, {
    class: view.class,
    classSlug: slug,
    level: 1,
    subclass: null,
    hitDie: classData?.hit_die ?? getHitDieForClass(slug),
  }];
}

/** 2014 classes have no progression file, so their subclass pick comes from the subclass level table. */
function addFallbackSubclassChoice(view: Character, toClassLevel: number, data: LevelUpData): LevelUpData {
  if (data.choices.some(choice => choice.type === 'subclass') || view.subclass) return data;
  if (getClassProgression(view.classSlug ?? '', view.edition)) return data;
  const subclassLevel = SUBCLASS_LEVEL_2014[view.classSlug ?? ''] ?? 3;
  if (toClassLevel !== subclassLevel) return data;
  return {
    ...data,
    choices: [...data.choices, { type: 'subclass', description: `Choose a ${view.class} subclass` }],
    requiresChoices: true,
  };
}

/**
 * Multiclass spell picks follow each class's own table at its class level. Counting is by the
 * table's change from the previous class level because every class shares one spell list.
 */
function addMulticlassSpellChoices(view: Character, fromClassLevel: number, toClassLevel: number, data: LevelUpData): void {
  const classSlug = view.classSlug ?? '';
  data.choices = data.choices.filter(choice => choice.type !== 'spells');
  data.newCantripsKnown = undefined;
  data.newSpellsKnown = undefined;
  if (!classCastsAtLevel(classSlug, toClassLevel, view.edition, view.subclass)) return;

  const cantripTable = (CANTRIPS_KNOWN_BY_CLASS as Record<string, Record<string, number>>)[classSlug];
  const cantripsAt = (level: number) => (level > 0 ? cantripTable?.[String(level)] ?? 0 : 0);
  const newCantrips = Math.max(0, cantripsAt(toClassLevel) - cantripsAt(fromClassLevel));

  const rules = SPELL_LEARNING_RULES[classSlug];
  const casting = classCastsAtLevel(classSlug, fromClassLevel, view.edition, view.subclass);
  let newSpells = 0;
  if (rules?.spellbookCapacity) {
    newSpells = casting && fromClassLevel > 0 ? 2 : rules.spellbookCapacity[0];
  } else if (classSlug === 'artificer') {
    const modifier = view.abilities.INT.modifier;
    newSpells = Math.max(0, artificerPreparedLimit(view.edition, toClassLevel, modifier) - artificerPreparedLimit(view.edition, fromClassLevel, modifier));
  } else {
    const table = rules?.spellsKnown ?? rules?.spellsPrepared;
    const at = (level: number) => (level > 0 ? table?.[level - 1] ?? 0 : 0);
    newSpells = Math.max(0, at(toClassLevel) - at(fromClassLevel));
  }

  const name = view.class;
  if (newCantrips > 0) {
    data.newCantripsKnown = newCantrips;
    data.choices.push({ type: 'spells', description: `Learn ${newCantrips} ${name} cantrip${newCantrips === 1 ? '' : 's'}`, count: newCantrips });
  }
  if (newSpells > 0) {
    data.newSpellsKnown = newSpells;
    data.choices.push({ type: 'spells', description: `Learn ${newSpells} ${name} spell${newSpells === 1 ? '' : 's'}`, count: newSpells });
  }
}

/**
 * Level-up data for one class going from `fromLevel` to `toLevel` in that class. `character` is
 * the class view (see projectCharacterForClass): its level is the class level.
 */
function classLevelUpData(character: Character, fromLevel: number, toLevel: number, multiclass: boolean): LevelUpData {
  // Get class progression data
  const progression = getClassProgression((character.classSlug || character.class).toLowerCase(), character.edition);
  if (!progression) {
    // Fallback for classes without progression data yet
    return createFallbackLevelUpData(character, fromLevel, toLevel, multiclass);
  }

  // Get features for the new level
  const featuresAtLevel = progression.features.filter(f => f.level === toLevel);

  // Determine if any choices are required
  const choices: FeatureChoice[] = [];
  featuresAtLevel.forEach(feature => {
    if (!feature.automatic && feature.choices) {
      choices.push(...feature.choices);
    }
  });

  // Calculate HP gain
  const hitDie = progression.hitDie;
  const conModifier = character.abilities.CON.modifier;
  const averageHpGain = getAverageHPGain(hitDie, conModifier);

  // Calculate new proficiency bonus
  const newProficiencyBonus = PROFICIENCY_BONUSES[toLevel - 1];

  const spells = multiclass ? {} : singleClassSpellChanges(character, fromLevel, toLevel, choices);

  return {
    fromLevel,
    toLevel,
    newProficiencyBonus,
    hitDie,
    conModifier,
    averageHpGain,
    ...spells,
    features: featuresAtLevel,
    requiresChoices: choices.length > 0,
    choices
  };
}

/** Slot, cantrip, and spell-pick changes for a single-class caster; pushes the spell choice onto `choices`. */
function singleClassSpellChanges(
  character: Character,
  fromLevel: number,
  toLevel: number,
  choices: FeatureChoice[],
): Pick<LevelUpData, 'newSpellSlots' | 'newCantripsKnown' | 'newSpellsKnown'> {
  if (character.edition === '2014') {
    return spellChanges2014(character, fromLevel, toLevel, choices);
  }
  return spellChangesDefault(character, fromLevel, toLevel, choices);
}

/** 2014 counts come from the class tables. Prepared clerics, druids, and paladins do not learn spells here. */
function spellChanges2014(
  character: Character,
  fromLevel: number,
  toLevel: number,
  choices: FeatureChoice[],
): Pick<LevelUpData, 'newSpellSlots' | 'newCantripsKnown' | 'newSpellsKnown'> {
  let newSpellSlots: Record<string, number> | undefined;
  let newCantripsKnown: number | undefined;
  let newSpellsKnown: number | undefined;
  if (!character.spellcasting) return { newSpellSlots, newCantripsKnown, newSpellsKnown };

  const classSlug = primaryClassSlug(character);
  const currentSlots = normalizeSpellSlots(classSlug, SPELL_SLOTS_BY_CLASS[classSlug]?.[fromLevel]);
  const nextLevelSlots = normalizeSpellSlots(classSlug, SPELL_SLOTS_BY_CLASS[classSlug]?.[toLevel]);
  if (JSON.stringify(currentSlots) !== JSON.stringify(nextLevelSlots)) {
    newSpellSlots = {};
    nextLevelSlots.forEach((count, level) => {
      if (level > 0 && count > (currentSlots[level] || 0)) newSpellSlots![`level${level}`] = count;
    });
  }

  const cantripTable = (CANTRIPS_KNOWN_BY_CLASS as Record<string, Record<string, number>>)[classSlug];
  const cantripsAt = (level: number) => (level > 0 ? cantripTable?.[String(level)] ?? 0 : 0);
  const cantripsGained = Math.max(0, cantripsAt(toLevel) - cantripsAt(fromLevel));
  if (cantripsGained > 0) {
    newCantripsKnown = cantripsAt(toLevel);
    choices.push({
      type: 'spells',
      description: `Learn ${cantripsGained} cantrip${cantripsGained === 1 ? '' : 's'}`,
      count: cantripsGained,
    });
  }

  const learningRules = SPELL_LEARNING_RULES[classSlug];
  const at = (table: number[] | undefined, level: number) => (level > 0 ? table?.[level - 1] ?? 0 : 0);
  if (learningRules?.spellbookCapacity) {
    const gained = Math.max(0, at(learningRules.spellbookCapacity, toLevel) - at(learningRules.spellbookCapacity, fromLevel));
    if (gained > 0) {
      newSpellsKnown = gained;
      choices.push({
        type: 'spells',
        description: `Choose ${gained} wizard spell${gained === 1 ? '' : 's'}`,
        count: gained,
      });
    }
  } else if (character.spellcasting.spellcastingType === 'prepared' && classSlug === 'artificer') {
    const modifier = character.abilities.INT.modifier;
    const gained = Math.max(0, artificerPreparedLimit(character.edition, toLevel, modifier) - artificerPreparedLimit(character.edition, fromLevel, modifier));
    if (gained > 0) {
      newSpellsKnown = gained;
      choices.push({
        type: 'spells',
        description: `Prepare ${gained} more spell${gained === 1 ? '' : 's'}`,
        count: gained,
      });
    }
  } else if (character.spellcasting.spellcastingType === 'known' && learningRules?.spellsKnown) {
    const gained = Math.max(0, at(learningRules.spellsKnown, toLevel) - at(learningRules.spellsKnown, fromLevel));
    if (gained > 0) {
      newSpellsKnown = gained;
      const secrets = classSlug === 'bard' && (toLevel === 10 || toLevel === 14 || toLevel === 18);
      choices.push({
        type: 'spells',
        description: secrets
          ? `Choose ${gained} spell${gained === 1 ? '' : 's'} from any class`
          : `Learn ${gained} ${character.class} spell${gained === 1 ? '' : 's'}`,
        count: gained,
      });
    }
  }

  return { newSpellSlots, newCantripsKnown, newSpellsKnown };
}

/** 2024 counts. Prepared clerics, druids, paladins, rangers, and warlocks do not learn spells here. */
function spellChangesDefault(
  character: Character,
  fromLevel: number,
  toLevel: number,
  choices: FeatureChoice[],
): Pick<LevelUpData, 'newSpellSlots' | 'newCantripsKnown' | 'newSpellsKnown'> {
  let newSpellSlots: Record<string, number> | undefined;
  let newCantripsKnown: number | undefined;
  let newSpellsKnown: number | undefined;
  if (!character.spellcasting) return { newSpellSlots, newCantripsKnown, newSpellsKnown };

  const classSlug = primaryClassSlug(character);
  const currentSlots = normalizeSpellSlots(classSlug, slotsForClass(classSlug, fromLevel, character.edition));
  const nextLevelSlots = normalizeSpellSlots(classSlug, slotsForClass(classSlug, toLevel, character.edition));
  if (JSON.stringify(currentSlots) !== JSON.stringify(nextLevelSlots)) {
    newSpellSlots = {};
    nextLevelSlots.forEach((count, level) => {
      if (level > 0 && count > (currentSlots[level] || 0)) newSpellSlots![`level${level}`] = count;
    });
  }

  const cantripTable = (CANTRIPS_KNOWN_BY_CLASS as Record<string, Record<string, number>>)[classSlug];
  const cantripsAt = (level: number) => (level > 0 ? cantripTable?.[String(level)] ?? 0 : 0);
  const cantripsGained = Math.max(0, cantripsAt(toLevel) - cantripsAt(fromLevel));
  if (cantripsGained > 0) {
    newCantripsKnown = cantripsAt(toLevel);
    choices.push({
      type: 'spells',
      description: `Learn ${cantripsGained} cantrip${cantripsGained === 1 ? '' : 's'}`,
      count: cantripsGained,
    });
  }

  const learningRules = SPELL_LEARNING_RULES[classSlug];
  const at = (table: number[] | undefined, level: number) => (level > 0 ? table?.[level - 1] ?? 0 : 0);
  if (learningRules?.spellbookCapacity) {
    const gained = Math.max(0, at(learningRules.spellbookCapacity, toLevel) - at(learningRules.spellbookCapacity, fromLevel));
    if (gained > 0) {
      newSpellsKnown = gained;
      choices.push({
        type: 'spells',
        description: `Choose ${gained} wizard spell${gained === 1 ? '' : 's'}`,
        count: gained,
      });
    }
  } else if (character.spellcasting.spellcastingType === 'prepared' && classSlug === 'artificer') {
    const modifier = character.abilities.INT.modifier;
    const gained = Math.max(0, artificerPreparedLimit(character.edition, toLevel, modifier) - artificerPreparedLimit(character.edition, fromLevel, modifier));
    if (gained > 0) {
      newSpellsKnown = gained;
      choices.push({
        type: 'spells',
        description: `Prepare ${gained} more spell${gained === 1 ? '' : 's'}`,
        count: gained,
      });
    }
  } else if (classSlug === 'bard' || classSlug === 'sorcerer') {
    const table = classSlug === 'bard' ? BARD_SPELLS_KNOWN_2024 : learningRules?.spellsKnown;
    const gained = Math.max(0, at(table, toLevel) - at(table, fromLevel));
    if (gained > 0) {
      newSpellsKnown = gained;
      const secrets = classSlug === 'bard' && (toLevel === 10 || toLevel === 18);
      const plural = gained === 1 ? '' : 's';
      choices.push({
        type: 'spells',
        description: secrets
          ? (toLevel === 18
            ? `Choose ${gained} spell${plural} from any class`
            : `Choose ${gained} spell${plural} from the Bard, Cleric, Druid, or Wizard list`)
          : `Learn ${gained} ${character.class} spell${plural}`,
        count: gained,
      });
    }
  }

  return { newSpellSlots, newCantripsKnown, newSpellsKnown };
}

/**
 * Fallback level-up calculation for classes without progression data
 */
const SKIPPED_SRD_FEATURES = new Set(['Ability Score Improvement', 'Fighting Style']);

function createFallbackLevelUpData(
  character: Character,
  fromLevel: number,
  toLevel: number,
  multiclass: boolean,
): LevelUpData {
  const classSlug = (character.classSlug || character.class).toLowerCase();

  // Determine hit die based on class
  const hitDieMap: Record<string, string> = {
    'barbarian': 'd12',
    'fighter': 'd10',
    'paladin': 'd10',
    'ranger': 'd10',
    'monk': 'd8',
    'rogue': 'd8',
    'bard': 'd8',
    'cleric': 'd8',
    'druid': 'd8',
    'warlock': 'd8',
    'sorcerer': 'd6',
    'wizard': 'd6'
  };
  const hitDie = hitDieMap[classSlug] || 'd8';

  const conModifier = character.abilities.CON.modifier;
  const averageHpGain = getAverageHPGain(hitDie, conModifier);
  const newProficiencyBonus = PROFICIENCY_BONUSES[toLevel - 1];

  const choices: FeatureChoice[] = [];
  if (grantsASI(toLevel, classSlug, character.edition)) {
    choices.push({
      type: 'asi',
      description: 'Increase ability scores or choose a feat',
      count: 2
    });
  }

  const features = getFeaturesByClass(classSlug, toLevel)
    .filter(feature => feature.level === toLevel && !SKIPPED_SRD_FEATURES.has(feature.name))
    .map(feature => {
      if (feature.name === 'Expertise') {
        const specific = feature.featureSpecific as { expertise_options?: { choose?: number } } | undefined;
        const count = specific?.expertise_options?.choose ?? 2;
        choices.push({
          type: 'skill-expertise',
          description: `Choose ${count} skills for Expertise`,
          count,
        });
      }
      return {
        level: feature.level,
        name: feature.name,
        description: feature.desc.join('\n'),
        automatic: true,
      };
    });

  const spells = multiclass ? {} : singleClassSpellChanges(character, fromLevel, toLevel, choices);

  return {
    fromLevel,
    toLevel,
    newProficiencyBonus,
    hitDie,
    conModifier,
    averageHpGain,
    ...spells,
    features,
    requiresChoices: choices.length > 0,
    choices
  };
}

/**
 * Determine which wizard steps are needed for a level-up
 */
export function getLevelUpSteps(levelUpData: LevelUpData, featureMenus: readonly SubclassFeatureMenu[] = []): string[] {
  const steps: string[] = ['overview', 'hp'];

  // Check for ASI/Feat choice
  const hasASI = levelUpData.choices.some(c => c.type === 'asi');
  const hasFeat = levelUpData.choices.some(c => c.type === 'feat');
  if (hasASI || hasFeat) {
    steps.push('asi-feat');
  }

  // Check for subclass choice
  const hasSubclass = levelUpData.choices.some(c => c.type === 'subclass');
  if (hasSubclass) {
    steps.push('subclass');
  }

  featureMenus.forEach((_, index) => {
    steps.push(`feature-option-${index}`);
  });

  if (levelUpData.optionalFeaturePicks) {
    steps.push('optional-features');
  }

  if (levelUpData.choices.some(choice => choice.type === 'skill-expertise')) {
    steps.push('expertise');
  }

  if (levelUpData.choices.some(choice => choice.type === 'weapon-mastery')) {
    steps.push('weapon-mastery');
  }

  if (levelUpData.choices.some(choice => choice.type === 'spell-mastery')) {
    steps.push('spell-mastery');
  }

  if (levelUpData.choices.some(choice => choice.type === 'signature-spells')) {
    steps.push('signature-spells');
  }

  if (levelUpData.choices.some(choice => choice.type === 'mystic-arcanum')) {
    steps.push('mystic-arcanum');
  }

  // Check for spell choices - create separate steps for each spell choice
  const spellChoices = levelUpData.choices.filter(c => c.type === 'spells');
  spellChoices.forEach((choice, index) => {
    steps.push(`spells-${index}`);
  });

  // Check for fighting style
  const hasFightingStyle = levelUpData.choices.some(c => c.type === 'fighting-style');
  if (hasFightingStyle) {
    steps.push('fighting-style');
  }

  // Always show features summary (even if automatic)
  if (levelUpData.features.length > 0) {
    steps.push('features');
  }

  steps.push('confirm');

  return steps;
}

/**
 * Apply a level-up to a character
 */
export function applyLevelUp(
  character: Character,
  levelUpData: LevelUpData,
  choices: LevelUpChoices
): Character {
  // A deep copy: the steps below push into nested lists and must not touch the saved character.
  const updatedCharacter: Character = JSON.parse(JSON.stringify(character));

  // Apply level increase
  updatedCharacter.level = levelUpData.toLevel;

  const classSlug = (levelUpData.classSlug || choices.classSlug || primaryClassSlug(character)).toLowerCase();
  const isPrimaryClass = classSlug === primaryClassSlug(character);
  const multiclass = getClassEntries(character).length > 1 || levelUpData.isNewClass === true;
  const classEntries = nextClassEntries(character, classSlug).map(entry =>
    entry.classSlug === classSlug && choices.subclassChosen ? { ...entry, subclass: choices.subclassChosen } : entry,
  );
  if (multiclass) {
    updatedCharacter.classes = classEntries;
  }

  // Apply HP increase
  let hpGain = choices.hpGained || 0;

  // Feat HP per level (Tough +2) for feats already held
  hpGain += resolveFeatGrants(updatedCharacter.selectedFeats ?? [], {
    edition: updatedCharacter.edition,
    level: updatedCharacter.level,
    walkSpeed: updatedCharacter.speed,
  }).hpPerLevel;

  // Species HP bonus (e.g. Dwarven Toughness: +1 per level)
  hpGain += updatedCharacter.hpPerLevelBonus ?? 0;

  updatedCharacter.maxHitPoints += hpGain;
  updatedCharacter.hitPoints += hpGain; // Also increase current HP

  // Level-gated species grants (e.g. 2024 Draconic Flight at level 5)
  const species = findSpeciesByName(updatedCharacter.species, updatedCharacter.edition);
  if (species) {
    const grants = resolveSpeciesGrants(species, {
      edition: updatedCharacter.edition,
      level: updatedCharacter.level,
      variantSlug: updatedCharacter.selectedSpeciesVariant,
      choices: updatedCharacter.speciesChoices,
      walkSpeed: updatedCharacter.speed,
    });
    updatedCharacter.movement = speciesMovement(grants.movement, species);
  }

  // Apply hit dice
  if (multiclass) {
    const die = classEntries.find(entry => entry.classSlug === classSlug)?.hitDie ?? getHitDieForClass(classSlug);
    const pools = hitDicePools(character);
    const pool = pools.find(item => item.die === die);
    const nextPools = pool
      ? pools.map(item => (item === pool ? { ...item, max: item.max + 1, current: item.current + 1 } : item))
      : [...pools, { die, max: 1, current: 1 }].sort((left, right) => right.die - left.die);
    updatedCharacter.hitDice = withHitDicePools(updatedCharacter, nextPools);
  } else {
    updatedCharacter.hitDice = {
      ...updatedCharacter.hitDice,
      max: updatedCharacter.hitDice.max + 1,
      current: updatedCharacter.hitDice.current + 1,
    };
  }

  // Apply proficiency bonus
  updatedCharacter.proficiencyBonus = levelUpData.newProficiencyBonus;

  if (levelUpData.isNewClass) {
    applyMulticlassProficiencies(updatedCharacter, classSlug, choices);
  }

  // Apply ASI choices
  if (choices.asiChoices) {
    choices.asiChoices.forEach(choice => {
      const ability = choice.ability as keyof Character['abilities'];
      updatedCharacter.abilities[ability].score += choice.increase;
      updatedCharacter.abilities[ability].modifier = Math.floor(
        (updatedCharacter.abilities[ability].score - 10) / 2
      );
    });
  }

  // Apply feat
  if (choices.featChosen) {
    const featSlug = resolveFeatSlug(choices.featChosen, updatedCharacter.edition);
    updatedCharacter.selectedFeats = [...(updatedCharacter.selectedFeats ?? []), featSlug];
    if (choices.featChoices) {
      updatedCharacter.featChoices = { ...(updatedCharacter.featChoices ?? {}), [featSlug]: choices.featChoices };
    }

    applyFeatGrants(updatedCharacter, featSlug);
    // Process feat-granted abilities and spells
    applyFeatEffects(updatedCharacter, featSlug, updatedCharacter.featChoices);
  }

  // Apply subclass (a later class keeps its subclass on its class entry)
  if (choices.subclassChosen && isPrimaryClass) {
    updatedCharacter.subclass = choices.subclassChosen;
  }
  const classLevelNow = classEntries.find(entry => entry.classSlug === classSlug)?.level ?? levelUpData.toLevel;
  const subclassNow = classEntries.find(entry => entry.classSlug === classSlug)?.subclass ?? updatedCharacter.subclass;
  if (classSlug === 'artificer') {
    applySubclassProficiencies(updatedCharacter, subclassNow);
    if (choices.artisanTools?.length) {
      updatedCharacter.proficiencies = updatedCharacter.proficiencies ?? { armor: [], weapons: [], tools: [] };
      updatedCharacter.proficiencies.tools = [...new Set([...(updatedCharacter.proficiencies.tools ?? []), ...choices.artisanTools])];
    }
    if (updatedCharacter.spellcasting && subclassNow) {
      const granted = subclassGrantedSpells(subclassNow, classLevelNow, !choices.subclassChosen);
      const always = new Set([...(updatedCharacter.spellcasting.alwaysPrepared ?? []), ...granted]);
      updatedCharacter.spellcasting.alwaysPrepared = [...always];
      updatedCharacter.spellcasting.preparedSpells = (updatedCharacter.spellcasting.preparedSpells ?? []).filter(slug => !always.has(slug));
    }
  }
  updatedCharacter.srdFeatures = {
    classFeatures: updatedCharacter.srdFeatures?.classFeatures ?? [],
    subclassFeatures: multiclass
      ? classEntries.flatMap(entry => subclassFeaturesUpToLevel(entry.classSlug, entry.subclass, entry.level))
      : subclassFeaturesUpToLevel(updatedCharacter.classSlug, updatedCharacter.subclass, updatedCharacter.level),
  };
  if (choices.subclassFeatureChoices && Object.keys(choices.subclassFeatureChoices).length > 0) {
    updatedCharacter.subclassFeatureChoices = {
      ...(updatedCharacter.subclassFeatureChoices ?? {}),
      ...choices.subclassFeatureChoices,
    };
  }

  // Apply fighting style. A second class's style is kept with the optional features below,
  // and a style this class already has is left where it is.
  const appliedFightingStyle = !updatedCharacter.fightingStyle && choices.fightingStyleChosen
    ? choices.fightingStyleChosen
    : undefined;
  if (appliedFightingStyle) {
    updatedCharacter.fightingStyle = appliedFightingStyle;
  }

  const alreadyOptional = new Set(updatedCharacter.optionalFeatures ?? []);
  const optionalPicks = [
    ...(choices.optionalFeaturesChosen ?? []),
    ...(choices.fightingStyleChosen ? [choices.fightingStyleChosen] : []),
  ]
    .map(slug => resolveOptionalFeatureSlug(slug, updatedCharacter.edition))
    .filter(slug => getOptionalFeature(slug, updatedCharacter.edition));
  const newlyOptional = optionalPicks.filter(slug => !alreadyOptional.has(slug));
  if (newlyOptional.length > 0) {
    updatedCharacter.optionalFeatures = [...alreadyOptional, ...newlyOptional];
    const invocationPicks = newlyOptional.filter(slug => getOptionalFeature(slug, updatedCharacter.edition)?.featureTypes.includes('EI'));
    if (invocationPicks.length > 0) {
      updatedCharacter.eldritchInvocations = [...new Set([...(updatedCharacter.eldritchInvocations ?? []), ...invocationPicks])];
    }
    applyOptionalFeatureGrants(updatedCharacter, newlyOptional);
  }

  if (multiclass) {
    applyMulticlassSpellcasting(updatedCharacter, character, classSlug, classEntries);
  }

  // Apply spell slot increases
  if (!multiclass && levelUpData.newSpellSlots && updatedCharacter.spellcasting) {
    const classSlug = primaryClassSlug(character);
    const newSlots = normalizeSpellSlots(classSlug, slotsForClass(classSlug, levelUpData.toLevel, updatedCharacter.edition));
    const used = asNumberList(updatedCharacter.spellcasting.usedSpellSlots);
    updatedCharacter.spellcasting.spellSlots = newSlots;
    updatedCharacter.spellcasting.usedSpellSlots = newSlots.map((max, level) => Math.min(used[level] ?? 0, max));
  }

  // Apply spells learned. Store this character's edition of each spell so the
  // sheet picker, which lists that edition, shows them as already chosen.
  const spellsLearned = choices.spellsLearned?.map(slug => editionSpellSlug(slug, updatedCharacter.edition));
  if (spellsLearned && updatedCharacter.spellcasting) {
    // Load spell data to separate cantrips from leveled spells
      const allSpells: AppSpell[] = loadSpells();
      const cantrips = spellsLearned.filter((spellSlug: string) => {
        const spell = allSpells.find((s: AppSpell) => s.slug === spellSlug);
        return spell && spell.level === 0;
      });
      const leveledSpells = spellsLearned.filter((spellSlug: string) => {
        const spell = allSpells.find((s: AppSpell) => s.slug === spellSlug);
        return spell && spell.level > 0;
      });

    // Add cantrips to cantripsKnown
    if (cantrips.length > 0) {
      if (!updatedCharacter.spellcasting.cantripsKnown) {
        updatedCharacter.spellcasting.cantripsKnown = [];
      }
      updatedCharacter.spellcasting.cantripsKnown.push(...cantrips);
    }

    // Add leveled spells based on the casting type of the class that gained the level
    if (leveledSpells.length > 0) {
      const castingType = multiclass
        ? classCastingType(classSlug, updatedCharacter.edition)
        : updatedCharacter.spellcasting.spellcastingType;
      if (castingType === 'known') {
        if (!updatedCharacter.spellcasting.spellsKnown) {
          updatedCharacter.spellcasting.spellsKnown = [];
        }
        updatedCharacter.spellcasting.spellsKnown.push(...leveledSpells);
      } else if (castingType === 'wizard') {
        if (!updatedCharacter.spellcasting.spellbook) {
          updatedCharacter.spellcasting.spellbook = [];
        }
        updatedCharacter.spellcasting.spellbook.push(...leveledSpells);
        updatedCharacter.spellcasting.preparedSpells = [
          ...new Set([...(updatedCharacter.spellcasting.preparedSpells ?? []), ...leveledSpells]),
        ];
      } else {
        updatedCharacter.spellcasting.preparedSpells = [
          ...new Set([...(updatedCharacter.spellcasting.preparedSpells ?? []), ...leveledSpells]),
        ];
      }
    }

    // Keep this class's sheet picks in step once it has its own record.
    const record = updatedCharacter.spellcasting.classSpells?.[classSlug];
    if (record) {
      updatedCharacter.spellcasting.classSpells = {
        ...updatedCharacter.spellcasting.classSpells,
        [classSlug]: {
          cantrips: [...new Set([...record.cantrips, ...cantrips])],
          spells: [...new Set([...record.spells, ...leveledSpells])],
        },
      };
    }
  }

  if (classSlug === 'artificer' && updatedCharacter.spellcasting?.alwaysPrepared?.length) {
    const always = new Set(updatedCharacter.spellcasting.alwaysPrepared);
    updatedCharacter.spellcasting.preparedSpells = (updatedCharacter.spellcasting.preparedSpells ?? []).filter(slug => !always.has(slug));
  }

  // Apply automatic features. Only names added now are recorded, so level down does not
  // delete an earlier feature that shares the name.
  const featuresGained: string[] = [];
  levelUpData.features
    .filter(showsOnFeatureSheet)
    .forEach(feature => {
      const base = featureEntryName(feature.name, multiclass && !isPrimaryClass, levelUpData.className);
      const name = updatedCharacter.featuresAndTraits.classFeatures.includes(base)
        ? `${base} (${feature.level})`
        : base;
      if (!updatedCharacter.featuresAndTraits.classFeatures.includes(name)) {
        updatedCharacter.featuresAndTraits.classFeatures.push(name);
        featuresGained.push(name);
      }
    });

  // Update resources (Second Wind, Action Surge, etc.)
  levelUpData.features.forEach(feature => {
    if (feature.resources) {
      if (!updatedCharacter.resources) {
        updatedCharacter.resources = [];
      }

      feature.resources.forEach(newResource => {
        // Find existing resource or add new one
        const existingIndex = updatedCharacter.resources!.findIndex(
          r => r.id === newResource.id
        );

        if (existingIndex >= 0) {
          // Update existing resource (e.g., increase max uses)
          updatedCharacter.resources![existingIndex] = {
            ...updatedCharacter.resources![existingIndex],
            maxUses: newResource.maxUses,
            currentUses: newResource.maxUses // Reset to max on level-up
          };
        } else {
          // Add new resource
          updatedCharacter.resources!.push({
            ...newResource,
            currentUses: newResource.maxUses
          });
        }
      });
    }
  });

  if (classSlug === 'artificer') ensureArtificerResources(updatedCharacter);
  applyExpertise(updatedCharacter, choices.expertiseChosen);
  if (choices.weaponMasteriesChosen?.length) {
    updatedCharacter.weaponMastery = [...new Set([...(updatedCharacter.weaponMastery ?? []), ...choices.weaponMasteriesChosen])];
  }
  if (choices.spellMasteryChosen) {
    updatedCharacter.spellMastery = choices.spellMasteryChosen;
  }
  if (choices.signatureSpellsChosen?.length) {
    updatedCharacter.signatureSpells = choices.signatureSpellsChosen;
  }
  if (choices.mysticArcanumChosen) {
    updatedCharacter.mysticArcanum = [...(updatedCharacter.mysticArcanum ?? []), choices.mysticArcanumChosen];
  }
  if (updatedCharacter.edition === '2014') scale2014Resources(updatedCharacter, classSlug, classLevelNow);
  if (updatedCharacter.edition === '2024') scale2024Resources(updatedCharacter, classSlug, classLevelNow);

  // Record level-up in history
  const levelUpRecord: LevelUpRecord = {
    level: levelUpData.toLevel,
    classSlug,
    classLevel: classEntries.find(entry => entry.classSlug === classSlug)?.level,
    newClass: levelUpData.isNewClass || undefined,
    timestamp: new Date().toISOString(),
    hpRolled: choices.hpRoll,
    hpGained: choices.hpGained || 0,
    asiChoices: choices.asiChoices,
    featChosen: choices.featChosen,
    subclassChosen: choices.subclassChosen,
    subclassFeatureChoices: choices.subclassFeatureChoices,
    spellsLearned,
    fightingStyleChosen: appliedFightingStyle,
    optionalFeaturesChosen: newlyOptional.length > 0 ? newlyOptional : undefined,
    featuresGained,
  };

  if (!updatedCharacter.levelHistory) {
    updatedCharacter.levelHistory = [];
  }
  updatedCharacter.levelHistory.push(levelUpRecord);

  // Update timestamp
  updatedCharacter.updatedAt = new Date().toISOString();

  return refreshDerivedStats(character, updatedCharacter);
}

/** Features from a class other than the starting class carry its name, so "Spellcasting" from two classes stays two entries. */
function featureEntryName(name: string, laterClass: boolean, className?: string): string {
  return laterClass && className ? `${name} (${className})` : name;
}

/**
 * Take back what the most recent level-up record added: spells, features, ability increases,
 * the feat, the subclass, and the fighting style. `character` has already lost the level itself.
 */
export function undoLevelUpRecord(character: Character, record: LevelUpRecord): Character {
  const updated: Character = JSON.parse(JSON.stringify(character));

  (record.asiChoices ?? []).forEach(choice => {
    const ability = choice.ability as AbilityName;
    const score = updated.abilities[ability];
    if (!score) return;
    const next = score.score - choice.increase;
    updated.abilities[ability] = { ...score, score: next, modifier: Math.floor((next - 10) / 2) };
  });

  if (record.featChosen) {
    const slug = resolveFeatSlug(record.featChosen, updated.edition);
    const feats = [...(updated.selectedFeats ?? [])];
    const index = feats.lastIndexOf(slug);
    if (index >= 0) feats.splice(index, 1);
    updated.selectedFeats = feats;
    if (updated.featChoices && !feats.includes(slug)) {
      const rest = { ...updated.featChoices };
      delete rest[slug];
      updated.featChoices = rest;
    }
  }

  if (record.subclassFeatureChoices) {
    const rest = { ...(updated.subclassFeatureChoices ?? {}) };
    Object.keys(record.subclassFeatureChoices).forEach(key => {
      delete rest[key];
    });
    updated.subclassFeatureChoices = Object.keys(rest).length > 0 ? rest : undefined;
  }
  if (record.subclassChosen) {
    if (updated.subclass === record.subclassChosen && record.classSlug === primaryClassSlug(updated)) {
      updated.subclass = null;
    }
    if (updated.classes && record.classSlug) {
      updated.classes = updated.classes.map(entry =>
        entry.classSlug === record.classSlug && entry.subclass === record.subclassChosen
          ? { ...entry, subclass: null }
          : entry,
      );
    }
  }
  if (record.fightingStyleChosen && updated.fightingStyle === record.fightingStyleChosen) {
    updated.fightingStyle = undefined;
  }
  if (record.optionalFeaturesChosen?.length) {
    const removed = new Set(record.optionalFeaturesChosen);
    updated.optionalFeatures = (updated.optionalFeatures ?? []).filter(slug => !removed.has(slug));
    updated.eldritchInvocations = (updated.eldritchInvocations ?? []).filter(slug => !removed.has(slug));
  }

  const gained = new Set(record.featuresGained ?? []);
  updated.featuresAndTraits = {
    ...updated.featuresAndTraits,
    classFeatures: asList<string>(updated.featuresAndTraits?.classFeatures).filter(name => !gained.has(name)),
  };

  const learned = record.spellsLearned ?? [];
  if (learned.length > 0 && updated.spellcasting) {
    const casting = updated.spellcasting;
    updated.spellcasting = {
      ...casting,
      cantripsKnown: dropLearned(asList<string>(casting.cantripsKnown), learned) ?? [],
      spellsKnown: dropLearned(casting.spellsKnown, learned),
      spellbook: dropLearned(casting.spellbook, learned),
      preparedSpells: dropLearned(casting.preparedSpells, learned),
      classSpells: casting.classSpells
        ? Object.fromEntries(Object.entries(casting.classSpells).map(([slug, picks]) => [
            slug,
            {
              cantrips: dropLearned(picks.cantrips, learned) ?? [],
              spells: dropLearned(picks.spells, learned) ?? [],
            },
          ]))
        : casting.classSpells,
    };
  }

  // Subclass features follow the subclass and the level this character has now.
  const entries = getClassEntries(updated);
  updated.srdFeatures = {
    classFeatures: updated.srdFeatures?.classFeatures ?? [],
    subclassFeatures: entries.length > 1
      ? entries.flatMap(entry => subclassFeaturesUpToLevel(entry.classSlug, entry.subclass, entry.level))
      : subclassFeaturesUpToLevel(primaryClassSlug(updated), updated.subclass, updated.level),
  };

  return updated;
}

/** Remove one copy of each spell this level added, leaving an earlier copy of the same spell. */
function dropLearned(list: string[] | undefined, learned: readonly string[]): string[] | undefined {
  if (!list) return list;
  const next = [...list];
  learned.forEach(slug => {
    const index = next.lastIndexOf(slug);
    if (index >= 0) next.splice(index, 1);
  });
  return next;
}

/**
 * Roll hit points for level-up (alternative to taking average)
 */
export function rollHitPoints(hitDie: string, conModifier: number): number {
  const dieSize = parseInt(hitDie.substring(1));
  const roll = Math.floor(Math.random() * dieSize) + 1;
  return Math.max(1, roll + conModifier); // Minimum 1 HP
}

/**
 * Get the average HP gain (rounded up) for a level-up
 */
export function getAverageHPGain(hitDie: string, conModifier: number): number {
  const dieSize = parseInt(hitDie.substring(1));
  const average = Math.floor(dieSize / 2) + 1;
  return Math.max(1, average + conModifier); // Minimum 1 HP
}

/** Double the proficiency bonus for skills chosen as Expertise this level. */
function applyExpertise(character: Character, chosen: string[] | undefined): void {
  if (!chosen || chosen.length === 0) return;
  const bonus = character.proficiencyBonus;
  const skills = { ...character.skills };
  chosen.forEach(name => {
    const skill = name as SkillName;
    const entry = skills[skill];
    if (!entry?.proficient || entry.expertise || character.expertiseSkills?.includes(skill)) return;
    skills[skill] = { ...entry, expertise: true, value: entry.value + bonus };
    character.expertiseSkills = [...(character.expertiseSkills ?? []), skill];
  });
  character.skills = skills;
}

const setResource = (character: Character, resource: ResourceTracker, keepSpent = false): void => {
  const resources = character.resources ?? [];
  const index = resources.findIndex(item => item.id === resource.id);
  const currentUses = keepSpent && index >= 0
    ? Math.min(resources[index].currentUses ?? resource.maxUses, resource.maxUses)
    : resource.maxUses;
  const next = { ...resource, currentUses };
  character.resources = index >= 0
    ? resources.map((item, itemIndex) => (itemIndex === index ? { ...item, ...next } : item))
    : [...resources, next];
};

/** 2014 class resources that are a function of class level. */
function scale2014Resources(character: Character, classSlug: string, level: number): void {
  if (classSlug === 'barbarian') {
    const maxUses = level >= 17 ? 6 : level >= 12 ? 5 : level >= 6 ? 4 : level >= 3 ? 3 : 2;
    setResource(character, {
      id: 'rage',
      name: 'Rage',
      description: 'Enter a primal rage for combat bonuses',
      maxUses,
      rechargeType: 'long-rest',
    });
  }
  if (classSlug === 'monk' && level >= 2) {
    setResource(character, {
      id: 'ki',
      name: 'Ki Points',
      description: 'Mystic energy points for ki features',
      maxUses: level,
      rechargeType: 'short-rest',
    });
  }
  if (classSlug === 'sorcerer' && level >= 2) {
    setResource(character, {
      id: 'sorcery-points',
      name: 'Sorcery Points',
      description: 'Points for creating magical effects',
      maxUses: level,
      rechargeType: 'long-rest',
    });
  }
  if (classSlug === 'paladin') {
    setResource(character, {
      id: 'lay-on-hands',
      name: 'Lay on Hands',
      description: 'Pool of healing equal to paladin level × 5 HP',
      maxUses: level * 5,
      rechargeType: 'long-rest',
    });
  }
  if (classSlug === 'cleric' && level >= 2) {
    setResource(character, {
      id: 'channel-divinity',
      name: 'Channel Divinity',
      description: 'Channel divine energy for various effects',
      maxUses: level >= 18 ? 3 : level >= 6 ? 2 : 1,
      rechargeType: 'short-rest',
    });
  }
  if (classSlug === 'druid' && level >= 2 && level <= 19) {
    setResource(character, {
      id: 'wild-shape',
      name: 'Wild Shape',
      description: 'Transform into a beast',
      maxUses: 2,
      rechargeType: 'short-rest',
    });
  }
}

/** 2024 class resources that are a function of class level or an ability modifier. */
function scale2024Resources(character: Character, classSlug: string, level: number, keepSpent = false): void {
  const track = (resource: ResourceTracker) => setResource(character, resource, keepSpent);
  if (classSlug === 'barbarian') {
    track({
      id: 'rage',
      name: 'Rage',
      description: 'Enter a rage',
      maxUses: character.proficiencyBonus,
      rechargeType: 'long-rest',
    });
  }
  if (classSlug === 'monk' && level >= 2) {
    track({
      id: 'ki',
      name: "Monk's Focus",
      description: 'Focus points for monk features',
      maxUses: level,
      rechargeType: 'short-rest',
    });
  }
  if (classSlug === 'sorcerer' && level >= 2) {
    track({
      id: 'sorcery-points',
      name: 'Sorcery Points',
      description: 'Points for metamagic and spell slots',
      maxUses: level,
      rechargeType: 'long-rest',
    });
  }
  if (classSlug === 'paladin') {
    track({
      id: 'lay-on-hands',
      name: 'Lay on Hands',
      description: 'Healing pool',
      maxUses: level * 5,
      rechargeType: 'long-rest',
    });
  }
  if (classSlug === 'cleric' && level >= 2) {
    track({
      id: 'channel-divinity',
      name: 'Channel Divinity',
      description: 'Channel divine power',
      maxUses: Math.max(1, character.abilities.WIS.modifier),
      rechargeType: 'short-rest',
    });
  }
  if (classSlug === 'druid' && level >= 2) {
    track({
      id: 'wild-shape',
      name: 'Wild Shape',
      description: 'Take a beast form or summon a familiar',
      maxUses: 2,
      rechargeType: 'short-rest',
    });
  }
  if (classSlug === 'fighter') {
    const secondWind = level >= 10 ? 4 : level >= 4 ? 3 : 2;
    track({
      id: 'second-wind',
      name: 'Second Wind',
      description: 'Regain hit points as a bonus action',
      maxUses: secondWind,
      rechargeType: 'short-rest',
    });
  }
  if (classSlug === 'bard') {
    track({
      id: 'bardic-inspiration',
      name: 'Bardic Inspiration',
      description: 'Grant an inspiration die',
      maxUses: Math.max(1, character.abilities.CHA.modifier),
      rechargeType: level >= 5 ? 'short-rest' : 'long-rest',
    });
  }
}

/** Correct 2024 resource totals for every class the character has. */
export function apply2024ResourceScales(character: Character, keepSpent = false): void {
  if (character.edition !== '2024') return;
  getClassEntries(character).forEach(entry => {
    scale2024Resources(character, entry.classSlug, entry.level, keepSpent);
  });
}

const unionInto = <T,>(current: T[] | undefined, added: T[]): T[] | undefined =>
  added.length ? Array.from(new Set([...(current ?? []), ...added])) : current;

/** The reduced proficiency list a character gets from the first level of a new class. */
function applyMulticlassProficiencies(character: Character, classSlug: string, choices: LevelUpChoices): void {
  const gained = multiclassProficiencies(classSlug, character.edition);
  character.proficiencies = {
    ...character.proficiencies,
    armor: unionInto(character.proficiencies?.armor, gained.armor) ?? [],
    weapons: unionInto(character.proficiencies?.weapons, gained.weapons) ?? [],
    tools: unionInto(character.proficiencies?.tools, gained.tools) ?? [],
  };

  const pb = character.proficiencyBonus;
  const jack = jackOfAllTradesBonus(character);
  const skills = { ...character.skills };
  (choices.multiclassSkills ?? []).slice(0, gained.skills).forEach(skill => {
    if (skills[skill] && !skills[skill].proficient) {
      skills[skill] = { ...skills[skill], proficient: true, value: skills[skill].value + pb - jack };
    }
  });
  character.skills = skills;

  if (gained.instruments > 0 && choices.multiclassInstrument) {
    character.featuresAndTraits = {
      ...character.featuresAndTraits,
      musicalInstrumentProficiencies: unionInto(
        asList<string>(character.featuresAndTraits?.musicalInstrumentProficiencies),
        [choices.multiclassInstrument],
      ) ?? [],
    };
  }
}

/**
 * Multiclass spellcasting: start spellcasting when the first casting class arrives, track each
 * casting class's ability, and recompute the shared slot table.
 */
function applyMulticlassSpellcasting(
  updated: Character,
  before: Character,
  classSlug: string,
  entries: CharacterClassEntry[],
): void {
  const edition = updated.edition;
  const casts = (entry: CharacterClassEntry) => classCastsAtLevel(entry.classSlug, entry.level, edition, entry.subclass);
  const target = entries.find(entry => entry.classSlug === classSlug);
  const castingBefore = getClassEntries(before).filter(casts);
  const targetCasts = target ? casts(target) : false;

  if (!updated.spellcasting && !targetCasts) return;

  const ability = classCastingAbility(classSlug, edition);
  const modifier = updated.abilities[ability]?.modifier ?? 0;

  if (!updated.spellcasting) {
    updated.spellcasting = {
      ability,
      spellSaveDC: 8 + updated.proficiencyBonus + modifier,
      spellAttackBonus: updated.proficiencyBonus + modifier,
      cantripsKnown: [],
      spellcastingType: classCastingType(classSlug, edition),
      cantripChoicesByLevel: {},
      spellSlots: new Array(10).fill(0),
      usedSpellSlots: new Array(10).fill(0),
    };
  } else if (targetCasts && castingBefore.length === 0) {
    // Feat-only spellcasting so far: the new class becomes the main casting class.
    updated.spellcasting = {
      ...updated.spellcasting,
      ability,
      spellSaveDC: 8 + updated.proficiencyBonus + modifier,
      spellAttackBonus: updated.proficiencyBonus + modifier,
      spellcastingType: classCastingType(classSlug, edition),
    };
  } else {
    updated.spellcasting = { ...updated.spellcasting };
  }

  const casting = updated.spellcasting;
  const listed = asList<NonNullable<typeof casting.classCasting>[number]>(casting.classCasting);
  const classCasting = listed.length > 0
    ? [...listed]
    : castingBefore.map(entry => ({
        classSlug: entry.classSlug,
        className: entry.class,
        ability: entry.classSlug === primaryClassSlug(before) ? casting.ability : classCastingAbility(entry.classSlug, edition),
        spellcastingType: entry.classSlug === primaryClassSlug(before) ? casting.spellcastingType : classCastingType(entry.classSlug, edition),
      }));
  if (target && targetCasts && !classCasting.some(item => item.classSlug === classSlug)) {
    classCasting.push({
      classSlug,
      className: target.class,
      ability,
      spellcastingType: classCastingType(classSlug, edition),
    });
  }
  if (classCasting.length > 0) casting.classCasting = classCasting;

  const slots = multiclassSpellSlots(updated) ?? asNumberList(casting.spellSlots);
  const used = asNumberList(casting.usedSpellSlots);
  casting.spellSlots = slots;
  casting.usedSpellSlots = slots.map((max, level) => Math.min(used[level] ?? 0, max));
}

/**
 * Apply the mechanical grants of a newly gained feat (see Feat.grants and the feat's picks):
 * ability increase, proficiencies, defenses, senses, speed, initiative and Tough-style HP.
 */
export function applyFeatGrants(character: Character, featSlug: string): void {
  const feat = getFeatBySlug(featSlug, character.edition);
  if (!feat) return;

  const scores = Object.fromEntries(
    (Object.keys(character.abilities) as AbilityName[]).map(a => [a, character.abilities[a].score]),
  ) as Record<AbilityName, number>;
  const raised = applyFeatAbilityIncreases(scores, [feat.slug], character.edition, character.featChoices);
  character.abilities = Object.fromEntries((Object.keys(raised) as AbilityName[]).map(a => [
    a, { ...character.abilities[a], score: raised[a], modifier: Math.floor((raised[a] - 10) / 2) },
  ])) as Character['abilities'];

  const g = resolveFeatGrants([feat.slug], {
    edition: character.edition,
    level: character.level,
    walkSpeed: character.speed,
    featChoices: character.featChoices,
  });

  const pb = character.proficiencyBonus;
  const jack = jackOfAllTradesBonus(character);
  const skills = { ...character.skills };
  g.skills.forEach((skill: SkillName) => {
    if (skills[skill] && !skills[skill].proficient) {
      skills[skill] = { ...skills[skill], proficient: true, value: skills[skill].value + pb - jack };
    }
  });
  g.expertise.forEach((skill: SkillName) => {
    if (skills[skill]?.proficient && !character.expertiseSkills?.includes(skill)) {
      skills[skill] = { ...skills[skill], value: skills[skill].value + pb };
      character.expertiseSkills = [...(character.expertiseSkills ?? []), skill];
    }
  });
  character.skills = skills;

  character.proficiencies = {
    ...character.proficiencies,
    armor: unionInto(character.proficiencies?.armor, g.armor) ?? [],
    weapons: unionInto(character.proficiencies?.weapons, g.weapons) ?? [],
    tools: unionInto(character.proficiencies?.tools, g.tools) ?? [],
  };
  character.languages = unionInto(character.languages, g.languages);
  character.damageResistances = unionInto(character.damageResistances, g.resistances);
  character.damageImmunities = unionInto(character.damageImmunities, g.damageImmunities);
  character.conditionImmunities = unionInto(character.conditionImmunities, g.conditionImmunities);
  character.savingThrowProficiencies = unionInto(character.savingThrowProficiencies, g.savingThrows);

  if (Object.keys(g.senses).length) {
    const senses = { ...(character.senses ?? {}) };
    (Object.entries(g.senses) as Array<[keyof typeof senses, number]>).forEach(([sense, range]) => {
      senses[sense] = Math.max(senses[sense] ?? 0, range);
    });
    character.senses = senses;
  }
  character.speed += g.speedBonus;
  character.initiative += g.initiativeBonus + (g.initiativeProficiency ? pb : 0);
  // "When you gain this feat": HP for every level so far (later levels add it in applyLevelUp)
  character.maxHitPoints += g.hpPerLevel * character.level;
  character.hitPoints += g.hpPerLevel * character.level;
}

/**
 * Apply effects granted by a feat to the character
 */
function applyFeatEffects(character: Character, featSlug: string, featChoices?: Character['featChoices']): void {
  const feat = getFeatBySlug(featSlug, character.edition);

  if (!feat) return;
  // The effects below are keyed by the 2014 slug; 2024 versions share them
  featSlug = feat.slug.replace(/-2024$/, '');

  // Initialize feat effects object
  if (!character.featEffects) {
    character.featEffects = {};
  }

  applyFeatSpells(character, featSlug);
  applyFeatCombatEffects(character, featSlug, featChoices);
}

function applyFeatSpells(character: Character, featSlug: string): void {
  // Initialize featGrantedSpells array if it doesn't exist and feat grants spells
  if (!character.spellcasting) {
    // Initialize spellcasting for feats that grant spells to non-casters
    if (['drow-high-magic', 'fey-touched', 'shadow-touched', 'wood-elf-magic', 'metallic-dragon-adept', 'telekinetic', 'telepathic'].includes(featSlug)) {
      character.spellcasting = {
        ability: 'CHA' as const,
        spellSaveDC: 8 + character.proficiencyBonus + Math.floor((character.abilities.CHA.score - 10) / 2),
        spellAttackBonus: character.proficiencyBonus + Math.floor((character.abilities.CHA.score - 10) / 2),
        cantripsKnown: [],
        spellcastingType: 'known' as const,
        cantripChoicesByLevel: {},
        spellSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // No spell slots for feat-granted spells
        usedSpellSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        featGrantedSpells: []
      };
    } else {
      return;
    }
  }

  if (!character.spellcasting.featGrantedSpells) {
    character.spellcasting.featGrantedSpells = [];
  }

  // Process feats that grant spells
  switch (featSlug) {
    case 'drow-high-magic':
      // Detect Magic - at will
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'detect-magic',
        spellcastingAbility: 'CHA',
        rechargeType: 'at-will',
        featSlug: 'drow-high-magic'
      });

      // Levitate - 1 per long rest
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'levitate',
        spellcastingAbility: 'CHA',
        usesPerDay: 1,
        rechargeType: 'long-rest',
        featSlug: 'drow-high-magic'
      });

      // Dispel Magic - 1 per long rest
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'dispel-magic',
        spellcastingAbility: 'CHA',
        usesPerDay: 1,
        rechargeType: 'long-rest',
        featSlug: 'drow-high-magic'
      });
      break;

    case 'fey-touched':
      // Misty Step - 1 per long rest
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'misty-step',
        spellcastingAbility: 'CHA', // Uses the ability increased by this feat
        usesPerDay: 1,
        rechargeType: 'long-rest',
        featSlug: 'fey-touched'
      });

      // Grant one 1st-level divination/enchantment spell (1/LR) - default to Charm Person
      // In a full implementation, this would require player choice between divination/enchantment spells
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'charm-person', // Enchantment spell
        spellcastingAbility: 'CHA',
        usesPerDay: 1,
        rechargeType: 'long-rest',
        featSlug: 'fey-touched'
      });
      break;

    case 'shadow-touched':
      // Invisibility - 1 per short rest
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'invisibility',
        spellcastingAbility: 'CHA', // Uses the ability increased by this feat
        usesPerDay: 1,
        rechargeType: 'short-rest',
        featSlug: 'shadow-touched'
      });
      break;

    case 'wood-elf-magic':
      // Longstrider - 1 per long rest
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'longstrider',
        spellcastingAbility: 'WIS',
        usesPerDay: 1,
        rechargeType: 'long-rest',
        featSlug: 'wood-elf-magic'
      });

      // Pass Without Trace - 1 per long rest
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'pass-without-trace',
        spellcastingAbility: 'WIS',
        usesPerDay: 1,
        rechargeType: 'long-rest',
        featSlug: 'wood-elf-magic'
      });
      break;

    case 'metallic-dragon-adept':
      // Cure Wounds - 1 per long rest
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'cure-wounds',
        spellcastingAbility: 'CHA', // Uses the ability increased by this feat
        usesPerDay: 1,
        rechargeType: 'long-rest',
        featSlug: 'metallic-dragon-adept'
      });
      break;

    case 'artificer-initiate':
      // This feat grants player choice of cantrip and 1st-level spell
      // For now, we'll grant a default artificer cantrip and spell
      // In a full implementation, this would require additional UI for spell selection
      if (!character.spellcasting) {
        character.spellcasting = {
          ability: 'INT' as const,
          spellSaveDC: 8 + character.proficiencyBonus + Math.floor((character.abilities.INT.score - 10) / 2),
          spellAttackBonus: character.proficiencyBonus + Math.floor((character.abilities.INT.score - 10) / 2),
          cantripsKnown: [],
          spellcastingType: 'known' as const,
          cantripChoicesByLevel: {},
          spellSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          usedSpellSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          featGrantedSpells: []
        };
      }

      // Grant Mending cantrip (artificer staple)
      character.spellcasting.featGrantedSpells!.push({
        spellSlug: 'mending',
        spellcastingAbility: 'INT',
        rechargeType: 'at-will',
        featSlug: 'artificer-initiate'
      });

      // Grant one 1st-level artificer spell (1/LR) - default to Identify
      character.spellcasting.featGrantedSpells!.push({
        spellSlug: 'identify',
        spellcastingAbility: 'INT',
        usesPerDay: 1,
        rechargeType: 'long-rest',
        featSlug: 'artificer-initiate'
      });
      break;

    case 'spell-sniper':
      // This feat grants player choice of one attack cantrip
      // For now, we'll grant Fire Bolt as a default
      // In a full implementation, this would require additional UI for cantrip selection
      if (!character.spellcasting) {
        character.spellcasting = {
          ability: 'INT' as const,
          spellSaveDC: 8 + character.proficiencyBonus + Math.floor((character.abilities.INT.score - 10) / 2),
          spellAttackBonus: character.proficiencyBonus + Math.floor((character.abilities.INT.score - 10) / 2),
          cantripsKnown: [],
          spellcastingType: 'known' as const,
          cantripChoicesByLevel: {},
          spellSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          usedSpellSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          featGrantedSpells: []
        };
      }

      // Grant Fire Bolt cantrip (attack cantrip)
      character.spellcasting.featGrantedSpells!.push({
        spellSlug: 'fire-bolt',
        spellcastingAbility: 'INT',
        rechargeType: 'at-will',
        featSlug: 'spell-sniper'
      });

      // Apply spell sniper effects
      character.featEffects!.spellSniper = true;
      break;

    case 'telekinetic':
      // Mage Hand cantrip (enhanced)
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'mage-hand',
        spellcastingAbility: 'CHA', // Uses the ability increased by this feat
        rechargeType: 'at-will',
        featSlug: 'telekinetic'
      });
      break;

    case 'telepathic':
      // Detect Thoughts - 1 per long rest
      character.spellcasting.featGrantedSpells.push({
        spellSlug: 'detect-thoughts',
        spellcastingAbility: 'CHA', // Uses the ability increased by this feat
        usesPerDay: 1,
        rechargeType: 'long-rest',
        featSlug: 'telepathic'
      });
      break;

    // Add more feat spell processing logic here as needed

    // Add more feats as needed
    default:
      // No special effects for this feat
      break;
  }
}

function applyFeatCombatEffects(character: Character, featSlug: string, featChoices?: Character['featChoices']): void {
  // Handle non-spell feat effects (ability increases, proficiencies, speed, initiative and HP come
  // from the feat's grants, see applyFeatGrants)
  switch (featSlug) {
    // Combat Feats
    case 'lucky':
      character.featEffects!.luckPoints = {
        current: 3,
        max: 3
      };
      // Add luck points as a resource
      if (!character.resources) {
        character.resources = [];
      }
      character.resources.push({
        id: 'luck-points',
        name: 'Luck Points',
        description: 'Reroll d20s or force rerolls against you',
        maxUses: 3,
        rechargeType: 'long-rest'
      });
      break;

    case 'great-weapon-master':
      character.featEffects!.greatWeaponMaster = true;
      break;

    case 'polearm-master':
      character.featEffects!.polearmMaster = true;
      break;

    case 'crossbow-expert':
      character.featEffects!.crossbowExpert = true;
      break;

    case 'sharpshooter':
      // This is handled through attack bonuses in combat calculations
      break;

    case 'gunner':
      character.featEffects!.gunner = true;
      break;

    // Defensive Feats
    case 'alert':
      character.featEffects!.cantBeSurprised = true;
      character.featEffects!.noAdvantageFromUnseen = true;
      break;

    case 'resilient':
      // Proficiency in chosen saving throw - handled during feat selection
      break;

    case 'war-caster':
      character.featEffects!.warCaster = true;
      break;

    // Skill/Utility Feats
    case 'actor':
      character.featEffects!.mimicryAdvantage = true;
      break;

    case 'athlete':
      character.featEffects!.standUpFree = true;
      character.featEffects!.climbSpeedBonus = 10;
      character.featEffects!.swimSpeedBonus = 10;
      character.featEffects!.jumpDistanceBonus = 10;
      break;

    case 'inspiring-leader':
      character.featEffects!.inspiringLeader = true;
      break;

    case 'linguist':
      character.featEffects!.linguist = true;
      break;

    case 'prodigy':
      // Multiple proficiencies - handled during feat selection
      break;

    case 'skilled':
      // Multiple proficiencies - handled during feat selection
      break;

    case 'tavern-brawler':
      // Grapple bonuses and unarmed damage - handled in combat calculations
      break;

    // Magic-Related Feats (Non-Spell)
    case 'elemental-adept': {
      // Ignore resistance to chosen element
      if (!character.featEffects!.ignoredResistances) {
        character.featEffects!.ignoredResistances = [];
      }
      const choiceValue = featChoices?.[featSlug]?.damageType;
      const chosenDamageType = typeof choiceValue === 'string' ? choiceValue : 'fire'; // Default to fire if no choice made
      if (!character.featEffects!.ignoredResistances.includes(chosenDamageType)) {
        character.featEffects!.ignoredResistances.push(chosenDamageType);
      }
      break;
    }

    case 'spell-sniper':
      character.featEffects!.spellSniper = true;
      break;

    // Movement & Mobility Feats
    // Combat Feats
    case 'dual-wielder':
      // +1 AC when dual wielding - handled in AC calculations
      // Other effects handled in combat system
      break;

    case 'bountiful-luck':
      // Halfling luck sharing - can let allies reroll 1s
      character.featEffects!.bountifulLuck = true;
      break;

    case 'metamagic-adept':
      // Grants 2 sorcery points and metamagic options
      // This requires sorcerer spellcasting mechanics
      if (character.spellcasting) {
        // Add sorcery points resource if it doesn't exist
        if (!character.resources) {
          character.resources = [];
        }
        const existingSorceryPoints = character.resources.find(r => r.id === 'sorcery-points');
        if (existingSorceryPoints) {
          existingSorceryPoints.maxUses += 2;
          existingSorceryPoints.currentUses = (existingSorceryPoints.currentUses || 0) + 2;
        } else {
          character.resources.push({
            id: 'sorcery-points',
            name: 'Sorcery Points',
            description: 'Points for Metamagic options',
            maxUses: 2,
            rechargeType: 'long-rest'
          });
        }
      }
      break;

    case 'grappler':
      // Grapple advantages - handled in combat calculations
      break;

    case 'defensive-duelist':
      // Reaction parry - handled in combat system
      break;

    case 'sentinel':
      // Opportunity attack mechanics - handled in combat system
      break;

    // Armor Feats
    // Skill Feats
    case 'observant':
      // Passive Perception bonus - handled in skill calculations
      break;

    case 'keen-mind':
      // History/Arcana bonuses - handled in skill calculations
      break;

    case 'skill-expert':
      // Additional skill proficiency - handled during feat selection
      break;

    // Utility Feats
    case 'chef':
      // Cooking benefits - flavor feat
      break;

    case 'dungeon-delver':
      // Trap detection - handled in exploration
      break;

    case 'durable':
      // +1 to hit dice maximum
      character.hitDice.max += 1;
      character.hitDice.current += 1;
      break;

    case 'second-chance':
      // Can force creature to reroll attack once per short rest
      character.featEffects!.secondChance = true;
      // Add as a resource
      if (!character.resources) {
        character.resources = [];
      }
      character.resources.push({
        id: 'second-chance',
        name: 'Second Chance',
        description: 'Force creature to reroll attack',
        maxUses: 1,
        rechargeType: 'short-rest'
      });
      break;

    // Dragonborn Feats
    case 'dragon-fear':
      // Frightful presence - handled in combat
      break;

    case 'dragon-hide':
      // AC bonus - handled in AC calculations
      break;

    // Dwarf Feats
    case 'dwarf-fortitude':
      // Poison resistance - handled in saving throws
      break;

    // Elf Feats
    case 'elven-accuracy':
      // Dex skill advantages - handled in skill checks
      break;

    // Orc Feats
    case 'orcish-fury':
      // Rage damage bonus - handled in combat
      break;

    // Specialty Feats
    case 'crusher':
      // Force damage effects on critical hits
      character.featEffects!.crusher = true;
      break;

    case 'piercer':
      // Piercing damage effects on critical hits
      character.featEffects!.piercer = true;
      break;

    case 'slasher':
      // Slashing damage effects on critical hits
      character.featEffects!.slasher = true;
      break;

    case 'savage-attacker':
      // Reroll damage - handled in combat
      break;

    // Weapon Feats
    case 'weapon-master':
      // Weapon proficiencies - handled during feat selection
      break;

    case 'fighting-initiate':
      // Fighting style - handled during feat selection
      break;

    // Spell Feats
    case 'eldritch-adept':
      // Eldritch invocations - handled during feat selection
      break;

    case 'ritual-caster':
      // Ritual casting - handled in spellcasting
      break;

    // Tiefling Feats
    case 'infernal-constitution':
      // Fire resistance - handled in damage calculations
      break;

    // Dragon Feats
    case 'gift-of-the-chromatic-dragon':
      // Breath weapon - acid, cold, fire, lightning, or poison
      character.featEffects!.dragonBreathWeapon = {
        damageType: 'fire', // Default - would need player choice
        damageDice: '3d6',
        saveType: 'DEX',
        range: '15-foot cone'
      };
      break;

    case 'gift-of-the-gem-dragon':
      // Gem breath weapon - force, necrotic, psychic, radiant, or thunder
      character.featEffects!.dragonBreathWeapon = {
        damageType: 'force', // Default - would need player choice
        damageDice: '2d6',
        saveType: 'DEX',
        range: '10-foot cone'
      };
      break;

    case 'gift-of-the-metallic-dragon':
      // Healing breath - healing instead of damage
      character.featEffects!.dragonBreathWeapon = {
        damageType: 'healing', // Special case for healing
        damageDice: '2d6',
        saveType: 'none',
        range: '10-foot cone'
      };
      break;

    // Other Specialty Feats
    case 'fade-away':
      // Invisibility - handled in combat
      break;

    case 'fey-teleportation':
      // Misty step - already implemented as spell
      break;

    case 'flames-of-phlegethos':
      // Fire damage bonus - handled in combat
      break;

    case 'mounted-combatant':
      // Mounted combat bonuses - handled in combat
      break;

    case 'poisoner':
      // Poison weapon effects - handled in combat
      break;

    case 'skulker':
      // Stealth bonuses - handled in skill checks
      break;

    case 'squat-nimbleness':
      // Speed and size benefits - handled in character stats
      break;

    // Epic Boons (rare)
    case 'boon-of-combat-prowess':
      // Combat bonuses - handled in combat system
      break;

    // Default case
    default:
      // No special effects for this feat
      break;
  }
}

/**
 * Check if a character can level up
 */
export function canLevelUp(character: Character): boolean {
  return character.level < 20;
}

/**
 * Get all level-up choices for creating a high-level character
 * (e.g., creating a level 10 character requires 9 level-ups worth of choices)
 */
export function getHighLevelChoices(
  classSlug: string,
  edition: '2014' | '2024',
  targetLevel: number
): LevelUpData[] {
  const progression = getClassProgression(classSlug, edition);
  if (!progression) {
    return [];
  }

  const levelUpDataList: LevelUpData[] = [];

  for (let level = 2; level <= targetLevel; level++) {
    // Create a mock character at the previous level
    const mockCharacter = {
      level: level - 1,
      class: classSlug,
      edition,
      abilities: {
        CON: { score: 10, modifier: 0 }
      }
    } as Character;

    const levelUpData = calculateLevelUpData(mockCharacter);
    if (levelUpData) {
      levelUpDataList.push(levelUpData);
    }
  }

  return levelUpDataList;
}
