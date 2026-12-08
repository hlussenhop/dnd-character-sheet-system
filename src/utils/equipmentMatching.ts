/**
 * Equipment Matching Utilities
 *
 * Provides robust equipment matching strategies for converting item names
 * from character creation choices into equipment slugs from the database.
 */

import { loadEquipment } from '../services/dataService';
import type { Edition, Equipment, EquippedItem } from '../types/dnd';
import { log } from './logger';

// Lazy-loaded equipment database cache
let equipmentCache: Equipment[] | null = null;

/**
 * Get equipment database with lazy loading and caching
 */
function getEquipmentDatabase(): Equipment[] {
  if (!equipmentCache) {
    equipmentCache = loadEquipment();
  }
  return equipmentCache;
}

/**
 * Common equipment name to slug mappings for items that don't match automatically.
 * This handles naming inconsistencies between character creation choices and the equipment database.
 */
const EQUIPMENT_NAME_MAPPINGS: Record<string, string> = {
  // Armor
  'chain mail': 'chain-mail',
  'leather armor': 'leather',
  'studded leather': 'studded-leather',
  'hide armor': 'hide',
  'scale mail': 'scale-mail',
  'breastplate': 'breastplate',
  'half plate': 'half-plate',
  'ring mail': 'ring-mail',
  'plate armor': 'plate',
  'shield': 'shield',

  // Melee Weapons
  'handaxe': 'handaxe',
  'battleaxe': 'battleaxe',
  'warhammer': 'warhammer',
  'longsword': 'longsword',
  'shortsword': 'shortsword',
  'rapier': 'rapier',
  'greatsword': 'greatsword',
  'greataxe': 'greataxe',
  'maul': 'maul',
  'quarterstaff': 'quarterstaff',
  'dagger': 'dagger',
  'mace': 'mace',
  'sickle': 'sickle',
  'club': 'club',
  'spear': 'spear',
  'javelin': 'javelin',
  'trident': 'trident',
  'lance': 'lance',
  'halberd': 'halberd',
  'glaive': 'glaive',
  'pike': 'pike',
  'scimitar': 'scimitar',
  'flail': 'flail',
  'morningstar': 'morningstar',
  'whip': 'whip',

  // Ranged Weapons
  'light crossbow': 'light-crossbow',
  'longbow': 'longbow',
  'shortbow': 'shortbow',
  'blowgun': 'blowgun',
  'hand crossbow': 'hand-crossbow',
  'heavy crossbow': 'heavy-crossbow',
  'net': 'net',

  // Adventuring Gear
  'caltrops': 'caltrops',
  'holy water': 'holy-water',
  'healer\'s kit': 'healers-kit',
  'mess kit': 'mess-kit',
  'tinderbox': 'tinderbox',
  'torch': 'torch',
  'rations': 'rations',
  'waterskin': 'waterskin',
  'rope': 'rope',
  'crowbar': 'crowbar',
  'hammer': 'hammer',
  'pitons': 'pitons',
  'lantern': 'lantern',
  'oil': 'oil',
  'flint and steel': 'flint-and-steel',
  'backpack': 'backpack',
  'quiver': 'quiver',

  // Spellcasting Focuses
  'component pouch': 'component-pouch',
  'arcane focus': 'arcane-focus',
  'holy symbol': 'holy-symbol',
  'druidic focus': 'druidic-focus',

  // Tools
  'thieves\' tools': 'thieves-tools',
  'dice set': 'dice-set',
  'playing card set': 'playing-card-set',
  'navigator\'s tools': 'navigators-tools',
  'cartographer\'s tools': 'cartographers-tools',

  // Musical Instruments
  'bagpipes': 'bagpipes',
  'drum': 'drum',
  'dulcimer': 'dulcimer',
  'flute': 'flute',
  'lute': 'lute',
  'lyre': 'lyre',
  'horn': 'horn',
  'pan flute': 'pan-flute',
  'shawm': 'shawm',
  'viol': 'viol',

  // Equipment Packs
  'burglar\'s pack': 'burglars-pack',
  'diplomat\'s pack': 'diplomats-pack',
  'dungeoneer\'s pack': 'dungeoneers-pack',
  'entertainer\'s pack': 'entertainers-pack',
  'explorer\'s pack': 'explorers-pack',
  'priest\'s pack': 'priests-pack',
  'scholar\'s pack': 'scholars-pack'
};

/**
 * Equipment matching strategy interface
 */
interface EquipmentMatchStrategy {
  name: string;
  match: (itemName: string) => Equipment | null;
}

/**
 * Strategy 1: Exact slug match
 * Converts item name to slug format and looks for exact match
 */
const exactSlugMatch: EquipmentMatchStrategy = {
  name: 'Exact Slug Match',
  match: (itemName: string) => {
    const slug = itemName.toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
    return getEquipmentDatabase().find(eq => eq.slug === slug) || null;
  }
};

/**
 * Strategy 2: Exact name match (case-insensitive)
 */
const exactNameMatch: EquipmentMatchStrategy = {
  name: 'Exact Name Match',
  match: (itemName: string) => {
    const lowerName = itemName.toLowerCase();
    return getEquipmentDatabase().find(eq => eq.name.toLowerCase() === lowerName) || null;
  }
};

const normalizeWords = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

/** Catalog kinds that flavor text should never resolve to ("a small stone" is not a gem). */
const NOT_STARTING_GEAR = new Set(['Treasure', 'Mount', 'Vehicle', 'Tack and Harness', 'Mounts and Vehicles', 'Trade Goods']);

/**
 * Strategy 3: Partial name match
 * The longest catalog name that appears as whole words in the text,
 * e.g. "Dark common clothes including a hood" is Common Clothes.
 */
const partialNameMatch: EquipmentMatchStrategy = {
  name: 'Partial Name Match',
  match: (itemName: string) => {
    const search = ` ${normalizeWords(itemName)} `;
    let best: Equipment | null = null;
    for (const eq of getEquipmentDatabase()) {
      if (NOT_STARTING_GEAR.has(eq.equipment_category)) continue;
      const name = normalizeWords(eq.name);
      if (name.length < 3 || !search.includes(` ${name} `)) continue;
      if (!best || name.length > normalizeWords(best.name).length) best = eq;
    }
    return best;
  }
};

/**
 * Strategy 4: Name mapping lookup
 * Uses predefined mappings for common naming inconsistencies
 */
const nameMappingMatch: EquipmentMatchStrategy = {
  name: 'Name Mapping Match',
  match: (itemName: string) => {
    const mappedSlug = EQUIPMENT_NAME_MAPPINGS[itemName.toLowerCase()];
    if (mappedSlug) {
      return getEquipmentDatabase().find(eq => eq.slug === mappedSlug) || null;
    }
    return null;
  }
};

/**
 * Chain of matching strategies, executed in order until a match is found
 */
const MATCHING_STRATEGIES: EquipmentMatchStrategy[] = [
  exactSlugMatch,
  exactNameMatch,
  nameMappingMatch,
  partialNameMatch,
];

/**
 * Find equipment in database using multiple fallback strategies.
 *
 * This function attempts to match an item name from character creation
 * to an equipment entry in the database. It uses a chain of responsibility
 * pattern with multiple strategies:
 *
 * 1. **Exact Slug Match**: Converts name to slug format (e.g., "Chain Mail" → "chain-mail")
 * 2. **Exact Name Match**: Case-insensitive exact name comparison
 * 3. **Partial Name Match**: Fuzzy matching for variations
 * 4. **Name Mapping Match**: Uses predefined mappings for known inconsistencies
 *
 * @param itemName - The item name from character creation choices
 *
 * @returns The matching Equipment object, or null if no match found
 *
 * @example
 * ```typescript
 * const chainMail = findEquipmentByName('Chain Mail');
 * // Returns: { slug: 'chain-mail', name: 'Chain Mail', ... }
 *
 * const leather = findEquipmentByName('Leather Armor');
 * // Returns: { slug: 'leather', name: 'Leather', ... }
 *
 * const unknown = findEquipmentByName('Nonexistent Item');
 * // Returns: null
 * ```
 */
/** The printing from the character's edition, when one exists. A pack prefers the record with its kit. */
function preferEdition(found: Equipment, edition?: Edition): Equipment {
  if (!edition) return found;
  const year = edition === '2024' ? 2024 : 2014;
  const sameYear = getEquipmentDatabase().filter(
    eq => eq.name.toLowerCase() === found.name.toLowerCase() && eq.year === year,
  );
  if (sameYear.length === 0) return found;
  return sameYear.find(eq => eq.contents && eq.contents.length > 0)
    ?? (sameYear.includes(found) ? found : sameYear[0]);
}

export function findEquipmentByName(itemName: string, edition?: Edition): Equipment | null {
  // Try each matching strategy in order
  for (const strategy of MATCHING_STRATEGIES) {
    const result = strategy.match(itemName);
    if (result) {
      return preferEdition(result, edition);
    }
  }

  // No match found with any strategy
  log.warn('Could not find equipment match', { itemName });
  return null;
}

/**
 * Result of adding an item to inventory
 */
export interface InventoryAddResult {
  success: boolean;
  equipmentSlug: string;
  quantity: number;
  isUnknown: boolean;
  expandedFromPack: boolean;
}

/**
 * Add an item to character inventory with automatic equipment pack expansion.
 *
 * This function handles:
 * - Finding the equipment in the database
 * - Expanding equipment packs (e.g., "Burglar's Pack") into individual items
 * - Merging with existing inventory items (stacking quantities)
 * - Creating placeholder entries for unknown items
 *
 * @param itemName - Name of the item to add
 * @param quantity - Number of items to add (default: 1)
 *
 * @returns Array of InventoryAddResult objects (one per item added, multiple if pack expanded)
 *
 * @example
 * ```typescript
 * // Add a single weapon
 * const results = addItemToInventoryByName('Longsword', 1);
 * // Returns: [{ success: true, equipmentSlug: 'longsword', quantity: 1, isUnknown: false, expandedFromPack: false }]
 *
 * // Add an equipment pack (expands into multiple items)
 * const packResults = addItemToInventoryByName('Burglar\'s Pack', 1);
 * // Returns: [
 * //   { success: true, equipmentSlug: 'backpack', quantity: 1, ... },
 * //   { success: true, equipmentSlug: 'ball-bearings', quantity: 1, ... },
 * //   { success: true, equipmentSlug: 'rope', quantity: 10, ... },
 * //   ...
 * // ]
 * ```
 */
export function addItemToInventoryByName(
  itemName: string,
  quantity: number = 1,
  edition?: Edition,
): InventoryAddResult[] {
  const foundEquipment = findEquipmentByName(itemName, edition);

  if (!foundEquipment) {
    // Create placeholder for unknown item
    const placeholderSlug = `unknown-${itemName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`;
    return [{
      success: false,
      equipmentSlug: placeholderSlug,
      quantity,
      isUnknown: true,
      expandedFromPack: false
    }];
  }

  // Check if this is an equipment pack with contents
  if (foundEquipment.contents && foundEquipment.contents.length > 0) {
    // Expand pack into individual items
    return foundEquipment.contents.map(content => ({
      success: true,
      equipmentSlug: content.item_index,
      quantity: content.quantity * quantity, // Multiply by number of packs
      isUnknown: false,
      expandedFromPack: true
    }));
  }

  // Regular single item
  return [{
    success: true,
    equipmentSlug: foundEquipment.slug,
    quantity,
    isUnknown: false,
    expandedFromPack: false
  }];
}

export interface PackContentLine {
  name: string;
  quantity: number;
  slug?: string;
}

/**
 * Grant one chosen starting item. A pack with saved contents uses that list
 * instead of the printed kit.
 */
export function grantChoiceItem(
  item: { name: string; quantity: number; contents?: PackContentLine[] },
  edition?: Edition,
): InventoryAddResult[] {
  if (!item.contents) return addItemToInventoryByName(item.name, item.quantity, edition);
  return item.contents.flatMap(line => {
    const quantity = line.quantity * (item.quantity || 1);
    if (quantity <= 0) return [];
    if (line.slug) {
      return [{
        success: true,
        equipmentSlug: line.slug,
        quantity,
        isUnknown: false,
        expandedFromPack: true,
      }];
    }
    return addItemToInventoryByName(line.name, quantity, edition);
  });
}

/** Gear whose name contains the query, preferring the character's edition. */
export function searchEquipment(query: string, edition?: Edition): Equipment[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  const year = edition === '2024' ? 2024 : edition === '2014' ? 2014 : undefined;
  const seen = new Set<string>();
  return getEquipmentDatabase()
    .filter(item => !item.contents?.length && item.name.toLowerCase().includes(needle))
    .sort((a, b) => {
      const yearRank = (item: Equipment) => (year === undefined || item.year === year ? 0 : 1);
      return yearRank(a) - yearRank(b) || a.name.localeCompare(b.name);
    })
    .filter(item => {
      const key = item.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}

export type PackLine = { item_index: string; item_name: string; quantity: number };

/** Add the quantities of matching items and keep anything that appears in only one list. */
export function mergePackLines(current: PackLine[], added: PackLine[]): PackLine[] {
  const next = current.map(line => ({ ...line }));
  added.forEach(line => {
    const existing = next.find(item => item.item_index === line.item_index);
    if (existing) existing.quantity += line.quantity;
    else next.push({ ...line });
  });
  return next.filter(line => line.quantity > 0);
}

/**
 * One inventory row for a pack, with its kit stored on the row.
 * Anything else is granted as its own row.
 */
export function rowsForNamedGear(
  item: { name: string; quantity: number; slug?: string; contents?: PackContentLine[] },
  edition?: Edition,
): EquippedItem[] {
  const bySlug = item.slug ? getEquipmentDatabase().find(eq => eq.slug === item.slug) : undefined;
  const pack = bySlug ?? findEquipmentByName(item.name, edition);
  const count = item.quantity || 1;
  if (bySlug && !bySlug.contents?.length && !item.contents) {
    return [{ equipmentSlug: bySlug.slug, quantity: count, equipped: false }];
  }
  if (pack?.contents?.length || item.contents?.length) {
    const source: PackLine[] = item.contents?.length
      ? item.contents.flatMap(line => line.slug ? [{
          item_index: line.slug,
          item_name: line.name,
          quantity: line.quantity,
        }] : [])
      : (pack?.contents ?? []).map(content => ({
          item_index: content.item_index,
          item_name: content.item_name,
          quantity: content.quantity,
        }));
    if (pack) {
      return [{
        equipmentSlug: pack.slug,
        quantity: count,
        equipped: false,
        contents: source.map(line => ({ ...line, quantity: line.quantity * count })),
      }];
    }
  }
  return grantChoiceItem(item, edition).map(result => ({
    equipmentSlug: result.equipmentSlug,
    quantity: result.quantity,
    equipped: false,
  }));
}

/** Add starting gear to an inventory list, stacking a second copy of the same item. */
export function addStartingGear(
  inventory: EquippedItem[],
  item: { name: string; quantity: number; slug?: string; contents?: PackContentLine[] },
  edition?: Edition,
): void {
  rowsForNamedGear(item, edition).forEach(row => {
    const existing = inventory.find(entry => entry.equipmentSlug === row.equipmentSlug && !entry.magicItemSlug);
    if (!existing) {
      inventory.push(row);
      return;
    }
    existing.quantity += row.quantity;
    if (row.contents) existing.contents = mergePackLines(existing.contents ?? [], row.contents);
  });
}

const GAMING_SET = /dice|card|dragonchess|ante/i;

const TOOL_KINDS: Record<string, (eq: Equipment) => boolean> = {
  "artisan's tools": eq => eq.equipment_category === "Artisan's Tools",
  'gaming set': eq => eq.equipment_category === 'Gaming Sets' || (eq.equipment_category === 'Tools' && GAMING_SET.test(eq.name)),
  'musical instrument': eq => eq.equipment_category === 'Musical Instruments' || (eq.equipment_category === 'Tools' && !GAMING_SET.test(eq.name)),
};

/** "Gaming set", "Artisan's Tools (same as above)": the kind of tool the background's proficiency names. */
const GENERIC_TOOL = /^(?:one type of )?(artisan'?s tools|gaming set|musical instrument)\b/i;

/** "Clothes, Traveler's" reads as "Traveler's Clothes". */
const uncomma = (name: string) => {
  const parts = name.split(/,\s*/);
  return parts.length === 2 ? `${parts[1]} ${parts[0]}` : name;
};

const singular = (word: string) => {
  if (/ies$/i.test(word)) return [word.replace(/ies$/i, 'y')];
  if (/(ch|sh|s|x)es$/i.test(word)) return [word.replace(/es$/i, ''), word.replace(/s$/i, '')];
  if (/s$/i.test(word) && !/ss$/i.test(word)) return [word.replace(/s$/i, '')];
  return [];
};

/** The name as printed, with the comma flipped and the counted noun made singular or plural. */
const nameVariants = (name: string): string[] => {
  const out = new Set<string>();
  [name, uncomma(name)].forEach(base => {
    out.add(base);
    const words = base.split(' ');
    const ofAt = words.findIndex(word => word.toLowerCase() === 'of');
    const nounAt = ofAt > 0 ? ofAt - 1 : words.length - 1;
    singular(words[nounAt]).forEach(form => out.add([...words.slice(0, nounAt), form, ...words.slice(nounAt + 1)].join(' ')));
    out.add(`${base}s`);
  });
  return [...out];
};

function exactGear(name: string, edition?: Edition): Equipment | undefined {
  const wanted = name.toLowerCase();
  const year = edition === '2024' ? 2024 : edition === '2014' ? 2014 : undefined;
  const hits = getEquipmentDatabase().filter(eq =>
    eq.name.toLowerCase() === wanted || uncomma(eq.name).toLowerCase() === wanted,
  );
  return hits.find(eq => eq.year === year && eq.contents?.length)
    ?? hits.find(eq => eq.year === year)
    ?? hits[0];
}

export interface BackgroundGearLine {
  /** The catalog item, or undefined for flavor items like "Insignia of rank". */
  equipment?: Equipment;
  name: string;
  quantity: number;
}

/**
 * One line of a background's equipment list: "Dagger (2)", "Clothes, Traveler's",
 * "Artisan's Tools (same as above)". A generic tool resolves to the tool proficiency it refers to.
 */
export function matchBackgroundGear(raw: string, edition?: Edition, toolProficiencies: string[] = []): BackgroundGearLine {
  let name = raw.trim();
  let quantity = 1;
  // "(3)", "(3 flasks)", "(9 sheets)"; "(50 feet)" is a length, not a count
  const counted = /^(.*\S)\s*\((\d+)(?: (?!feet|foot|ft|lb|pounds?)[^)]*)?\)$/i.exec(name);
  if (counted) {
    name = counted[1];
    quantity = Number(counted[2]);
  }
  const leading = /^(\d+)\s+(.+)$/.exec(name);
  if (leading) {
    quantity *= Number(leading[1]);
    name = leading[2];
  }

  const generic = GENERIC_TOOL.exec(name);
  if (generic) {
    const isKind = TOOL_KINDS[generic[1].toLowerCase().replace("artisans", "artisan's")];
    for (const tool of toolProficiencies) {
      const equipment = exactGear(tool, edition) ?? findEquipmentByName(tool, edition) ?? undefined;
      if (equipment && isKind?.(equipment)) return { equipment, name: equipment.name, quantity };
    }
    return { name, quantity };
  }

  const bare = name.replace(/\s*\([^)]*\)\s*$/, '').trim();
  // "Holy Symbol (reliquary)", "Arcane Focus (Crystal or Wand)": the named kind
  const kind = /\(([^()]+?)(?: or [^()]*)?\)$/.exec(name)?.[1] ?? '';
  for (const candidate of [...nameVariants(name), ...(kind ? nameVariants(kind) : []), ...nameVariants(bare)]) {
    const equipment = exactGear(candidate, edition);
    if (equipment) return { equipment, name: equipment.name, quantity };
  }
  const mapped = nameMappingMatch.match(bare) ?? partialNameMatch.match(bare);
  if (mapped) {
    const equipment = preferEdition(mapped, edition);
    return { equipment, name: equipment.name, quantity };
  }
  return { name, quantity };
}
