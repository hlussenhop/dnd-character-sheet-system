import type { Character, SkillName } from '../types/dnd';
import { jackOfAllTradesBonus } from './sheetStats';

/** How trained a character is in one skill. */
export type SkillTraining = 'none' | 'proficient' | 'expertise';

const MULTIPLE: Record<SkillTraining, number> = { none: 0, proficient: 1, expertise: 2 };

/** Expertise lives on the skill and, for older characters, in `expertiseSkills`. */
export function skillTraining(character: Character, skill: SkillName): SkillTraining {
  const entry = character.skills?.[skill];
  const expertise = entry?.expertise || character.expertiseSkills?.includes(skill);
  if (expertise) return 'expertise';
  if (entry?.proficient) return 'proficient';
  return 'none';
}

/** Empty, then proficient, then expertise, then empty again. */
export function cycleSkillTraining(training: SkillTraining): SkillTraining {
  if (training === 'none') return 'proficient';
  if (training === 'proficient') return 'expertise';
  return 'none';
}

/**
 * Set one skill's training and move its stored total by the proficiency change.
 * Other bonuses already in the total stay put.
 */
export function withSkillTraining(character: Character, skill: SkillName, training: SkillTraining): Character {
  const entry = character.skills?.[skill];
  if (!entry) return character;

  const current = skillTraining(character, skill);
  const jack = jackOfAllTradesBonus(character);
  const wasTrained = MULTIPLE[current] > 0;
  const willTrain = MULTIPLE[training] > 0;
  let delta = (MULTIPLE[training] - MULTIPLE[current]) * (character.proficiencyBonus ?? 0);
  if (!wasTrained && willTrain) delta -= jack;
  if (wasTrained && !willTrain) delta += jack;
  const expertiseSkills = (character.expertiseSkills ?? []).filter(name => name !== skill);
  if (training === 'expertise') expertiseSkills.push(skill);

  return {
    ...character,
    expertiseSkills,
    skills: {
      ...character.skills,
      [skill]: {
        ...entry,
        proficient: training !== 'none',
        expertise: training === 'expertise',
        value: entry.value + delta,
      },
    },
  };
}
