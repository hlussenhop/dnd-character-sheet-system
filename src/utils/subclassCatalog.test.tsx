import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { CharacterCreationData } from '../types/dnd'
import { loadClasses, BACKGROUNDS } from '../services/dataService'
import { SubclassFeatureList } from '../components/CharacterSheet/SubclassFeatureList'
import { calculateCharacterStats } from './characterCreationUtils'
import { applyLevelUp, calculateLevelUpData, getLevelUpSteps, undoLevelUpRecord } from './levelUpUtils'
import {
  missingSubclassFeatureChoices,
  subclassFeatureChoiceKey,
  subclassFeatureDescription,
  subclassFeatureGroups,
  subclassFeatureMenusAtLevel,
  subclassFeatureMenusUpToLevel,
} from './subclassCatalog'

const create = (overrides: Partial<CharacterCreationData>) => {
  const edition = overrides.edition ?? '2014'
  return calculateCharacterStats({
    name: 'Test',
    level: 1,
    edition,
    speciesSlug: 'human',
    classSlug: 'fighter',
    abilities: { STR: 10, DEX: 14, CON: 14, INT: 10, WIS: 10, CHA: 10 },
    abilityScoreMethod: 'custom',
    background: (BACKGROUNDS.find(b => b.edition === edition) ?? BACKGROUNDS[0]).slug,
    alignment: 'Neutral Good',
    selectedSkills: [],
    selectedMusicalInstruments: [],
    equipmentChoices: [],
    hpCalculationMethod: 'max',
    spellSelection: { cantrips: [], spells: [], selectedCantrips: [], selectedSpells: [] },
    ...overrides,
  } as unknown as CharacterCreationData)
}

const preyKey = subclassFeatureChoiceKey('hunter', "Hunter's Prey", 3)
const totemKey = subclassFeatureChoiceKey('totem-warrior', 'Totem Spirit', 3)

describe('choose-one subclass features', () => {
  it('marks the chosen Hunter option and keeps the others visible', () => {
    const hunter = create({
      classSlug: 'ranger',
      subclassSlug: 'hunter',
      level: 3,
      edition: '2014',
      subclassFeatureChoices: { [preyKey]: 'Colossus Slayer' },
    })
    expect(hunter.subclassFeatureChoices?.[preyKey]).toBe('Colossus Slayer')
    expect(hunter.srdFeatures?.subclassFeatures.map(feature => feature.name)).toEqual(
      expect.arrayContaining(['Colossus Slayer', 'Giant Killer', 'Horde Breaker', "Hunter's Prey"]),
    )

    const level3 = subclassFeatureGroups('ranger', 'hunter', 3, hunter.subclassFeatureChoices).find(group => group.level === 3)
    const prey = level3?.rows.find(row => row.name === "Hunter's Prey")
    expect(level3?.rows.map(row => row.name)).toEqual(["Hunter's Prey"])
    expect(prey?.options?.map(option => [option.label, option.selected])).toEqual([
      ['Colossus Slayer', true],
      ['Giant Killer', false],
      ['Horde Breaker', false],
    ])

    render(<SubclassFeatureList character={hunter} onFeatureClick={() => {}} onUpdateCharacter={() => {}} />)
    expect(screen.getByText('Selected').closest('[data-status]')?.textContent).toMatch(/Colossus Slayer/)
    expect(screen.getAllByText('Unselected')).toHaveLength(2)
    expect(screen.queryByLabelText("Choose Hunter's Prey")).toBeNull()
  })

  it('nests totem animals and leaves Spirit Seeker as its own level 3 feature', () => {
    const groups = subclassFeatureGroups('barbarian', 'totem-warrior', 3, { [totemKey]: 'Bear' })
    const level3 = groups.find(group => group.level === 3)
    expect(level3?.rows.map(row => row.name)).toEqual(['Spirit Seeker', 'Totem Spirit'])
    expect(level3?.rows.find(row => row.name === 'Spirit Seeker')?.options).toBeUndefined()
    const totem = level3?.rows.find(row => row.name === 'Totem Spirit')
    expect(totem?.options?.find(option => option.id === 'Bear')?.selected).toBe(true)
    expect(totem?.options?.filter(option => !option.selected).map(option => option.id)).toEqual(['Eagle', 'Elk', 'Tiger', 'Wolf'])
    expect(totem?.repeatable).toBe(false)
  })

  it('does not turn a per-use rage option or a targeting line into a menu', () => {
    expect(subclassFeatureMenusAtLevel('barbarian', 'wild-heart-2024', 3)).toEqual([])
    expect(subclassFeatureMenusAtLevel('barbarian', 'wild-heart-2024', 14)).toEqual([])
    const wilds = subclassFeatureGroups('barbarian', 'wild-heart-2024', 14).flatMap(group => group.rows)
    expect(wilds.find(row => row.name === 'Rage of the Wilds')?.options).toBeUndefined()
    expect(wilds.find(row => row.name === 'Power of the Wilds')?.options).toBeUndefined()
    expect(wilds.map(row => row.name)).not.toContain('Path of the Wild Heart')

    const aspect = subclassFeatureMenusAtLevel('barbarian', 'wild-heart-2024', 6)
    expect(aspect.map(menu => menu.name)).toEqual(['Aspect of the Wilds'])
    expect(aspect[0].repeatable).toBe(true)
    expect(aspect[0].options).toHaveLength(3)

    expect(subclassFeatureMenusUpToLevel('barbarian', 'storm-herald', 20)).toEqual([])
    const tundra = subclassFeatureGroups('barbarian', 'storm-herald', 14)
      .flatMap(group => group.rows)
      .find(row => row.name === 'Tundra' && row.level === 14)
    expect(tundra?.description).toMatch(/choose one creature/i)
    expect(tundra?.options).toBeUndefined()
  })

  it('keeps a 2024 inline option as its own paragraph and still lets it be replaced', () => {
    const menus = subclassFeatureMenusAtLevel('ranger', 'hunter-2024', 3)
    expect(menus[0].name).toBe("Hunter's Prey")
    expect(menus[0].repeatable).toBe(true)
    const label = menus[0].options[0].label
    expect(subclassFeatureDescription('ranger', 'hunter-2024', label)).toBe(menus[0].options[0].description)
    expect(subclassFeatureDescription('ranger', 'hunter-2024', label)).not.toMatch(/Once on each of your turns/)
    expect(subclassFeatureDescription('ranger', 'hunter-2024', "Hunter's Prey")).not.toMatch(/1d8/)

    const hunter = create({
      classSlug: 'ranger',
      subclassSlug: 'hunter-2024',
      level: 3,
      edition: '2024',
      subclassFeatureChoices: { [menus[0].key]: menus[0].options[0].id },
    })
    render(<SubclassFeatureList character={hunter} onFeatureClick={() => {}} onUpdateCharacter={() => {}} />)
    expect(screen.getByLabelText("Choose Hunter's Prey")).toBeTruthy()
  })

  it('asks for the new menu on level-up and stores that one choice', () => {
    expect(loadClasses('2014').some(cls => cls.slug === 'ranger')).toBe(true)
    const ranger = create({ classSlug: 'ranger', subclassSlug: 'hunter', level: 6, edition: '2014', subclassFeatureChoices: { [preyKey]: 'Colossus Slayer' } })
    const data = calculateLevelUpData(ranger)!
    const menus = subclassFeatureMenusAtLevel('ranger', ranger.subclass, data.toClassLevel ?? data.toLevel)
    expect(menus.map(menu => menu.name)).toEqual(['Defensive Tactics'])
    const steps = getLevelUpSteps(data, menus)
    expect(steps.indexOf('feature-option-0')).toBeGreaterThan(steps.indexOf('hp'))
    expect(missingSubclassFeatureChoices('ranger', 'hunter', 7, ranger.subclassFeatureChoices)).toEqual(['Defensive Tactics'])

    const leveled = applyLevelUp(ranger, data, {
      hpGained: data.averageHpGain,
      subclassFeatureChoices: { [menus[0].key]: 'Escape the Horde' },
    })
    expect(leveled.subclassFeatureChoices).toEqual({
      [preyKey]: 'Colossus Slayer',
      [menus[0].key]: 'Escape the Horde',
    })
    const history = leveled.levelHistory!
    const undone = undoLevelUpRecord(leveled, history[history.length - 1])
    expect(undone.subclassFeatureChoices).toEqual({ [preyKey]: 'Colossus Slayer' })
  })
})
