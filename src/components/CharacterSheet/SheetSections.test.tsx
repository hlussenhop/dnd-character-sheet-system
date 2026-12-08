import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FEATURES_SECTION_ID, INVENTORY_SECTION_ID, NOTES_SECTION_ID, SPELLS_SECTION_ID, SheetSections } from './SheetSections'

describe('SheetSections', () => {
  it('puts the sheet sections on one page and jumps to a section', async () => {
    const user = userEvent.setup()
    const scroll = vi.fn()
    HTMLElement.prototype.scrollIntoView = scroll
    render(
      <SheetSections
        showSpells
        sheet={<p>Ability scores</p>}
        features={<p>Second Wind</p>}
        inventory={<p>Longsword</p>}
        spells={<p>Fire Bolt</p>}
        notes={<p>The innkeeper</p>}
      />
    )

    expect(screen.getByText('Ability scores')).toBeInTheDocument()
    expect(screen.getByText('Second Wind')).toBeInTheDocument()
    expect(screen.getByText('Longsword')).toBeInTheDocument()
    expect(screen.getByText('Fire Bolt')).toBeInTheDocument()
    expect(screen.getByText('The innkeeper')).toBeInTheDocument()
    expect(screen.getAllByRole('separator')).toHaveLength(4)

    await user.click(screen.getByRole('button', { name: 'Inventory' }))
    expect(scroll).toHaveBeenCalled()
    expect(document.getElementById(INVENTORY_SECTION_ID)).toBeInTheDocument()
    expect(document.getElementById(FEATURES_SECTION_ID)).toBeInTheDocument()
    expect(document.getElementById(NOTES_SECTION_ID)).toBeInTheDocument()
    expect(document.getElementById(SPELLS_SECTION_ID)).toBeInTheDocument()
  })

  it('leaves spells off the sheet when the character has none', () => {
    render(
      <SheetSections
        showSpells={false}
        sheet={<p>Ability scores</p>}
        features={<p>Second Wind</p>}
        inventory={<p>Longsword</p>}
        notes={<p>The innkeeper</p>}
      />
    )

    expect(screen.queryByRole('button', { name: 'Spells' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Features' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Inventory' })).toBeInTheDocument()
    expect(screen.getAllByRole('separator')).toHaveLength(3)
  })
})
