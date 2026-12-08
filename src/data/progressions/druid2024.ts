/**
 * Druid 2024 class progression.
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

export const druid2024Progression: ClassProgression = {
  classSlug: 'druid',
  className: 'Druid',
  edition: '2024',
  hitDie: 'd8',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Spellcasting', 'Wisdom is your spellcasting ability. You prepare druid spells.'),
    auto(1, 'Druidic', 'You know Druidic and can leave hidden messages.'),
    auto(1, 'Primal Order', 'Your Magician or Warden choice is already stored on the character.'),
    auto(2, 'Wild Shape', 'You can use Wild Shape twice. You regain one use on a short rest.'),
    subclassChoice(3, 'Druid Circle'),
    asi(4),
    auto(5, 'Wild Resurgence', 'You can expend a spell slot to regain one use of Wild Shape.'),
    auto(7, 'Elemental Fury', 'You choose a primal strike or a potent spellcasting benefit.'),
    asi(8),
    asi(12),
    auto(15, 'Improved Elemental Fury', 'Your elemental fury damage or range improves.'),
    asi(16),
    auto(18, 'Beast Spells', 'You can cast spells in Wild Shape.'),
    epicBoon,
    auto(20, 'Archdruid', 'You can Wild Shape at will, and nature answers when you expend Wild Shape uses.'),
  ],
};
