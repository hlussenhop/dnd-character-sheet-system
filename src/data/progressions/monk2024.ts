/**
 * Monk 2024 class progression.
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

export const monk2024Progression: ClassProgression = {
  classSlug: 'monk',
  className: 'Monk',
  edition: '2024',
  hitDie: 'd8',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    auto(1, 'Martial Arts', 'You can use Dexterity for unarmed strikes and monk weapons, and you can make an unarmed strike as a bonus action.'),
    auto(1, 'Unarmored Defense', 'While you are not wearing armor or using a shield, your AC is 10 plus your Dexterity and Wisdom modifiers.'),
    auto(2, "Monk's Focus", 'You have focus points equal to your monk level.'),
    auto(2, 'Unarmored Movement', 'Your speed increases while you are not wearing armor or using a shield.'),
    auto(3, 'Deflect Attacks', 'You can reduce the damage of an attack that hits you and, if you reduce it to 0, redirect it.'),
    subclassChoice(3, 'Monk Subclass'),
    auto(4, 'Slow Fall', 'You can reduce falling damage by an amount equal to five times your monk level.'),
    asi(4),
    auto(5, 'Extra Attack', 'You can attack twice when you take the Attack action.'),
    auto(5, 'Stunning Strike', 'When you hit with a monk weapon or unarmed strike, you can spend a focus point to force a Constitution save or the target is stunned.'),
    auto(6, 'Empowered Strikes', 'Your unarmed strikes count as magical.'),
    auto(7, 'Evasion', 'You take no damage on a successful Dexterity save and half on a failed one.'),
    asi(8),
    auto(9, 'Acrobatic Movement', 'You can move along vertical surfaces and across liquids on your turn without falling.'),
    auto(10, 'Heightened Focus', 'Some focus abilities improve.'),
    auto(10, 'Self-Restoration', 'You can end one of the charmed, frightened, or poisoned conditions on yourself at the end of your turn.'),
    asi(12),
    auto(13, 'Deflect Energy', 'Deflect Attacks also works against some ranged damaging effects.'),
    auto(14, 'Disciplined Survivor', 'You gain proficiency in all saving throws, and you can reroll a failed save by spending a focus point.'),
    auto(15, 'Perfect Focus', 'When you roll initiative and have fewer than 4 focus points, you regain focus points up to 4.'),
    asi(16),
    auto(18, 'Superior Defense', 'You can spend focus points at the start of your turn to gain resistance.'),
    epicBoon,
    auto(20, 'Body and Mind', 'Your Dexterity and Wisdom increase by 4, to a maximum of 25.'),
  ],
};
