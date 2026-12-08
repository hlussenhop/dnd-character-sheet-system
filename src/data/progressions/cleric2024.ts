/**
 * Cleric 2024 class progression.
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

export const cleric2024Progression: ClassProgression = {
  classSlug: 'cleric',
  className: 'Cleric',
  edition: '2024',
  hitDie: 'd8',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Spellcasting', 'Wisdom is your spellcasting ability. You prepare cleric spells.'),
    auto(1, 'Divine Order', 'Your Protector or Thaumaturge choice is already stored on the character.'),
    auto(2, 'Channel Divinity', 'You can channel divinity a number of times equal to your Wisdom modifier, minimum once.'),
    subclassChoice(3, 'Divine Domain'),
    asi(4),
    auto(5, 'Sear Undead', 'When you use Turn Undead, each undead that fails the save takes radiant damage.'),
    auto(7, 'Blessed Strikes', 'You add extra radiant or necrotic damage when you hit with an attack or a cantrip.'),
    asi(8),
    auto(10, 'Divine Intervention', 'You can call for divine aid once per long rest.'),
    asi(12),
    auto(14, 'Improved Blessed Strikes', 'Your blessed strike damage increases.'),
    asi(16),
    epicBoon,
    auto(20, 'Greater Divine Intervention', 'Your divine intervention can duplicate a cleric spell of 5th level or lower without a slot.'),
  ],
};
