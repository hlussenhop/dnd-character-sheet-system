/**
 * Stored skill, initiative and spellcasting numbers are totals. When a level change or an
 * ability increase moves the proficiency bonus or a modifier, carry that change into them.
 */

import type { AbilityName, Character, SkillName } from '../types/dnd';
import { SKILL_TO_ABILITY } from '../services/dataService';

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
    const change = modifierChange(ability) + pbChange * proficiencyMultiple(before, skill);
    if (change !== 0) skills[skill] = { ...skills[skill], value: skills[skill].value + change };
  });

  const spellcasting = after.spellcasting
    ? {
        ...after.spellcasting,
        spellSaveDC: 8 + after.proficiencyBonus + modifierOf(after, after.spellcasting.ability),
        spellAttackBonus: after.proficiencyBonus + modifierOf(after, after.spellcasting.ability),
      }
    : after.spellcasting;

  return {
    ...after,
    skills,
    initiative: (after.initiative ?? 0) + modifierChange('DEX'),
    spellcasting,
  };
}
