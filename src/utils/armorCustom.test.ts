import { describe, expect, it } from 'vitest'
import type { Character, Equipment, EquippedItem } from '../types/dnd'
import {
  armorAcText,
  armorCustomAcBonus,
  armorDisplayName,
  isMagicArmor,
  withArmorCustomization,
} from './armorCustom'
import { magicAcBonus, setGearAttunement, withMagicAcChange } from './magicItemInventory'

const chainMail = { slug: 'chain-mail', name: 'Chain Mail', armor_category: 'Heavy', armor_class: { base: 16, dex_bonus: false } } as Equipment
const shield = { slug: 'shield', name: 'Shield', armor_category: 'Shield', armor_class: { base: 2, dex_bonus: false } } as Equipment

const row = (slug: string): EquippedItem => ({ equipmentSlug: slug, quantity: 1, equipped: true })

const fighter = (patch: Partial<Character> = {}): Character => ({
  class: 'Fighter',
  level: 5,
  armorClass: 18,
  equippedArmor: 'chain-mail',
  equippedWeapons: ['shield'],
  inventory: [row('chain-mail'), row('shield'), { ...row('scale-mail'), equipped: false }],
  ...patch,
} as Character)

describe('armor settings', () => {
  it('adds a +1 and extra AC while the armor and shield are worn', () => {
    const edited = withArmorCustomization(
      withArmorCustomization(fighter(), 'chain-mail', { magicBonus: 1, acBonus: -1, name: '' }),
      'shield',
      { magicBonus: 2 },
    )
    expect(armorCustomAcBonus(edited)).toBe(2)
    expect(magicAcBonus(edited)).toBe(2)
    expect(armorDisplayName(edited, chainMail)).toBe('+1 Chain Mail')
    expect(armorAcText(edited, chainMail)).toBe('16')
    expect(armorAcText(edited, shield)).toBe('+4')
    expect(isMagicArmor(edited, 'shield')).toBe(true)
    expect(edited.inventory?.[0].armorCustom).toEqual({ magicBonus: 1, acBonus: -1 })
  })

  it('ignores edits on armor that is not worn', () => {
    const carried = withArmorCustomization(fighter(), 'scale-mail', { magicBonus: 3 })
    expect(armorCustomAcBonus(carried)).toBe(0)
  })

  it('moves the stored AC when the edits are saved, and again when they are cleared', () => {
    const before = fighter()
    const plusOne = withMagicAcChange(before, withArmorCustomization(before, 'chain-mail', { magicBonus: 1 }), [])
    expect(plusOne.armorClass).toBe(19)
    const reset = withMagicAcChange(plusOne, withArmorCustomization(plusOne, 'chain-mail', {}), [])
    expect(reset.armorClass).toBe(18)
    expect(reset.inventory?.[0]).not.toHaveProperty('armorCustom')
  })

  it('holds back the AC bonus of armor that requires attunement until it is attuned', () => {
    const marked = withArmorCustomization(fighter(), 'chain-mail', { magicBonus: 1, requiresAttunement: true })
    expect(armorCustomAcBonus(marked)).toBe(0)
    expect(armorAcText(marked, chainMail)).toBe('16')

    const attuned = withMagicAcChange(marked, setGearAttunement(marked, 'chain-mail', true).character, [])
    expect(armorCustomAcBonus(attuned)).toBe(1)
    expect(attuned.armorClass).toBe(19)
    expect(setGearAttunement(attuned, 'shield', true).error).toMatch(/does not require/)

    const unmarked = withMagicAcChange(attuned, withArmorCustomization(attuned, 'chain-mail', { magicBonus: 1 }), [])
    expect(unmarked.inventory?.[0]).not.toHaveProperty('attuned')
    expect(unmarked.armorClass).toBe(19)
  })
})
