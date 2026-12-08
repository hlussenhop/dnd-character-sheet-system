import { describe, it, expect } from 'vitest'
import type { CharacterCreationData } from '../types/dnd'
import { BACKGROUNDS } from '../services/dataService'
import { calculateCharacterStats } from './characterCreationUtils'
import { applyLevelUp, calculateLevelUpData } from './levelUpUtils'

const create = (classSlug: string, level: number, edition: '2014' | '2024' = '2014') =>
  calculateCharacterStats({
    name: 'Test',
    level,
    edition,
    classSlug,
    speciesSlug: 'human',
    abilities: { STR: 10, DEX: 14, CON: 14, INT: 16, WIS: 14, CHA: 14 },
    abilityScoreMethod: 'custom',
    background: (BACKGROUNDS.find(b => b.edition === edition) ?? BACKGROUNDS[0]).slug,
    alignment: 'Neutral Good',
    selectedSkills: [],
    selectedMusicalInstruments: [],
    equipmentChoices: [],
    hpCalculationMethod: 'max',
    spellSelection: { selectedCantrips: [], preparedSpells: [], knownSpells: [], spellbook: [] },
  } as unknown as CharacterCreationData)

describe('single-class 2014 caster level-up', () => {
  it.each([
    ['artificer', [0, 4, 2, 0]],
    ['wizard', [0, 4, 3, 2]],
    ['cleric', [0, 4, 3, 2]],
    ['sorcerer', [0, 4, 3, 2]],
  ])('updates %s spell slots at level 5', (classSlug, slots) => {
    const character = create(classSlug as string, 4)
    const data = calculateLevelUpData(character)!
    expect(data.newSpellSlots).toBeDefined()
    const leveled = applyLevelUp(character, data, { hpGained: 5 })
    expect(leveled.spellcasting?.spellSlots.slice(0, 4)).toEqual(slots)
  })

  it('gives the 2014 artificer its third cantrip at level 10', () => {
    const data = calculateLevelUpData(create('artificer', 9))!
    expect(data.newCantripsKnown).toBe(3)
    expect(data.choices.some(choice => choice.type === 'spells')).toBe(true)
  })

  it('leaves non-casters without spell changes', () => {
    const data = calculateLevelUpData(create('fighter', 4))!
    expect(data.newSpellSlots).toBeUndefined()
    expect(data.choices.some(choice => choice.type === 'spells')).toBe(false)
  })
})
