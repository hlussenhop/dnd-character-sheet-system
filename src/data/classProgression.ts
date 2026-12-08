/**
 * Class Progression System - Type Definitions
 *
 * This module defines the data structures for tracking class-specific level progression,
 * features, choices, and resource management for the guided level-up wizard.
 */

/**
 * Types of choices a player must make when leveling up
 */
export type FeatureChoiceType =
  | 'asi'              // Ability Score Increase
  | 'feat'             // Feat selection
  | 'subclass'         // Subclass selection
  | 'spells'           // Learn new spells
  | 'fighting-style'   // Choose a fighting style
  | 'metamagic'        // Sorcerer Metamagic options
  | 'invocation'       // Warlock Eldritch Invocation
  | 'pact-boon'        // Warlock Pact Boon
  | 'wild-shape'       // Druid Wild Shape options
  | 'favored-enemy'    // Ranger favored enemy choice
  | 'natural-explorer' // Ranger natural explorer choice
  | 'skill-expertise'  // Wizard Scholar skill expertise
  | 'weapon-mastery'   // 2024 mastered weapons
  | 'spell-mastery'    // Wizard Spell Mastery choices
  | 'signature-spells' // Wizard Signature Spells choices
  | 'mystic-arcanum';  // Warlock Mystic Arcanum spell

/**
 * Represents a choice the player must make at a specific level
 */
export interface FeatureChoice {
  type: FeatureChoiceType;
  description: string;
  count?: number; // Number of selections (e.g., 2 for ASI points, 1 for feat)
}

/**
 * Frequency at which a resource recharges
 */
export type ResourceRechargeType = 'short-rest' | 'long-rest' | 'daily' | 'none';

/**
 * Trackable resource that scales with level (e.g., Second Wind uses, Rage uses)
 */
export interface ResourceTracker {
  id: string;                      // Unique identifier (e.g., 'second-wind')
  name: string;                    // Display name (e.g., 'Second Wind')
  description: string;             // What the resource does
  maxUses: number;                 // Maximum uses per recharge
  rechargeType: ResourceRechargeType; // When it recharges
  currentUses?: number;            // Current uses remaining (runtime tracking)
}

/**
 * A feature gained at a specific class level
 */
const SHEET_CHOICE_TYPES = new Set<FeatureChoiceType>([
  'weapon-mastery',
  'skill-expertise',
  'spell-mastery',
  'signature-spells',
  'mystic-arcanum',
]);

export function showsOnFeatureSheet(feature: ClassLevelFeature): boolean {
  if (feature.automatic) return true;
  return (feature.choices ?? []).some(choice => SHEET_CHOICE_TYPES.has(choice.type));
}

/** Feature names to show on the sheet, suffixing a later copy of the same name with its level. */
export function recordedClassFeatureNames(features: ClassLevelFeature[], maxLevel: number): string[] {
  const names: string[] = [];
  features.forEach(feature => {
    if (feature.level > maxLevel || !showsOnFeatureSheet(feature)) return;
    const name = names.includes(feature.name) ? `${feature.name} (${feature.level})` : feature.name;
    if (!names.includes(name)) names.push(name);
  });
  return names;
}

export interface ClassLevelFeature {
  level: number;                   // Level at which this feature is gained
  name: string;                    // Feature name (e.g., 'Extra Attack')
  description: string;             // Feature description
  automatic: boolean;              // If true, applied automatically; if false, requires choice
  choices?: FeatureChoice[];       // Player choices required at this level
  resources?: ResourceTracker[];   // Resources gained or modified at this level
}

/**
 * Complete class progression data for levels 1-20
 */
export interface ClassProgression {
  classSlug: string;               // Class identifier (e.g., 'fighter')
  className: string;               // Display name (e.g., 'Fighter')
  edition: '2014' | '2024';        // Rules edition
  hitDie: string;                  // Hit die (e.g., 'd10')
  asiLevels: number[];             // Levels at which ASI/Feat is granted
  subclassLevel: number;           // Level at which subclass is chosen
  features: ClassLevelFeature[];   // All features by level
}

/**
 * Record of a completed level-up, stored in character history
 */
export interface LevelUpRecord {
  level: number;                   // Level reached
  classSlug?: string;              // Class that gained the level
  classLevel?: number;             // Level reached in that class
  newClass?: boolean;              // True when this level added the class
  timestamp: string;               // ISO timestamp of level-up
  hpRolled?: number;               // HP roll (if rolled, otherwise average)
  hpGained: number;                // Total HP gained (roll + CON modifier)
  asiChoices?: {                   // If ASI was chosen
    ability: string;               // Ability increased (e.g., 'STR')
    increase: number;              // Amount increased (usually +1)
  }[];
  featChosen?: string;             // Feat slug if feat was chosen instead of ASI
  subclassChosen?: string;         // Subclass slug if chosen at this level
  subclassFeatureChoices?: Record<string, string>; // Options picked for subclass feature menus at this level
  spellsLearned?: string[];        // Spell slugs learned at this level
  fightingStyleChosen?: string;    // Fighting style slug if chosen
  optionalFeaturesChosen?: string[]; // Invocations, maneuvers, and other optional features picked
  invocationChosen?: string;       // Eldritch Invocation if chosen
  featuresGained: string[];        // Names of automatic features gained
}

/**
 * Data calculated for a pending level-up
 */
export interface LevelUpData {
  fromLevel: number;               // Current level
  toLevel: number;                 // New level
  classSlug?: string;              // Class gaining the level
  className?: string;              // Display name of that class
  fromClassLevel?: number;         // Levels in that class before (0 for a new class)
  toClassLevel?: number;           // Levels in that class after
  isNewClass?: boolean;            // True when multiclassing into this class
  newProficiencyBonus: number;     // New proficiency bonus (if changed)
  hitDie: string;                  // Class hit die
  conModifier: number;             // CON modifier for HP calculation
  averageHpGain: number;           // Average HP increase (rounded up)
  newSpellSlots?: Record<string, number>; // New spell slots (for casters)
  newCantripsKnown?: number;       // New cantrips known (for casters)
  newSpellsKnown?: number;         // New spells known/prepared (for casters)
  features: ClassLevelFeature[];   // Features gained at this level
  requiresChoices: boolean;        // If true, wizard must be shown
  choices: FeatureChoice[];        // All choices to be made
  optionalFeaturePicks?: boolean;  // Invocations, maneuvers, metamagic, and the other catalog options
}

/**
 * Helper to check if a level grants an ASI/Feat choice
 */
export function grantsASI(level: number, classSlug: string, edition: '2014' | '2024' = '2024'): boolean {
  // Fighter gets an extra increase at 6 and 14 in both editions.
  if (classSlug === 'fighter') {
    return [4, 6, 8, 12, 14, 16, 19].includes(level);
  }

  if (edition === '2014' && classSlug === 'rogue') {
    return [4, 8, 10, 12, 16, 19].includes(level);
  }

  return [4, 8, 12, 16, 19].includes(level);
}

/**
 * Helper to get all ASI levels for a class
 */
export function getASILevels(classSlug: string, edition: '2014' | '2024' = '2024'): number[] {
  if (classSlug === 'fighter') {
    return [4, 6, 8, 12, 14, 16, 19];
  }

  if (edition === '2014' && classSlug === 'rogue') {
    return [4, 8, 10, 12, 16, 19];
  }

  return [4, 8, 12, 16, 19];
}
