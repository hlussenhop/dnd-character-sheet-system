import { describe, expect, it } from 'vitest'
import { Equipment, EquippedItem } from '../types/dnd'
import { compareInventoryRows, InventorySortRow } from './inventoryOrder'

const gear = (slug: string, name: string, extra: Partial<Equipment> = {}): Equipment => ({
  index: slug,
  slug,
  name,
  year: 2024,
  equipment_category: 'Adventuring Gear',
  cost: { quantity: 1, unit: 'gp' },
  weight: 1,
  ...extra,
})

const row = (item: Partial<EquippedItem> & { equipmentSlug: string }, index: number): InventorySortRow => ({
  index,
  item: { quantity: 1, equipped: false, ...item },
})

const sort = (order: Parameters<typeof compareInventoryRows>[0], rows: InventorySortRow[], equipment: Equipment[]) => (
  [...rows].sort((left, right) => compareInventoryRows(order, left, right, {
    equipment: slug => equipment.find(item => item.slug === slug),
    magic: slug => (slug === 'bag-of-holding' ? { name: 'Bag of Holding', itemType: 'Wondrous Item', weight: 15, valueCp: 0 } : undefined),
    equippedArmor: 'chain-mail',
    equippedWeapons: ['longsword'],
  })).map(entry => entry.item.equipmentSlug)
)

describe('compareInventoryRows', () => {
  const equipment = [
    gear('rope', 'Rope', { weight: 5, cost: { quantity: 1, unit: 'gp' } }),
    gear('torch', 'Torch', { weight: 1, cost: { quantity: 1, unit: 'cp' } }),
    gear('longsword', 'Longsword', { equipment_category: 'Weapon', weight: 3, cost: { quantity: 15, unit: 'gp' } }),
    gear('chain-mail', 'Chain Mail', { equipment_category: 'Armor', weight: 55, cost: { quantity: 75, unit: 'gp' } }),
  ]

  const rows = [
    row({ equipmentSlug: 'torch' }, 0),
    row({ equipmentSlug: 'rope', quantity: 2 }, 1),
    row({ equipmentSlug: 'longsword' }, 2),
    row({ equipmentSlug: 'chain-mail' }, 3),
    row({ equipmentSlug: 'custom:pack', customItem: { name: 'Field pack', category: 'Gear', weight: 8, valueGp: 20 } }, 4),
  ]

  it('keeps the order items were added', () => {
    expect(sort('added', rows, equipment)).toEqual(['torch', 'rope', 'longsword', 'chain-mail', 'custom:pack'])
  })

  it('orders by name, type, weight, value, and equipped items', () => {
    expect(sort('name', rows, equipment)).toEqual(['chain-mail', 'custom:pack', 'longsword', 'rope', 'torch'])
    expect(sort('name-desc', rows, equipment)).toEqual(['torch', 'rope', 'longsword', 'custom:pack', 'chain-mail'])
    const byType = sort('type', rows, equipment)
    expect(byType.indexOf('rope')).toBeLessThan(byType.indexOf('chain-mail'))
    expect(byType.indexOf('chain-mail')).toBeLessThan(byType.indexOf('longsword'))
    expect(sort('weight', rows, equipment)[0]).toBe('chain-mail')
    expect(sort('value', rows, equipment)[0]).toBe('chain-mail')
    expect(sort('equipped', rows, equipment).slice(0, 2)).toEqual(['chain-mail', 'longsword'])
  })
})
