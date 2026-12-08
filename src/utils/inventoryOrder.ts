import { Equipment, EquippedItem } from '../types/dnd';

export type InventoryOrder = 'added' | 'name' | 'name-desc' | 'type' | 'weight' | 'value' | 'equipped';

export interface InventorySortRow {
  item: EquippedItem;
  index: number;
}

interface MagicSortFacts {
  name?: string;
  itemType?: string;
  weight?: number;
  /** Cost in copper pieces, when the book prints one. */
  valueCp?: number;
}

const COIN_IN_GP: Record<string, number> = { cp: 0.01, sp: 0.1, gp: 1, pp: 10 };

const nameOf = (row: InventorySortRow, equipment?: Equipment, magic?: MagicSortFacts): string => {
  if (row.item.customItem) return row.item.customItem.name;
  if (row.item.magicItemSlug) return magic?.name || row.item.magicItemSlug;
  return equipment?.name || row.item.trinket?.short_name || row.item.equipmentSlug;
};

const typeOf = (row: InventorySortRow, equipment?: Equipment, magic?: MagicSortFacts): string => {
  if (row.item.customItem) return row.item.customItem.category;
  if (row.item.magicItemSlug) return magic?.itemType || 'Magic';
  return equipment?.equipment_category || '';
};

const weightOf = (row: InventorySortRow, equipment?: Equipment, magic?: MagicSortFacts): number => {
  const each = row.item.customItem?.weight || equipment?.weight || magic?.weight || 0;
  return each * (row.item.quantity || 0);
};

const valueOf = (row: InventorySortRow, equipment?: Equipment, magic?: MagicSortFacts): number => {
  const count = row.item.quantity || 0;
  if (row.item.customItem?.valueGp) return row.item.customItem.valueGp * count;
  if (magic?.valueCp) return (magic.valueCp / 100) * count;
  if (equipment?.cost) return (equipment.cost.quantity * (COIN_IN_GP[equipment.cost.unit] ?? 0)) * count;
  return 0;
};

const equippedOf = (row: InventorySortRow, equippedArmor?: string, equippedWeapons?: string[]): boolean => (
  row.item.equipped
  || equippedArmor === row.item.equipmentSlug
  || Boolean(equippedWeapons?.includes(row.item.equipmentSlug))
);

const byName = (left: string, right: string, indexLeft: number, indexRight: number): number => (
  left.localeCompare(right) || indexLeft - indexRight
);

export function compareInventoryRows(
  order: InventoryOrder,
  left: InventorySortRow,
  right: InventorySortRow,
  facts: {
    equipment: (slug: string) => Equipment | undefined;
    magic: (slug: string) => MagicSortFacts | undefined;
    equippedArmor?: string;
    equippedWeapons?: string[];
  }
): number {
  if (order === 'added') return left.index - right.index;
  const leftEquipment = facts.equipment(left.item.equipmentSlug);
  const rightEquipment = facts.equipment(right.item.equipmentSlug);
  const leftMagic = left.item.magicItemSlug ? facts.magic(left.item.magicItemSlug) : undefined;
  const rightMagic = right.item.magicItemSlug ? facts.magic(right.item.magicItemSlug) : undefined;
  const leftName = nameOf(left, leftEquipment, leftMagic);
  const rightName = nameOf(right, rightEquipment, rightMagic);

  if (order === 'name') return byName(leftName, rightName, left.index, right.index);
  if (order === 'name-desc') return byName(rightName, leftName, left.index, right.index);
  if (order === 'type') {
    return typeOf(left, leftEquipment, leftMagic).localeCompare(typeOf(right, rightEquipment, rightMagic))
      || byName(leftName, rightName, left.index, right.index);
  }
  if (order === 'weight') {
    return weightOf(right, rightEquipment, rightMagic) - weightOf(left, leftEquipment, leftMagic)
      || byName(leftName, rightName, left.index, right.index);
  }
  if (order === 'value') {
    return valueOf(right, rightEquipment, rightMagic) - valueOf(left, leftEquipment, leftMagic)
      || byName(leftName, rightName, left.index, right.index);
  }
  const leftEquipped = equippedOf(left, facts.equippedArmor, facts.equippedWeapons);
  const rightEquipped = equippedOf(right, facts.equippedArmor, facts.equippedWeapons);
  if (leftEquipped !== rightEquipped) return leftEquipped ? -1 : 1;
  return byName(leftName, rightName, left.index, right.index);
}
