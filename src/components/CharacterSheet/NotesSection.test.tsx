import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Character } from '../../types/dnd'
import { NotesSection } from './NotesSection'

const character = { id: 'hero', notes: [] } as unknown as Character

describe('NotesSection', () => {
  it('saves a titled note when the fields are left', async () => {
    const onUpdateCharacter = vi.fn()
    const user = userEvent.setup()
    render(<NotesSection character={character} onUpdateCharacter={onUpdateCharacter} />)

    expect(screen.getByText('Notes you write here stay with this character.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add a note' }))

    await user.type(screen.getByLabelText('Note title'), 'The innkeeper')
    await user.type(screen.getByPlaceholderText('Write a note'), 'Owes us a room')
    await user.tab()

    const saved = onUpdateCharacter.mock.lastCall?.[0] as Character
    expect(saved.notes).toEqual([
      expect.objectContaining({ title: 'The innkeeper', body: 'Owes us a room' }),
    ])
  })

  it('lays notes out in the chosen number of columns', async () => {
    const user = userEvent.setup()
    render(<NotesSection character={character} onUpdateCharacter={vi.fn()} />)

    expect(document.querySelector('[data-columns="1"]')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: '3 columns' }))
    expect(document.querySelector('[data-columns="3"]')).toBeTruthy()
    expect(screen.getByRole('button', { name: '3 columns' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('removes a note', async () => {
    const onUpdateCharacter = vi.fn()
    const user = userEvent.setup()
    const withNote = {
      ...character,
      notes: [{ id: 'n1', title: 'Quest', body: 'Find the bell' }],
    } as Character
    render(<NotesSection character={withNote} onUpdateCharacter={onUpdateCharacter} />)

    await user.click(screen.getByRole('button', { name: 'Delete Quest' }))
    expect(onUpdateCharacter).toHaveBeenCalledWith(expect.objectContaining({ notes: [] }))
  })
})
