/**
 * Sorcerer 2024 class progression.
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

export const sorcerer2024Progression: ClassProgression = {
  classSlug: 'sorcerer',
  className: 'Sorcerer',
  edition: '2024',
  hitDie: 'd6',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Spellcasting', 'Charisma is your spellcasting ability. You learn sorcerer spells.'),
    auto(1, 'Innate Sorcery', 'You can enter a heightened casting state for a minute.'),
    auto(2, 'Font of Magic', 'You have sorcery points equal to your sorcerer level.'),
    subclassChoice(3, 'Sorcerous Origin'),
    asi(4),
    auto(5, 'Sorcerous Restoration', 'You regain sorcery points on a short rest.'),
    auto(7, 'Sorcery Incarnate', 'Innate Sorcery lasts longer, and you can enter it without spending sorcery points a limited number of times.'),
    asi(8),
    asi(12),
    asi(16),
    epicBoon,
    auto(20, 'Arcane Apotheosis', 'You can use two metamagic options on one spell.'),
  ],
};
