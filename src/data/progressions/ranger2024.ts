/**
 * Ranger 2024 class progression.
 */

import { ClassProgression } from '../classProgression';

const auto = (level: number, name: string, description: string) => ({
  level, name, description, automatic: true as const,
});
const asi = (level: number) => ({
  level,
  name: 'Ability Score Improvement',
  description: 'Increase one ability score by 2, or two ability scores by 1. You can choose a feat instead.',
  automatic: false as const,
  choices: [{ type: 'asi' as const, description: 'Increase ability scores or choose a feat.', count: 2 }],
});
const epicBoon = {
  level: 19,
  name: 'Epic Boon',
  description: 'You gain an Epic Boon feat.',
  automatic: false as const,
  choices: [{ type: 'feat' as const, description: 'Choose an Epic Boon feat.', count: 1 }],
};
const subclassChoice = (level: number, label: string) => ({
  level,
  name: label,
  description: `Choose a ${label}.`,
  automatic: false as const,
  choices: [{ type: 'subclass' as const, description: `Choose a ${label}.`, count: 1 }],
});
const expertise = (level: number, count: number) => ({
  level,
  name: 'Expertise',
  description: `Choose ${count} skill${count === 1 ? '' : 's'} to gain Expertise.`,
  automatic: false as const,
  choices: [{ type: 'skill-expertise' as const, description: `Choose ${count} skills for Expertise`, count }],
});
const weaponMastery = (level: number, count: number) => ({
  level,
  name: 'Weapon Mastery',
  description: `Choose ${count} weapon${count === 1 ? '' : 's'} to master. You can change one mastered weapon after a long rest.`,
  automatic: false as const,
  choices: [{ type: 'weapon-mastery' as const, description: `Choose ${count} mastered weapon${count === 1 ? '' : 's'}`, count }],
});
const fightingStyle = (level: number) => ({
  level,
  name: 'Fighting Style',
  description: 'Choose a fighting style.',
  automatic: false as const,
  choices: [{ type: 'fighting-style' as const, description: 'Choose a Fighting Style.', count: 1 }],
});

export const ranger2024Progression: ClassProgression = {
  classSlug: 'ranger',
  className: 'Ranger',
  edition: '2024',
  hitDie: 'd10',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Spellcasting', 'Wisdom is your spellcasting ability. You prepare a number of ranger spells equal to your Wisdom modifier plus half your ranger level, minimum 1.'),
    weaponMastery(1, 2),
    fightingStyle(2),
    expertise(2, 1),
    subclassChoice(3, 'Ranger Subclass'),
    asi(4),
    auto(5, 'Extra Attack', 'You can attack twice when you take the Attack action.'),
    auto(6, 'Roving', 'Your speed increases by 10 feet, and you gain a climb and swim speed.'),
    asi(8),
    expertise(9, 1),
    auto(10, 'Tireless', 'You can grant yourself temporary hit points, and you reduce exhaustion on a short rest.'),
    asi(12),
    auto(13, 'Relentless Hunter', "Damage does not break your concentration on Hunter's Mark."),
    auto(14, "Nature's Veil", 'You can take the Hide action as a bonus action.'),
    asi(16),
    auto(18, 'Precise Hunter', "You have advantage on attack rolls against the creature marked by your Hunter's Mark."),
    epicBoon,
    auto(20, 'Fount of Nature', 'You can cast some ranger spells without a slot a few times per long rest.'),
  ],
};
