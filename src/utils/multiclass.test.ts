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
    expect(leveled.spellcasting?.cantripsKnown).toEqual(['fire-bolt-2014', 'mage-hand-2014', 'light-2014'])
    expect(leveled.spellcasting?.spellbook).toEqual(['magic-missile-2014', 'shield-2014'])
    expect(leveled.spellcasting?.preparedSpells).toEqual(['magic-missile-2014', 'shield-2014'])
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

  it('shows a spell learned under the other edition slug as chosen', () => {
    const ranger = create({ classSlug: 'ranger', level: 2, edition: '2014' })
    const learned = {
      ...ranger,
      spellcasting: { ...ranger.spellcasting!, spellsKnown: ['hunters-mark'] },
    }
    expect(characterSpellChoices(learned)?.selectedSpells).toContain("hunter's-mark-2014")
  })

  it('stores a leveled spell as this edition and shows it chosen', () => {
    const ranger = create({ classSlug: 'ranger', level: 2, edition: '2014' })
    const leveled = applyLevelUp(ranger, calculateLevelUpData(ranger)!, {
      hpGained: 4,
      spellsLearned: ['hunters-mark'],
    })
    expect(leveled.spellcasting?.spellsKnown).toContain("hunter's-mark-2014")
    expect(characterSpellChoices(leveled)?.selectedSpells).toContain("hunter's-mark-2014")
  })

  it('shows the spells a wizard just added to the spellbook as chosen', () => {
    const wizard = create({ classSlug: 'wizard', level: 1, edition: '2014', scores: { INT: 16 } })
    const withBook = {
      ...wizard,
      spellcasting: {
        ...wizard.spellcasting!,
        spellbook: ['mage-armor'],
        preparedSpells: ['mage-armor'],
      },
    }
    const leveled = applyLevelUp(withBook, calculateLevelUpData(withBook)!, {
      hpGained: 4,
      spellsLearned: ['shield'],
    })
    expect(leveled.spellcasting?.spellbook).toEqual(expect.arrayContaining(['mage-armor', 'shield-2014']))
    expect(leveled.spellcasting?.preparedSpells).toEqual(expect.arrayContaining(['mage-armor', 'shield-2014']))
    expect(characterSpellChoices(leveled)?.selectedSpells).toEqual(expect.arrayContaining(['shield-2014', 'mage-armor-2014']))
  })

  it('checks a wizard spell already saved in the book from the last level-up', () => {
    const wizard = create({ classSlug: 'wizard', level: 2, edition: '2014', scores: { INT: 16 } })
    const saved = {
      ...wizard,
      levelHistory: [{ level: 2, hpGained: 4, timestamp: 't', featuresGained: [], spellsLearned: ['shield'] }],
      spellcasting: {
        ...wizard.spellcasting!,
        spellbook: ['mage-armor', 'shield'],
        preparedSpells: ['mage-armor'],
      },
    }
    expect(characterSpellChoices(saved)?.selectedSpells).toEqual(expect.arrayContaining(['shield-2014', 'mage-armor-2014']))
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

describe('2014 level-up', () => {
  it('grants Extra Attack when a fighter reaches level 5', () => {
    const fighter = create({ classSlug: 'fighter', level: 4 })
    const data = calculateLevelUpData(fighter)!
    expect(data.features.map(feature => feature.name)).toContain('Extra Attack')
    expect(data.features.length).toBeGreaterThan(0)
    const leveled = applyLevelUp(fighter, data, { hpGained: 6 })
    expect(leveled.featuresAndTraits.classFeatures).toContain('Extra Attack')
  })

  it('offers a rogue an ability increase at level 10 and expertise at level 6', () => {
    const beforeTen = create({ classSlug: 'rogue', level: 9 })
    const tenth = calculateLevelUpData(beforeTen)!
    expect(tenth.choices.some(choice => choice.type === 'asi')).toBe(true)
    expect(tenth.choices.some(choice => choice.type === 'skill-expertise')).toBe(false)

    const beforeSix = create({ classSlug: 'rogue', level: 5 })
    beforeSix.skills.Stealth.proficient = true
    beforeSix.skills.Acrobatics.proficient = true
    const sixth = calculateLevelUpData(beforeSix)!
    expect(sixth.choices.find(choice => choice.type === 'skill-expertise')?.count).toBe(2)
    const leveled = applyLevelUp(beforeSix, sixth, { hpGained: 5, expertiseChosen: ['Stealth', 'Acrobatics'] })
    expect(leveled.expertiseSkills).toEqual(expect.arrayContaining(['Stealth', 'Acrobatics']))
    expect(leveled.skills.Stealth.expertise).toBe(true)
  })

  it('adds two wizard spells and no cantrip from level 1 to 2', () => {
    const wizard = create({ classSlug: 'wizard', level: 1, scores: { INT: 16 } })
    const spells = calculateLevelUpData(wizard)!.choices.filter(choice => choice.type === 'spells')
    expect(spells).toEqual([
      expect.objectContaining({ count: 2, description: expect.stringMatching(/2 wizard spells/i) }),
    ])
    expect(spells.some(choice => choice.description.toLowerCase().includes('cantrip'))).toBe(false)
  })

  it('does not ask a cleric to learn spells at level 2', () => {
    const cleric = create({ classSlug: 'cleric', level: 1, scores: { WIS: 14 } })
    const spells = calculateLevelUpData(cleric)!.choices.filter(choice => choice.type === 'spells')
    expect(spells).toEqual([])
  })

  it('offers a bard two spells from any class at level 10', () => {
    const bard = create({ classSlug: 'bard', level: 9, scores: { CHA: 16 } })
    const secrets = calculateLevelUpData(bard)!.choices.find(choice =>
      choice.type === 'spells' && choice.description.toLowerCase().includes('any class')
    )
    expect(secrets).toEqual(expect.objectContaining({ count: 2 }))
  })

  it('offers 1 hit point when Constitution would reduce the average below 1', () => {
    const wizard = create({ classSlug: 'wizard', level: 1, scores: { CON: 1, INT: 16 } })
    expect(calculateLevelUpData(wizard)!.averageHpGain).toBe(1)
  })

  it('sets a monk’s ki to the new class level', () => {
    const monk = create({ classSlug: 'monk', level: 2 })
    const leveled = applyLevelUp(monk, calculateLevelUpData(monk)!, { hpGained: 5 })
    expect(leveled.resources?.find(resource => resource.id === 'ki')?.maxUses).toBe(3)
  })
})

describe('2024 level-up', () => {
  const spellChoices = (character: ReturnType<typeof create>) =>
    calculateLevelUpData(character)!.choices.filter(choice => choice.type === 'spells')

  it('offers 1 hit point when Constitution would reduce the average below 1', () => {
    const wizard = create({ edition: '2024', classSlug: 'wizard', level: 1, scores: { CON: 1, INT: 16 } })
    expect(calculateLevelUpData(wizard)!.averageHpGain).toBe(1)
  })

  it('offers a wizard one cantrip and two spellbook spells from level 3 to 4', () => {
    const wizard = create({ edition: '2024', classSlug: 'wizard', level: 3, scores: { INT: 16 } })
    const spells = spellChoices(wizard)
    expect(spells).toEqual([
      expect.objectContaining({ count: 1, description: expect.stringMatching(/cantrip/i) }),
      expect.objectContaining({ count: 2, description: expect.stringMatching(/2 wizard spells/i) }),
    ])
    expect(calculateLevelUpData(wizard)!.newCantripsKnown).toBe(4)
    expect(spells.some(choice => choice.description === 'Learn new spells')).toBe(false)
  })

  it('does not ask a cleric to learn spells at level 2 and offers a domain at level 3', () => {
    const cleric = create({ edition: '2024', classSlug: 'cleric', level: 1, scores: { WIS: 14 } })
    const second = calculateLevelUpData(cleric)!
    expect(second.choices.filter(choice => choice.type === 'spells')).toEqual([])
    expect(second.choices.some(choice => choice.type === 'subclass')).toBe(false)

    const domain = calculateLevelUpData(create({ edition: '2024', classSlug: 'cleric', level: 2, scores: { WIS: 14 } }))!
    expect(domain.choices.some(choice => choice.type === 'subclass')).toBe(true)
  })

  it('offers a bard one spell from the bard, cleric, druid, or wizard list at level 10', () => {
    const bard = create({ edition: '2024', classSlug: 'bard', level: 9, scores: { CHA: 16 } })
    const secrets = spellChoices(bard).find(choice => choice.description.includes('Wizard list'))
    expect(secrets).toEqual(expect.objectContaining({ count: 1 }))
  })

  it('offers a bard one spell from any class at level 18', () => {
    const bard = create({ edition: '2024', classSlug: 'bard', level: 17, scores: { CHA: 16 } })
    const secrets = spellChoices(bard).find(choice => choice.description.toLowerCase().includes('any class'))
    expect(secrets).toEqual(expect.objectContaining({ type: 'spells' }))
  })

  it('offers a fighter an Epic Boon and no ability increase at level 19', () => {
    const fighter = create({ edition: '2024', classSlug: 'fighter', level: 18 })
    const choices = calculateLevelUpData(fighter)!.choices
    expect(choices.some(choice => choice.type === 'feat')).toBe(true)
    expect(choices.some(choice => choice.type === 'asi')).toBe(false)
  })

  it('sets barbarian rage uses to the new proficiency bonus', () => {
    const barbarian = create({ edition: '2024', classSlug: 'barbarian', level: 4 })
    const leveled = applyLevelUp(barbarian, calculateLevelUpData(barbarian)!, { hpGained: 1 })
    expect(leveled.resources?.find(resource => resource.id === 'rage')?.maxUses).toBe(3)
  })

  it('sets a monk’s focus to the new class level', () => {
    const monk = create({ edition: '2024', classSlug: 'monk', level: 2 })
    const leveled = applyLevelUp(monk, calculateLevelUpData(monk)!, { hpGained: 5 })
    const focus = leveled.resources?.find(resource => resource.id === 'ki')
    expect(focus?.maxUses).toBe(3)
    expect(focus?.name).toBe("Monk's Focus")
  })

  it('does not ask a 2024 ranger to learn spells, and still asks a 2014 ranger', () => {
    const ranger = create({ edition: '2024', classSlug: 'ranger', level: 1, scores: { WIS: 14 } })
    const leveled = spellChoices(ranger).filter(choice => !choice.description.toLowerCase().includes('cantrip'))
    expect(leveled).toEqual([])

    const classic = create({ edition: '2014', classSlug: 'ranger', level: 1, scores: { WIS: 14 } })
    expect(spellChoices(classic).some(choice => choice.type === 'spells')).toBe(true)
  })

  it('opens class options for a warlock and does not ask them to learn leveled spells', () => {
    const warlock = create({ edition: '2024', classSlug: 'warlock', level: 1, scores: { CHA: 16 } })
    const data = calculateLevelUpData(warlock)!
    expect(getLevelUpSteps(data)).toContain('optional-features')
    const leveled = data.choices.filter(choice =>
      choice.type === 'spells' && !choice.description.toLowerCase().includes('cantrip')
    )
    expect(leveled).toEqual([])
  })

  it('saves a level 1 ranger as a prepared caster with a 1st-level slot', () => {
    const ranger = create({ edition: '2024', classSlug: 'ranger', level: 1, scores: { WIS: 14 } })
    expect(ranger.spellcasting?.spellcastingType).toBe('prepared')
    expect(ranger.spellcasting?.spellSlots?.[1] ?? 0).toBeGreaterThan(0)
  })

  it('uses the 2024 bard spells-known column on the sheet', () => {
    const bard = create({ edition: '2024', classSlug: 'bard', level: 10, scores: { CHA: 16 } })
    expect(characterSpellChoices(bard)?.spellLimit).toBe(15)
    const classic = create({ edition: '2014', classSlug: 'bard', level: 10, scores: { CHA: 16 } })
    expect(characterSpellChoices(classic)?.spellLimit).toBe(14)
  })

  it('gives a level 5 barbarian rage uses equal to the proficiency bonus', () => {
    const barbarian = create({ edition: '2024', classSlug: 'barbarian', level: 5 })
    expect(barbarian.resources?.find(resource => resource.id === 'rage')?.maxUses).toBe(3)
  })

  it('keeps both Magical Secrets features when a bard reaches level 18', () => {
    const bard = create({ edition: '2024', classSlug: 'bard', level: 17, scores: { CHA: 16 } })
    const leveled = applyLevelUp(bard, calculateLevelUpData(bard)!, { hpGained: 1 })
    expect(leveled.featuresAndTraits.classFeatures).toContain('Magical Secrets')
    expect(leveled.featuresAndTraits.classFeatures).toContain('Magical Secrets (18)')
  })

  it('stores a mystic arcanum without adding it to prepared spells', () => {
    const warlock = create({ edition: '2024', classSlug: 'warlock', level: 10, scores: { CHA: 16 } })
    const data = calculateLevelUpData(warlock)!
    const choice = data.choices.find(item => item.type === 'mystic-arcanum')
    expect(choice?.description).toMatch(/6th-level/)
    const leveled = applyLevelUp(warlock, data, {
      hpGained: 1,
      mysticArcanumChosen: { level: 6, slug: 'circle-of-death' },
    })
    expect(leveled.mysticArcanum).toEqual([{ level: 6, slug: 'circle-of-death' }])
    expect(leveled.spellcasting?.preparedSpells ?? []).not.toContain('circle-of-death')
  })
})
