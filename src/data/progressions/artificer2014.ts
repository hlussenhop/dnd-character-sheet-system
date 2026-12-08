/**
 * Artificer 2014 Class Progression (Tasha's Cauldron of Everything, levels 1-20).
 */

import { ClassProgression } from '../classProgression';

export const artificer2014Progression: ClassProgression = {
  classSlug: 'artificer',
  className: 'Artificer',
  edition: '2014',
  hitDie: 'd8',
  asiLevels: [4, 8, 12, 16, 19],
  subclassLevel: 3,
  features: [
    // LEVEL 1
    {
      level: 1,
      name: 'Magical Tinkering',
      description: 'At 1st level, you learn how to invest a spark of magic into mundane objects. To use this ability, you must have thieves\' tools or artisan\'s tools in hand. You can take a short rest to magically tinker with one Tiny nonmagical object that isn\'t being worn or carried by anyone else. The object retains the magical effect until you use this feature again or you die.',
      automatic: true
    },
    {
      level: 1,
      name: 'Spellcasting',
      description: 'You have studied the workings of magic and how to cast spells, channeling the magic through objects. To observers, you don\'t appear to be casting spells in a conventional way; you appear to produce wonders from mundane items and outlandish inventions. See chapter 10 for the general rules of spellcasting and chapter 11 for the artificer spell list.',
      automatic: true
    },

    // LEVEL 2
    {
      level: 2,
      name: 'Infuse Item',
      description: 'At 2nd level, you gain the ability to imbue mundane items with certain magical infusions. The number of items you can infuse at once is the Infused Items column for your level.',
      automatic: true
    },

    // LEVEL 3
    {
      level: 3,
      name: 'Artificer Specialist',
      description: 'At 3rd level, you choose the type of artificer you are. Choose one of the following options.',
      automatic: false,
      choices: [
        {
          type: 'subclass',
          description: 'Choose an Artificer Specialist: Alchemist, Armorer, Artillerist, or Battle Smith.',
          count: 1
        }
      ]
    },
    {
      level: 3,
      name: 'The Right Tool for the Job',
      description: 'With thieves\' tools or artisan\'s tools in hand, you can magically create one set of artisan\'s tools in an unoccupied space within 5 feet of you. This creation requires 1 hour of uninterrupted work, which can coincide with a short or long rest. The tools are nonmagical and vanish when you use this feature again.',
      automatic: true
    },

    // LEVEL 4 - ASI
    {
      level: 4,
      name: 'Ability Score Improvement',
      description: 'When you reach 4th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can\'t increase an ability score above 20 using this feature.',
      automatic: false,
      choices: [
        {
          type: 'asi',
          description: 'Increase one ability score by 2, or two ability scores by 1 each.',
          count: 2
        }
      ]
    },

    // LEVEL 6
    {
      level: 6,
      name: 'Tool Expertise',
      description: 'Starting at 6th level, your proficiency bonus is doubled for any ability check you make that uses your proficiency with a tool.',
      automatic: true
    },

    // LEVEL 7
    {
      level: 7,
      name: 'Flash of Genius',
      description: 'Starting at 7th level, you gain the ability to come up with solutions under pressure. When you or another creature you can see within 30 feet of you makes an ability check or a saving throw, you can use your reaction to add your Intelligence modifier to the roll. You can use this feature a number of times equal to your Intelligence modifier (minimum of once), and you regain all expended uses when you finish a long rest.',
      automatic: true,
      resources: [
        {
          id: 'flash-of-genius',
          name: 'Flash of Genius',
          description: 'Add your Intelligence modifier to an ability check or saving throw',
          maxUses: 1, // Replaced at apply time by the Intelligence modifier
          rechargeType: 'long-rest'
        }
      ]
    },

    // LEVEL 8 - ASI
    {
      level: 8,
      name: 'Ability Score Improvement',
      description: 'When you reach 8th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can\'t increase an ability score above 20 using this feature.',
      automatic: false,
      choices: [
        {
          type: 'asi',
          description: 'Increase one ability score by 2, or two ability scores by 1 each.',
          count: 2
        }
      ]
    },

    // LEVEL 10
    {
      level: 10,
      name: 'Magic Item Adept',
      description: 'When you reach 10th level, you achieve a profound understanding of how to use and make magic items: You can attune to up to four magic items at once. If you craft a magic item with a rarity of common or uncommon, it takes you a quarter of the normal time, and it costs you half as much of the usual gold.',
      automatic: true
    },

    // LEVEL 11
    {
      level: 11,
      name: 'Spell-Storing Item',
      description: 'At 11th level, you can store a 1st- or 2nd-level artificer spell in a simple or martial weapon or a spellcasting focus. The spell can be produced a number of times equal to twice your Intelligence modifier (minimum of twice).',
      automatic: true,
      resources: [
        {
          id: 'spell-storing-item',
          name: 'Spell-Storing Item',
          description: 'Produce the stored spell',
          maxUses: 1,
          rechargeType: 'long-rest'
        }
      ]
    },

    // LEVEL 12 - ASI
    {
      level: 12,
      name: 'Ability Score Improvement',
      description: 'When you reach 12th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can\'t increase an ability score above 20 using this feature.',
      automatic: false,
      choices: [
        {
          type: 'asi',
          description: 'Increase one ability score by 2, or two ability scores by 1 each.',
          count: 2
        }
      ]
    },

    // LEVEL 14
    {
      level: 14,
      name: 'Magic Item Savant',
      description: 'At 14th level, your skill with magic items deepens more: You can attune to up to five magic items at once. You ignore all class, race, spell, and level requirements on attuning to or using a magic item.',
      automatic: true
    },

    // LEVEL 16 - ASI
    {
      level: 16,
      name: 'Ability Score Improvement',
      description: 'When you reach 16th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can\'t increase an ability score above 20 using this feature.',
      automatic: false,
      choices: [
        {
          type: 'asi',
          description: 'Increase one ability score by 2, or two ability scores by 1 each.',
          count: 2
        }
      ]
    },

    // LEVEL 18
    {
      level: 18,
      name: 'Magic Item Master',
      description: 'At 18th level, you can attune to up to six magic items at once.',
      automatic: true
    },

    // LEVEL 19 - ASI
    {
      level: 19,
      name: 'Ability Score Improvement',
      description: 'When you reach 19th level, you can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can\'t increase an ability score above 20 using this feature.',
      automatic: false,
      choices: [
        {
          type: 'asi',
          description: 'Increase one ability score by 2, or two ability scores by 1 each.',
          count: 2
        }
      ]
    },

    // LEVEL 20
    {
      level: 20,
      name: 'Soul of Artifice',
      description: 'At 20th level, you gain a +1 bonus to all saving throws per magic item you are currently attuned to. If you are reduced to 0 hit points but not killed outright, you can use your reaction to end one of your artificer infusions, causing you to drop to 1 hit point instead of 0. You can do so once per long rest.',
      automatic: true,
      resources: [
        {
          id: 'soul-of-artifice',
          name: 'Soul of Artifice',
          description: 'End one infusion to drop to 1 hit point instead of 0',
          maxUses: 1,
          rechargeType: 'long-rest'
        }
      ]
    }
  ]
};