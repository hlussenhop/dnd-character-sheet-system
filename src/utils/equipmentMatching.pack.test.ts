import { describe, expect, it } from 'vitest';
import { loadEquipment } from '../services/dataService';
import type { Edition, EquippedItem } from '../types/dnd';
import { addItemToInventoryByName, addStartingGear, grantChoiceItem } from './equipmentMatching';

const catalog = new Set(loadEquipment().map(item => item.slug));

const grant = (name: string, edition: Edition) => addItemToInventoryByName(name, 1, edition);

describe('equipment packs', () => {
  it("expands the 2014 Explorer's Pack into the full kit", () => {
    const results = grant("Explorer's Pack", '2014');
    expect(results.map(result => [result.equipmentSlug, result.quantity])).toEqual([
      ['backpack-2014', 1],
      ['bedroll-2014', 1],
      ['mess-kit-2014', 1],
      ['tinderbox-2014', 1],
      ['torch-2014', 10],
      ['rations-1-day-2014', 10],
      ['waterskin-2014', 1],
      ['hempen-rope-50-feet-2014', 1],
    ]);
    expect(results.every(result => result.expandedFromPack && catalog.has(result.equipmentSlug))).toBe(true);
  });

  it("expands the 2024 Explorer's Pack into that printing's kit", () => {
    const results = grant("Explorer's Pack", '2024');
    expect(results.map(result => [result.equipmentSlug, result.quantity])).toEqual([
      ['backpack', 1],
      ['bedroll', 1],
      ['oil', 2],
      ['rations', 10],
      ['rope', 1],
      ['tinderbox', 1],
      ['torch', 10],
      ['waterskin', 1],
    ]);
  });

  it("keeps an Explorer's Pack as one inventory item with its kit inside", () => {
    const inventory: EquippedItem[] = [];
    addStartingGear(inventory, { name: "Explorer's Pack", quantity: 1 }, '2014');
    expect(inventory).toHaveLength(1);
    expect(inventory[0].equipmentSlug).toBe('explorers-pack');
    expect(inventory[0].contents?.map(line => [line.item_index, line.quantity])).toEqual([
      ['backpack-2014', 1],
      ['bedroll-2014', 1],
      ['mess-kit-2014', 1],
      ['tinderbox-2014', 1],
      ['torch-2014', 10],
      ['rations-1-day-2014', 10],
      ['waterskin-2014', 1],
      ['hempen-rope-50-feet-2014', 1],
    ]);
  });

  it('grants a pack the player edited instead of the printed kit', () => {
    const results = grantChoiceItem({
      name: "Explorer's Pack",
      quantity: 1,
      contents: [
        { name: 'Torch', quantity: 4, slug: 'torch-2014' },
        { name: 'Rope', quantity: 1, slug: 'hempen-rope-50-feet-2014' },
      ],
    }, '2014');
    expect(results.map(result => [result.equipmentSlug, result.quantity])).toEqual([
      ['torch-2014', 4],
      ['hempen-rope-50-feet-2014', 1],
    ]);
  });

  it('grants nothing from a pack the player emptied', () => {
    expect(grantChoiceItem({ name: "Explorer's Pack", quantity: 1, contents: [] }, '2014')).toEqual([]);
  });

  it('multiplies every item when more than one pack is taken', () => {
    const results = addItemToInventoryByName("Explorer's Pack", 2, '2014');
    expect(results.find(result => result.equipmentSlug === 'torch-2014')?.quantity).toBe(20);
  });

  it.each([
    ["Burglar's Pack", '2014', 'backpack-2014'],
    ["Diplomat's Pack", '2014', 'chest-2014'],
    ["Dungeoneer's Pack", '2014', 'backpack-2014'],
    ["Entertainer's Pack", '2014', 'disguise-kit-2014'],
    ["Priest's Pack", '2014', 'alms-box'],
    ["Scholar's Pack", '2014', 'book-2014'],
    ["Monster Hunter's Pack", '2014', 'holy-water-flask'],
    ["Burglar's Pack", '2024', 'ball-bearings'],
    ["Diplomat's Pack", '2024', 'clothes-fine'],
    ["Dungeoneer's Pack", '2024', 'caltrops'],
    ["Entertainer's Pack", '2024', 'bullseye-lantern'],
    ["Priest's Pack", '2024', 'robe'],
    ["Scholar's Pack", '2024', 'parchment'],
  ] as const)('grants real items from %s (%s)', (name, edition, sample) => {
    const results = grant(name, edition);
    expect(results.length).toBeGreaterThan(3);
    expect(results.map(result => result.equipmentSlug)).toContain(sample);
    expect(results.every(result => catalog.has(result.equipmentSlug))).toBe(true);
    expect(results.some(result => result.equipmentSlug === 'flask')).toBe(false);
  });
});
