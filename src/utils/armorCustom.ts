import type { ArmorCustomization, Character, Equipment } from '../types/dnd';
import { cleanCustomization } from './weaponAttack';

const armorRow = (character: Character, slug: string | undefined) =>
  slug ? (character.inventory ?? []).find(item => item.equipmentSlug === slug && !item.magicItemSlug) : undefined;

/** Catalog edits, or the stats stored on a custom armor or shield. Catalog edits win when both exist. */
function customizationFromRow(row: ReturnType<typeof armorRow>): ArmorCustomization | undefined {
  if (row?.armorCustom) return row.armorCustom;
  const item = row?.customItem;
  const armor = item?.category === 'Armor' ? item.armor : undefined;
  if (!item || !armor) return undefined;
  return {
    magical: item.magical,
    requiresAttunement: item.requiresAttunement,
    magicBonus: armor.magicBonus,
    acBonus: armor.acBonus,
    notes: item.description,
  };
}

/** The player's edits for this armor or shield, from its inventory row. */
export function armorCustomization(character: Character, slug: string | undefined): ArmorCustomization | undefined {
  return customizationFromRow(armorRow(character, slug));
}

export function armorNeedsAttunement(character: Character, slug: string | undefined): boolean {
  const row = armorRow(character, slug);
  return Boolean(customizationFromRow(row)?.requiresAttunement && !row?.attuned);
}

/** Custom name, else "+1 Chain Mail" for a magic bonus, else the catalog name. */
export function armorDisplayName(character: Character, armor: Pick<Equipment, 'name' | 'slug'>): string {
  const custom = armorCustomization(character, armor.slug);
  if (custom?.name?.trim()) return custom.name.trim();
  return custom?.magicBonus ? `+${custom.magicBonus} ${armor.name}` : armor.name;
}

export function isMagicArmor(character: Character, slug: string | undefined): boolean {
  const custom = armorCustomization(character, slug);
  return Boolean(custom?.magical || custom?.magicBonus);
}

/** AC this one piece adds from its edits right now: nothing while it still needs attunement. */
export function armorPieceAcBonus(character: Character, slug: string | undefined): number {
  const custom = armorCustomization(character, slug);
  if (!custom || armorNeedsAttunement(character, slug)) return 0;
  return (custom.magicBonus ?? 0) + (custom.acBonus ?? 0);
}

/** The armor's AC line with its edits, e.g. "15 + DEX (max 2)" or "+3" for a +1 shield. */
export function armorAcText(character: Character, armor: Pick<Equipment, 'slug' | 'armor_category' | 'armor_class'>): string {
  const bonus = armorPieceAcBonus(character, armor.slug);
  if (armor.armor_category === 'Shield') return `+${(armor.armor_class?.base ?? 2) + bonus}`;
  if (!armor.armor_class) return bonus ? `+${bonus}` : '—';
  const base = armor.armor_class.base + bonus;
  if (armor.armor_category === 'Light') return `${base} + DEX`;
  if (armor.armor_category === 'Medium') return `${base} + DEX (max ${armor.armor_class.max_bonus ?? 2})`;
  return `${base}`;
}

/** AC from the edits on the worn armor and any held shield. */
export function armorCustomAcBonus(character: Character): number {
  const worn = [character.equippedArmor, ...(character.equippedWeapons ?? [])].filter((slug): slug is string => Boolean(slug));
  return [...new Set(worn)].reduce((total, slug) => total + armorPieceAcBonus(character, slug), 0);
}

/** Saves the edits on every inventory row for this armor. */
export function withArmorCustomization(character: Character, slug: string, custom: ArmorCustomization): Character {
  const cleaned = cleanCustomization(custom);
  return {
    ...character,
    inventory: (character.inventory ?? []).map(item => {
      if (item.equipmentSlug !== slug || item.magicItemSlug) return item;
      const next = { ...item };
      if (cleaned) next.armorCustom = cleaned;
      else delete next.armorCustom;
      if (!cleaned?.requiresAttunement) delete next.attuned;
      return next;
    }),
  };
}
