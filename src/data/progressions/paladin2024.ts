/**
 * Paladin 2024 class progression.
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

export const paladin2024Progression: ClassProgression = {
  classSlug: 'paladin',
  className: 'Paladin',
  edition: '2024',
  hitDie: 'd10',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Lay on Hands', 'You have a healing pool equal to five times your paladin level.'),
    weaponMastery(1, 2),
    fightingStyle(2),
    auto(2, 'Spellcasting', 'Charisma is your spellcasting ability. You prepare paladin spells.'),
    subclassChoice(3, 'Paladin Subclass'),
    asi(4),
    auto(5, 'Extra Attack', 'You can attack twice when you take the Attack action.'),
    auto(5, 'Faithful Steed', 'You can cast Find Steed once per long rest without a spell slot.'),
    auto(6, 'Aura of Protection', 'You and allies within 10 feet add your Charisma modifier, minimum +1, to saving throws.'),
    asi(8),
    auto(10, 'Aura of Courage', 'You and allies in your aura cannot be frightened.'),
    auto(11, 'Radiant Strikes', 'Your weapon attacks deal extra radiant damage.'),
    asi(12),
    auto(14, 'Restoring Touch', 'You can spend 5 points from Lay on Hands to end one listed condition.'),
    asi(16),
    auto(18, 'Aura Expansion', 'Your aura reaches 30 feet.'),
    epicBoon,
  ],
};
