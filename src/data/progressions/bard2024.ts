/**
 * Bard 2024 class progression.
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

export const bard2024Progression: ClassProgression = {
  classSlug: 'bard',
  className: 'Bard',
  edition: '2024',
  hitDie: 'd8',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Spellcasting', 'Charisma is your spellcasting ability. You learn bard spells from the spells-known column.'),
    auto(1, 'Bardic Inspiration', 'You can grant an inspiration die a number of times equal to your Charisma modifier, minimum 1.'),
    expertise(2, 2),
    auto(2, 'Jack of All Trades', 'You add half your proficiency bonus to ability checks that do not already include it.'),
    subclassChoice(3, 'Bard College'),
    asi(4),
    auto(5, 'Font of Inspiration', 'Your inspiration die becomes a d8, and you regain expended uses on a short rest.'),
    auto(7, 'Countercharm', 'You and allies within 30 feet have advantage on saves against being charmed or frightened.'),
    asi(8),
    expertise(9, 2),
    auto(10, 'Magical Secrets', 'When you learn spells at this level, you can choose them from the Bard, Cleric, Druid, or Wizard lists.'),
    asi(12),
    auto(15, 'Superior Inspiration', 'Your inspiration die becomes a d12.'),
    asi(16),
    auto(18, 'Magical Secrets', 'When you learn spells at this level, you can choose them from any class list.'),
    epicBoon,
    auto(20, 'Words of Creation', 'Power Word Heal and Power Word Kill are always prepared for you, and you can cast each once per long rest without a slot.'),
  ],
};
