import { Character } from '../types/dnd';
import { getModifier } from '../services/dataService';
import { getSpellcastingType } from '../utils/spellUtils';
import { slotsForClass } from '../data/spellSlots';
import { normalizeSpellSlots } from './spellSlotUtils';
import { asNumberList } from './normalizeCharacter';

// Define the simplified spellcasting type from the form
interface FormSpellcasting {
  ability: 'INT' | 'WIS' | 'CHA';
  cantripsKnown: string[];
  spellsKnown: string[];
}

// Define simplified character data for form processing
interface FormCharacterData {
  /** Class slug, e.g. "cleric". */
  class: string;
  level: number;
  edition?: '2014' | '2024';
  abilities: { STR: number; DEX: number; CON: number; INT: number; WIS: number; CHA: number };
  proficiencyBonus: number;
}

/**
 * Builds complete spellcasting data from simplified form data
 * Used when saving character edits to ensure all required Character properties are present
 */
export function buildCompleteSpellcasting(
  formSpellcasting: FormSpellcasting | undefined,
  characterData: FormCharacterData
): Character['spellcasting'] | undefined {
  if (!formSpellcasting || !characterData.class || !characterData.level) {
    return undefined;
  }

  const spellcastingType = getSpellcastingType(characterData.class);
  if (!spellcastingType) {
    return undefined;
  }

  // Get ability score for spellcasting calculations
  const abilityScore = characterData.abilities[formSpellcasting.ability];

  const abilityModifier = getModifier(abilityScore);
  const proficiencyBonus = characterData.proficiencyBonus || 2; // Default to level 1

  // Calculate spell slots based on class and level
  const spellSlots = normalizeSpellSlots(characterData.class, slotsForClass(characterData.class, characterData.level, characterData.edition ?? '2014'));
  const usedSpellSlots = new Array(spellSlots.length).fill(0);

  // Build the complete spellcasting object
  const completeSpellcasting: Character['spellcasting'] = {
    ability: formSpellcasting.ability,
    spellSaveDC: 8 + proficiencyBonus + abilityModifier,
    spellAttackBonus: proficiencyBonus + abilityModifier,
    cantripsKnown: formSpellcasting.cantripsKnown || [],
    spellSlots,
    usedSpellSlots,
    spellcastingType,
    cantripChoicesByLevel: {},
  };

  // Add type-specific properties
  if (spellcastingType === 'known') {
    completeSpellcasting.spellsKnown = formSpellcasting.spellsKnown || [];
  } else if (spellcastingType === 'prepared') {
    completeSpellcasting.preparedSpells = formSpellcasting.spellsKnown || [];
  } else if (spellcastingType === 'wizard') {
    completeSpellcasting.spellbook = formSpellcasting.spellsKnown || [];
  }

  return completeSpellcasting;
}

/**
 * Keep the spellcasting a class already has. Cantrips and a known caster's spell list come from
 * the form. A changed level rebuilds that class's slot table and clamps slots that were in use.
 */
export function keepEditedSpellcasting(
  existing: NonNullable<Character['spellcasting']>,
  edited: FormSpellcasting | undefined,
  classSlug: string,
  level: number,
  previousLevel: number,
  edition: '2014' | '2024' = '2014',
): Character['spellcasting'] {
  const next: NonNullable<Character['spellcasting']> = {
    ...existing,
    ...(edited ? { ability: edited.ability, cantripsKnown: edited.cantripsKnown } : {}),
    ...(edited && existing.spellcastingType === 'known' ? { spellsKnown: edited.spellsKnown } : {}),
  };
  if (level === previousLevel) return next;

  const slots = normalizeSpellSlots(classSlug, slotsForClass(classSlug, level, edition));
  if (!slots.some(count => count > 0)) return next;
  const used = asNumberList(existing.usedSpellSlots);
  return {
    ...next,
    spellSlots: slots,
    usedSpellSlots: slots.map((max, index) => Math.min(used[index] ?? 0, max)),
  };
}