/**
 * Rogue 2024 class progression.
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

export const rogue2024Progression: ClassProgression = {
  classSlug: 'rogue',
  className: 'Rogue',
  edition: '2024',
  hitDie: 'd8',
  asiLevels: [4, 8, 10, 12, 16],
  subclassLevel: 3,
  features: [
    expertise(1, 2),
    auto(1, 'Sneak Attack', 'Once on your turn you can deal extra damage when you have advantage or an ally is next to the target.'),
    auto(1, "Thieves' Cant", 'You know the secret thief code of signs and hidden wording.'),
    auto(2, 'Cunning Action', 'You can Dash, Disengage, or Hide as a bonus action.'),
    subclassChoice(3, 'Roguish Archetype'),
    asi(4),
    auto(5, 'Cunning Strike', 'You can give up sneak attack dice to add an effect such as poison or a trip.'),
    auto(5, 'Uncanny Dodge', 'You can use your reaction to halve the damage of an attack you can see.'),
    expertise(6, 2),
    auto(7, 'Evasion', 'You take no damage on a successful Dexterity save and half on a failed one.'),
    auto(7, 'Reliable Talent', 'When you make an ability check that adds your proficiency bonus, you can treat a d20 roll of 9 or lower as a 10.'),
    asi(8),
    asi(10),
    auto(11, 'Improved Cunning Strike', 'You can apply two cunning strike effects at once.'),
    asi(12),
    auto(14, 'Devious Strikes', 'You gain more cunning strike options.'),
    auto(15, 'Slippery Mind', 'You gain proficiency in Wisdom and Charisma saving throws.'),
    asi(16),
    auto(18, 'Elusive', 'No attack roll has advantage against you while you are not incapacitated.'),
    epicBoon,
    auto(20, 'Stroke of Luck', 'If you miss or fail an ability check, you can turn it into a success once per short rest.'),
  ],
};
