import type { Character } from '../types/dnd';
import { SPELL_DATABASE, type AppSpell } from '../services/dataService';
import { asList } from './normalizeCharacter';

type FeatGrantedSpell = NonNullable<NonNullable<Character['spellcasting']>['featGrantedSpells']>[number];

export type CastingAbility = 'STR' | 'DEX' | 'CON' | 'INT' | 'WIS' | 'CHA';

interface TraitSpellConfig {
  spellSlug: string;
  minLevel: number;
  rechargeType: 'at-will' | 'long-rest' | 'short-rest';
  usesPerDay?: number;
  spellLevelOverride?: number;
  spellcastingAbility: CastingAbility;
}

const TRAIT_SPELL_MAP: Record<string, TraitSpellConfig[]> = {
  'Infernal Legacy': [
    { spellSlug: 'thaumaturgy', minLevel: 1, rechargeType: 'at-will', spellcastingAbility: 'CHA' },
    { spellSlug: 'hellish-rebuke', minLevel: 3, rechargeType: 'long-rest', usesPerDay: 1, spellLevelOverride: 2, spellcastingAbility: 'CHA' },
    { spellSlug: 'darkness', minLevel: 5, rechargeType: 'long-rest', usesPerDay: 1, spellcastingAbility: 'CHA' },
  ],
};

export type TraitSpell = TraitSpellConfig & { trait: string };

export const getTraitSpells = (character: Character): TraitSpell[] => {
  const traits = asList<string>(character.featuresAndTraits?.speciesTraits);
  return traits.flatMap((trait) => {
    const configs = TRAIT_SPELL_MAP[trait] || [];
    return configs
      .filter((config) => character.level >= config.minLevel)
      .map((config) => ({ ...config, trait }));
  });
};

/** Casting styles across all of the character's casting classes. */
export const castingTypes = (character: Character): Set<string> => {
  const casting = character.spellcasting;
  if (!casting) return new Set();
  return new Set([
    casting.spellcastingType,
    ...asList<{ spellcastingType: string }>(casting.classCasting).map(item => item.spellcastingType),
  ]);
};

export const levelTitle = (level: number): string => {
  if (level === 0) return 'Cantrips';
  const suffix = level === 1 ? 'st' : level === 2 ? 'nd' : level === 3 ? 'rd' : 'th';
  return `${level}${suffix} level`;
};

export type SpellSource = 'class' | 'trait' | 'feat' | 'spellbook';

export interface SpellListEntry {
  key: string;
  spell: AppSpell;
  note?: string;
  source: SpellSource;
  /** Feat and species spells use their own ability instead of the class's. */
  ability?: CastingAbility;
}

export const buildSpellEntries = (character: Character, traitSpells: TraitSpell[] = getTraitSpells(character)): SpellListEntry[] => {
  const bySlug = new Map<string, SpellListEntry>();
  const add = (slug: string, source: SpellSource, note?: string, ability?: CastingAbility) => {
    const spell = SPELL_DATABASE.find(entry => entry.slug === slug);
    if (!spell) return;
    const existing = bySlug.get(spell.slug);
    if (existing) {
      if (note && !existing.note?.includes(note)) {
        existing.note = existing.note ? `${existing.note} · ${note}` : note;
      }
      return;
    }
    bySlug.set(spell.slug, { key: spell.slug, spell, source, note, ability });
  };

  const casting = character.spellcasting;
  const types = castingTypes(character);
  if (casting) {
    asList<string>(casting.cantripsKnown).forEach(slug => add(slug, 'class'));
    if (types.has('known')) {
      asList<string>(casting.spellsKnown).forEach(slug => add(slug, 'class'));
    }
    if (types.has('prepared') || types.has('wizard')) {
      asList<string>(casting.preparedSpells).forEach(slug => add(slug, 'class'));
      asList<string>(casting.alwaysPrepared).forEach(slug => add(slug, 'class', 'Always prepared'));
    }
    asList<FeatGrantedSpell>(casting.featGrantedSpells).forEach(featSpell => {
      const recharge = featSpell.rechargeType === 'at-will' ? 'At will' : `${featSpell.usesPerDay || 1}/long rest`;
      add(featSpell.spellSlug, 'feat', `${featSpell.featSlug} · ${featSpell.spellcastingAbility} · ${recharge}`, featSpell.spellcastingAbility);
    });
  }

  traitSpells.forEach(traitSpell => {
    const recharge = traitSpell.rechargeType === 'at-will' ? 'At will' : `${traitSpell.usesPerDay || 1}/long rest`;
    const note = [
      traitSpell.trait,
      traitSpell.spellcastingAbility,
      recharge,
      traitSpell.spellLevelOverride ? `cast as ${levelTitle(traitSpell.spellLevelOverride)}` : '',
    ].filter(Boolean).join(' · ');
    add(traitSpell.spellSlug, 'trait', note, traitSpell.spellcastingAbility);
  });

  if (casting && types.has('wizard')) {
    asList<string>(casting.spellbook).forEach(slug => {
      const spell = SPELL_DATABASE.find(entry => entry.slug === slug);
      const note = spell?.ritual ? 'Ritual from spellbook' : 'Not prepared';
      add(slug, 'spellbook', note);
    });
  }

  return [...bySlug.values()].sort((a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name));
};
