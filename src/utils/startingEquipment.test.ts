import { describe, it, expect } from 'vitest'
import type { CharacterCreationData, Edition } from '../types/dnd'
import { loadClasses, loadEquipment } from '../services/dataService'
import { calculateCharacterStats } from './characterCreationUtils'
import { matchBackgroundGear } from './equipmentMatching'
import { buildStartingEquipmentChoices, isChoiceComplete, pickOptions } from './startingEquipment'
import startingEquipmentData from '../data/classStartingEquipment.json'

const classSlug = (name: string, edition: Edition) =>
  loadClasses(edition).find(c => c.slug.replace(/-2024$/, '') === name)!.slug

const create = (className: string, overrides: Partial<CharacterCreationData> = {}) => {
  const edition = overrides.edition ?? '2024'
  const slug = classSlug(className, edition)
  return calculateCharacterStats({
    name: 'Test',
    level: 1,
    edition,
    classSlug: slug,
    speciesSlug: edition === '2024' ? 'human-2024' : 'human',
    abilities: { STR: 16, DEX: 14, CON: 14, INT: 10, WIS: 10, CHA: 10 },
    abilityScoreMethod: 'custom',
    background: edition === '2024' ? 'soldier-2024' : 'soldier',
    alignment: 'Neutral Good',
    selectedSkills: [],
    selectedMusicalInstruments: [],
    equipmentChoices: buildStartingEquipmentChoices(slug, edition),
    hpCalculationMethod: 'max',
    spellSelection: { selectedCantrips: [], knownSpells: [], preparedSpells: [], spellbookSpells: [] },
    ...overrides,
  } as unknown as CharacterCreationData)
}

const slugs = new Set(loadEquipment().map(eq => eq.slug))
const row = (character: ReturnType<typeof create>, slug: string) =>
  character.inventory?.find(item => item.equipmentSlug === slug)

const CLASSES = (edition: Edition) => Object.keys((startingEquipmentData as Record<Edition, Record<string, unknown>>)[edition])

describe('class starting equipment', () => {
  it.each(['2014', '2024'] as Edition[])('lists all thirteen classes for %s', edition => {
    expect(CLASSES(edition).sort()).toEqual([
      'artificer', 'barbarian', 'bard', 'cleric', 'druid', 'fighter', 'monk',
      'paladin', 'ranger', 'rogue', 'sorcerer', 'warlock', 'wizard',
    ])
  })

  it.each((['2014', '2024'] as Edition[]).flatMap(edition => CLASSES(edition).map(name => [edition, name])))(
    '%s %s builds complete choices from catalog items',
    (edition, name) => {
      const choices = buildStartingEquipmentChoices(classSlug(name, edition as Edition), edition as Edition)
      expect(choices.length).toBeGreaterThan(0)
      choices.forEach(choice => {
        expect(isChoiceComplete(choice)).toBe(true)
        choice.options.flat().forEach(item => {
          if (item.type !== 'coins') expect(slugs.has(item.slug!)).toBe(true)
        })
      })
    },
  )

  it.each((['2014', '2024'] as Edition[]).flatMap(edition => CLASSES(edition).map(name => [edition, name])))(
    '%s %s creates with no placeholder rows',
    (edition, name) => {
      const character = create(name, { edition: edition as Edition })
      character.inventory?.forEach(item => {
        expect(item.equipmentSlug).not.toMatch(/^(unknown|custom)-/)
        if (!item.customItem && !item.trinket) expect(slugs.has(item.equipmentSlug)).toBe(true)
      })
    },
  )

  it('offers only standard weapons of the right kind for a pick', () => {
    const martial = pickOptions('martial-weapon', '2014')
    expect(martial.every(eq => eq.weapon_category === 'Martial')).toBe(true)
    expect(martial.map(eq => eq.name)).toContain('Longsword')
    expect(martial.some(eq => /musket|pistol|rifle|laser/i.test(eq.name))).toBe(false)
    expect(pickOptions('simple-melee-weapon', '2024').every(eq => eq.weapon_range === 'Melee')).toBe(true)
  })
})

describe('starting gear at creation', () => {
  it('wears 2014 fighter chain mail and shield', () => {
    const character = create('fighter', { edition: '2014' })
    expect(character.equippedArmor).toBe('chain-mail-2014')
    expect(character.equippedWeapons).toEqual(expect.arrayContaining(['shield-2014', 'longsword-2014']))
    expect(character.armorClass).toBe(18)
    expect(row(character, 'chain-mail-2014')?.equipped).toBe(true)
  })

  it('gives the 2024 fighter package A and the soldier background', () => {
    const character = create('fighter')
    expect(character.equippedArmor).toBe('chain-mail')
    expect(character.armorClass).toBe(16)
    expect(row(character, 'greatsword')?.equipped).toBe(true)
    expect(row(character, 'javelin')?.quantity).toBe(8)
    expect(row(character, 'spear')).toBeDefined()
    expect(character.currency?.gp).toBe(4 + 14)
  })

  it('trades the 2024 background gear for 50 gp', () => {
    const character = create('fighter', { equipmentChoice: 'gold', equipmentGold: 50 })
    expect(row(character, 'spear')).toBeUndefined()
    expect(row(character, 'chain-mail')).toBeDefined()
    expect(character.currency?.gp).toBe(4 + 50)
  })

  it('gives 2024 gold-only package C instead of class gear', () => {
    const slug = classSlug('fighter', '2024')
    const choices = buildStartingEquipmentChoices(slug, '2024').map(choice => ({ ...choice, selected: 2 }))
    const character = create('fighter', { equipmentChoices: choices })
    expect(row(character, 'chain-mail')).toBeUndefined()
    expect(character.currency?.gp).toBe(155 + 14)
  })

  it('replaces all 2014 class and background gear with starting wealth', () => {
    const character = create('fighter', {
      edition: '2014',
      equipmentChoice: 'gold',
      equipmentGold: 30,
      startingInventory: [{ equipmentSlug: 'leather-armor-2014', quantity: 1, equipped: false }],
    })
    expect(character.inventory?.filter(item => !item.trinket).map(item => item.equipmentSlug)).toEqual(['leather-armor-2014'])
    expect(character.equippedArmor).toBe('leather-armor-2014')
    expect(character.currency?.gp).toBe(30)
  })

  it('gives the Tasha artificer studded leather, and Warforged keeps its +1', () => {
    const character = create('artificer', { edition: '2014', speciesSlug: 'warforged' })
    expect(character.equippedArmor).toBe('studded-leather-armor-2014')
    expect(character.armorClass).toBe(12 + character.abilities.DEX.modifier + 1)
  })

  it('gives the 2024 artificer option A', () => {
    const character = create('artificer', { speciesSlug: 'warforged-2024' })
    expect(character.equippedArmor).toBe('studded-leather-armor')
    expect(row(character, 'thieves-tools')).toBeDefined()
    expect(row(character, 'tinkers-tools')).toBeDefined()
    expect(character.armorClass).toBe(12 + character.abilities.DEX.modifier + 1)
  })

  it('does not put body armor on a tortle', () => {
    const character = create('fighter', { edition: '2014', speciesSlug: 'tortle' })
    expect(character.equippedArmor).toBeUndefined()
    expect(character.armorClass).toBe(17 + 2)
  })

  it('leaves a wizard unarmored', () => {
    const character = create('wizard', { edition: '2014' })
    expect(character.equippedArmor).toBeUndefined()
    expect(row(character, 'spellbook')).toBeDefined()
    expect(character.armorClass).toBe(10 + character.abilities.DEX.modifier)
  })
})

describe('background equipment lines', () => {
  it('keeps printed counts', () => {
    expect(matchBackgroundGear('Dagger (2)', '2024')).toMatchObject({ quantity: 2, equipment: { slug: 'dagger' } })
    expect(matchBackgroundGear('Parchment (10)', '2024').quantity).toBe(10)
    expect(matchBackgroundGear('Oil (3 flasks)', '2014').quantity).toBe(3)
    expect(matchBackgroundGear('Ink Pen (2)', '2024')).toMatchObject({ quantity: 2, name: 'Ink Pen' })
    expect(matchBackgroundGear('Silk Rope (50 feet)', '2014').quantity).toBe(1)
  })

  it('does not read an iron spike as a pike', () => {
    expect(matchBackgroundGear('Iron Spike (3)', '2024').equipment?.name).toBe('Iron Spike')
  })

  it('reads a comma-inverted name', () => {
    expect(matchBackgroundGear("Clothes, Traveler's", '2024').equipment?.name).toMatch(/Traveler's Clothes|Clothes, Traveler's/)
  })

  it('resolves a generic tool to the chosen proficiency', () => {
    expect(matchBackgroundGear("Artisan's tools", '2014', ["Smith's Tools"]).equipment?.name).toBe("Smith's Tools")
    expect(matchBackgroundGear('Gaming set', '2024', ['Dice Set']).equipment?.name).toBe('Dice Set')
  })

  it('keeps flavor items by their printed name', () => {
    expect(matchBackgroundGear('Insignia of rank', '2014')).toEqual({ name: 'Insignia of rank', quantity: 1 })
  })

  it('stores a 2014 background flavor item as a named custom item', () => {
    const character = create('fighter', { edition: '2014' })
    expect(character.inventory?.some(item => item.customItem?.name === 'Insignia of rank')).toBe(true)
    expect(character.currency?.gp).toBe(10)
  })
})
