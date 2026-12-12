import { describe, expect, it } from 'vitest'
import type { AbilityName, Character, CharacterCreationData, Edition } from '../types/dnd'
import { ALL_SKILLS, getModifier, loadClasses, loadEquipment, PROFICIENCY_BONUSES, SKILL_TO_ABILITY } from '../services/dataService'
import { calculateHPForLevel } from './highLevelCreationUtils'
import { getAverageHPGain } from './levelUpUtils'
import { calculateCharacterStats } from './characterCreationUtils'
import { refreshDerivedStats } from './derivedStats'
import { recalculateAC as equipmentAC } from './equipmentUtils'
import { recalculateAC as serviceAC } from '../services/characterService'
import { isSaveProficient, passiveScore, savingThrowModifier } from './sheetStats'

/**
 * Printed class tables. Hit dice, saving throws, and skill picks are the same in the
 * 2014 Player's Handbook, the 2024 Player's Handbook, and Tasha's artificer.
 */
const CLASS_TABLE: Record<string, { hitDie: number; saves: AbilityName[]; skills: number }> = {
  barbarian: { hitDie: 12, saves: ['STR', 'CON'], skills: 2 },
  bard: { hitDie: 8, saves: ['DEX', 'CHA'], skills: 3 },
  cleric: { hitDie: 8, saves: ['WIS', 'CHA'], skills: 2 },
  druid: { hitDie: 8, saves: ['INT', 'WIS'], skills: 2 },
  fighter: { hitDie: 10, saves: ['STR', 'CON'], skills: 2 },
  monk: { hitDie: 8, saves: ['STR', 'DEX'], skills: 2 },
  paladin: { hitDie: 10, saves: ['WIS', 'CHA'], skills: 2 },
  ranger: { hitDie: 10, saves: ['STR', 'DEX'], skills: 3 },
  rogue: { hitDie: 8, saves: ['DEX', 'INT'], skills: 4 },
  sorcerer: { hitDie: 6, saves: ['CON', 'CHA'], skills: 2 },
  warlock: { hitDie: 8, saves: ['WIS', 'CHA'], skills: 2 },
  wizard: { hitDie: 6, saves: ['INT', 'WIS'], skills: 2 },
  artificer: { hitDie: 8, saves: ['CON', 'INT'], skills: 2 },
}

/** Player's Handbook armor table. Bases are the same in both editions. */
const ARMOR_TABLE: Record<string, { category: string; base: number }> = {
  'Padded Armor': { category: 'Light', base: 11 },
  'Leather Armor': { category: 'Light', base: 11 },
  'Studded Leather Armor': { category: 'Light', base: 12 },
  'Hide Armor': { category: 'Medium', base: 12 },
  'Chain Shirt': { category: 'Medium', base: 13 },
  'Scale Mail': { category: 'Medium', base: 14 },
  'Breastplate': { category: 'Medium', base: 14 },
  'Half Plate Armor': { category: 'Medium', base: 15 },
  'Half-Plate Armor': { category: 'Medium', base: 15 },
  'Ring Mail': { category: 'Heavy', base: 14 },
  'Chain Mail': { category: 'Heavy', base: 16 },
  'Splint Armor': { category: 'Heavy', base: 17 },
  'Plate Armor': { category: 'Heavy', base: 18 },
  Shield: { category: 'Shield', base: 2 },
}

const AVERAGE_HIT_DIE: Record<number, number> = { 6: 4, 8: 5, 10: 6, 12: 7 }

const scores = (partial: Partial<Record<AbilityName, number>> = {}): Character['abilities'] => {
  const full: Record<AbilityName, number> = { STR: 10, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10, ...partial }
  return Object.fromEntries(
    (Object.keys(full) as AbilityName[]).map(ability => [ability, { score: full[ability], modifier: getModifier(full[ability]) }]),
  ) as Character['abilities']
}

const hero = (partial: Partial<Character>): Character => ({
  classSlug: 'fighter',
  class: 'Fighter',
  level: 1,
  edition: '2014',
  proficiencyBonus: 2,
  armorClass: 10,
  initiative: 0,
  abilities: scores(),
  skills: {},
  ...partial,
} as Character)

const created = (edition: Edition, classSlug: string, extra: Partial<CharacterCreationData> = {}) =>
  calculateCharacterStats({
    name: 'Tester',
    level: 1,
    edition,
    speciesSlug: edition === '2024' ? 'human-2024' : 'human',
    classSlug,
    abilities: { STR: 10, DEX: 14, CON: 14, INT: 10, WIS: 10, CHA: 10 },
    abilityScoreMethod: 'custom',
    background: edition === '2024' ? 'aberrant-heir-2024' : 'acolyte',
    alignment: 'Neutral',
    selectedSkills: [],
    selectedMusicalInstruments: [],
    equipmentChoices: [],
    equipmentChoice: 'gold',
    hpCalculationMethod: 'max',
    spellSelection: { selectedCantrips: [], selectedSpells: [] },
    ...extra,
  } as unknown as CharacterCreationData)

/** Level 1 max die + CON, then the fixed value + CON (minimum 1) for every later level, then per-level bonuses. */
const averageHitPoints = (hitDie: number, level: number, conModifier: number, perLevel = 0) => {
  const first = Math.max(1, hitDie + conModifier)
  const later = Math.max(1, AVERAGE_HIT_DIE[hitDie] + conModifier)
  return first + later * (level - 1) + perLevel * level
}

describe('sourcebook stat tables', () => {
  it('uses the Player\'s Handbook proficiency bonus at every level', () => {
    expect(PROFICIENCY_BONUSES).toEqual([2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6])
    expect(PROFICIENCY_BONUSES).toHaveLength(20)
  })

  it('uses the ability modifier table from 1 through 30', () => {
    expect(getModifier(1)).toBe(-5)
    expect(getModifier(8)).toBe(-1)
    expect(getModifier(9)).toBe(-1)
    expect(getModifier(10)).toBe(0)
    expect(getModifier(11)).toBe(0)
    expect(getModifier(12)).toBe(1)
    expect(getModifier(20)).toBe(5)
    expect(getModifier(30)).toBe(10)
    for (let score = 1; score <= 30; score++) {
      expect(getModifier(score)).toBe(Math.floor((score - 10) / 2))
    }
  })

  it.each(['2014', '2024'] as const)('matches the %s class table for hit dice, saves, and skill picks', edition => {
    const classes = loadClasses(edition)
    expect(classes.length).toBeGreaterThan(0)
    classes.forEach(cls => {
      const book = CLASS_TABLE[cls.slug]
      expect(book, `${edition} ${cls.slug} is not in the class table`).toBeTruthy()
      expect(cls.hit_die, cls.slug).toBe(book.hitDie)
      expect([...(cls.save_throws ?? [])].sort()).toEqual([...book.saves].sort())
      expect(cls.num_skill_choices, cls.slug).toBe(book.skills)
    })
  })

  it('matches the armor table for base AC and category', () => {
    const gear = loadEquipment()
    Object.entries(ARMOR_TABLE).forEach(([name, book]) => {
      const rows = gear.filter(item => item.name === name && item.armor_class)
      expect(rows.length, name).toBeGreaterThan(0)
      rows.forEach(item => {
        expect(item.armor_category, name).toBe(book.category)
        expect(item.armor_class?.base, name).toBe(book.base)
        if (book.category === 'Medium') expect(item.armor_class?.max_bonus ?? 2).toBe(2)
      })
    })
  })

  it('uses the fixed hit-point value, and never less than 1 from a level', () => {
    expect(getAverageHPGain('d6', 2)).toBe(6)
    expect(getAverageHPGain('d8', 2)).toBe(7)
    expect(getAverageHPGain('d10', 2)).toBe(8)
    expect(getAverageHPGain('d12', 2)).toBe(9)
    expect(getAverageHPGain('d6', -5)).toBe(1)
    expect(getAverageHPGain('d8', -5)).toBe(1)
    // Fighter 5, CON 14 (+2): 12 + 8 + 8 + 8 + 8
    expect(calculateHPForLevel('d10', 5, 2).totalHP).toBe(44)
    // Wizard 5, CON 1 (−5): 1 at 1st, then 1 from each later level
    expect(calculateHPForLevel('d6', 5, -5).totalHP).toBe(5)
    expect(calculateHPForLevel('d6', 5, -5).breakdown.every(row => row.total >= 1)).toBe(true)
  })
})

describe('created characters', () => {
  it('builds hit points from the class hit die, Constitution, and Dwarven Toughness', () => {
    const fighter = created('2024', 'fighter', {
      level: 5,
      speciesSlug: 'dwarf-2024',
      abilities: { STR: 16, DEX: 12, CON: 14, INT: 10, WIS: 12, CHA: 8 },
    })
    expect(fighter.abilities.CON.modifier).toBe(2)
    expect(fighter.hpPerLevelBonus).toBe(1)
    expect(fighter.maxHitPoints).toBe(averageHitPoints(10, 5, 2, 1))
    expect(fighter.hitDice).toMatchObject({ max: 5, dieType: 10 })
    expect(fighter.proficiencyBonus).toBe(3)
  })

  it('does not drop a low-Constitution wizard below 1 hit point per level', () => {
    const wizard = created('2024', 'wizard', {
      level: 5,
      abilities: { STR: 8, DEX: 14, CON: 1, INT: 16, WIS: 12, CHA: 8 },
    })
    expect(wizard.abilities.CON.modifier).toBe(-5)
    expect(wizard.maxHitPoints).toBe(averageHitPoints(6, 5, -5))
  })

  it('sets spell save DC and spell attack from proficiency and the casting ability', () => {
    const wizard = created('2024', 'wizard', {
      level: 5,
      abilities: { STR: 8, DEX: 14, CON: 14, INT: 16, WIS: 12, CHA: 8 },
    })
    expect(wizard.spellcasting?.ability).toBe('INT')
    expect(wizard.spellcasting?.spellSaveDC).toBe(14)
    expect(wizard.spellcasting?.spellAttackBonus).toBe(6)
  })

  it('adds Jack of All Trades to untrained skills, and to initiative only under the 2014 rule', () => {
    const bard2014 = created('2014', 'bard', { level: 2 })
    const pb = bard2014.proficiencyBonus
    expect(pb).toBe(2)
    ALL_SKILLS.forEach(skill => {
      const entry = bard2014.skills[skill]
      const modifier = bard2014.abilities[SKILL_TO_ABILITY[skill]].modifier
      const bonus = entry.proficient ? pb : Math.floor(pb / 2)
      expect(entry.value, skill).toBe(modifier + bonus)
    })
    expect(bard2014.initiative).toBe(bard2014.abilities.DEX.modifier + 1)

    const bard2024 = created('2024', 'bard', {
      level: 2,
      abilities: { STR: 10, DEX: 14, CON: 12, INT: 10, WIS: 10, CHA: 16 },
    })
    ALL_SKILLS.forEach(skill => {
      const entry = bard2024.skills[skill]
      const modifier = bard2024.abilities[SKILL_TO_ABILITY[skill]].modifier
      const bonus = entry.proficient ? bard2024.proficiencyBonus : 1
      expect(entry.value, skill).toBe(modifier + bonus)
    })
    expect(bard2024.initiative).toBe(bard2024.abilities.DEX.modifier)
  })

  it('uses Unarmored Defense for a barbarian and a monk who are not wearing armor', () => {
    const barbarian = created('2024', 'barbarian', {
      abilities: { STR: 16, DEX: 14, CON: 16, INT: 8, WIS: 10, CHA: 10 },
    })
    expect(barbarian.equippedArmor).toBeUndefined()
    expect(barbarian.armorClass).toBe(10 + barbarian.abilities.DEX.modifier + barbarian.abilities.CON.modifier)

    const monk = created('2024', 'monk', {
      abilities: { STR: 10, DEX: 16, CON: 12, INT: 10, WIS: 16, CHA: 8 },
    })
    expect(monk.armorClass).toBe(10 + monk.abilities.DEX.modifier + monk.abilities.WIS.modifier)
  })
})

describe('armor class on the sheet', () => {
  const leather = () => loadEquipment().find(item => item.name === 'Leather Armor' && item.armor_category === 'Light')!
  const chainShirt = () => loadEquipment().find(item => item.name === 'Chain Shirt')!
  const plate = () => loadEquipment().find(item => item.name === 'Plate Armor')!
  const shield = () => loadEquipment().find(item => item.armor_category === 'Shield')!

  it('follows light, medium, heavy, and shield rules', () => {
    const light = hero({
      equippedArmor: leather().slug,
      abilities: scores({ DEX: 16 }),
    })
    expect(equipmentAC(light)).toBe(14)

    const medium = hero({
      equippedArmor: chainShirt().slug,
      abilities: scores({ DEX: 18 }),
    })
    expect(equipmentAC(medium)).toBe(15)

    const heavy = hero({
      equippedArmor: plate().slug,
      abilities: scores({ DEX: 20 }),
      equippedWeapons: [shield().slug],
    })
    expect(equipmentAC(heavy)).toBe(20)
  })

  it('uses the higher of Unarmored Defense and 10 + Dexterity, and drops the monk bonus with a shield', () => {
    const barbarian = hero({
      classSlug: 'barbarian',
      class: 'Barbarian',
      abilities: scores({ DEX: 14, CON: 16 }),
    })
    expect(equipmentAC(barbarian)).toBe(15)
    expect(serviceAC(barbarian)).toBe(15)

    const withShield = hero({
      classSlug: 'barbarian',
      class: 'Barbarian',
      abilities: scores({ DEX: 14, CON: 16 }),
      equippedWeapons: [shield().slug],
    })
    expect(equipmentAC(withShield)).toBe(17)

    const monk = hero({
      classSlug: 'monk',
      class: 'Monk',
      abilities: scores({ DEX: 16, WIS: 16 }),
    })
    expect(equipmentAC(monk)).toBe(16)

    const monkShield = hero({
      ...monk,
      equippedWeapons: [shield().slug],
    })
    expect(equipmentAC(monkShield)).toBe(15)

    const armored = hero({
      classSlug: 'barbarian',
      class: 'Barbarian',
      abilities: scores({ DEX: 14, CON: 18 }),
      equippedArmor: chainShirt().slug,
    })
    // Chain shirt is 15. Unarmored Defense would be 16, and it does not apply while armor is worn.
    expect(equipmentAC(armored)).toBe(15)

    const hide = loadEquipment().find(item => item.slug === 'hide-armor')!
    expect(equipmentAC(hero({
      equippedArmor: hide.slug,
      abilities: scores({ DEX: 20 }),
    }))).toBe(14)
  })

  it('keeps natural armor when the equipment panel recalculates AC', () => {
    const lizard = hero({
      abilities: scores({ DEX: 14 }),
      naturalArmor: { base: 13, abilities: ['DEX'] },
    })
    expect(equipmentAC(lizard)).toBe(15)
    expect(serviceAC(lizard)).toBe(equipmentAC(lizard))
  })
})

describe('saving throws and passive scores', () => {
  it('proficiency comes from the starting class only', () => {
    const fighter = hero({
      classSlug: 'fighter',
      class: 'Fighter',
      level: 5,
      proficiencyBonus: 3,
      abilities: scores({ STR: 16, DEX: 14, INT: 10 }),
      classes: [
        { classSlug: 'fighter', class: 'Fighter', level: 5, subclass: null, hitDie: 10 },
        { classSlug: 'wizard', class: 'Wizard', level: 1, subclass: null, hitDie: 6 },
      ],
    })
    expect(isSaveProficient(fighter, 'STR')).toBe(true)
    expect(isSaveProficient(fighter, 'CON')).toBe(true)
    expect(isSaveProficient(fighter, 'INT')).toBe(false)
    expect(savingThrowModifier(fighter, 'STR')).toBe(6)
    expect(savingThrowModifier(fighter, 'DEX')).toBe(2)
  })

  it('adds 5 to passive Perception for the 2014 Observant feat', () => {
    const watcher = hero({
      selectedFeats: ['observant'],
      skills: { Perception: { value: 5, proficient: true } } as Character['skills'],
    })
    expect(passiveScore(watcher, 'Perception')).toBe(20)
    expect(passiveScore(hero({
      selectedFeats: ['observant-2024'],
      skills: { Perception: { value: 5, proficient: true } } as Character['skills'],
    }), 'Perception')).toBe(15)
  })
})

describe('level-up derived stats', () => {
  it('steps Jack of All Trades and a proficient skill when proficiency bonus goes from +3 to +4', () => {
    const bard = created('2014', 'bard', { level: 8, abilities: { STR: 10, DEX: 14, CON: 12, INT: 10, WIS: 10, CHA: 16 } })
    expect(bard.proficiencyBonus).toBe(3)
    const next = refreshDerivedStats(bard, { ...bard, level: 9, proficiencyBonus: 4 })
    const untrained = ALL_SKILLS.find(skill => !bard.skills[skill].proficient)!
    const trained = ALL_SKILLS.find(skill => bard.skills[skill].proficient)!
    expect(next.skills[untrained].value).toBe(bard.skills[untrained].value + 1)
    expect(next.skills[trained].value).toBe(bard.skills[trained].value + 1)
    expect(next.initiative).toBe(bard.initiative + 1)
  })

  it('adds the new proficiency bonus to initiative for Harengon and leaves a flat Alert bonus alone', () => {
    const harengon = hero({
      species: 'Harengon',
      edition: '2014',
      level: 4,
      proficiencyBonus: 2,
      initiative: 4,
      abilities: scores({ DEX: 14 }),
      speed: 30,
    })
    const leveled = refreshDerivedStats(harengon, { ...harengon, level: 5, proficiencyBonus: 3 })
    expect(leveled.initiative).toBe(5)

    const alert = hero({
      edition: '2014',
      selectedFeats: ['alert'],
      level: 4,
      proficiencyBonus: 2,
      initiative: 7,
      abilities: scores({ DEX: 14 }),
    })
    const still = refreshDerivedStats(alert, { ...alert, level: 5, proficiencyBonus: 3 })
    expect(still.initiative).toBe(7)
  })

  it('recalculates armor class when Dexterity changes and leaves a hand-set AC alone otherwise', () => {
    const leather = loadEquipment().find(item => item.name === 'Leather Armor' && item.armor_category === 'Light')!
    const rogue = hero({
      equippedArmor: leather.slug,
      abilities: scores({ DEX: 14 }),
      armorClass: 99,
      level: 4,
      proficiencyBonus: 2,
    })
    const stronger = refreshDerivedStats(rogue, {
      ...rogue,
      abilities: scores({ DEX: 16 }),
    })
    expect(stronger.armorClass).toBe(14)

    const sameBody = refreshDerivedStats(rogue, { ...rogue, level: 5, proficiencyBonus: 3 })
    expect(sameBody.armorClass).toBe(99)
  })
})
