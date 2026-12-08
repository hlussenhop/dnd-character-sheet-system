import { describe, it, expect } from 'vitest'
import type { Character, CharacterCreationData } from '../types/dnd'
import { BACKGROUNDS, loadClasses } from '../services/dataService'
import { calculateCharacterStats } from './characterCreationUtils'
import { applyLevelUp, calculateLevelUpData, getClassProgression } from './levelUpUtils'
import { creationArtisanToolsMissing, artificerPreparedLimit, artificerResourceMax, elixirCount, infusedItemCap, subclassProficiencyGrant } from './artificer'
import { attunementSlotCount } from './magicItemInventory'
import { weaponAbilityModifier } from './weaponAttack'
import { preparedSpellLimit } from './multiclass'

const create = (level: number, edition: '2014' | '2024', extra: Partial<CharacterCreationData> = {}) =>
  calculateCharacterStats({
    name: 'Test',
    level,
    edition,
    classSlug: 'artificer',
    speciesSlug: 'human',
    abilities: { STR: 10, DEX: 14, CON: 14, INT: 16, WIS: 10, CHA: 10 },
    abilityScoreMethod: 'custom',
    background: (BACKGROUNDS.find(b => b.edition === edition) ?? BACKGROUNDS[0]).slug,
    alignment: 'Neutral Good',
    selectedSkills: [],
    selectedMusicalInstruments: [],
    equipmentChoices: [],
    hpCalculationMethod: 'max',
    spellSelection: { selectedCantrips: [], preparedSpells: [], knownSpells: [], spellbook: [] },
    artisanTools: ["Smith's Tools"],
    ...extra,
  } as unknown as CharacterCreationData)

const namesAt = (edition: '2014' | '2024', level: number) =>
  getClassProgression('artificer', edition)?.features.filter(feature => feature.level === level).map(feature => feature.name) ?? []

describe('artificer progressions', () => {
  it('uses the 2024 Eberron features and the 2014 Tasha features', () => {
    expect(namesAt('2024', 6)).toEqual(['Magic Item Tinker'])
    expect(namesAt('2024', 13)).toEqual([])
    expect(namesAt('2024', 17)).toEqual([])
    expect(namesAt('2024', 19)).toEqual(['Epic Boon'])
    expect(getClassProgression('artificer', '2024')?.features.find(feature => feature.level === 19)?.choices?.[0].type).toBe('feat')
    expect(namesAt('2014', 6)).toEqual(['Tool Expertise'])
    expect(namesAt('2014', 19)?.[0]).toBe('Ability Score Improvement')
  })

  it('lists class features when the character is created', () => {
    const character = create(1, '2014')
    expect(character.featuresAndTraits.classFeatures).toContain('Magical Tinkering')
    expect(create(1, '2024').featuresAndTraits.classFeatures).toContain("Tinker's Magic")
  })
})

describe('artificer prepared spells', () => {
  it('uses half level in 2014 and the fixed column in 2024', () => {
    expect(artificerPreparedLimit('2014', 5, 3)).toBe(5)
    expect(preparedSpellLimit('artificer', 5, 3, '2014')).toBe(5)
    expect(artificerPreparedLimit('2024', 1, 5)).toBe(2)
    expect(preparedSpellLimit('artificer', 5, 5, '2024')).toBe(6)
  })

  it('does not count subclass spells against the prepared list', () => {
    const character = create(5, '2014', { subclassSlug: 'alchemist' })
    expect(character.spellcasting?.alwaysPrepared).toEqual(expect.arrayContaining(['healing-word-2014', 'flaming-sphere-2014']))
    expect(character.spellcasting?.preparedSpells ?? []).not.toEqual(expect.arrayContaining(['flaming-sphere-2014']))
  })

  it('adds level 5 subclass spells on level-up without a spell pick', () => {
    const character = create(4, '2014', { subclassSlug: 'alchemist' })
    const data = calculateLevelUpData(character)!
    expect(data.choices.filter(choice => choice.type === 'spells')).toEqual([])
    const leveled = applyLevelUp(character, data, { hpGained: 5 })
    expect(leveled.spellcasting?.alwaysPrepared).toEqual(expect.arrayContaining(['flaming-sphere-2014', 'acid-arrow-2014']))
  })
})

describe('artificer sheet rules', () => {
  it('counts attunement slots from artificer class level', () => {
    const fighterArtificer = {
      class: 'Fighter',
      classSlug: 'fighter',
      level: 13,
      classes: [
        { class: 'Fighter', classSlug: 'fighter', level: 3 },
        { class: 'Artificer', classSlug: 'artificer', level: 10 },
      ],
    } as Character
    const artificerFighter = {
      class: 'Artificer',
      classSlug: 'artificer',
      level: 10,
      classes: [
        { class: 'Artificer', classSlug: 'artificer', level: 9 },
        { class: 'Fighter', classSlug: 'fighter', level: 1 },
      ],
    } as Character
    expect(attunementSlotCount(fighterArtificer)).toBe(4)
    expect(attunementSlotCount(artificerFighter)).toBe(3)
  })

  it('lets a Battle Smith attack with Intelligence using a magic weapon', () => {
    const character = {
      subclass: 'battle-smith',
      abilities: {
        STR: { score: 12, modifier: 1 },
        DEX: { score: 14, modifier: 2 },
        INT: { score: 18, modifier: 4 },
      },
      inventory: [{ equipmentSlug: 'longsword', quantity: 1, equipped: true, replicated: true }],
    } as Character
    const mundane = {
      ...character,
      inventory: [{ equipmentSlug: 'longsword', quantity: 1, equipped: true }],
    } as Character
    const weapon = { name: 'Longsword', slug: 'longsword', properties: [], weapon_range: 'Melee' as const }
    expect(weaponAbilityModifier(character, weapon)).toBe(4)
    expect(weaponAbilityModifier(mundane, weapon)).toBe(1)
  })
})

describe('artificer skills and tools', () => {
  it('does not offer Survival and requires an artisan tool', () => {
    for (const edition of ['2014', '2024'] as const) {
      const skills = loadClasses(edition).find(cls => cls.slug === 'artificer')?.skill_proficiencies ?? []
      expect(skills.join(' ')).not.toMatch(/Survival/)
      expect(skills.join(' ')).toMatch(/Sleight of Hand/)
    }
    expect(creationArtisanToolsMissing({ classSlug: 'artificer', edition: '2014', level: 1, artisanTools: [] })).toBe(1)
    expect(creationArtisanToolsMissing({ classSlug: 'artificer', edition: '2014', level: 1, artisanTools: ["Smith's Tools"] })).toBe(0)
    expect(creationArtisanToolsMissing({ classSlug: 'artificer', edition: '2014', level: 3, artisanTools: [] })).toBe(1)
  })
})

describe('artificer audit corrections', () => {
  const withIntelligence = (edition: '2014' | '2024') => ({
    edition,
    abilities: { INT: { score: 16, modifier: 3 } },
  }) as Character

  it('stores a spell twice per Intelligence modifier in both editions', () => {
    expect(artificerResourceMax('spell-storing-item', withIntelligence('2014'))).toBe(6)
    expect(artificerResourceMax('spell-storing-item', withIntelligence('2024'))).toBe(6)
  })

  it('counts elixirs from the edition table', () => {
    expect(elixirCount('2014', 3)).toBe(1)
    expect(elixirCount('2014', 6)).toBe(2)
    expect(elixirCount('2014', 15)).toBe(3)
    expect(elixirCount('2024', 3)).toBe(2)
    expect(elixirCount('2024', 5)).toBe(3)
    expect(elixirCount('2024', 9)).toBe(4)
    expect(elixirCount('2024', 15)).toBe(5)
  })

  it('grants Mending to a 2024 artificer without spending a cantrip pick', () => {
    const character = create(1, '2024')
    expect(character.spellcasting?.cantripsKnown).toContain('mending')
  })

  it('adds the Armorer item cap and the 2024 subclass proficiencies', () => {
    expect(infusedItemCap(9, { edition: '2014', subclass: 'armorer' })).toBe(5)
    expect(infusedItemCap(9, { edition: '2024', subclass: 'armorer-2024' })).toBe(4)
    expect(subclassProficiencyGrant('alchemist-2024', '2024').tools).toContain('Herbalism Kit')
    expect(subclassProficiencyGrant('artillerist-2024', '2024').weapons).toContain('Martial Ranged Weapons')
  })
})
