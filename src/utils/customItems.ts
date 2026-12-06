import type { Character, CustomArmorStats, CustomItem, CustomWeaponStats, EquippedItem, Equipment } from '../types/dnd';
import { generateUUID } from '../services/diceService';
import { loadEquipment } from '../services/dataService';
import { cleanCustomization } from './weaponAttack';

export const CUSTOM_ITEM_PREFIX = 'custom:';

export const CUSTOM_ITEM_CATEGORIES = [
  'Adventuring Gear',
  'Consumable',
  'Tool',
  'Treasure',
  'Wondrous Item',
  'Weapon',
  'Armor',
  'Other',
];

export const CUSTOM_ITEM_RARITIES = ['common', 'uncommon', 'rare', 'very rare', 'legendary', 'artifact'];

export const CUSTOM_WEAPON_PROPERTIES = [
  'Ammunition',
  'Finesse',
  'Heavy',
  'Light',
  'Loading',
  'Reach',
  'Thrown',
  'Two-Handed',
  'Versatile',
];

export const CUSTOM_DAMAGE_TYPES = [
  'Acid', 'Bludgeoning', 'Cold', 'Fire', 'Force', 'Lightning', 'Necrotic',
  'Piercing', 'Poison', 'Psychic', 'Radiant', 'Slashing', 'Thunder',
];

const keepProperties = (properties: string[] | undefined): string[] | undefined => {
  const names = properties?.map(name => name.trim()).filter(Boolean);
  return names && names.length > 0 ? names : undefined;
};

const cleanWeapon = (weapon: CustomWeaponStats): CustomWeaponStats => {
  const properties = keepProperties(weapon.properties);
  const ranged = weapon.range === 'Ranged' || properties?.includes('Thrown');
  return {
    ...cleanCustomization({
      ...weapon,
      category: undefined,
      range: undefined,
      damageDice: undefined,
      damageType: undefined,
      properties: undefined,
      rangeNormal: undefined,
      rangeLong: undefined,
      versatileDice: undefined,
    }),
    category: weapon.category,
    range: weapon.range,
    damageDice: weapon.damageDice.trim(),
    damageType: weapon.damageType.trim(),
    properties,
    ...(ranged && weapon.rangeNormal ? { rangeNormal: weapon.rangeNormal } : {}),
    ...(ranged && weapon.rangeLong ? { rangeLong: weapon.rangeLong } : {}),
    ...(properties?.includes('Versatile') && weapon.versatileDice?.trim() ? { versatileDice: weapon.versatileDice.trim() } : {}),
  };
};

/** Where a custom item is worn. A shield shares the weapon slots, not the armor slot. */
const wearSlot = (item: CustomItem | undefined): 'weapon' | 'armor' | 'shield' | 'none' => {
  if (item?.category === 'Weapon' && item.weapon) return 'weapon';
  if (item?.category === 'Armor' && item.armor?.category === 'Shield') return 'shield';
  if (item?.category === 'Armor' && item.armor) return 'armor';
  return 'none';
};

const cleanArmor = (armor: CustomArmorStats): CustomArmorStats => ({
  ...cleanCustomization({ ...armor, category: undefined, baseAc: undefined }),
  category: armor.category,
  baseAc: armor.baseAc,
});

export const isCustomItemRow = (row: EquippedItem): row is EquippedItem & { customItem: CustomItem } =>
  Boolean(row.customItem);

const cleanItem = (item: CustomItem): CustomItem => {
  const category = item.category.trim() || 'Other';
  const cleaned: CustomItem = {
    ...cleanCustomization({ ...item, name: undefined, category: undefined, weapon: undefined, armor: undefined }),
    name: item.name.trim(),
    category,
  };
  if (category === 'Weapon' && item.weapon?.damageDice.trim() && item.weapon.damageType.trim()) {
    cleaned.weapon = cleanWeapon(item.weapon);
  }
  if (category === 'Armor' && item.armor && Number.isFinite(item.armor.baseAc)) {
    cleaned.armor = cleanArmor(item.armor);
  }
  return cleaned;
};

/** Drops a worn custom item from the armor or weapon slots. */
const releaseWorn = (character: Character, slug: string): Character => ({
  ...character,
  equippedArmor: character.equippedArmor === slug ? undefined : character.equippedArmor,
  equippedWeapons: character.equippedWeapons?.filter(item => item !== slug),
});

export const addCustomItem = (character: Character, item: CustomItem, quantity = 1): Character => ({
  ...character,
  inventory: [
    ...(character.inventory ?? []),
    {
      equipmentSlug: `${CUSTOM_ITEM_PREFIX}${generateUUID()}`,
      quantity: Math.max(1, Math.trunc(quantity)),
      equipped: false,
      customItem: cleanItem(item),
    },
  ],
});

/** Replaces the item on its row. Turning attunement off frees the slot. A type that cannot be worn is unequipped. */
export const updateCustomItem = (character: Character, equipmentSlug: string, item: CustomItem): Character => {
  const cleaned = cleanItem(item);
  const previous = character.inventory?.find(row => row.equipmentSlug === equipmentSlug)?.customItem;
  const wearable = wearSlot(cleaned) !== 'none';
  const slotChanged = wearSlot(previous) !== wearSlot(cleaned);
  const next = wearable && !slotChanged ? character : releaseWorn(character, equipmentSlug);
  return {
    ...next,
    inventory: (next.inventory ?? []).map(row => {
      if (row.equipmentSlug !== equipmentSlug || !row.customItem) return row;
      const updated = { ...row, customItem: cleaned, equipped: wearable && !slotChanged ? row.equipped : false };
      if (!cleaned.requiresAttunement) delete updated.attuned;
      return updated;
    }),
  };
};

/** Sets the count on a custom row. Zero or less removes it and clears it from the worn slots. */
export const setCustomItemQuantity = (character: Character, equipmentSlug: string, quantity: number): Character => {
  const inventory = (character.inventory ?? []).flatMap(row => {
    if (row.equipmentSlug !== equipmentSlug || !row.customItem) return [row];
    return quantity > 0 ? [{ ...row, quantity: Math.trunc(quantity) }] : [];
  });
  const next = { ...character, inventory };
  return quantity > 0 ? next : releaseWorn(next, equipmentSlug);
};

/** Catalog gear, or a custom item turned into the equipment shape attacks and AC already read. */
export const equipmentForSlug = (character: Character, slug: string | undefined): Equipment | undefined => {
  if (!slug) return undefined;
  const catalog = loadEquipment().find(item => item.slug === slug);
  if (catalog) return catalog;
  const row = character.inventory?.find(item => item.equipmentSlug === slug && item.customItem);
  return row?.customItem ? customItemEquipment(row.customItem, slug) : undefined;
};

const customItemEquipment = (item: CustomItem, slug: string): Equipment => {
  const equipment: Equipment = {
    index: slug,
    slug,
    name: item.name,
    year: 2024,
    equipment_category: item.category === 'Weapon' || item.category === 'Armor' ? item.category : 'Adventuring Gear',
    equipable: item.category === 'Weapon' || item.category === 'Armor',
    cost: { quantity: item.valueGp ?? 0, unit: 'gp' },
    weight: item.weight ?? 0,
    description: item.description,
  };
  const weapon = item.weapon;
  if (item.category === 'Weapon' && weapon) {
    equipment.weapon_category = weapon.category;
    equipment.weapon_range = weapon.range;
    equipment.damage = { damage_dice: weapon.damageDice, damage_type: weapon.damageType };
    equipment.properties = weapon.properties?.map(name => ({ index: name.toLowerCase(), name }));
    if (weapon.rangeNormal) equipment.range = { normal: weapon.rangeNormal, long: weapon.rangeLong };
    if (weapon.versatileDice) {
      equipment.two_handed_damage = { damage_dice: weapon.versatileDice, damage_type: weapon.damageType };
    }
  }
  const armor = item.armor;
  if (item.category === 'Armor' && armor) {
    equipment.armor_category = armor.category;
    equipment.armor_class = {
      base: armor.baseAc,
      dex_bonus: armor.category === 'Light' || armor.category === 'Medium',
      ...(armor.category === 'Medium' ? { max_bonus: armor.maxDex ?? 2 } : {}),
    };
    if (armor.stealthDisadvantage) equipment.stealth_disadvantage = true;
    if (armor.strengthMinimum) equipment.str_minimum = armor.strengthMinimum;
  }
  return equipment;
};

/** The bonus of the first worn shield. A catalog shield stays +2. */
export const equippedShieldBonus = (character: Character): number => {
  const slug = character.equippedWeapons?.find(item => equipmentForSlug(character, item)?.armor_category === 'Shield');
  if (!slug) return 0;
  return equipmentForSlug(character, slug)?.armor_class?.base ?? 2;
};

export const customItemSummary = (item: CustomItem): string[] => [
  item.category === 'Weapon' && item.weapon ? `${item.weapon.category} ${item.weapon.range}` : item.category,
  item.weapon ? `${item.weapon.damageDice} ${item.weapon.damageType}` : null,
  item.weapon?.versatileDice ? `${item.weapon.versatileDice} two-handed` : null,
  item.armor ? (item.armor.category === 'Shield' ? `+${item.armor.baseAc} AC` : `${item.armor.category} AC ${item.armor.baseAc}`) : null,
  item.valueGp ? `${item.valueGp} gp` : null,
  item.weight ? `${item.weight} lb` : null,
].filter((part): part is string => Boolean(part));
