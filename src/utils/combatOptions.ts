import type { Character, Equipment } from '../types/dnd';
import { COMBAT_ACTIONS, getFeatBySlug, SPELL_DATABASE, type AppSpell, type CombatAction } from '../services/dataService';
import { peekSpellText } from '../services/spellText';
import { peekFeatDescription } from '../services/featDescriptions';
import masteryProperties from '../data/srd/2024/5e-SRD-Weapon-Mastery-Properties.json';
import { equipmentForSlug } from './customItems';
import { asList } from './normalizeCharacter';
import { classCastingStats, classLevelOf, getClassEntries } from './multiclass';
import { sheetClassFeatures } from './classFeatureLevels';
import { subclassFeatureGroups } from './subclassCatalog';
import { getOptionalFeature } from './optionalFeatures';
import { getFeatureDescription } from './featureDescriptions';
import { describeFeature } from './featureText';
import { buildSpellEntries, type CastingAbility, type SpellListEntry } from './sheetSpellEntries';
import { formatModifier } from './formatters';
import {
  isProficientWithWeapon,
  weaponAttackBonus,
  weaponCustomization,
  weaponDamageNotation,
  weaponDamageText,
  weaponDamageType,
  weaponDisplayName,
} from './weaponAttack';

export type ActionCost = 'action' | 'bonus' | 'reaction' | 'free' | 'other';
export type ActionKind = 'attack' | 'spell' | 'feature' | 'basic';

export const ACTION_COST_LABELS: Record<ActionCost, string> = {
  action: 'Action',
  bonus: 'Bonus Action',
  reaction: 'Reaction',
  free: 'Free',
  other: 'Other',
};

export const ACTION_KIND_LABELS: Record<ActionKind, string> = {
  attack: 'Attacks',
  spell: 'Spells',
  feature: 'Features',
  basic: 'Basic Actions',
};

export interface CombatRoll {
  label: string;
  kind: 'attack' | 'damage' | 'heal' | 'check';
  notation: string;
  modifier: number;
  damageNotation?: string;
  damageType?: string;
}

export interface CombatStat {
  label: string;
  value: string;
}

export interface CombatOption {
  id: string;
  name: string;
  kind: ActionKind;
  cost: ActionCost;
  /** What the cost badge says: "Action", "1 minute", "On a hit". */
  costLabel: string;
  /** Where it comes from: "Weapon", "Wizard cantrip", "Fighter feature". */
  source: string;
  /** Collapsed one-liner. */
  summary: string;
  stats: CombatStat[];
  description?: string;
  tags: string[];
  rolls: CombatRoll[];
  uses?: { resourceId: string; current: number; max: number; label: string };
  spellLevel?: number;
  dealsDamage: boolean;
  heals: boolean;
}

const ABILITY_NAMES: Record<string, string> = {
  STR: 'Strength', DEX: 'Dexterity', CON: 'Constitution', INT: 'Intelligence', WIS: 'Wisdom', CHA: 'Charisma',
};

const DAMAGE_TYPES = new Set([
  'acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic',
  'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder',
]);

const MASTERY_TEXT = new Map(
  (masteryProperties as Array<{ index: string; name: string; description: string }>)
    .map(property => [property.index, property.description]),
);

const slugify = (value: string): string =>
  value.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const normalizeName = (value: string): string =>
  value.toLowerCase().replace(/\s*\(\d+\)$/, '').replace(/[^a-z0-9]+/g, ' ').trim();

const d20 = (bonus: number): string => `1d20${bonus >= 0 ? '+' : ''}${bonus}`;

const withFlat = (dice: string, flat: number): string =>
  flat === 0 ? dice : `${dice}${flat > 0 ? '+' : ''}${flat}`;

const ordinal = (level: number): string => {
  const suffix = level === 1 ? 'st' : level === 2 ? 'nd' : level === 3 ? 'rd' : 'th';
  return `${level}${suffix}`;
};

const abilityMod = (character: Character, ability: CastingAbility): number =>
  character.abilities?.[ability]?.modifier ?? 0;

const highestAtLevel = <T>(table: Record<string, T> | undefined, level: number): T | undefined => {
  if (!table) return undefined;
  const keys = Object.keys(table).map(Number).filter(key => key <= level).sort((a, b) => b - a);
  return keys.length > 0 ? table[String(keys[0])] : undefined;
};

/** Attacks one Attack action makes, from Extra Attack and its fighter upgrades. */
export function attacksPerAction(character: Character): number {
  const names = [
    ...asList<string>(character.featuresAndTraits?.classFeatures),
    ...(character.srdFeatures?.classFeatures ?? []).map(feature => feature.name),
  ].map(name => name.toLowerCase());
  const fighter = classLevelOf(character, 'fighter');
  if (fighter >= 20 || names.some(name => name.includes('three extra attacks') || name === 'extra attack (3)')) return 4;
  if (fighter >= 11 || names.some(name => name.includes('two extra attacks') || name === 'extra attack (2)')) return 3;
  if (names.some(name => name.startsWith('extra attack'))) return 2;
  return 1;
}

/** Action economy a rules text describes, or undefined when it is not something you do in a fight. */
export function classifyActionText(text: string): { cost: ActionCost; label: string } | undefined {
  if (/\bbonus action\b/i.test(text)) return { cost: 'bonus', label: 'Bonus Action' };
  if (/\b(?:your|a|use|uses|using|take|takes|expend|spend) reaction\b/i.test(text)) {
    return { cost: 'reaction', label: 'Reaction' };
  }
  if (/\b(?:as an action|use (?:an|your) action|take an action|an action to|the magic action|as a magic action|take the magic action)\b/i.test(text)) {
    return { cost: 'action', label: 'Action' };
  }
  if (/\b(?:no action required|without using an action|free action)\b/i.test(text)) return { cost: 'free', label: 'Free' };
  if (/\b(?:when you hit|on a hit|once per turn|once on each of your turns|take the attack action|attack rolls?|damage rolls?)\b/i.test(text)) {
    return { cost: 'other', label: 'On attack' };
  }
  return undefined;
}

/** Features whose short 2024 summaries leave out the action they take. */
const FEATURE_ECONOMY: Record<string, { cost: ActionCost; label: string }> = {
  'deflect attacks': { cost: 'reaction', label: 'Reaction' },
  'uncanny dodge': { cost: 'reaction', label: 'Reaction' },
  'divine sense': { cost: 'bonus', label: 'Bonus Action' },
  'innate sorcery': { cost: 'bonus', label: 'Bonus Action' },
  'wild shape': { cost: 'bonus', label: 'Bonus Action' },
  'stunning strike': { cost: 'other', label: 'On attack' },
  'brutal strike': { cost: 'other', label: 'On attack' },
  'cunning strike': { cost: 'other', label: 'On attack' },
  'improved brutal strike': { cost: 'other', label: 'On attack' },
  'tactical shift': { cost: 'other', label: 'With Second Wind' },
};

const NON_COMBAT_FEATURES = new Set([
  'spellcasting', 'pact magic', 'ability score improvement', 'epic boon', 'proficiencies', 'hit points',
  'ritual casting', 'ritual adept', 'spellcasting focus', 'equipment', 'languages', 'scholar', 'expertise',
  'extra attack', 'two extra attacks', 'three extra attacks',
]);

/** A resource tracker that pays for this feature, matched by name or by the points it spends. */
function resourceFor(character: Character, name: string, text: string) {
  const resources = character.resources ?? [];
  const slug = slugify(name.replace(/\s*\(\d+\)$/, ''));
  const direct = resources.find(resource =>
    resource.id === slug
    || slug.startsWith(`${resource.id}-`)
    || normalizeName(resource.name) === normalizeName(name));
  if (direct) return direct;
  if (/\b(?:focus|ki) points?\b/i.test(text)) return resources.find(resource => resource.id === 'ki');
  if (/\bsorcery points?\b/i.test(text)) return resources.find(resource => resource.id === 'sorcery-points');
  if (/\bchannel divinity\b/i.test(name)) return resources.find(resource => resource.id === 'channel-divinity');
  return undefined;
}

const usesOf = (resource: NonNullable<Character['resources']>[number] | undefined): CombatOption['uses'] =>
  resource
    ? { resourceId: resource.id, current: resource.currentUses ?? 0, max: resource.maxUses, label: resource.name }
    : undefined;

// ---------------------------------------------------------------------------
// Weapons and unarmed strikes

const isLight = (weapon: Equipment): boolean => !!weapon.properties?.some(property => property.name === 'Light');

const hasTwoWeaponStyle = (character: Character): boolean =>
  [character.fightingStyle, character.selectedFightingStyle, ...asList<string>(character.optionalFeatures), ...asList<string>(character.selectedFeats)]
    .some(pick => /two[- ]weapon[- ]fighting/i.test(pick ?? ''));

function weaponRange(weapon: Equipment): string {
  const props = (weapon.properties ?? []).map(property => property.name);
  if (weapon.weapon_range === 'Ranged') {
    return weapon.range ? `${weapon.range.normal}${weapon.range.long ? `/${weapon.range.long}` : ''} ft` : 'Ranged';
  }
  const reach = props.includes('Reach') ? '10 ft reach' : '5 ft reach';
  if (props.includes('Thrown') && weapon.range) {
    return `${reach}, thrown ${weapon.range.normal}${weapon.range.long ? `/${weapon.range.long}` : ''} ft`;
  }
  return reach;
}

function weaponOptions(character: Character, attacks: number): CombatOption[] {
  const weapons = asList<string>(character.equippedWeapons)
    .map(slug => equipmentForSlug(character, slug))
    .filter((item): item is Equipment => Boolean(item));
  const mastered = new Set(asList<string>(character.weaponMastery));
  const options: CombatOption[] = [];

  weapons.forEach((weapon, index) => {
    const name = weaponDisplayName(character, weapon);
    const attack = weaponAttackBonus(character, weapon);
    const damageNotation = weaponDamageNotation(character, weapon);
    const damageText = weaponDamageText(character, weapon);
    const damageType = weaponDamageType(character, weapon);
    const props = (weapon.properties ?? []).map(property => property.name);
    const custom = weaponCustomization(character, weapon.slug);
    const proficient = isProficientWithWeapon(character, weapon);
    const masteryKey = weapon.mastery?.index;
    const hasMastery = character.edition === '2024' && !!masteryKey && mastered.has(weapon.slug);

    const stats: CombatStat[] = [
      { label: 'To hit', value: formatModifier(attack) },
      { label: 'Damage', value: damageText },
      { label: 'Range', value: weaponRange(weapon) },
    ];
    const rolls: CombatRoll[] = [
      { label: 'Attack', kind: 'attack', notation: d20(attack), modifier: attack, damageNotation, damageType },
      { label: 'Damage', kind: 'damage', notation: damageNotation, modifier: 0, damageType },
    ];
    if (weapon.two_handed_damage) {
      const twoHanded = { ...weapon, damage: weapon.two_handed_damage };
      stats.push({ label: 'Two-handed', value: weaponDamageText(character, twoHanded) });
      rolls.push({
        label: 'Two-handed damage',
        kind: 'damage',
        notation: weaponDamageNotation(character, twoHanded),
        modifier: 0,
        damageType: weapon.two_handed_damage.damage_type,
      });
    }
    if (props.length > 0) stats.push({ label: 'Properties', value: props.join(', ') });
    if (weapon.weapon_category) stats.push({ label: 'Category', value: `${weapon.weapon_category} ${weapon.weapon_range ?? ''}`.trim() });
    if (attacks > 1) stats.push({ label: 'Attack action', value: `${attacks} attacks` });

    const tags = [weapon.weapon_range === 'Ranged' ? 'Ranged' : 'Melee'];
    if (!proficient) tags.push('Not proficient');
    if (hasMastery && weapon.mastery) tags.push(`Mastery: ${weapon.mastery.name}`);

    const description = [
      hasMastery && weapon.mastery ? `${weapon.mastery.name} (mastery). ${MASTERY_TEXT.get(masteryKey ?? '') ?? ''}`.trim() : '',
      custom?.notes?.trim() ?? '',
    ].filter(Boolean).join('\n\n');

    options.push({
      id: `weapon:${weapon.slug}:${index}`,
      name,
      kind: 'attack',
      cost: 'action',
      costLabel: attacks > 1 ? `Action (×${attacks})` : 'Action',
      source: index === 0 ? 'Main hand' : 'Equipped weapon',
      summary: `${formatModifier(attack)} to hit · ${damageText} · ${weaponRange(weapon)}`,
      stats,
      description: description || undefined,
      tags,
      rolls,
      dealsDamage: true,
      heals: false,
    });
  });

  const lightMelee = weapons.filter(weapon => weapon.weapon_range !== 'Ranged' && isLight(weapon));
  if (lightMelee.length >= 2) {
    const offhand = lightMelee[1];
    const style = hasTwoWeaponStyle(character);
    const attack = weaponAttackBonus(character, offhand);
    const notation = weaponDamageNotation(character, offhand, { addAbility: style });
    const text = weaponDamageText(character, offhand, { addAbility: style });
    const nick = character.edition === '2024'
      && lightMelee.some(weapon => weapon.mastery?.index === 'nick' && asList<string>(character.weaponMastery).includes(weapon.slug));
    options.push({
      id: 'offhand-attack',
      name: `Off-hand: ${weaponDisplayName(character, offhand)}`,
      kind: 'attack',
      cost: nick ? 'free' : 'bonus',
      costLabel: nick ? 'Part of Attack (Nick)' : 'Bonus Action',
      source: 'Two-weapon fighting',
      summary: `${formatModifier(attack)} to hit · ${text}`,
      stats: [
        { label: 'To hit', value: formatModifier(attack) },
        { label: 'Damage', value: text },
        { label: 'Trigger', value: 'After you attack with a different Light weapon' },
      ],
      description: style
        ? 'Two-Weapon Fighting adds your ability modifier to the extra attack\'s damage.'
        : 'Don\'t add your ability modifier to the damage of the extra attack unless that modifier is negative.',
      tags: ['Melee', ...(style ? ['Two-Weapon Fighting'] : []), ...(nick ? ['Nick'] : [])],
      rolls: [
        { label: 'Attack', kind: 'attack', notation: d20(attack), modifier: attack, damageNotation: notation, damageType: weaponDamageType(character, offhand) },
        { label: 'Damage', kind: 'damage', notation, modifier: 0, damageType: weaponDamageType(character, offhand) },
      ],
      dealsDamage: true,
      heals: false,
    });
  }

  return options;
}

/** Martial Arts die for a monk of this level, or undefined for non-monks. */
export function martialArtsDie(character: Character): string | undefined {
  const level = classLevelOf(character, 'monk');
  if (level < 1) return undefined;
  const dice = character.edition === '2024' ? ['1d6', '1d8', '1d10', '1d12'] : ['1d4', '1d6', '1d8', '1d10'];
  return dice[level >= 17 ? 3 : level >= 11 ? 2 : level >= 5 ? 1 : 0];
}

function unarmedOptions(character: Character, attacks: number): CombatOption[] {
  const str = abilityMod(character, 'STR');
  const dex = abilityMod(character, 'DEX');
  const pb = character.proficiencyBonus ?? 2;
  const monkDie = martialArtsDie(character);
  const ability = monkDie ? Math.max(str, dex) : str;
  const attack = ability + pb;
  const damageNotation = monkDie ? withFlat(monkDie, ability) : String(Math.max(1, 1 + ability));
  const damageText = `${monkDie ? withFlat(monkDie, ability) : Math.max(1, 1 + ability)} bludgeoning`;
  const options: CombatOption[] = [{
    id: 'unarmed-strike',
    name: 'Unarmed Strike',
    kind: 'attack',
    cost: 'action',
    costLabel: attacks > 1 ? `Action (×${attacks})` : 'Action',
    source: monkDie ? 'Martial Arts' : 'Rules',
    summary: `${formatModifier(attack)} to hit · ${damageText} · 5 ft reach`,
    stats: [
      { label: 'To hit', value: formatModifier(attack) },
      { label: 'Damage', value: damageText },
      { label: 'Range', value: '5 ft reach' },
      ...(monkDie ? [{ label: 'Martial Arts die', value: monkDie }] : []),
    ],
    description: monkDie
      ? 'You can use Dexterity instead of Strength for the attack and damage rolls of your Unarmed Strikes, and you roll your Martial Arts die in place of the normal damage.'
      : 'A punch, kick, headbutt, or similar forceful blow. On a hit it deals bludgeoning damage equal to 1 + your Strength modifier.',
    tags: ['Melee'],
    rolls: [
      { label: 'Attack', kind: 'attack', notation: d20(attack), modifier: attack, damageNotation, damageType: 'bludgeoning' },
      { label: 'Damage', kind: 'damage', notation: damageNotation, modifier: 0, damageType: 'bludgeoning' },
    ],
    dealsDamage: true,
    heals: false,
  }];

  if (monkDie) {
    options.push({
      ...options[0],
      id: 'martial-arts-bonus',
      name: 'Martial Arts: Bonus Unarmed Strike',
      cost: 'bonus',
      costLabel: 'Bonus Action',
      source: 'Monk feature',
      description: character.edition === '2024'
        ? 'You can make one Unarmed Strike as a Bonus Action.'
        : 'When you use the Attack action with an unarmed strike or a monk weapon on your turn, you can make one unarmed strike as a bonus action.',
    });
  }

  const athletics = character.skills?.Athletics?.value ?? str;
  if (character.edition === '2024') {
    const dc = 8 + str + pb;
    const save = 'Strength or Dexterity save (target\'s choice)';
    options.push({
      id: 'grapple',
      name: 'Unarmed Strike: Grapple',
      kind: 'attack',
      cost: 'action',
      costLabel: attacks > 1 ? `Action (replaces 1 of ${attacks})` : 'Action',
      source: 'Rules',
      summary: `DC ${dc} · ${save}`,
      stats: [{ label: 'Save DC', value: `${dc} (8 + STR + PB)` }, { label: 'Range', value: '5 ft reach' }],
      description: 'Target a creature no more than one size larger than you, within reach, with a free hand. On a failed save the target has the Grappled condition. It can try to escape at the end of each of its turns.',
      tags: ['Melee', 'Save'],
      rolls: [],
      dealsDamage: false,
      heals: false,
    }, {
      id: 'shove',
      name: 'Unarmed Strike: Shove',
      kind: 'attack',
      cost: 'action',
      costLabel: attacks > 1 ? `Action (replaces 1 of ${attacks})` : 'Action',
      source: 'Rules',
      summary: `DC ${dc} · ${save}`,
      stats: [{ label: 'Save DC', value: `${dc} (8 + STR + PB)` }, { label: 'Range', value: '5 ft reach' }],
      description: 'Target a creature no more than one size larger than you, within reach. On a failed save you push it 5 feet away or it has the Prone condition.',
      tags: ['Melee', 'Save'],
      rolls: [],
      dealsDamage: false,
      heals: false,
    });
  } else {
    (['grapple', 'shove'] as const).forEach(slug => {
      const action = COMBAT_ACTIONS.standardActions.find(item => item.slug === slug);
      if (!action) return;
      options.push({
        id: slug,
        name: action.name,
        kind: 'attack',
        cost: 'action',
        costLabel: attacks > 1 ? `Action (replaces 1 of ${attacks})` : 'Action',
        source: 'Rules',
        summary: `Athletics ${formatModifier(athletics)} contest`,
        stats: [{ label: 'Check', value: `Athletics ${formatModifier(athletics)}` }, { label: 'Opposed by', value: 'Athletics or Acrobatics' }],
        description: action.description,
        tags: ['Melee', 'Contest'],
        rolls: [{ label: 'Athletics', kind: 'check', notation: d20(athletics), modifier: athletics }],
        dealsDamage: false,
        heals: false,
      });
    });
  }

  return options;
}

function opportunityAttack(character: Character, attackOptions: CombatOption[]): CombatOption {
  const melee = attackOptions.find(option => option.id.startsWith('weapon:') && option.tags.includes('Melee'))
    ?? attackOptions.find(option => option.id === 'unarmed-strike');
  const action = COMBAT_ACTIONS.reactions.find(item => item.slug === 'opportunity-attack');
  return {
    id: 'opportunity-attack',
    name: 'Opportunity Attack',
    kind: 'attack',
    cost: 'reaction',
    costLabel: 'Reaction',
    source: 'Rules',
    summary: melee ? `${melee.name}: ${melee.summary}` : 'One melee attack',
    stats: melee ? melee.stats.filter(stat => stat.label === 'To hit' || stat.label === 'Damage') : [],
    description: action?.description
      ?? 'When a hostile creature you can see leaves your reach, you can make one melee attack against it.',
    tags: ['Melee'],
    rolls: melee ? melee.rolls.filter(roll => roll.kind === 'attack' || roll.kind === 'damage').slice(0, 2) : [],
    dealsDamage: !!melee,
    heals: false,
  };
}

// ---------------------------------------------------------------------------
// Spells

const COST_FROM_CASTING: Array<[RegExp, ActionCost, string]> = [
  [/bonus action/i, 'bonus', 'Bonus Action'],
  [/reaction/i, 'reaction', 'Reaction'],
  [/^\s*(?:1\s+)?action/i, 'action', 'Action'],
];

export function spellCost(castingTime: string): { cost: ActionCost; label: string; trigger?: string } {
  for (const [pattern, cost, label] of COST_FROM_CASTING) {
    if (pattern.test(castingTime)) {
      const trigger = cost === 'reaction' ? castingTime.split(/,\s*/).slice(1).join(', ').trim() : '';
      return { cost, label, trigger: trigger || undefined };
    }
  }
  return { cost: 'other', label: castingTime || 'Special' };
}

/** Dice count multiplier a cantrip reaches at this character level. */
const cantripTier = (level: number): number => (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1);

const scaleDice = (dice: string, times: number): string =>
  dice.replace(/^(\d+)d(\d+)/, (_, count: string, size: string) => `${Number(count) * times}d${size}`);

export interface SpellMechanics {
  attack: boolean;
  save?: string;
  damage?: { dice: string; type?: string };
  heal?: { dice: string; addModifier: boolean };
  beams?: number;
}

/** Attack, save, damage, and healing read from a spell's text. */
export function spellMechanics(spell: AppSpell, text: string, characterLevel: number, higherLevels = spell.atHigherLevels): SpellMechanics {
  const full = `${text} ${higherLevels ?? ''}`;
  const attack = /\b(?:melee|ranged) spell attack\b/i.test(text);
  const saveMatch = text.match(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/i);
  const save = spell.saveType
    ? ABILITY_NAMES[spell.saveType.toUpperCase().slice(0, 3)] ?? spell.saveType
    : saveMatch?.[1];

  let damage: SpellMechanics['damage'];
  const damageMatch = text.match(/(\d+d\d+(?:\s*\+\s*\d+)?)(?:\s+([A-Za-z]+))?\s+damage/);
  if (damageMatch) {
    const word = (damageMatch[2] ?? '').toLowerCase();
    damage = {
      dice: damageMatch[1].replace(/\s+/g, ''),
      type: DAMAGE_TYPES.has(word) ? word : spell.damageType?.toLowerCase(),
    };
  }

  let beams: number | undefined;
  if (spell.level === 0 && damage) {
    const tier = cantripTier(characterLevel);
    if (/\bbeams?\b/i.test(full) && /\btwo beams\b/i.test(full)) {
      beams = tier;
    } else if (/(?:5th level|levels? 5\b|level 5\b)/i.test(full)) {
      damage = { ...damage, dice: scaleDice(damage.dice, tier) };
    }
  }

  let heal: SpellMechanics['heal'];
  const healMatch = text.match(/regains?[^.]*?Hit Points[^.]*?(\d+d\d+)(\s*\+?\s*(?:plus )?your spellcasting ability modifier)?/i)
    ?? text.match(/regains?[^.]*?(\d+d\d+)[^.]*?Hit Points(\s*plus your spellcasting ability modifier)?/i);
  if (healMatch) heal = { dice: healMatch[1], addModifier: !!healMatch[2] };

  return { attack, save, damage, heal, beams };
}

interface CastingProfile {
  label: string;
  attack: number;
  dc: number;
  ability: CastingAbility;
  modifier: number;
}

function castingProfile(character: Character, entry: SpellListEntry): CastingProfile | undefined {
  const pb = character.proficiencyBonus ?? 2;
  if (entry.ability) {
    const modifier = abilityMod(character, entry.ability);
    return { label: entry.ability, attack: pb + modifier, dc: 8 + pb + modifier, ability: entry.ability, modifier };
  }
  const casting = character.spellcasting;
  if (!casting) return undefined;
  const stats = classCastingStats(character);
  const classStats = stats.find(item => entry.spell.classes.includes(item.classSlug)) ?? stats[0];
  if (classStats) {
    const modifier = abilityMod(character, classStats.ability);
    return { label: classStats.className, attack: classStats.spellAttackBonus, dc: classStats.spellSaveDC, ability: classStats.ability, modifier };
  }
  return {
    label: character.class,
    attack: casting.spellAttackBonus,
    dc: casting.spellSaveDC,
    ability: casting.ability,
    modifier: abilityMod(character, casting.ability),
  };
}

const componentText = (spell: AppSpell): string => {
  const parts: string[] = [];
  if (spell.components?.verbal) parts.push('V');
  if (spell.components?.somatic) parts.push('S');
  if (spell.components?.material) parts.push(spell.components.materialDescription ? `M (${spell.components.materialDescription})` : 'M');
  return parts.join(', ') || 'None';
};

function spellOption(character: Character, entry: SpellListEntry, extraNote?: string): CombatOption {
  const { spell } = entry;
  const text = peekSpellText(spell);
  const description = text?.description ?? '';
  const mechanics = spellMechanics(spell, description, character.level, text?.atHigherLevels ?? spell.atHigherLevels);
  const profile = castingProfile(character, entry);
  const timing = spellCost(spell.castingTime);
  const levelLabel = spell.level === 0 ? 'Cantrip' : `${ordinal(spell.level)} level`;

  const stats: CombatStat[] = [
    { label: 'Casting time', value: spell.castingTime },
    { label: 'Range', value: spell.range },
    { label: 'Duration', value: spell.concentration ? `Concentration, ${spell.duration}` : spell.duration },
    { label: 'Components', value: componentText(spell) },
    { label: 'Level', value: `${levelLabel} ${spell.school}`.trim() },
  ];
  const summary: string[] = [];
  const rolls: CombatRoll[] = [];
  const damageType = mechanics.damage?.type ?? spell.damageType?.toLowerCase();
  const damageDice = mechanics.damage?.dice;

  if (mechanics.attack && profile) {
    stats.push({ label: 'Spell attack', value: formatModifier(profile.attack) });
    summary.push(`${formatModifier(profile.attack)} to hit`);
    rolls.push({
      label: mechanics.beams && mechanics.beams > 1 ? 'Attack (per beam)' : 'Attack',
      kind: 'attack',
      notation: d20(profile.attack),
      modifier: profile.attack,
      damageNotation: damageDice,
      damageType,
    });
  }
  if (mechanics.save && profile) {
    stats.push({ label: 'Save', value: `DC ${profile.dc} ${mechanics.save}` });
    summary.push(`DC ${profile.dc} ${mechanics.save.slice(0, 3).toUpperCase()}`);
  }
  if (damageDice) {
    const damageLabel = `${damageDice}${damageType ? ` ${damageType}` : ''}`;
    stats.push({ label: 'Damage', value: mechanics.beams ? `${mechanics.beams} beam${mechanics.beams > 1 ? 's' : ''}, ${damageLabel} each` : damageLabel });
    summary.push(mechanics.beams && mechanics.beams > 1 ? `${mechanics.beams}× ${damageLabel}` : damageLabel);
    rolls.push({ label: 'Damage', kind: 'damage', notation: damageDice, modifier: 0, damageType });
  }
  if (mechanics.heal) {
    const flat = mechanics.heal.addModifier && profile ? profile.modifier : 0;
    const notation = withFlat(mechanics.heal.dice, flat);
    stats.push({ label: 'Healing', value: notation });
    summary.push(`heals ${notation}`);
    rolls.push({ label: 'Heal', kind: 'heal', notation, modifier: flat });
  }
  if (timing.trigger) stats.push({ label: 'Trigger', value: timing.trigger });
  if (spell.atHigherLevels || text?.atHigherLevels) {
    stats.push({ label: spell.level === 0 ? 'Cantrip upgrade' : 'Higher levels', value: text?.atHigherLevels ?? spell.atHigherLevels ?? '' });
  }
  if (profile && entry.source !== 'class') stats.push({ label: 'Ability', value: profile.ability });
  const note = [entry.note, extraNote].filter(Boolean).join(' · ');
  if (note) stats.push({ label: 'Notes', value: note });
  summary.push(spell.range);

  const tags = [levelLabel];
  if (spell.concentration) tags.push('Concentration');
  if (spell.ritual) tags.push('Ritual');
  if (entry.note?.includes('Always prepared')) tags.push('Always prepared');
  if (entry.source === 'feat') tags.push('Feat');
  if (entry.source === 'trait') tags.push('Species');

  return {
    id: `spell:${spell.slug}`,
    name: spell.name,
    kind: 'spell',
    cost: timing.cost,
    costLabel: timing.label,
    source: entry.source === 'class' ? `${profile?.label ?? character.class} spell` : entry.source === 'feat' ? 'Feat spell' : 'Species spell',
    summary: summary.join(' · '),
    stats,
    description: description || undefined,
    tags,
    rolls,
    spellLevel: spell.level,
    dealsDamage: !!damageDice,
    heals: !!mechanics.heal,
  };
}

/** Spells the character can cast now: no unprepared spellbook entries. Mystic Arcanum is added. */
export function castableSpellEntries(character: Character): Array<{ entry: SpellListEntry; note?: string }> {
  const entries: Array<{ entry: SpellListEntry; note?: string }> = buildSpellEntries(character)
    .filter(entry => entry.source !== 'spellbook')
    .map(entry => ({ entry }));
  const seen = new Set(entries.map(item => item.entry.spell.slug));
  (character.mysticArcanum ?? []).forEach(pick => {
    const spell = SPELL_DATABASE.find(item => item.slug === pick.slug);
    if (!spell || seen.has(spell.slug)) return;
    seen.add(spell.slug);
    entries.push({ entry: { key: spell.slug, spell, source: 'class' }, note: 'Mystic Arcanum · 1/long rest without a slot' });
  });
  return entries;
}

// ---------------------------------------------------------------------------
// Features

interface NamedFeature {
  name: string;
  description: string;
  source: string;
}

function characterFeatures(character: Character): NamedFeature[] {
  const features: NamedFeature[] = [];
  const seen = new Set<string>();
  const add = (name: string, description: string | undefined, source: string) => {
    const key = normalizeName(name);
    if (!description || seen.has(key) || NON_COMBAT_FEATURES.has(key)) return;
    seen.add(key);
    features.push({ name: name.replace(/\s*\(\d+\)$/, ''), description, source });
  };

  getClassEntries(character).forEach(entry => {
    subclassFeatureGroups(entry.classSlug, entry.subclass, entry.level, character.subclassFeatureChoices)
      .flatMap(group => group.rows)
      .forEach(row => {
        if (row.options) {
          row.options.filter(option => option.selected).forEach(option => {
            add(`${row.name}: ${option.label}`, option.description, `${entry.class} subclass`);
          });
          add(row.name, row.description, `${entry.class} subclass`);
          return;
        }
        add(row.name, row.description, `${entry.class} subclass`);
      });
  });

  const { classRows, otherRows } = sheetClassFeatures(character);
  const classLabel = getClassEntries(character).length > 1 ? 'Class feature' : `${character.class} feature`;
  [...classRows, ...otherRows].forEach(row => {
    const base = row.name.replace(/\s*\(\d+\)$/, '');
    add(base, describeFeature(character, base)?.description, classLabel);
  });

  const optionalSlugs = [...new Set([
    ...asList<string>(character.optionalFeatures),
    ...asList<string>(character.eldritchInvocations),
  ])];
  optionalSlugs.forEach(slug => {
    const feature = getOptionalFeature(slug, character.edition);
    if (feature) add(feature.name, feature.description, feature.featureTypeName || 'Optional feature');
  });

  [...new Set([...asList<string>(character.selectedFeats), ...asList<string>(character.feats)])].forEach(slug => {
    const feat = getFeatBySlug(slug, character.edition);
    if (!feat) return;
    const text = peekFeatDescription(feat) ?? feat.benefits?.join('\n');
    add(feat.name, text, 'Feat');
  });

  asList<string>(character.featuresAndTraits?.speciesTraits).forEach(name => {
    add(name, getFeatureDescription(name, character.edition)?.description, `${character.species} trait`);
  });

  return features;
}

const CURATED_SKIPPED_2024 = new Set(['divine-smite']);
const CURATED_SKIPPED = new Set(['eldritch-invocations', 'arcane-recovery', 'hunters-mark']);

const COST_FROM_ECONOMY: Record<CombatAction['actionEconomy'], { cost: ActionCost; label: string }> = {
  action: { cost: 'action', label: 'Action' },
  bonus_action: { cost: 'bonus', label: 'Bonus Action' },
  reaction: { cost: 'reaction', label: 'Reaction' },
  free: { cost: 'free', label: 'Free' },
  movement: { cost: 'other', label: 'Movement' },
  special: { cost: 'other', label: 'Special' },
  varies: { cost: 'other', label: 'Varies' },
};

function curatedClassActions(character: Character): CombatAction[] {
  return getClassEntries(character).flatMap(entry =>
    COMBAT_ACTIONS.classFeatureActions.filter(action => {
      if (action.class !== entry.classSlug) return false;
      if (action.minLevel && entry.level < action.minLevel) return false;
      if (action.subclass && entry.subclass?.toLowerCase() !== action.subclass) return false;
      if (CURATED_SKIPPED.has(action.slug)) return false;
      if (character.edition === '2024' && CURATED_SKIPPED_2024.has(action.slug)) return false;
      return true;
    }),
  );
}

const CURATED_FEATURE_NAME: Record<string, string> = {
  'channel-divinity-turn-undead': 'channel divinity',
};

function featureOptions(character: Character, attackOptions: CombatOption[]): CombatOption[] {
  const features = characterFeatures(character);
  const byName = new Map(features.map(feature => [normalizeName(feature.name), feature]));
  const used = new Set<string>();
  const options: CombatOption[] = [];
  const unarmed = attackOptions.find(option => option.id === 'unarmed-strike');

  curatedClassActions(character).forEach(action => {
    const key = normalizeName(action.name);
    const matched = byName.get(key) ?? byName.get(CURATED_FEATURE_NAME[action.slug] ?? '');
    if (matched) used.add(normalizeName(matched.name));
    const economy = COST_FROM_ECONOMY[action.actionEconomy];
    const classLevel = classLevelOf(character, action.class ?? '');
    const resource = character.resources?.find(item =>
      item.id === action.slug
      || (action.usageType === 'ki' && item.id === 'ki')
      || (action.slug === 'channel-divinity-turn-undead' && item.id === 'channel-divinity'));
    const stats: CombatStat[] = [];
    const rolls: CombatRoll[] = [];
    let dealsDamage = false;
    let heals = false;

    if (action.cost) stats.push({ label: 'Cost', value: action.cost });
    if (action.slug === 'second-wind') {
      const notation = withFlat(action.notation ?? '1d10', classLevel);
      stats.push({ label: 'Healing', value: notation });
      rolls.push({ label: 'Heal', kind: 'heal', notation, modifier: classLevel });
      heals = true;
    } else if (action.rollType === 'healing' && action.notation) {
      rolls.push({ label: 'Heal', kind: 'heal', notation: action.notation, modifier: 0 });
      heals = true;
    }
    if (action.slug === 'lay-on-hands') {
      stats.push({ label: 'Pool', value: `${classLevel * 5} HP per long rest` });
      heals = true;
    }
    const sneak = highestAtLevel(action.damageByLevel, classLevel);
    if (sneak) {
      stats.push({ label: 'Extra damage', value: sneak });
      rolls.push({ label: 'Extra damage', kind: 'damage', notation: sneak, modifier: 0 });
      dealsDamage = true;
    }
    if (action.slug === 'divine-smite') {
      stats.push({ label: 'Extra damage', value: '2d8 radiant (+1d8 per slot level above 1st)' });
      rolls.push({ label: '1st-level smite', kind: 'damage', notation: '2d8', modifier: 0, damageType: 'radiant' });
      dealsDamage = true;
    }
    if (action.slug === 'rage') {
      const rageBonus = classLevel >= 16 ? 4 : classLevel >= 9 ? 3 : 2;
      stats.push({ label: 'Rage damage', value: `+${rageBonus}` });
    }
    if (action.slug === 'bardic-inspiration') {
      const die = classLevel >= 15 ? 'd12' : classLevel >= 10 ? 'd10' : classLevel >= 5 ? 'd8' : 'd6';
      stats.push({ label: 'Inspiration die', value: die });
    }
    if (action.slug === 'channel-divinity-turn-undead') {
      const dc = 8 + (character.proficiencyBonus ?? 2) + abilityMod(character, 'WIS');
      stats.push({ label: 'Save', value: `DC ${dc} Wisdom` });
    }
    if (action.rollType === 'attack' && unarmed && action.slug === 'flurry-of-blows') {
      stats.push(...unarmed.stats.filter(stat => stat.label === 'To hit' || stat.label === 'Damage'));
      rolls.push(...unarmed.rolls);
      dealsDamage = true;
    }
    if (action.slug === 'frenzy') {
      const melee = attackOptions.find(option => option.id.startsWith('weapon:') && option.tags.includes('Melee')) ?? unarmed;
      if (melee) {
        stats.push(...melee.stats.filter(stat => stat.label === 'To hit' || stat.label === 'Damage'));
        rolls.push(...melee.rolls.slice(0, 2));
        dealsDamage = true;
      }
    }

    options.push({
      id: `class:${action.slug}`,
      name: matched?.name ?? action.name,
      kind: 'feature',
      cost: economy.cost,
      costLabel: economy.label,
      source: matched?.source ?? `${action.class ? action.class[0].toUpperCase() + action.class.slice(1) : 'Class'} feature`,
      summary: action.summary,
      stats,
      description: matched?.description ?? action.description,
      tags: [...(action.usageType ? ['Limited'] : []), ...(dealsDamage ? ['Damage'] : []), ...(heals ? ['Healing'] : [])],
      rolls,
      uses: usesOf(resource),
      dealsDamage,
      heals,
    });
  });

  features.forEach(feature => {
    if (used.has(normalizeName(feature.name))) return;
    const known = character.edition === '2024' ? FEATURE_ECONOMY[normalizeName(feature.name)] : undefined;
    const timing = known ?? classifyActionText(feature.description);
    if (!timing) return;
    const resource = resourceFor(character, feature.name, feature.description);
    const firstSentence = feature.description.split(/(?<=[.!?])\s+/)[0]?.trim() ?? '';
    const dealsDamage = /\b\d+d\d+\b[^.]*damage|extra damage/i.test(feature.description);
    const heals = /\bregains?\b[^.]*hit points/i.test(feature.description);
    options.push({
      id: `feature:${slugify(feature.name)}`,
      name: feature.name,
      kind: 'feature',
      cost: timing.cost,
      costLabel: timing.label,
      source: feature.source,
      summary: firstSentence.length > 160 ? `${firstSentence.slice(0, 157)}...` : firstSentence,
      stats: [],
      description: feature.description,
      tags: [...(resource ? ['Limited'] : []), ...(dealsDamage ? ['Damage'] : []), ...(heals ? ['Healing'] : [])],
      rolls: [],
      uses: usesOf(resource),
      dealsDamage,
      heals,
    });
  });

  return options;
}

// ---------------------------------------------------------------------------
// Basic actions

const BASIC_2024: Array<{ slug: string; name: string; summary: string; description: string; skill?: string }> = [
  {
    slug: 'influence',
    name: 'Influence',
    summary: 'Sway a creature with a Charisma or Wisdom check',
    description: 'Try to influence a monster or NPC. The DM picks the check: Deception, Intimidation, Performance, or Persuasion, or Animal Handling for a beast.',
    skill: 'Persuasion',
  },
  {
    slug: 'magic',
    name: 'Magic',
    summary: 'Cast a spell, use a magic item, or use a magical feature',
    description: 'Cast a spell with a casting time of an action, use a magic item that needs an action, or use a magical feature that calls for the Magic action.',
  },
  {
    slug: 'study',
    name: 'Study',
    summary: 'Recall or work out information with an Intelligence check',
    description: 'Make an Intelligence check (Arcana, History, Investigation, Nature, or Religion) to study your memory, a book, a clue, or another source of knowledge.',
    skill: 'Investigation',
  },
];

function basicOptions(character: Character, attacks: number): CombatOption[] {
  const options: CombatOption[] = [];
  const skillRoll = (skill: string | undefined): CombatRoll[] => {
    const value = skill ? character.skills?.[skill as keyof Character['skills']]?.value : undefined;
    return skill && typeof value === 'number' ? [{ label: skill, kind: 'check', notation: d20(value), modifier: value }] : [];
  };

  const push = (action: CombatAction, override: Partial<CombatOption> = {}) => {
    const economy = COST_FROM_ECONOMY[action.actionEconomy];
    options.push({
      id: `basic:${action.slug}`,
      name: action.name,
      kind: 'basic',
      cost: economy.cost,
      costLabel: economy.label,
      source: 'Rules',
      summary: action.summary,
      stats: [],
      description: action.description,
      tags: [],
      rolls: skillRoll(action.skill),
      dealsDamage: false,
      heals: false,
      ...override,
    });
  };

  COMBAT_ACTIONS.standardActions.forEach(action => {
    if (action.slug === 'cast-spell' || action.slug === 'grapple' || action.slug === 'shove') return;
    if (action.slug === 'attack') {
      push(action, {
        summary: attacks > 1 ? `Make ${attacks} attacks with weapons or Unarmed Strikes` : action.summary,
        stats: [{ label: 'Attacks', value: String(attacks) }],
      });
      return;
    }
    if (action.slug === 'dash') {
      push(action, { stats: [{ label: 'Total movement', value: `${(character.speed ?? 30) * 2} ft` }] });
      return;
    }
    if (character.edition === '2024' && action.slug === 'use-object') {
      push(action, {
        name: 'Utilize',
        summary: 'Use a nonmagical object',
        description: 'You normally interact with one object for free during a move or an action. Use this action when an object needs an action, or to use a second object.',
      });
      return;
    }
    if (character.edition === '2024' && action.slug === 'search') {
      push(action, {
        description: 'Make a Wisdom check (Insight, Medicine, Perception, or Survival) to discern something that isn\'t obvious.',
        rolls: skillRoll('Perception'),
      });
      return;
    }
    push(action);
  });

  if (character.edition === '2024') {
    BASIC_2024.forEach(action => {
      options.push({
        id: `basic:${action.slug}`,
        name: action.name,
        kind: 'basic',
        cost: 'action',
        costLabel: 'Action',
        source: 'Rules',
        summary: action.summary,
        stats: [],
        description: action.description,
        tags: [],
        rolls: skillRoll(action.skill),
        dealsDamage: false,
        heals: false,
      });
    });
  }

  COMBAT_ACTIONS.reactions
    .filter(action => action.slug === 'readied-action')
    .forEach(action => push(action));

  COMBAT_ACTIONS.movement.forEach(action => {
    if (action.slug === 'stand-up') {
      push(action, { stats: [{ label: 'Movement cost', value: `${Math.floor((character.speed ?? 30) / 2)} ft` }] });
      return;
    }
    push(action);
  });

  return options;
}

// ---------------------------------------------------------------------------

const COST_ORDER: ActionCost[] = ['action', 'bonus', 'reaction', 'free', 'other'];

/** Every attack, spell, feature, and rules action the character can take, with roll data. */
export function buildCombatOptions(character: Character): CombatOption[] {
  const attacks = attacksPerAction(character);
  const attackOptions = [...weaponOptions(character, attacks), ...unarmedOptions(character, attacks)];
  attackOptions.push(opportunityAttack(character, attackOptions));

  const spells = castableSpellEntries(character)
    .map(({ entry, note }) => spellOption(character, entry, note))
    .sort((a, b) => (a.spellLevel ?? 0) - (b.spellLevel ?? 0) || a.name.localeCompare(b.name));

  const features = featureOptions(character, attackOptions)
    .sort((a, b) => COST_ORDER.indexOf(a.cost) - COST_ORDER.indexOf(b.cost) || a.name.localeCompare(b.name));

  return [...attackOptions, ...spells, ...features, ...basicOptions(character, attacks)];
}

/** Slugs whose text loads lazily, so the card can fetch them and redraw. */
export function lazyTextSlugs(character: Character): { spells: AppSpell[]; feats: string[] } {
  return {
    spells: castableSpellEntries(character).map(item => item.entry.spell).filter(spell => !peekSpellText(spell)),
    feats: [...new Set([...asList<string>(character.selectedFeats), ...asList<string>(character.feats)])]
      .filter(slug => {
        const feat = getFeatBySlug(slug, character.edition);
        return !!feat && !peekFeatDescription(feat);
      }),
  };
}
