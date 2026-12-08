/**
 * Artificer 2024 Class Progression (Eberron: Forge of the Artificer, levels 1-20).
 * Subclass features arrive at 3, 5, 9, and 15 and are not repeated here.
 * Resource maxUses are placeholders; refreshArtificerResources replaces them.
 */

import { ClassProgression } from '../classProgression';

const asi = (level: number) => ({
  level,
  name: 'Ability Score Improvement',
  description: 'You gain the Ability Score Improvement feat or another feat of your choice for which you qualify.',
  automatic: false,
  choices: [
    {
      type: 'asi' as const,
      description: 'Increase one ability score by 2, or two ability scores by 1 each.',
      count: 2,
    },
  ],
});

export const artificer2024Progression: ClassProgression = {
  classSlug: 'artificer',
  className: 'Artificer',
  edition: '2024',
  hitDie: 'd8',
  asiLevels: [4, 8, 12, 16],
  subclassLevel: 3,
  features: [
    {
      level: 1,
      name: 'Spellcasting',
      description: 'You channel magical energy through objects. You know two Artificer cantrips, and you prepare a number of Artificer spells shown on the class table. Intelligence is your spellcasting ability. You can use thieves\' tools, tinker\'s tools, or artisan\'s tools you are proficient with as a spellcasting focus.',
      automatic: true,
    },
    {
      level: 1,
      name: "Tinker's Magic",
      description: 'You know the Mending cantrip. While holding tinker\'s tools, you can create a temporary item from the feature\'s list. You can do so a number of times equal to your Intelligence modifier (minimum of once), and you regain all expended uses when you finish a long rest.',
      automatic: true,
      resources: [
        {
          id: 'tinkers-magic',
          name: "Tinker's Magic",
          description: 'Create a temporary item with tinker\'s tools',
          maxUses: 1,
          rechargeType: 'long-rest',
        },
      ],
    },
    {
      level: 2,
      name: 'Replicate Magic Item',
      description: 'You learn magic item plans and can create temporary magic items from them at the end of a long rest. You learn four plans at this level. Each item uses a different plan, and you cannot have more items from this feature than the Magic Items column for your level.',
      automatic: true,
    },
    {
      level: 3,
      name: 'Artificer Subclass',
      description: 'You gain an Artificer subclass of your choice. You gain the subclass features of your Artificer level or lower.',
      automatic: false,
      choices: [
        {
          type: 'subclass',
          description: 'Choose an Artificer subclass.',
          count: 1,
        },
      ],
    },
    asi(4),
    {
      level: 6,
      name: 'Magic Item Tinker',
      description: 'Replicate Magic Item gains three options. Charge Magic Item: as a bonus action, expend a spell slot to recharge a replicated item that uses charges. Drain Magic Item: as a bonus action, once per long rest, vanish a replicated item to create a 1st-level slot (Common) or a 2nd-level slot (Uncommon or Rare). Transmute Magic Item: as a Magic action, once per long rest, turn a replicated item into a different plan you know.',
      automatic: true,
    },
    {
      level: 7,
      name: 'Flash of Genius',
      description: 'When you or a creature you can see within 30 feet fails an ability check or a saving throw, you can take a reaction to add your Intelligence modifier (minimum +1). You can do so a number of times equal to your Intelligence modifier (minimum of once), and you regain all expended uses when you finish a long rest.',
      automatic: true,
      resources: [
        {
          id: 'flash-of-genius',
          name: 'Flash of Genius',
          description: 'Add your Intelligence modifier after a failed check or save',
          maxUses: 1,
          rechargeType: 'long-rest',
        },
      ],
    },
    asi(8),
    {
      level: 10,
      name: 'Magic Item Adept',
      description: 'You can attune to up to four magic items at once.',
      automatic: true,
    },
    {
      level: 11,
      name: 'Spell-Storing Item',
      description: 'When you finish a long rest, you can store a level 1, 2, or 3 Artificer spell with a casting time of an action in a weapon or spellcasting focus. It can be used a number of times equal to twice your Intelligence modifier (minimum of twice).',
      automatic: true,
      resources: [
        {
          id: 'spell-storing-item',
          name: 'Spell-Storing Item',
          description: 'Produce the stored spell',
          maxUses: 2,
          rechargeType: 'long-rest',
        },
      ],
    },
    asi(12),
    {
      level: 14,
      name: 'Advanced Artifice',
      description: 'Magic Item Savant: you can attune to up to five magic items at once. Refreshed Genius: when you finish a short rest, you regain one expended use of Flash of Genius.',
      automatic: true,
    },
    asi(16),
    {
      level: 18,
      name: 'Magic Item Master',
      description: 'You can attune to up to six magic items at once.',
      automatic: true,
    },
    {
      level: 19,
      name: 'Epic Boon',
      description: 'You gain an Epic Boon feat or another feat of your choice for which you qualify. Boon of Energy Resistance is recommended.',
      automatic: false,
      choices: [
        {
          type: 'feat',
          description: 'Choose an Epic Boon feat or another feat you qualify for.',
          count: 1,
        },
      ],
    },
    {
      level: 20,
      name: 'Soul of Artifice',
      description: 'Cheat Death: if you drop to 0 hit points but are not killed outright, you can disintegrate any number of Uncommon or Rare items created by Replicate Magic Item. Your hit points instead become 20 times the number of items disintegrated. Magical Guidance: when you finish a short rest while attuned to at least one magic item, you regain all expended uses of Flash of Genius.',
      automatic: true,
    },
  ],
};
