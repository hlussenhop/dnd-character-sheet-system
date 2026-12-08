/**
 * Barbarian 2024 class progression.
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

export const barbarian2024Progression: ClassProgression = {
  classSlug: 'barbarian',
  className: 'Barbarian',
  edition: '2024',
  hitDie: 'd12',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Rage', 'You can enter a rage as a bonus action. Uses equal your proficiency bonus and return on a long rest.'),
    weaponMastery(1, 2),
    auto(1, 'Unarmored Defense', 'While you are not wearing armor, your AC is 10 plus your Dexterity and Constitution modifiers.'),
    auto(2, 'Danger Sense', 'You have advantage on Dexterity saving throws you can see the source of, unless you are incapacitated.'),
    auto(2, 'Reckless Attack', 'You can attack with advantage on your turn, and attacks against you have advantage until your next turn.'),
    auto(3, 'Primal Knowledge', 'You gain one skill from the barbarian list, and while raging you can use Strength for some of those checks.'),
    subclassChoice(3, 'Primal Path'),
    asi(4),
    auto(5, 'Extra Attack', 'You can attack twice when you take the Attack action.'),
    auto(5, 'Fast Movement', 'Your speed increases by 10 feet while you are not wearing heavy armor.'),
    auto(7, 'Feral Instinct', 'You have advantage on initiative rolls.'),
    auto(7, 'Instinctive Pounce', 'When you enter a rage, you can move up to half your speed.'),
    asi(8),
    auto(9, 'Brutal Strike', 'Once on your turn when you use Reckless Attack, you can forgo advantage to add damage and apply a brutal strike effect.'),
    auto(11, 'Relentless Rage', 'If you drop to 0 hit points while raging, you can make a Constitution save to drop to 1 hit point instead.'),
    asi(12),
    auto(13, 'Improved Brutal Strike', 'Your brutal strike damage increases, and you can use two effects.'),
    auto(15, 'Persistent Rage', 'Your rage lasts 10 minutes and no longer ends early when you have not attacked or taken damage.'),
    asi(16),
    auto(18, 'Indomitable Might', 'When your Strength check is less than your Strength score, you can use that score instead.'),
    epicBoon,
    auto(20, 'Primal Champion', 'Your Strength and Constitution increase by 4, to a maximum of 25.'),
  ],
};
