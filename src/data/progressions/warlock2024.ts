/**
 * Warlock 2024 class progression.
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
const arcanum = (level: number, spellLevel: string) => ({
  level,
  name: 'Mystic Arcanum',
  description: `Choose 1 ${spellLevel} warlock spell`,
  automatic: false as const,
  choices: [{ type: 'mystic-arcanum' as const, description: `Choose 1 ${spellLevel} warlock spell`, count: 1 }],
});
const subclassChoice = (level: number, label: string) => ({
  level,
  name: label,
  description: `Choose a ${label}.`,
  automatic: false as const,
  choices: [{ type: 'subclass' as const, description: `Choose a ${label}.`, count: 1 }],
});

export const warlock2024Progression: ClassProgression = {
  classSlug: 'warlock',
  className: 'Warlock',
  edition: '2024',
  hitDie: 'd8',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Pact Magic', 'Charisma is your spellcasting ability. You prepare warlock spells equal to your Charisma modifier plus your warlock level, minimum 1, and your pact slots return on a short rest.'),
    auto(1, 'Eldritch Invocations', 'You learn an invocation. One of them can be a pact.'),
    auto(2, 'Magical Cunning', 'Once per long rest, you can regain pact slots with a minute of ritual.'),
    subclassChoice(3, 'Otherworldly Patron'),
    asi(4),
    asi(8),
    arcanum(11, '6th-level'),
    asi(12),
    arcanum(13, '7th-level'),
    arcanum(15, '8th-level'),
    asi(16),
    arcanum(17, '9th-level'),
    epicBoon,
    auto(20, 'Eldritch Master', 'You can regain all pact slots once per long rest.'),
  ],
};
