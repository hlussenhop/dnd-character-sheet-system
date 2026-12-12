import { describe, expect, it } from 'vitest'
import type { Character, Equipment } from '../types/dnd'
import {
  hasArcheryFightingStyle,
  inventoryRowIsMagic,
  isMagicWeapon,
  isProficientWithWeapon,
  weaponAttackBonus,
  weaponDamageNotation,
  weaponDamageText,
  weaponDisplayName,
  withWeaponCustomization,
} from './weaponAttack'

const longbow = { name: 'Longbow', weapon_category: 'Martial', weapon_range: 'Ranged' } as Equipment
const club = { name: 'Club', weapon_category: 'Simple', weapon_range: 'Melee' } as Equipment

const fighter = {
  proficiencyBonus: 2,
  abilities: { STR: { modifier: 1 }, DEX: { modifier: 3 } },
  proficiencies: { weapons: ['Simple Weapons', 'Martial Weapons'] },
  fightingStyle: 'archery',
} as unknown as Character

describe('weapon attack bonus', () => {
  it('adds Dexterity, proficiency, and Archery for a martial longbow', () => {
    expect(isProficientWithWeapon(fighter, longbow)).toBe(true)
    expect(weaponAttackBonus(fighter, longbow)).toBe(7)
  })

  it('recognizes Archery stored as the 2024 feat', () => {
    const withFeat = { ...fighter, fightingStyle: undefined, selectedFeats: ['archery-2024'] } as unknown as Character
    expect(hasArcheryFightingStyle(withFeat)).toBe(true)
    expect(weaponAttackBonus(withFeat, longbow)).toBe(7)
  })

  it('leaves the proficiency bonus off a weapon the character is not trained with', () => {
    const wizard = {
      ...fighter,
      fightingStyle: undefined,
      proficiencies: { weapons: ['Daggers', 'Darts', 'Slings', 'Quarterstaffs', 'Light Crossbows'] },
    } as unknown as Character
    expect(weaponAttackBonus(wizard, longbow)).toBe(3)
    expect(isProficientWithWeapon(wizard, { name: 'Dagger', weapon_category: 'Simple' } as Equipment)).toBe(true)
  })

  it('does not treat a simple weapon as a martial weapon', () => {
    expect(isProficientWithWeapon({ proficiencies: { weapons: ['Martial Weapons'] } } as Character, club)).toBe(false)
  })

  it('applies a saved +1, flat bonuses, and bonus dice to the attack and damage', () => {
    const bow = { ...longbow, slug: 'longbow', damage: { damage_dice: '1d8', damage_type: 'Piercing' } } as Equipment
    const archer = { ...fighter, inventory: [{ equipmentSlug: 'longbow', quantity: 1, equipped: true }] } as unknown as Character
    expect(weaponDamageNotation(archer, bow)).toBe('1d8+3')

    const enhanced = withWeaponCustomization(archer, 'longbow', {
      magicBonus: 1,
      attackBonus: 1,
      damageBonus: 2,
      extraDamageDice: '1d6',
      extraDamageType: 'Fire',
      name: '',
    })
    expect(weaponAttackBonus(enhanced, bow)).toBe(9)
    expect(weaponDamageNotation(enhanced, bow)).toBe('1d8+6+1d6')
    expect(weaponDamageText(enhanced, bow)).toBe('1d8+6 Piercing + 1d6 Fire')
    expect(weaponDisplayName(enhanced, bow)).toBe('+1 Longbow')
    expect(isMagicWeapon(enhanced, 'longbow')).toBe(true)
    expect(inventoryRowIsMagic(enhanced.inventory![0])).toBe(true)
    expect(enhanced.inventory?.[0].weaponCustom).not.toHaveProperty('name')
  })

  it('replaces the damage dice and type, and an empty form clears the edits', () => {
    const bow = { ...longbow, slug: 'longbow', damage: { damage_dice: '1d8', damage_type: 'Piercing' } } as Equipment
    const archer = { ...fighter, inventory: [{ equipmentSlug: 'longbow', quantity: 1, equipped: true }] } as unknown as Character
    const changed = withWeaponCustomization(archer, 'longbow', { damageDice: '1d10', damageType: 'Force', damageBonus: -1, name: 'Starshot' })
    expect(weaponDamageText(changed, bow)).toBe('1d10+2 Force')
    expect(weaponDisplayName(changed, bow)).toBe('Starshot')
    expect(isMagicWeapon(changed, 'longbow')).toBe(false)

    const cleared = withWeaponCustomization(changed, 'longbow', { magicBonus: 0, notes: '  ' })
    expect(cleared.inventory?.[0]).not.toHaveProperty('weaponCustom')
    expect(weaponDamageText(cleared, bow)).toBe('1d8+3 Piercing')
  })

  it('holds back the bonuses of a weapon that requires attunement until it is attuned', () => {
    const bow = { ...longbow, slug: 'longbow', damage: { damage_dice: '1d8', damage_type: 'Piercing' } } as Equipment
    const custom = { requiresAttunement: true, magicBonus: 1, extraDamageDice: '1d6', extraDamageType: 'Radiant' }
    const unattuned = { ...fighter, inventory: [{ equipmentSlug: 'longbow', quantity: 1, equipped: true, weaponCustom: custom }] } as unknown as Character
    expect(weaponAttackBonus(unattuned, bow)).toBe(7)
    expect(weaponDamageText(unattuned, bow)).toBe('1d8+3 Piercing')
    expect(weaponDisplayName(unattuned, bow)).toBe('+1 Longbow')

    const attuned = { ...unattuned, inventory: [{ ...unattuned.inventory![0], attuned: true }] } as Character
    expect(weaponAttackBonus(attuned, bow)).toBe(8)
    expect(weaponDamageText(attuned, bow)).toBe('1d8+4 Piercing + 1d6 Radiant')

    const unmarked = withWeaponCustomization(attuned, 'longbow', { magicBonus: 1 })
    expect(unmarked.inventory?.[0]).not.toHaveProperty('attuned')
  })

  it('counts a +1 or marked-magical row, and leaves a plain weapon out', () => {
    expect(inventoryRowIsMagic({ equipmentSlug: 'longbow', quantity: 1, equipped: true, weaponCustom: { magicBonus: 1 } })).toBe(true)
    expect(inventoryRowIsMagic({ equipmentSlug: 'longbow', quantity: 1, equipped: true, weaponCustom: { magical: true } })).toBe(true)
    expect(inventoryRowIsMagic({ equipmentSlug: 'leather', quantity: 1, equipped: true, armorCustom: { magicBonus: 1 } })).toBe(true)
    expect(inventoryRowIsMagic({ equipmentSlug: 'magic:oathbow', quantity: 1, equipped: true, magicItemSlug: 'oathbow' })).toBe(true)
    expect(inventoryRowIsMagic({ equipmentSlug: 'staff', quantity: 1, equipped: false })).toBe(false)
  })

  it('matches a plural weapon name such as Longbows', () => {
    const elf = { proficiencies: { weapons: ['Longbows', 'Longswords'] } } as Character
    expect(isProficientWithWeapon(elf, longbow)).toBe(true)
    expect(isProficientWithWeapon(elf, { name: 'Longsword', weapon_category: 'Martial' } as Equipment)).toBe(true)
  })
})
