/**
 * Stored skill, initiative and spellcasting numbers are totals. When a level change or an
 * ability increase moves the proficiency bonus or a modifier, carry that change into them.
 */

import type { AbilityName, Character, SkillName } from '../types/dnd';
import { SKILL_TO_ABILITY } from '../services/dataService';
import { recalculateAC } from './equipmentUtils';
import { hasInitiativeProficiency, jackOfAllTradesBonus, spellAttackBonus, spellSaveDC } from './sheetStats';

const modifierOf = (character: Character, ability: AbilityName): number =>
  character.abilities?.[ability]?.modifier ?? 0;

/** Proficiency multiples in a skill total: 0, 1, or 2 with expertise. */
function proficiencyMultiple(character: Character, skill: SkillName): number {
  const entry = character.skills?.[skill];
  if (!entry?.proficient) return 0;
  return entry.expertise || character.expertiseSkills?.includes(skill) ? 2 : 1;
}

/**
 * `after` with skills, initiative and spell DC / attack brought in line with its proficiency
 * bonus and ability modifiers. Bonuses from other sources already in the totals stay. Skills
 * gained between `before` and `after` were added with `after`'s bonus and only take the
 * modifier change.
 */
export function refreshDerivedStats(before: Character, after: Character): Character {
  const pbChange = (after.proficiencyBonus ?? 0) - (before.proficiencyBonus ?? 0);
  const modifierChange = (ability: AbilityName) => modifierOf(after, ability) - modifierOf(before, ability);

  const skills = { ...after.skills };
  (Object.keys(skills) as SkillName[]).forEach(skill => {
    const ability = SKILL_TO_ABILITY[skill];
    if (!skills[skill] || !ability) return;
    const trainedBefore = proficiencyMultiple(before, skill);
    let change = modifierChange(ability);
    if (trainedBefore > 0) {
      change += pbChange * trainedBefore;
    } else if (proficiencyMultiple(after, skill) === 0) {
      change += jackOfAllTradesBonus(after) - jackOfAllTradesBonus(before);
    }
    if (change !== 0) skills[skill] = { ...skills[skill], value: skills[skill].value + change };
  });

  const abilityMod = after.spellcasting ? modifierOf(after, after.spellcasting.ability) : 0;
  const spellcasting = after.spellcasting
    ? {
        ...after.spellcasting,
        spellSaveDC: spellSaveDC(after.proficiencyBonus, abilityMod),
        spellAttackBonus: spellAttackBonus(after.proficiencyBonus, abilityMod),
      }
    : after.spellcasting;

  const proficientBefore = hasInitiativeProficiency(before);
  const proficientAfter = hasInitiativeProficiency(after);
  let initiative = (after.initiative ?? 0) + modifierChange('DEX');
  if (proficientBefore && proficientAfter) initiative += pbChange;
  const jackInitiative = (character: Character, proficient: boolean) =>
    character.edition === '2014' && !proficient ? jackOfAllTradesBonus(character) : 0;
  initiative += jackInitiative(after, proficientAfter) - jackInitiative(before, proficientBefore);

  const armorTouched = modifierChange('DEX') !== 0 || modifierChange('CON') !== 0 || modifierChange('WIS') !== 0;

  return {
    ...after,
    skills,
    initiative,
    armorClass: armorTouched ? recalculateAC(after) : after.armorClass,
    spellcasting,
  };
}
