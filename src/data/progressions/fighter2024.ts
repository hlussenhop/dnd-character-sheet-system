/**
 * Fighter 2024 class progression.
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

const tracked = (
  level: number,
  name: string,
  description: string,
  id: string,
  maxUses: number,
  rechargeType: 'short-rest' | 'long-rest',
) => ({
  level,
  name,
  description,
  automatic: true as const,
  resources: [{ id, name, description, maxUses, rechargeType }],
});

export const fighter2024Progression: ClassProgression = {
  classSlug: 'fighter',
  className: 'Fighter',
  edition: '2024',
  hitDie: 'd10',
  asiLevels: [4, 6, 8, 12, 14, 16],
  subclassLevel: 3,
  features: [
    fightingStyle(1),
    tracked(1, 'Second Wind', 'You regain hit points as a bonus action. Uses grow at levels 4 and 10.', 'second-wind', 2, 'short-rest'),
    weaponMastery(1, 3),
    tracked(2, 'Action Surge', 'You can take one additional action.', 'action-surge', 1, 'short-rest'),
    auto(2, 'Tactical Mind', 'When you fail an ability check, you can expend a Second Wind use to add 1d10 to the check.'),
    subclassChoice(3, 'Fighter Subclass'),
    asi(4),
    auto(5, 'Extra Attack', 'You can attack twice when you take the Attack action.'),
    auto(5, 'Tactical Shift', 'When you use Second Wind, you can move up to half your speed without provoking opportunity attacks.'),
    asi(6),
    asi(8),
    tracked(9, 'Indomitable', 'You can reroll a failed saving throw.', 'indomitable', 1, 'long-rest'),
    weaponMastery(10, 1),
    auto(10, 'Studied Attacks', 'If you miss a creature, you have advantage on your next attack against it before the end of your next turn.'),
    auto(11, 'Extra Attack (2)', 'You can attack three times when you take the Attack action.'),
    asi(12),
    tracked(13, 'Indomitable', 'You can reroll a failed saving throw.', 'indomitable', 2, 'long-rest'),
    asi(14),
    asi(16),
    tracked(17, 'Action Surge', 'You can take one additional action.', 'action-surge', 2, 'short-rest'),
    tracked(17, 'Indomitable', 'You can reroll a failed saving throw.', 'indomitable', 3, 'long-rest'),
    epicBoon,
    auto(20, 'Extra Attack (3)', 'You can attack four times when you take the Attack action.'),
  ],
};
