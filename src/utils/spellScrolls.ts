import type { Edition, MagicItem } from '../types/dnd';
import { SPELL_DATABASE, type AppSpell } from '../services/dataService';
import { loadSpellText, type SpellText } from '../services/spellText';

export const SPELL_SCROLL_PREFIX = 'spell-scroll-of-';

interface ScribeCost {
  time: string;
  gp: number;
}

interface ScrollLevel {
  rarity: string;
  saveDc: number;
  attackBonus: number;
  /** Printed shop price, in copper. Only the 2024 cantrip and 1st-level scrolls have one. */
  shopCp2024?: number;
  scribe: Record<Edition, ScribeCost>;
}

const LEVELS: Record<number, ScrollLevel> = {
  0: {
    rarity: 'common', saveDc: 13, attackBonus: 5, shopCp2024: 3000,
    scribe: { '2014': { time: '1 day', gp: 15 }, '2024': { time: '1 day', gp: 15 } },
  },
  1: {
    rarity: 'common', saveDc: 13, attackBonus: 5, shopCp2024: 5000,
    scribe: { '2014': { time: '1 day', gp: 25 }, '2024': { time: '1 day', gp: 25 } },
  },
  2: {
    rarity: 'uncommon', saveDc: 13, attackBonus: 5,
    scribe: { '2014': { time: '3 days', gp: 250 }, '2024': { time: '3 days', gp: 100 } },
  },
  3: {
    rarity: 'uncommon', saveDc: 15, attackBonus: 7,
    scribe: { '2014': { time: '1 workweek', gp: 500 }, '2024': { time: '5 days', gp: 150 } },
  },
  4: {
    rarity: 'rare', saveDc: 15, attackBonus: 7,
    scribe: { '2014': { time: '2 workweeks', gp: 2500 }, '2024': { time: '10 days', gp: 1000 } },
  },
  5: {
    rarity: 'rare', saveDc: 17, attackBonus: 9,
    scribe: { '2014': { time: '4 workweeks', gp: 5000 }, '2024': { time: '25 days', gp: 1500 } },
  },
  6: {
    rarity: 'very rare', saveDc: 17, attackBonus: 9,
    scribe: { '2014': { time: '8 workweeks', gp: 15000 }, '2024': { time: '40 days', gp: 10000 } },
  },
  7: {
    rarity: 'very rare', saveDc: 18, attackBonus: 10,
    scribe: { '2014': { time: '16 workweeks', gp: 25000 }, '2024': { time: '50 days', gp: 12500 } },
  },
  8: {
    rarity: 'very rare', saveDc: 18, attackBonus: 10,
    scribe: { '2014': { time: '32 workweeks', gp: 50000 }, '2024': { time: '60 days', gp: 15000 } },
  },
  9: {
    rarity: 'legendary', saveDc: 19, attackBonus: 11,
    scribe: { '2014': { time: '48 workweeks', gp: 250000 }, '2024': { time: '120 days', gp: 50000 } },
  },
};

let bySpellSlug: Map<string, AppSpell> | null = null;

export const spellScrollSlug = (spellSlug: string): string => `${SPELL_SCROLL_PREFIX}${spellSlug}`;

export const spellForScroll = (slug: string): AppSpell | undefined => {
  if (!slug.startsWith(SPELL_SCROLL_PREFIX)) return undefined;
  bySpellSlug ??= new Map(SPELL_DATABASE.map(spell => [spell.slug, spell]));
  return bySpellSlug.get(slug.slice(SPELL_SCROLL_PREFIX.length));
};

const bookOf = (spell: AppSpell): string => spell.book || (spell.source === '2024' ? 'XPHB' : 'PHB');

const ordinal = (level: number): string => {
  const mod100 = level % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${level}th`;
  if (level % 10 === 1) return `${level}st`;
  if (level % 10 === 2) return `${level}nd`;
  if (level % 10 === 3) return `${level}rd`;
  return `${level}th`;
};

const gp = (amount: number): string => `${amount.toLocaleString('en-US')} gp`;

/** The catalog row for one spell's scroll, without the spell text. */
export const spellScrollRecord = (spell: AppSpell): Omit<MagicItem, 'description'> => {
  const level = LEVELS[spell.level] ?? LEVELS[0];
  const source = bookOf(spell);
  return {
    slug: spellScrollSlug(spell.slug),
    name: `Spell Scroll of ${spell.name}`,
    edition: spell.source,
    source,
    sources: [source],
    rarity: level.rarity,
    attunement: false,
    itemType: 'Scroll',
    typeCode: 'SC',
    valueCp: spell.source === '2024' ? level.shopCp2024 : undefined,
  };
};

let cached: Array<Omit<MagicItem, 'description'>> | null = null;

/** One scroll per spell record. Built once from the spell list. */
export const spellScrollIndex = (): Array<Omit<MagicItem, 'description'>> => {
  cached ??= SPELL_DATABASE.map(spellScrollRecord);
  return cached;
};

export const spellScrollBySlug = (slug: string): Omit<MagicItem, 'description'> | undefined => {
  const spell = spellForScroll(slug);
  return spell ? spellScrollRecord(spell) : undefined;
};

/** Scroll rules, the scribing cost, and the spell's text. */
export const spellScrollDescription = (spell: AppSpell, text?: SpellText): string => {
  const level = LEVELS[spell.level] ?? LEVELS[0];
  const checkDc = 10 + spell.level;
  const rank = spell.level === 0 ? 'Cantrip' : `${ordinal(spell.level)}-level`;
  const classes = spell.classes.map(name => name.charAt(0).toUpperCase() + name.slice(1)).join(', ');
  const scribe = level.scribe[spell.source];
  const scribeBook = spell.source === '2024' ? "Player's Handbook" : "Xanathar's Guide to Everything";
  const cantrip = spell.level === 0
    ? spell.source === '2024'
      ? ' A cantrip on this scroll works as if you cast it at your level.'
      : ' A cantrip on this scroll works as if the caster were 1st level.'
    : '';
  const copy = spell.level > 0
    ? ` A wizard can copy this spell into a spellbook with a successful DC ${checkDc} Intelligence (Arcana) check. The scroll is destroyed whether or not the check succeeds.`
    : '';
  const rules = [
    `${rank} ${spell.school}${classes ? ` (${classes})` : ''}.`,
    'If this spell is on your spell list, you can read the scroll and cast it without material components, using its normal casting time. Otherwise the scroll is unintelligible. When the spell is cast, the scroll is destroyed. If the casting is interrupted, the scroll is not lost.',
    `If the spell is on your list but of a higher level than you can normally cast, make a DC ${checkDc} check with your spellcasting ability. On a failure, the spell vanishes from the scroll with no other effect.`,
    `The spell's save DC is ${level.saveDc} and its attack bonus is +${level.attackBonus}.${cantrip}${copy}`,
    `Scribing this scroll takes ${scribe.time} and ${gp(scribe.gp)} (${scribeBook}).`,
  ];
  const body = [text?.description, text?.atHigherLevels].filter(Boolean).join('\n\n');
  return body ? `${rules.join('\n\n')}\n\n${body}` : rules.join('\n\n');
};

/** A spell scroll with its rules and spell text, or undefined when the slug is not one. */
export const spellScrollItem = async (slug: string): Promise<MagicItem | undefined> => {
  const spell = spellForScroll(slug);
  if (!spell) return undefined;
  const text = await loadSpellText(spell);
  return { ...spellScrollRecord(spell), description: spellScrollDescription(spell, text) };
};
