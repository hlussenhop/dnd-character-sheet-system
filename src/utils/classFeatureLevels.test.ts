import { describe, it, expect } from 'vitest'
import type { Character } from '../types/dnd'
import { optionalFeatureRows, sheetClassFeatures } from './classFeatureLevels'

const character = (overrides: Partial<Character>): Character => ({
  class: 'Fighter',
  classSlug: 'fighter',
  edition: '2024',
  level: 2,
  subclass: null,
  featuresAndTraits: {
    personality: '',
    ideals: '',
    bonds: '',
    flaws: '',
    classFeatures: ['Second Wind', 'Weapon Mastery', 'Action Surge', 'Tactical Mind'],
    speciesTraits: [],
  },
  fightingStyle: 'archery',
  ...overrides,
} as Character)

describe('class feature levels', () => {
  it('groups a fighter’s class features by the level they were gained', () => {
    const rows = sheetClassFeatures(character({})).classRows
    expect(rows.find(row => row.name === 'Second Wind')?.level).toBe(1)
    expect(rows.find(row => row.name === 'Weapon Mastery')?.level).toBe(1)
    expect(rows.find(row => row.name === 'Action Surge')?.level).toBe(2)
    expect(rows.find(row => row.name === 'Tactical Mind')?.level).toBe(2)
  })

  it('labels Archery with the level the class gains a fighting style', () => {
    expect(optionalFeatureRows(character({}))).toEqual([{ name: 'Archery', level: 1 }])
    const ranger = optionalFeatureRows(character({
      class: 'Ranger',
      classSlug: 'ranger',
      level: 2,
      featuresAndTraits: {
        personality: '',
        ideals: '',
        bonds: '',
        flaws: '',
        classFeatures: [],
        speciesTraits: [],
        backgroundFeatures: [],
        musicalInstrumentProficiencies: [],
      },
    }))
    expect(ranger).toEqual([{ name: 'Archery', level: 2 }])
  })
})
