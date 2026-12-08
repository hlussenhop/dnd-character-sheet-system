import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Character } from '../../types/dnd'
import { EquipmentManagerModal } from './EquipmentManagerModal'

const character = { id: 'hero', edition: '2014', inventory: [] } as unknown as Character

describe('EquipmentManagerModal filters', () => {
  it('filters the character edition catalog and leaves edition out of the controls', async () => {
    const user = userEvent.setup()
    render(
      <EquipmentManagerModal
        isOpen
        character={character}
        onClose={vi.fn()}
        onAddItems={vi.fn()}
      />
    )

    expect(screen.getByRole('heading', { name: 'Abacus' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    expect(screen.queryByRole('button', { name: 'Both editions' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Edition' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'rare' }))
    expect(screen.queryByRole('heading', { name: 'Abacus' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByRole('heading', { name: 'Abacus' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Gear' }))
    expect(screen.getByRole('heading', { name: 'Abacus' })).toBeInTheDocument()
    expect(screen.queryByText(/• Magic/)).not.toBeInTheDocument()
  })

  it('queues a custom item and leaves the add dialog open', async () => {
    const user = userEvent.setup()
    const onAddItems = vi.fn()
    const onClose = vi.fn()
    render(
      <EquipmentManagerModal
        isOpen
        character={character}
        onClose={onClose}
        onAddItems={onAddItems}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Custom Item' }))
    await user.type(screen.getByPlaceholderText("Grandfather's compass"), "Grandfather's compass")
    await user.click(screen.getByRole('button', { name: 'Add to list' }))

    expect(screen.getByRole('heading', { name: 'Equipment Manager' })).toBeInTheDocument()
    expect(screen.getByText("Grandfather's compass")).toBeInTheDocument()
    expect(onAddItems).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /Add to Inventory/ }))
    expect(onAddItems).toHaveBeenCalledWith([
      expect.objectContaining({
        kind: 'custom',
        quantity: 1,
        customItem: expect.objectContaining({ name: "Grandfather's compass" }),
      }),
    ])
  })
})
