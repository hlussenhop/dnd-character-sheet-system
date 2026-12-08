/**
 * Wizard 2024 class progression.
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

export const wizard2024Progression: ClassProgression = {
  classSlug: 'wizard',
  className: 'Wizard',
  edition: '2024',
  hitDie: 'd6',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Spellcasting', 'Intelligence is your spellcasting ability. Your spellbook gains two wizard spells at each wizard level after 1st.'),
    auto(1, 'Ritual Adept', 'You can cast a ritual from your spellbook without preparing it.'),
    auto(1, 'Arcane Recovery', 'Once per day on a short rest, you can recover spell slots with a combined level up to half your wizard level, rounded up.'),
    {
      level: 2,
      name: 'Scholar',
      description: 'Choose 1 skill you are proficient in from Arcana, History, Investigation, Medicine, Nature, or Religion to gain Expertise.',
      automatic: false,
      choices: [{ type: 'skill-expertise' as const, description: 'Choose 1 skill for Expertise', count: 1 }],
    },
    subclassChoice(3, 'Wizard Subclass'),
    asi(4),
    auto(5, 'Memorize Spell', 'When you finish a short rest, you can replace one prepared spell with another spell from your book.'),
    asi(8),
    asi(12),
    asi(16),
    {
      level: 18,
      name: 'Spell Mastery',
      description: 'Choose 1 level 1 and 1 level 2 spell from your spellbook.',
      automatic: false,
      choices: [{ type: 'spell-mastery' as const, description: 'Choose 1 level 1 and 1 level 2 spell from your spellbook', count: 2 }],
    },
    epicBoon,
    {
      level: 20,
      name: 'Signature Spells',
      description: 'Choose 2 level 3 spells from your spellbook.',
      automatic: false,
      choices: [{ type: 'signature-spells' as const, description: 'Choose 2 level 3 spells from your spellbook', count: 2 }],
    },
  ],
};
