import type { Character, Edition, Equipment, EquipmentChoice, EquipmentItem, EquippedItem, StartingGearPick } from '../types/dnd';
import { loadEquipment } from '../services/dataService';
import startingEquipmentData from '../data/classStartingEquipment.json';
import { recalculateAC } from './equipmentUtils';

type GearSpec = { slug?: string; name?: string; qty?: number; pick?: StartingGearPick; gp?: number };
type ChoiceSpec = { desc: string; options: GearSpec[][] };

const TABLE = startingEquipmentData as unknown as Record<Edition, Record<string, ChoiceSpec[]>>;

const yearOf = (edition: Edition) => (edition === '2024' ? 2024 : 2014);
const baseClass = (classSlug: string) => classSlug.replace(/-2024$/, '');

export const PICK_LABELS: Record<StartingGearPick, string> = {
  'simple-weapon': 'Any simple weapon',
  'simple-melee-weapon': 'Any simple melee weapon',
  'martial-weapon': 'Any martial weapon',
  'martial-melee-weapon': 'Any martial melee weapon',
  'musical-instrument': 'Any musical instrument',
  'artisan-tool-or-instrument': "Artisan's tools or musical instrument",
  'arcane-focus': 'Arcane focus',
  'druidic-focus': 'Druidic focus',
  'holy-symbol': 'Holy symbol',
};

const NAMED_PICKS: Partial<Record<StartingGearPick, string[]>> = {
  'arcane-focus': ['Crystal', 'Orb', 'Rod', 'Staff', 'Wand'],
  'druidic-focus': ['Sprig of Mistletoe', 'Totem', 'Wooden Staff', 'Yew Wand'],
  'holy-symbol': ['Amulet', 'Emblem', 'Reliquary'],
};

const DEFAULT_PICKS: Record<StartingGearPick, string> = {
  'simple-weapon': 'Spear',
  'simple-melee-weapon': 'Mace',
  'martial-weapon': 'Longsword',
  'martial-melee-weapon': 'Longsword',
  'musical-instrument': 'Lute',
  'artisan-tool-or-instrument': 'Lute',
  'arcane-focus': 'Crystal',
  'druidic-focus': 'Sprig of Mistletoe',
  'holy-symbol': 'Amulet',
};

/** Firearms and other optional weapons are not starting gear. */
const OPTIONAL_WEAPON_SOURCES = new Set(['DMG', 'XDMG']);
const GAMING_SET = /dice|card|dragonchess|ante/i;

const isInstrument = (eq: Equipment) =>
  eq.equipment_category === 'Musical Instruments' || (eq.equipment_category === 'Tools' && !GAMING_SET.test(eq.name));

const pickFilter = (pick: StartingGearPick): ((eq: Equipment) => boolean) => {
  const weapon = (category: 'Simple' | 'Martial', melee: boolean) => (eq: Equipment) =>
    eq.equipment_category === 'Weapon'
    && eq.weapon_category === category
    && (!melee || eq.weapon_range === 'Melee')
    && !OPTIONAL_WEAPON_SOURCES.has((eq as Equipment & { source?: string }).source ?? '')
    && eq.slug !== 'psychic-blade';
  switch (pick) {
    case 'simple-weapon': return weapon('Simple', false);
    case 'simple-melee-weapon': return weapon('Simple', true);
    case 'martial-weapon': return weapon('Martial', false);
    case 'martial-melee-weapon': return weapon('Martial', true);
    case 'musical-instrument': return isInstrument;
    case 'artisan-tool-or-instrument': return eq => eq.equipment_category === "Artisan's Tools" || isInstrument(eq);
    default: {
      const names = NAMED_PICKS[pick] ?? [];
      return eq => names.includes(eq.name);
    }
  }
};

/** What the player can choose for a pick, one record per name, from the character's edition when printed there. */
export const pickOptions = (pick: StartingGearPick, edition: Edition): Equipment[] => {
  const year = yearOf(edition);
  const all = loadEquipment().filter(pickFilter(pick));
  // Weapons are printed in both years; a 2024-only weapon (the PHB musket) is not 2014 starting gear
  const sameYear = all.filter(eq => eq.year === year);
  const pool = pick.endsWith('weapon') && sameYear.length > 0 ? sameYear : all;
  const byName = new Map<string, Equipment>();
  pool.forEach(eq => {
    const current = byName.get(eq.name);
    if (!current || (current.year !== year && eq.year === year)) byName.set(eq.name, eq);
  });
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
};

const catalogName = (slug: string) => loadEquipment().find(eq => eq.slug === slug)?.name ?? slug;

const itemType = (eq: Equipment | undefined): EquipmentItem['type'] => {
  if (eq?.weapon_category) return 'weapon';
  if (eq?.armor_category) return 'armor';
  if (eq && /tool|instrument|gaming/i.test(eq.equipment_category)) return 'tool';
  return 'gear';
};

const toItem = (spec: GearSpec, edition: Edition, choose: (options: Equipment[]) => Equipment | undefined): EquipmentItem => {
  if (spec.gp !== undefined) return { name: `${spec.gp} gp`, type: 'coins', quantity: spec.gp };
  if (spec.pick) {
    const chosen = choose(pickOptions(spec.pick, edition));
    return {
      name: chosen?.name ?? PICK_LABELS[spec.pick],
      type: itemType(chosen),
      quantity: spec.qty ?? 1,
      pick: spec.pick,
      slug: chosen?.slug,
    };
  }
  const slug = spec.slug as string;
  return {
    name: spec.name ?? catalogName(slug),
    type: itemType(loadEquipment().find(eq => eq.slug === slug)),
    quantity: spec.qty ?? 1,
    slug,
  };
};

/**
 * The class's starting equipment as printed: the 2014 lettered choices,
 * or the 2024 "Choose A or B" packages. Option A and the default picks are preselected.
 */
export const buildStartingEquipmentChoices = (
  classSlug: string,
  edition: Edition,
  mode: 'default' | 'random' = 'default',
): EquipmentChoice[] => {
  const specs = TABLE[edition]?.[baseClass(classSlug)] ?? [];
  const random = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
  return specs.map((spec, index) => ({
    choiceId: `${baseClass(classSlug)}-${edition}-${index}`,
    description: spec.desc,
    options: spec.options.map(option => option.map(gear => toItem(gear, edition, options => mode === 'random'
      ? random(options)
      : options.find(eq => gear.pick && eq.name === DEFAULT_PICKS[gear.pick]) ?? options[0]))),
    selected: mode === 'random' ? Math.floor(Math.random() * spec.options.length) : 0,
  }));
};

/** Random class options and picks, with the background's gear (2024 option A). */
export const randomizeStartingEquipment = (
  classSlug: string,
  edition: Edition,
): {
  equipmentChoices: EquipmentChoice[];
  startingInventory: EquippedItem[];
  equipmentChoice: 'background';
  equipmentGold: number;
} => ({
  equipmentChoices: buildStartingEquipmentChoices(classSlug, edition, 'random'),
  startingInventory: [],
  equipmentChoice: 'background',
  equipmentGold: 0,
});

/** True when these choices were built for this class and edition. */
export const choicesMatchClass = (choices: EquipmentChoice[] | undefined, classSlug: string, edition: Edition) =>
  Boolean(choices?.length) && choices!.every(choice => choice.choiceId.startsWith(`${baseClass(classSlug)}-${edition}-`));

/** A choice is made when an option is selected and every pick in it has an item. */
export const isChoiceComplete = (choice: EquipmentChoice) =>
  choice.selected !== null
  && Boolean(choice.options[choice.selected])
  && choice.options[choice.selected].every(item => !item.pick || Boolean(item.slug));

/** Set the item for one pick inside an option. */
export const setChoicePick = (
  choices: EquipmentChoice[],
  choiceId: string,
  optionIndex: number,
  itemIndex: number,
  equipment: Equipment,
): EquipmentChoice[] => choices.map(choice => choice.choiceId !== choiceId ? choice : {
  ...choice,
  options: choice.options.map((option, oi) => oi !== optionIndex ? option : option.map((item, ii) =>
    ii !== itemIndex ? item : { ...item, slug: equipment.slug, name: equipment.name, type: itemType(equipment) })),
});

const proficientWithArmor = (character: Character, category: Equipment['armor_category']) => {
  const known = (character.proficiencies?.armor ?? []).map(name => name.toLowerCase());
  if (known.some(name => name.includes('all armor'))) return category !== 'Shield' || known.some(name => name.includes('shield'));
  if (category === 'Shield') return known.some(name => name.includes('shield'));
  return known.some(name => name.startsWith(`${category?.toLowerCase()} armor`) || name === category?.toLowerCase());
};

const isTwoHanded = (eq: Equipment) => Boolean(eq.properties?.some(prop => prop.name === 'Two-Handed'));

/**
 * Put on the starting gear: the best armor the character can wear, a shield,
 * and a weapon that fits the free hands. Armor Class is recalculated.
 */
export const equipStartingGear = (character: Character): Character => {
  const catalog = loadEquipment();
  const rows = character.inventory ?? [];
  const gear = rows
    .map(row => ({ row, eq: row.magicItemSlug || row.customItem ? undefined : catalog.find(eq => eq.slug === row.equipmentSlug) }))
    .filter((entry): entry is { row: typeof rows[number]; eq: Equipment } => Boolean(entry.eq));

  const armor = character.naturalArmor?.noArmor ? undefined : gear
    .filter(({ eq }) => eq.armor_category && eq.armor_category !== 'Shield' && eq.armor_class && proficientWithArmor(character, eq.armor_category))
    .filter(({ eq }) => !eq.str_minimum || character.abilities.STR.score >= eq.str_minimum)
    .sort((a, b) => {
      const ac = ({ eq }: { eq: Equipment }) => eq.armor_class!.base + (eq.armor_category === 'Heavy' ? 0
        : eq.armor_category === 'Medium' ? Math.min(character.abilities.DEX.modifier, eq.armor_class!.max_bonus ?? 2)
        : character.abilities.DEX.modifier);
      return ac(b) - ac(a);
    })[0];
  const shield = gear.find(({ eq }) => eq.armor_category === 'Shield' && proficientWithArmor(character, 'Shield'));
  const weapons = gear.filter(({ eq }) => eq.weapon_category);
  const melee = weapons.filter(({ eq }) => eq.weapon_range === 'Melee');
  const oneHanded = melee.find(({ eq }) => !isTwoHanded(eq));
  const weapon = shield ? oneHanded ?? weapons.find(({ eq }) => !isTwoHanded(eq)) : melee[0] ?? weapons[0];

  const worn = new Set([armor?.row, shield?.row, weapon?.row].filter(Boolean));
  if (worn.size === 0) return { ...character, armorClass: recalculateAC(character) };
  const equippedWeapons = [weapon?.eq.slug, shield?.eq.slug].filter((slug): slug is string => Boolean(slug));
  const next: Character = {
    ...character,
    inventory: rows.map(row => worn.has(row) ? { ...row, equipped: true } : row),
    equippedArmor: armor?.eq.slug,
    equippedWeapons,
  };
  return { ...next, armorClass: recalculateAC(next) };
};
