import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import type { Character, CharacterCreationData } from '../../types/dnd'
import { BACKGROUNDS } from '../../services/dataService'
import { calculateCharacterStats } from '../../utils/characterCreationUtils'
import { AttacksAndActions } from './AttacksAndActions'

const fighter = (): Character => ({
  ...calculateCharacterStats({
    name: 'Test',
    level: 2,
    edition: '2024',
    classSlug: 'fighter',
    speciesSlug: 'human',
    abilities: { STR: 16, DEX: 14, CON: 14, INT: 10, WIS: 10, CHA: 10 },
    abilityScoreMethod: 'custom',
    background: BACKGROUNDS.find(b => b.edition === '2024')!.slug,
    alignment: 'Neutral Good',
    selectedSkills: [],
    selectedMusicalInstruments: [],
    equipmentChoices: [],
    hpCalculationMethod: 'max',
    spellSelection: { selectedCantrips: [], preparedSpells: [], knownSpells: [], spellbook: [] },
  } as unknown as CharacterCreationData),
  equippedWeapons: ['longsword'],
  weaponMastery: ['longsword'],
})

const renderCard = (character = fighter()) => {
  const onDiceRoll = vi.fn()
  const onUpdateCharacter = vi.fn()
  render(
    <AttacksAndActions
      character={character}
      setRollResult={() => {}}
      onDiceRoll={onDiceRoll}
      onUpdateCharacter={onUpdateCharacter}
    />,
  )
  return { onDiceRoll, onUpdateCharacter }
}

describe('AttacksAndActions', () => {
  it('rolls a weapon attack from the collapsed row', () => {
    const { onDiceRoll } = renderCard()
    fireEvent.click(screen.getByRole('button', { name: 'Attack: Longsword' }))
    expect(onDiceRoll).toHaveBeenCalledWith(expect.objectContaining({
      type: 'attack',
      notation: '1d20+5',
      damageNotation: '1d8+3',
    }))
  })

  it('expands a row to show its details', () => {
    renderCard()
    const row = screen.getByTestId('combat-option-weapon:longsword:0')
    const toggle = within(row).getAllByRole('button')[0]
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(within(row).queryByText('Properties:')).toBeNull()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(within(row).getByText('Properties:')).toBeInTheDocument()
    expect(within(row).getByText(/Sap \(mastery\)/)).toBeInTheDocument()
  })

  it('starts with spells and basic actions collapsed, and keeps filters folded', () => {
    renderCard()
    expect(screen.getByRole('button', { name: /^Filters$/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: /^Bonus Action \(/ })).toBeNull()
    expect(screen.getByRole('button', { name: /^Basic Actions section/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('combat-option-basic:dodge')).toBeNull()
    expect(screen.getByTestId('combat-option-weapon:longsword:0')).toBeInTheDocument()
  })

  it('filters by action cost and by type', () => {
    renderCard()
    fireEvent.click(screen.getByRole('button', { name: /^Filters$/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Bonus Action \(/ }))
    expect(screen.getByTestId('combat-option-class:second-wind')).toBeInTheDocument()
    expect(screen.queryByTestId('combat-option-weapon:longsword:0')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /^All costs/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Basic Actions \(/ }))
    expect(screen.getByTestId('combat-option-basic:dodge')).toBeInTheDocument()
    expect(screen.queryByTestId('combat-option-class:second-wind')).toBeNull()

    fireEvent.change(screen.getByLabelText('Search combat options'), { target: { value: 'zzz' } })
    expect(screen.getByText('No options match these filters.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByTestId('combat-option-weapon:longsword:0')).toBeInTheDocument()
  })

  it('spends a use of a limited feature', () => {
    const { onUpdateCharacter } = renderCard()
    const row = screen.getByTestId('combat-option-class:second-wind')
    fireEvent.click(within(row).getAllByRole('button')[0])
    fireEvent.click(within(row).getByRole('button', { name: /^Use \(2\/2/ }))
    const updated = onUpdateCharacter.mock.calls[0][0] as Character
    expect(updated.resources?.find(resource => resource.id === 'second-wind')?.currentUses).toBe(1)
  })

  it('collapses a whole group', () => {
    renderCard()
    fireEvent.click(screen.getByRole('button', { name: /^Attacks section/ }))
    expect(screen.queryByTestId('combat-option-weapon:longsword:0')).toBeNull()
  })
})
