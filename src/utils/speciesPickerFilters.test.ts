import { describe, expect, it } from 'vitest'
import { getAllSpecies } from '../services/dataService'
import {
  filterPickerSpecies,
  groupPickerSpecies,
  speciesVersionLabels,
  uniqueSpeciesNames,
  type SpeciesPickerEntry,
  type SpeciesPickerFilters,
} from './speciesPickerFilters'

const filters = (over: Partial<SpeciesPickerFilters> = {}): SpeciesPickerFilters => ({
  search: '',
  groups: [],
  sources: [],
  tags: [],
  sort: 'name',
  ...over,
})

const species = (over: Partial<SpeciesPickerEntry> & Pick<SpeciesPickerEntry, 'slug' | 'name'>): SpeciesPickerEntry => ({
  edition: '2014',
  source: 'PHB',
  speed: 30,
  expanded: true,
  ...over,
})

const pool = [
  species({ slug: 'human', name: 'Human', core: true, expanded: false, edition: '2014' }),
  species({ slug: 'elf-2024', name: 'Elf', edition: '2024', source: 'PHB 2024', core: true, expanded: false, speed: 30 }),
  species({
    slug: 'bullywug',
    name: 'Bullywug',
    source: 'DMG',
    speed: 20,
    tags: ['monstrous', 'legacy'],
    species_traits: ['Amphibious'],
  }),
  species({ slug: 'eladrin', name: 'Eladrin', source: 'MPMM', tags: ['fey'], speed: 30 }),
]

describe('filterPickerSpecies', () => {
  it('keeps core and expanded species in one list', () => {
    expect(filterPickerSpecies(pool, filters()).map(entry => entry.slug)).toEqual([
      'bullywug',
      'eladrin',
      'elf-2024',
      'human',
    ])
  })

  it('filters by group, book, and tag', () => {
    expect(filterPickerSpecies(pool, filters({ groups: ['core'] })).map(entry => entry.slug)).toEqual(['elf-2024', 'human'])
    expect(filterPickerSpecies(pool, filters({ sources: ['DMG'] })).map(entry => entry.slug)).toEqual(['bullywug'])
    expect(filterPickerSpecies(pool, filters({ tags: ['fey'] })).map(entry => entry.slug)).toEqual(['eladrin'])
  })

  it('matches every search word and sorts by speed', () => {
    expect(filterPickerSpecies(pool, filters({ search: 'amphibious bully' })).map(entry => entry.slug)).toEqual(['bullywug'])
    const bySpeed = filterPickerSpecies(pool, filters({ sort: 'speed' })).map(entry => entry.slug)
    expect(bySpeed[0]).not.toBe('bullywug')
    expect(bySpeed[bySpeed.length - 1]).toBe('bullywug')
  })
})

describe('groupPickerSpecies', () => {
  const dragonborn = [
    species({ slug: 'dragonborn', name: 'Dragonborn', source: 'PHB' }),
    species({ slug: 'dragonborn-chromatic', name: 'Dragonborn (Chromatic)', source: 'FTD' }),
    species({ slug: 'dragonborn-gem', name: 'Dragonborn (Gem)', source: 'FTD' }),
    species({ slug: 'elf-pallid', name: 'Elf (Pallid)', source: 'EGW' }),
    species({ slug: 'human', name: 'Human', source: 'PHB' }),
    species({ slug: 'human-2024', name: 'Human', edition: '2024', source: 'PHB 2024', core: true, expanded: false }),
  ]

  it('folds same-name printings into one uniquely labeled row', () => {
    const groups = groupPickerSpecies(dragonborn)
    const dragonbornRow = groups.find(group => group.key === 'dragonborn')
    expect(dragonbornRow?.members.map(member => member.slug)).toEqual([
      'dragonborn',
      'dragonborn-chromatic',
      'dragonborn-gem',
    ])
    expect(groups.map(group => group.label)).toEqual(['Dragonborn', 'Elf (Pallid)', 'Human (2014)', 'Human (2024)'])
    expect(new Set(groups.map(group => group.label)).size).toBe(groups.length)
  })

  it('names each version inside a row differently', () => {
    const row = groupPickerSpecies(dragonborn).find(group => group.key === 'dragonborn')!
    const labels = [...speciesVersionLabels(row.members).values()]
    expect(labels).toEqual([
      "Player's Handbook (2014)",
      "Chromatic — Fizban's Treasury of Dragons",
      "Gem — Fizban's Treasury of Dragons",
    ])
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('keeps one copy when the same slug is listed twice', () => {
    const groups = groupPickerSpecies([dragonborn[0], dragonborn[0]])
    expect(groups).toHaveLength(1)
    expect(groups[0].members).toHaveLength(1)
  })

  it('gives every species in each edition one row and a unique name', () => {
    for (const edition of ['2014', '2024'] as const) {
      const list = getAllSpecies(edition)
      const names = uniqueSpeciesNames(list)
      expect(new Set(names.values()).size).toBe(list.length)
      const groups = groupPickerSpecies(list)
      expect(new Set(groups.map(group => group.label)).size).toBe(groups.length)
      const slugs = groups.flatMap(group => group.members.map(member => member.slug)).sort()
      expect(slugs).toEqual(list.map(entry => entry.slug).sort())
      for (const group of groups) {
        const versions = [...speciesVersionLabels(group.members).values()]
        expect(new Set(versions).size).toBe(versions.length)
      }
    }
  })
})
