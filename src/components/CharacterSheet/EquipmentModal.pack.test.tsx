import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Equipment } from '../../types/dnd';
import { EquipmentModal } from './EquipmentModal';

const pack = {
  index: 'explorers-pack',
  slug: 'explorers-pack',
  name: "Explorer's Pack",
  year: 2014,
  equipment_category: 'Adventuring Gear',
  cost: { quantity: 10, unit: 'gp' as const },
  weight: 59,
  contents: [
    { item_index: 'torch-2014', item_name: 'Torch', quantity: 10 },
    { item_index: 'backpack-2014', item_name: 'Backpack', quantity: 1 },
  ],
} satisfies Equipment;

describe('pack item card', () => {
  it('adds and removes items inside the selected pack', async () => {
    const user = userEvent.setup();
    const onChangePackContents = vi.fn();
    render(
      <EquipmentModal
        equipment={pack}
        isOpen
        onClose={() => {}}
        edition="2014"
        packContents={pack.contents}
        onChangePackContents={onChangePackContents}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Remove one Torch' }));
    expect(onChangePackContents).toHaveBeenCalledWith([
      { item_index: 'torch-2014', item_name: 'Torch', quantity: 9 },
      { item_index: 'backpack-2014', item_name: 'Backpack', quantity: 1 },
    ]);

    await user.click(screen.getByRole('button', { name: 'Remove one Backpack' }));
    expect(onChangePackContents).toHaveBeenLastCalledWith([
      { item_index: 'torch-2014', item_name: 'Torch', quantity: 10 },
    ]);

    await user.type(screen.getByRole('textbox', { name: 'Add an item to this pack' }), 'rope');
    await user.click(screen.getByRole('button', { name: 'Hempen Rope (50 feet)' }));
    expect(onChangePackContents).toHaveBeenLastCalledWith([
      { item_index: 'torch-2014', item_name: 'Torch', quantity: 10 },
      { item_index: 'backpack-2014', item_name: 'Backpack', quantity: 1 },
      { item_index: 'hempen-rope-50-feet-2014', item_name: 'Hempen Rope (50 feet)', quantity: 1 },
    ]);
  });
});
