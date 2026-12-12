/**
 * Numbers the sheet shows for saves, passive scores, Jack of All Trades, and spell math.
 * The formulas are the Player's Handbook ones: proficiency by level, 8 + proficiency + ability
 * for a spell save DC, and half proficiency (round down) on untrained skills for a bard of 2nd level or higher.
 */

import type { AbilityName, Character, SkillName } from '../types/dnd';
import { findSpeciesByName } from '../services/dataService';
import { classLevelOf, findClassData, primaryClassSlug } from './multiclass';
import { resolveFeatGrants } from './featGrantUtils';
import { resolveSpeciesGrants } from './speciesGrantUtils';

/** Half the proficiency bonus, rounded down, once a bard reaches 2nd level. Otherwise 0. */
export function jackOfAllTradesBonus(character: Character): number {
  if (classLevelOf(character, 'bard') < 2) return 0;
  return Math.floor((character.proficiencyBonus ?? 0) / 2);
}

/** Harengon Hare-Trigger and the 2024 Alert feat add the proficiency bonus to initiative. */
export function hasInitiativeProficiency(character: Character): boolean {
  const species = findSpeciesByName(character.species, character.edition);
  const fromSpecies = species
    ? resolveSpeciesGrants(species, {
        edition: character.edition,
        level: character.level,
        variantSlug: character.selectedSpeciesVariant,
        choices: character.speciesChoices,
        walkSpeed: character.speed,
      }).initiativeProficiency
    : false;
  const fromFeats = resolveFeatGrants(character.selectedFeats ?? [], {
    edition: character.edition,
    level: character.level,
    walkSpeed: character.speed ?? 30,
    featChoices: character.featChoices,
  }).initiativeProficiency;
  return fromSpecies || fromFeats;
}

/** Saving throw proficiency is the starting class, plus anything a feat or species added. */
export function isSaveProficient(character: Character, ability: AbilityName): boolean {
  const classData = findClassData(primaryClassSlug(character), character.edition);
  return (classData?.save_throws ?? []).includes(ability)
    || (character.savingThrowProficiencies ?? []).includes(ability);
}

/** Ability modifier, plus proficiency when trained, plus magic and class extras passed in. */
export function savingThrowModifier(character: Character, ability: AbilityName, extra = 0): number {
  const modifier = character.abilities?.[ability]?.modifier ?? 0;
  const proficiency = isSaveProficient(character, ability) ? (character.proficiencyBonus ?? 0) : 0;
  return modifier + proficiency + extra;
}

/** 8 + proficiency bonus + spellcasting ability modifier. */
export function spellSaveDC(proficiencyBonus: number, abilityModifier: number): number {
  return 8 + proficiencyBonus + abilityModifier;
}

/** Proficiency bonus + spellcasting ability modifier. */
export function spellAttackBonus(proficiencyBonus: number, abilityModifier: number): number {
  return proficiencyBonus + abilityModifier;
}

/**
 * 10 + the skill modifier. The 2014 Observant feat adds 5 to passive Perception and Investigation.
 * The 2024 feat is a skill choice and does not.
 */
export function passiveScore(character: Character, skill: Extract<SkillName, 'Perception' | 'Investigation'>): number {
  const base = 10 + (character.skills?.[skill]?.value ?? 0);
  const observant = (character.selectedFeats ?? []).includes('observant');
  return base + (observant ? 5 : 0);
}
