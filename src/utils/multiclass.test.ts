import { describe, it, expect } from 'vitest'
import type { Character, CharacterCreationData } from '../types/dnd'
import { BACKGROUNDS } from '../services/dataService'
import { calculateCharacterStats } from './characterCreationUtils'
import { applyLevelUp, calculateLevelUpData, getLevelUpSteps, undoLevelUpRecord } from './levelUpUtils'
import {
  applySpellChoices,
  characterSpellChoices,
  classLevelOf,
  formatClassSummary,
  getClassEntries,
  hitDicePools,
  multiclassEligibility,
  multiclassSpellSlots,
  pactMagicSlots,
  preparableSpells,
  removeMulticlassLevel,
  slotsRecoverOnShortRest,
  spellChoiceOptions,
  spendHitDice,
} from './multiclass'
import { refreshDerivedStats } from './derivedStats'

const create = (overrides: Partial<CharacterCreationData> & { scores?: Partial<Record<string, number>> }) => {
  const edition = overrides.edition ?? '2014'
  const { scores, ...rest } = overrides
  return calculateCharacterStats({
    name: 'Test',
    level: 1,
    edition,
    classSlug: 'fighter',
    speciesSlug: 'human',
    abilities: { STR: 15, DEX: 14, CON: 14, INT: 10, WIS: 10, CHA: 10, ...scores },
    abilityScoreMethod: 'custom',
    background: (BACKGROUNDS.find(b => b.edition === edition) ?? BACKGROUNDS[0]).slug,
    alignment: 'Neutral Good',
    selectedSkills: [],
    selectedMusicalInstruments: [],
    equipmentChoices: [],
    hpCalculationMethod: 'max',
    spellSelection: { selectedCantrips: [], preparedSpells: [], knownSpells: [], spellbook: [] },
    ...rest,
  } as unknown as CharacterCreationData)
}

const withClasses = (character: Character, classes: Character['classes']): Character => ({
  ...character,
  classes,
  level: (classes ?? []).reduce((total, entry) => total + entry.level, 0),
})

describe('multiclass prerequisites', () => {
  it('needs 13 in the new class ability and in the current class ability', () => {
    const fighter = create({ level: 3 })
    expect(multiclassEligibility(fighter, 'wizard').eligible).toBe(false)
    expect(multiclassEligibility(fighter, 'wizard').reasons.join(' ')).toMatch(/INT 13/)

    const smartFighter = create({ level: 3, scores: { INT: 14 } })
    expect(multiclassEligibility(smartFighter, 'wizard').eligible).toBe(true)

    const weakFighter = create({ level: 3, scores: { STR: 10, DEX: 10, INT: 14 } })
    const result = multiclassEligibility(weakFighter, 'wizard')
    expect(result.eligible).toBe(false)
    expect(result.reasons.join(' ')).toMatch(/Fighter needs STR 13 or DEX 13/)
  })

  it('rejects a class the character already has', () => {
    expect(multiclassEligibility(create({}), 'fighter').eligible).toBe(false)
  })
})

describe('leveling into a new class', () => {
  it('adds Wizard 1 to a Fighter 3 with its own hit die, spells and spellcasting', () => {
    const fighter = create({ level: 3, scores: { INT: 14 } })
    const data = calculateLevelUpData(fighter, 'wizard')!
    expect(data.isNewClass).toBe(true)
    expect(data.toLevel).toBe(4)
    expect(data.toClassLevel).toBe(1)
    expect(data.hitDie).toBe('d6')
    expect(data.choices.filter(choice => choice.type === 'spells').map(choice => choice.description)).toEqual([
      'Learn 3 Wizard cantrips',
      'Learn 6 Wizard spells',
    ])
    expect(data.choices.some(choice => choice.type === 'asi')).toBe(false)
    expect(getLevelUpSteps(data)).toEqual(expect.arrayContaining(['spells-0', 'spells-1']))

    const leveled = applyLevelUp(fighter, data, {
      classSlug: 'wizard',
      hpGained: 4,
      spellsLearned: ['fire-bolt', 'mage-hand', 'light', 'magic-missile', 'shield'],
    })

    expect(leveled.level).toBe(4)
    expect(leveled.class).toBe('Fighter')
    expect(formatClassSummary(leveled)).toBe('Fighter 3 / Wizard 1')
    expect(classLevelOf(leveled, 'wizard')).toBe(1)
    expect(hitDicePools(leveled)).toEqual([
      { die: 10, max: 3, current: 3 },
      { die: 6, max: 1, current: 1 },
    ])
    expect(leveled.spellcasting?.ability).toBe('INT')
    expect(leveled.spellcasting?.spellcastingType).toBe('wizard')
    expect(leveled.spellcasting?.cantripsKnown).toEqual(['fire-bolt', 'mage-hand', 'light'])
    expect(leveled.spellcasting?.spellbook).toEqual(['magic-missile', 'shield'])
    expect(leveled.spellcasting?.spellSlots.slice(0, 3)).toEqual([0, 2, 0])
    expect(leveled.spellcasting?.classCasting).toEqual([
      { classSlug: 'wizard', className: 'Wizard', ability: 'INT', spellcastingType: 'wizard' },
    ])
    expect(leveled.levelHistory?.[leveled.levelHistory.length - 1]).toMatchObject({ classSlug: 'wizard', classLevel: 1, newClass: true })
  })

  it('grants the reduced multiclass proficiencies and a picked skill', () => {
    const fighter = create({ level: 2, scores: { DEX: 14 } })
    expect(fighter.skills.Stealth.proficient).toBe(false)
    const data = calculateLevelUpData(fighter, 'rogue')!
    const leveled = applyLevelUp(fighter, data, { classSlug: 'rogue', hpGained: 5, multiclassSkills: ['Stealth'] })
    expect(leveled.skills.Stealth.proficient).toBe(true)
    expect(leveled.proficiencies?.tools).toContain("Thieves' Tools")
    expect(leveled.savingThrowProficiencies ?? []).not.toContain('DEX')
  })

  it('advances the second class with that class level for features and ASI', () => {
    const fighter = create({ level: 3, scores: { INT: 14 } })
    let character = applyLevelUp(fighter, calculateLevelUpData(fighter, 'wizard')!, { classSlug: 'wizard', hpGained: 4 })
    character = applyLevelUp(character, calculateLevelUpData(character, 'fighter')!, { classSlug: 'fighter', hpGained: 6 })
    expect(formatClassSummary(character)).toBe('Fighter 4 / Wizard 1')
    expect(character.proficiencyBonus).toBe(3)

    const wizardTwo = calculateLevelUpData(character, 'wizard')!
    expect(wizardTwo.toClassLevel).toBe(2)
    expect(wizardTwo.choices.some(choice => choice.type === 'asi')).toBe(false)
    expect(wizardTwo.choices.some(choice => choice.type === 'subclass')).toBe(true)
    expect(wizardTwo.choices.find(choice => choice.description.includes('spell'))?.count).toBe(2)
  })
})

describe('2024 multiclass', () => {
  it('takes a Cleric 2 into Wizard 1 with shared slots and two casting classes', () => {
    const cleric = create({ edition: '2024', classSlug: 'cleric', level: 2, scores: { WIS: 15, INT: 14 } })
    const data = calculateLevelUpData(cleric, 'wizard')!
    expect(data.isNewClass).toBe(true)
    expect(data.features.every(feature => feature.level === 1)).toBe(true)
    expect(data.choices.filter(choice => choice.type === 'spells')).toHaveLength(2)

    const leveled = applyLevelUp(cleric, data, { classSlug: 'wizard', hpGained: 4, spellsLearned: ['magic-missile'] })
    expect(formatClassSummary(leveled)).toBe('Cleric 2 / Wizard 1')
    expect(leveled.spellcasting?.ability).toBe('WIS')
    expect(leveled.spellcasting?.classCasting?.map(item => [item.classSlug, item.ability])).toEqual([
      ['cleric', 'WIS'],
      ['wizard', 'INT'],
    ])
    expect(leveled.spellcasting?.spellSlots.slice(1, 3)).toEqual([4, 2])
    expect(leveled.spellcasting?.spellbook).toContain('magic-missile')
  })
})

describe('shared spell slots', () => {
  const base = create({ level: 1 })

  it('adds full and half caster levels on the multiclass table', () => {
    const clericWizard = withClasses(base, [
      { class: 'Cleric', classSlug: 'cleric', level: 3, hitDie: 8 },
      { class: 'Wizard', classSlug: 'wizard', level: 2, hitDie: 6 },
    ])
    expect(multiclassSpellSlots(clericWizard)?.slice(1, 4)).toEqual([4, 3, 2])

    const paladinSorcerer = withClasses({ ...base, class: 'Paladin', classSlug: 'paladin' }, [
      { class: 'Paladin', classSlug: 'paladin', level: 2, hitDie: 10 },
      { class: 'Sorcerer', classSlug: 'sorcerer', level: 1, hitDie: 6 },
    ])
    expect(multiclassSpellSlots(paladinSorcerer)?.slice(1, 3)).toEqual([3, 0])
  })

  it('uses a lone casting class table and keeps Pact Magic separate', () => {
    const warlockSorcerer = withClasses({ ...base, class: 'Warlock', classSlug: 'warlock' }, [
      { class: 'Warlock', classSlug: 'warlock', level: 2, hitDie: 8 },
      { class: 'Sorcerer', classSlug: 'sorcerer', level: 1, hitDie: 6 },
    ])
    expect(multiclassSpellSlots(warlockSorcerer)?.slice(1, 3)).toEqual([2, 0])
    expect(pactMagicSlots(warlockSorcerer)).toEqual({ level: 1, count: 2 })
    expect(slotsRecoverOnShortRest(warlockSorcerer)).toBe(false)
  })

  it('treats a single-class warlock slot list as pact slots', () => {
    const warlock = { ...base, class: 'Warlock', classSlug: 'warlock' }
    expect(pactMagicSlots(warlock)).toBeNull()
    expect(slotsRecoverOnShortRest(warlock)).toBe(true)
  })

  it('is null for a single-class character', () => {
    expect(multiclassSpellSlots(base)).toBeNull()
  })
})

describe('sheet spell choices', () => {
  it('offers a 2014 ranger spells known at level 2', () => {
    const ranger = create({ classSlug: 'ranger', level: 2, edition: '2014' })
    const choices = characterSpellChoices(ranger)
    expect(choices?.mode).toBe('known')
    expect(choices?.spellLimit).toBe(2)
    expect(choices?.cantripLimit).toBe(0)
    expect(choices?.spells.length).toBeGreaterThan(0)
    expect(choices?.spells.every(spell => spell.level === 1 && spell.classes.includes('ranger'))).toBe(true)
  })

  it('offers a level 1 ranger nothing to choose', () => {
    const ranger = create({ classSlug: 'ranger', level: 1, edition: '2014' })
    expect(characterSpellChoices(ranger)).toBeNull()
  })

  it('offers each casting class its own list and keeps the other class picks on save', () => {
    const fighter = create({ level: 3, scores: { CHA: 14 } })
    const multi = applyLevelUp(fighter, calculateLevelUpData(fighter, 'sorcerer')!, { classSlug: 'sorcerer', hpGained: 4 })
    const options = spellChoiceOptions(multi)
    expect(options.map(option => option.classSlug)).toEqual(['sorcerer'])
    const sorcerer = options[0]
    expect(sorcerer.classLevel).toBe(1)
    expect(sorcerer.spellLimit).toBe(2)
    expect(sorcerer.spells.every(spell => spell.level === 1 && spell.classes.includes('sorcerer'))).toBe(true)

    const legacy = { ...multi, spellcasting: { ...multi.spellcasting!, spellsKnown: ['other-class-spell'] } }
    const choices = characterSpellChoices(legacy, 'sorcerer')!
    const pick = choices.spells.slice(0, 2).map(spell => spell.slug)
    const saved = applySpellChoices(legacy, choices, { cantrips: [], spells: pick })
    expect(saved.spellcasting?.spellsKnown).toEqual(['other-class-spell', ...pick])
    expect(saved.spellcasting?.classSpells?.sorcerer.spells).toEqual(pick)
    expect(characterSpellChoices(saved, 'sorcerer')?.selectedSpells).toEqual(pick)
  })

  it('looks up prepared spells by class slug, not the display name', () => {
    const cleric = create({ classSlug: 'cleric', level: 1, edition: '2014' })
    const spells = preparableSpells(cleric)
    expect(cleric.class).toBe('Cleric')
    expect(spells.length).toBeGreaterThan(0)
    expect(spells.every(spell => spell.level === 1 && spell.classes.includes('cleric'))).toBe(true)
  })
})

describe('hit dice and level down', () => {
  it('spends the largest dice first and gives a level back to the right class', () => {
    const fighter = create({ level: 3, scores: { INT: 14 } })
    const multi = applyLevelUp(fighter, calculateLevelUpData(fighter, 'wizard')!, { classSlug: 'wizard', hpGained: 4 })

    const spent = spendHitDice(multi, 2)
    expect(spent.dice).toEqual([10, 10])
    expect(spent.hitDice.pools).toEqual({ d10: { current: 1, max: 3 }, d6: { current: 1, max: 1 } })

    const down = removeMulticlassLevel(multi)!
    expect(down.classSlug).toBe('wizard')
    expect(down.character.level).toBe(3)
    expect(down.character.classes).toBeUndefined()
    expect(getClassEntries(down.character)).toHaveLength(1)
    expect(down.character.hitDice).toEqual(expect.objectContaining({ max: 3 }))
    expect(down.character.hitDice.pools).toBeUndefined()
  })

  it('clamps pact slots to the warlock level that remains', () => {
    const warlock = create({ classSlug: 'warlock', level: 2, scores: { CHA: 16 } })
    const multi = withClasses(warlock, [
      { class: 'Warlock', classSlug: 'warlock', level: 2, hitDie: 8 },
      { class: 'Sorcerer', classSlug: 'sorcerer', level: 1, hitDie: 6 },
    ])
    multi.levelHistory = [{ level: multi.level, classSlug: 'warlock', timestamp: '', hpGained: 5, featuresGained: [] }]
    multi.spellcasting = { ...multi.spellcasting!, usedPactSlots: 2 }

    const down = removeMulticlassLevel(multi)!
    expect(pactMagicSlots(down.character)).toEqual({ level: 1, count: 1 })
    expect(down.character.spellcasting?.usedPactSlots).toBe(1)
  })

  it('clears a subclass from the class entry and leaves an earlier copy of a spell', () => {
    const fighter = withClasses({ ...create({ level: 3 }), subclass: 'champion' }, [
      { class: 'Fighter', classSlug: 'fighter', level: 3, hitDie: 10, subclass: 'champion' },
      { class: 'Rogue', classSlug: 'rogue', level: 1, hitDie: 8 },
    ])
    const withSpells: Character = {
      ...fighter,
      spellcasting: {
        ability: 'INT',
        spellSaveDC: 10,
        spellAttackBonus: 2,
        cantripsKnown: [],
        spellsKnown: ['shield', 'shield'],
        spellcastingType: 'known',
        cantripChoicesByLevel: {},
        spellSlots: [],
        usedSpellSlots: [],
      },
    }

    const undone = undoLevelUpRecord(withSpells, {
      level: withSpells.level,
      classSlug: 'fighter',
      timestamp: '',
      hpGained: 6,
      subclassChosen: 'champion',
      spellsLearned: ['shield'],
      featuresGained: [],
    })
    expect(undone.subclass).toBeNull()
    expect(getClassEntries(undone).find(entry => entry.classSlug === 'fighter')?.subclass).toBeNull()
    expect(undone.spellcasting?.spellsKnown).toEqual(['shield'])
  })
})

describe('single-class level-up', () => {
  it('keeps the single-class data shape', () => {
    const fighter = create({ level: 1 })
    const data = calculateLevelUpData(fighter)!
    expect(data.classSlug).toBe('fighter')
    expect(data.isNewClass).toBe(false)
    const leveled = applyLevelUp(fighter, data, { hpGained: 6 })
    expect(leveled.classes).toBeUndefined()
    expect(leveled.hitDice.pools).toBeUndefined()
    expect(leveled.hitDice.max).toBe(2)
  })

  it('carries a higher proficiency bonus and ability increase into skills and spell DC', () => {
    const cleric = create({ classSlug: 'cleric', level: 4, edition: '2014', scores: { WIS: 14 } })
    const leveled = applyLevelUp(cleric, calculateLevelUpData(cleric)!, {
      hpGained: 5,
      asiChoices: [{ ability: 'WIS', increase: 1 }],
    })
    const wisSkills = (['Insight', 'Medicine', 'Perception', 'Survival', 'AnimalHandling'] as const)
    const proficient = wisSkills.find(name => cleric.skills[name].proficient)
    const untrained = wisSkills.find(name => !cleric.skills[name].proficient)!
    expect(leveled.proficiencyBonus).toBe(3)
    expect(leveled.abilities.WIS.modifier).toBe(3)
    if (proficient) expect(leveled.skills[proficient].value).toBe(cleric.skills[proficient].value + 2)
    expect(leveled.skills[untrained].value).toBe(cleric.skills[untrained].value + 1)
    expect(leveled.spellcasting?.spellSaveDC).toBe(8 + 3 + 3)
    expect(cleric.abilities.WIS.score).toBe(15)
  })

  it('takes a level-up record back on level down', () => {
    const cleric = create({ classSlug: 'cleric', level: 4, edition: '2014', scores: { WIS: 15 } })
    const leveled = applyLevelUp(cleric, calculateLevelUpData(cleric)!, {
      hpGained: 5,
      asiChoices: [{ ability: 'WIS', increase: 1 }],
      spellsLearned: ['guidance'],
    })
    const record = leveled.levelHistory![leveled.levelHistory!.length - 1]
    const undone = refreshDerivedStats(leveled, {
      ...undoLevelUpRecord({ ...leveled, level: 4 }, record),
      proficiencyBonus: 2,
    })
    expect(undone.abilities.WIS.score).toBe(cleric.abilities.WIS.score)
    expect(undone.skills.Perception.value).toBe(cleric.skills.Perception.value)
    expect(undone.spellcasting?.spellSaveDC).toBe(cleric.spellcasting?.spellSaveDC)
  })

  it('offers the 2014 subclass at the class subclass level', () => {
    const fighter = create({ level: 2 })
    expect(calculateLevelUpData(fighter)!.choices.some(choice => choice.type === 'subclass')).toBe(true)
  })
})
