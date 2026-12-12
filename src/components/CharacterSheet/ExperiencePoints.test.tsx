import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { Character } from '../../types/dnd'
import { ExperiencePoints } from './ExperiencePoints'

const ranger = {
  id: 'brandis',
  name: 'Brandis',
  level: 3,
  experiencePoints: 800,
} as Character

describe('ExperiencePoints', () => {
  it('adds the entered experience to the character', () => {
    const onUpdateCharacter = vi.fn()
    render(
      <ExperiencePoints character={ranger} onUpdateCharacter={onUpdateCharacter} onLevelUp={vi.fn()} />,
    )

    fireEvent.change(screen.getByLabelText('Experience to add'), { target: { value: '100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add XP' }))

    expect(onUpdateCharacter).toHaveBeenCalledWith(expect.objectContaining({ experiencePoints: 900 }))
    expect(screen.queryByRole('button', { name: 'Level up to 4' })).toBeNull()
  })

  it('opens the level-up wizard once the character has enough XP', () => {
    const onLevelUp = vi.fn()
    render(
      <ExperiencePoints
        character={{ ...ranger, experiencePoints: 2700 }}
        onUpdateCharacter={vi.fn()}
        onLevelUp={onLevelUp}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Level up to 4' }))
    expect(onLevelUp).toHaveBeenCalledWith('brandis')
  })

  it('does not offer another level at level 20', () => {
    render(
      <ExperiencePoints
        character={{ ...ranger, level: 20, experiencePoints: 355000 }}
        onUpdateCharacter={vi.fn()}
        onLevelUp={vi.fn()}
      />,
    )

    expect(screen.getByText('Maximum level')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Level up/ })).toBeNull()
  })
})
