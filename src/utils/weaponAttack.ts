import type { Character, Equipment, EquippedItem, WeaponCustomization } from '../types/dnd';
import { armorerIntWeapon, battleSmithIntAttack } from './artificer';

type WeaponRef = Pick<Equipment, 'name' | 'weapon_category' | 'properties' | 'weapon_range'> & { slug?: string };

const weaponRow = (character: Character, slug: string | undefined) =>
  slug ? (character.inventory ?? []).find(item => item.equipmentSlug === slug && !item.magicItemSlug) : undefined;

/** Catalog edits, or the stats stored on a custom weapon. Catalog edits win when both exist. */
function customizationFromRow(row: ReturnType<typeof weaponRow>): WeaponCustomization | undefined {
  if (row?.weaponCustom) return row.weaponCustom;
  const item = row?.customItem;
  const weapon = item?.category === 'Weapon' ? item.weapon : undefined;
  if (!item || !weapon) return undefined;
  return {
    magical: item.magical,
    requiresAttunement: item.requiresAttunement,
    magicBonus: weapon.magicBonus,
    attackBonus: weapon.attackBonus,
    damageBonus: weapon.damageBonus,
    damageDice: weapon.damageDice,
    damageType: weapon.damageType,
    extraDamageDice: weapon.extraDamageDice,
    extraDamageType: weapon.extraDamageType,
    notes: item.description,
  };
}

/** The player's edits for this weapon, from its inventory row. */
export function weaponCustomization(character: Character, slug: string | undefined): WeaponCustomization | undefined {
  return customizationFromRow(weaponRow(character, slug));
}

/** A weapon that requires attunement keeps its name and notes but adds nothing until it is attuned. */
export function weaponNeedsAttunement(character: Character, slug: string | undefined): boolean {
  const row = weaponRow(character, slug);
  return Boolean(customizationFromRow(row)?.requiresAttunement && !row?.attuned);
}

/** The edits that count on rolls right now. */
function activeCustomization(character: Character, slug: string | undefined): WeaponCustomization | undefined {
  const custom = weaponCustomization(character, slug);
  if (!custom || !weaponNeedsAttunement(character, slug)) return custom;
  return { name: custom.name, damageDice: custom.damageDice, damageType: custom.damageType, notes: custom.notes };
}

/** Custom name, else "+1 Longbow" for a magic bonus, else the catalog name. */
export function weaponDisplayName(character: Character, weapon: Pick<Equipment, 'name'> & { slug?: string }): string {
  const custom = weaponCustomization(character, weapon.slug);
  if (custom?.name?.trim()) return custom.name.trim();
  return custom?.magicBonus ? `+${custom.magicBonus} ${weapon.name}` : weapon.name;
}

/** A catalog magic item, an infusion, or gear the player marked magical, including a +1 weapon. */
export function inventoryRowIsMagic(item: Pick<EquippedItem, 'equipmentSlug' | 'magicItemSlug' | 'replicated' | 'customItem' | 'weaponCustom' | 'armorCustom'>): boolean {
  return Boolean(
    item.magicItemSlug
    || item.replicated
    || item.equipmentSlug.startsWith('magic:')
    || item.customItem?.magical
    || item.customItem?.weapon?.magicBonus
    || item.customItem?.armor?.magicBonus
    || item.weaponCustom?.magical
    || item.weaponCustom?.magicBonus
    || item.armorCustom?.magical
    || item.armorCustom?.magicBonus
  );
}

export function isMagicWeapon(character: Character, slug: string | undefined): boolean {
  const custom = weaponCustomization(character, slug);
  if (custom?.magical || custom?.magicBonus) return true;
  if (slug?.startsWith('magic:')) return true;
  const row = (character.inventory ?? []).find(item => item.equipmentSlug === slug || item.magicItemSlug === slug);
  return Boolean(row?.magicItemSlug || row?.replicated);
}

const normalize = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

const singular = (value: string): string => (value.endsWith('s') ? value.slice(0, -1) : value);

/** A stored proficiency such as "Martial Weapons" or "Longbows" covers this weapon. */
export function isProficientWithWeapon(character: Character, weapon: Pick<Equipment, 'name' | 'weapon_category'>): boolean {
  const name = normalize(weapon.name);
  const category = normalize(weapon.weapon_category ?? '');
  return (character.proficiencies?.weapons ?? []).some(entry => {
    const proficiency = normalize(entry);
    if (!proficiency) return false;
    if (proficiency === name || singular(proficiency) === name) return true;
    if (category && (proficiency === category || proficiency.startsWith(`${category} `) && proficiency.includes('weapon'))) {
      return true;
    }
    return false;
  });
}

/** Archery is +2 to ranged attack rolls, whether it was picked as a style or the 2024 feat. */
export function hasArcheryFightingStyle(character: Character): boolean {
  const picks = [
    character.fightingStyle,
    character.selectedFightingStyle,
    ...(character.optionalFeatures ?? []),
    ...(character.selectedFeats ?? []),
    ...(character.feats ?? []),
  ];
  return picks.some(pick => {
    const name = normalize(pick ?? '');
    return name === 'archery' || name.startsWith('archery ');
  });
}

/** Ability used for the attack and the damage: Dexterity for ranged and for the better finesse score. */
export function weaponAbilityModifier(character: Character, weapon: WeaponRef): number {
  const finesse = weapon.properties?.some(property => property.name === 'Finesse');
  const ranged = weapon.weapon_range === 'Ranged';
  const physical = ranged || (finesse && character.abilities.DEX.modifier > character.abilities.STR.modifier)
    ? character.abilities.DEX.modifier
    : character.abilities.STR.modifier;
  const intelligence = character.abilities.INT?.modifier ?? 0;
  const useIntelligence = armorerIntWeapon(character, weapon.name ?? '')
    || battleSmithIntAttack(character, isMagicWeapon(character, weapon.slug));
  if (useIntelligence && intelligence > physical) return intelligence;
  return physical;
}

/** d20 bonus: ability modifier, proficiency when trained, Archery on a ranged weapon, and the player's weapon edits. */
export function weaponAttackBonus(character: Character, weapon: WeaponRef): number {
  const ability = weaponAbilityModifier(character, weapon);
  const proficiency = isProficientWithWeapon(character, weapon) ? character.proficiencyBonus ?? 0 : 0;
  const archery = weapon.weapon_range === 'Ranged' && hasArcheryFightingStyle(character) ? 2 : 0;
  const custom = activeCustomization(character, weapon.slug);
  return ability + proficiency + archery + (custom?.magicBonus ?? 0) + (custom?.attackBonus ?? 0);
}

interface DamageOptions {
  /** False for off-hand and Cleave hits: the modifier counts only when it is negative. */
  addAbility?: boolean;
}

const damageAbility = (character: Character, weapon: WeaponRef, options?: DamageOptions): number => {
  const modifier = weaponAbilityModifier(character, weapon);
  return options?.addAbility === false ? Math.min(0, modifier) : modifier;
};

/** Damage dice and flat bonus, e.g. "1d8+4". Extra dice from the edits come after, e.g. "1d8+4+1d6". */
export function weaponDamageNotation(character: Character, weapon: WeaponRef & Pick<Equipment, 'damage'>, options?: DamageOptions): string {
  const custom = activeCustomization(character, weapon.slug);
  const dice = custom?.damageDice?.trim() || weapon.damage?.damage_dice;
  if (!dice) return '0';
  const flat = damageAbility(character, weapon, options) + (custom?.magicBonus ?? 0) + (custom?.damageBonus ?? 0);
  const extra = custom?.extraDamageDice?.trim();
  return `${dice}${flat === 0 ? '' : flat > 0 ? `+${flat}` : flat}${extra ? `+${extra}` : ''}`;
}

/** Readable damage, e.g. "1d8+4 piercing + 1d6 fire". */
export function weaponDamageText(character: Character, weapon: WeaponRef & Pick<Equipment, 'damage'>, options?: DamageOptions): string {
  const custom = activeCustomization(character, weapon.slug);
  const dice = custom?.damageDice?.trim() || weapon.damage?.damage_dice;
  if (!dice) return 'Special';
  const flat = damageAbility(character, weapon, options) + (custom?.magicBonus ?? 0) + (custom?.damageBonus ?? 0);
  const type = custom?.damageType?.trim() || weapon.damage?.damage_type || 'damage';
  const base = `${dice}${flat === 0 ? '' : flat > 0 ? `+${flat}` : flat} ${type}`;
  const extra = custom?.extraDamageDice?.trim();
  return extra ? `${base} + ${extra}${custom?.extraDamageType?.trim() ? ` ${custom.extraDamageType.trim()}` : ''}` : base;
}

export function weaponDamageType(character: Character, weapon: Pick<Equipment, 'damage'> & { slug?: string }): string {
  return activeCustomization(character, weapon.slug)?.damageType?.trim() || weapon.damage?.damage_type || 'slashing';
}

/** Drops blank fields so an emptied form clears the row. */
export function cleanCustomization<T extends object>(custom: T): T | undefined {
  const cleaned = Object.fromEntries(
    Object.entries(custom).filter(([, value]) => {
      if (value === undefined || value === null || value === false) return false;
      if (typeof value === 'string') return value.trim() !== '';
      if (typeof value === 'number') return Number.isFinite(value) && value !== 0;
      return true;
    }),
  ) as T;
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

/** Saves the edits on every inventory row for this weapon. */
export function withWeaponCustomization(character: Character, slug: string, custom: WeaponCustomization): Character {
  const cleaned = cleanCustomization(custom);
  return {
    ...character,
    inventory: (character.inventory ?? []).map(item => {
      if (item.equipmentSlug !== slug || item.magicItemSlug) return item;
      const next = { ...item };
      if (cleaned) next.weaponCustom = cleaned;
      else delete next.weaponCustom;
      if (!cleaned?.requiresAttunement) delete next.attuned;
      return next;
    }),
  };
}
