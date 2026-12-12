import React, { useEffect, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { Character } from '../../types/dnd';
import { DiceRoll } from '../../services/diceService';
import { getFeatBySlug } from '../../services/dataService';
import { loadSpellText } from '../../services/spellText';
import { loadFeatDescription } from '../../services/featDescriptions';
import { consumeResource } from '../../utils/resourceUtils';
import { classCastingStats } from '../../utils/multiclass';
import { formatModifier } from '../../utils/formatters';
import {
  ACTION_COST_LABELS,
  ACTION_KIND_LABELS,
  attacksPerAction,
  buildCombatOptions,
  lazyTextSlugs,
  type ActionCost,
  type ActionKind,
  type CombatOption,
  type CombatRoll,
} from '../../utils/combatOptions';

type CustomRoll = DiceRoll & {
  description: string;
  damageNotation?: string;
  damageType?: string;
};

interface AttacksAndActionsProps {
  character: Character;
  setRollResult: (result: {
    text: string;
    value: number | null;
    details?: Array<{ value: number; kept: boolean; critical?: 'success' | 'failure' }>
  }) => void;
  onDiceRoll: (roll: CustomRoll) => void;
  onUpdateCharacter: (character: Character) => void;
  layoutMode?: 'paper-sheet' | 'classic-dnd' | 'modern';
}

const KIND_ORDER: ActionKind[] = ['attack', 'feature', 'spell', 'basic'];
const COST_ORDER: ActionCost[] = ['action', 'bonus', 'reaction', 'free', 'other'];

interface KindStyle {
  header: string;
  bar: string;
  button: string;
  rowOpen: string;
}

interface Palette {
  text: string;
  muted: string;
  stat: string;
  row: string;
  input: string;
  chip: (active: boolean) => string;
  divider: string;
  cost: Record<ActionCost, string>;
  kind: Record<ActionKind, KindStyle>;
  tag: string;
  pipOn: string;
  pipOff: string;
}

const paperButton = 'px-2.5 py-1 rounded-sm text-[#fcf6e3] text-xs font-semibold disabled:opacity-40 hover:opacity-90';

const PAPER: Palette = {
  text: 'text-[#1e140a]',
  muted: 'text-[#3d2817]/80',
  stat: 'font-bold text-[#8b4513]',
  row: 'border border-[#1e140a]/25 bg-[#f5ebd2]/60',
  input: 'bg-[#fcf6e3] border-[#1e140a]/30 text-[#1e140a] placeholder-[#3d2817]/60',
  chip: active => `px-2.5 py-0.5 rounded-full border text-[11px] font-semibold transition-colors ${
    active ? 'bg-[#8b4513] border-[#8b4513] text-[#fcf6e3]' : 'bg-transparent border-[#1e140a]/30 text-[#3d2817] hover:border-[#8b4513]'
  }`,
  divider: 'border-[#1e140a]/20',
  cost: {
    action: 'bg-[#8b4513]/15 text-[#5c2d0c] border-[#8b4513]/40',
    bonus: 'bg-[#b8860b]/15 text-[#6b4e07] border-[#b8860b]/50',
    reaction: 'bg-[#2f4f6f]/15 text-[#2f4f6f] border-[#2f4f6f]/40',
    free: 'bg-[#2e5e3a]/15 text-[#2e5e3a] border-[#2e5e3a]/40',
    other: 'bg-[#1e140a]/10 text-[#3d2817] border-[#1e140a]/30',
  },
  kind: {
    attack: {
      header: 'text-[#9b2335] border-[#9b2335]/40',
      bar: 'border-l-[#9b2335]',
      button: `${paperButton} bg-[#9b2335]`,
      rowOpen: 'border-[#9b2335] bg-[#f8e4e6]',
    },
    spell: {
      header: 'text-[#5b2c6f] border-[#5b2c6f]/40',
      bar: 'border-l-[#5b2c6f]',
      button: `${paperButton} bg-[#5b2c6f]`,
      rowOpen: 'border-[#5b2c6f] bg-[#efe4f5]',
    },
    feature: {
      header: 'text-[#8a6a12] border-[#b8860b]/60',
      bar: 'border-l-[#b8860b]',
      button: `${paperButton} bg-[#8a6a12]`,
      rowOpen: 'border-[#b8860b] bg-[#f6eecf]',
    },
    basic: {
      header: 'text-[#2e5e3a] border-[#2e5e3a]/40',
      bar: 'border-l-[#2e5e3a]',
      button: `${paperButton} bg-[#2e5e3a]`,
      rowOpen: 'border-[#2e5e3a] bg-[#e5f0e4]',
    },
  },
  tag: 'border-[#1e140a]/25 text-[#3d2817]',
  pipOn: 'bg-[#8b4513] border-[#8b4513]',
  pipOff: 'bg-transparent border-[#1e140a]/40',
};

const themedButton = 'px-2.5 py-1 rounded-md text-white text-xs font-semibold disabled:opacity-40';

const THEMED: Palette = {
  text: 'text-theme-primary',
  muted: 'text-theme-muted',
  stat: 'font-bold text-accent-yellow-light',
  row: 'bg-theme-tertiary',
  input: 'bg-black/20 border-white/20 text-theme-primary placeholder-theme-muted',
  chip: active => `px-2.5 py-0.5 rounded-full border text-[11px] font-medium transition-colors ${
    active ? 'bg-accent-yellow border-accent-yellow text-black' : 'bg-black/20 border-white/25 text-theme-primary hover:border-accent-yellow'
  }`,
  divider: 'border-white/15',
  cost: {
    action: 'bg-red-900/50 text-red-100 border-red-400/50',
    bonus: 'bg-amber-900/50 text-amber-100 border-amber-400/50',
    reaction: 'bg-sky-900/50 text-sky-100 border-sky-400/50',
    free: 'bg-emerald-900/50 text-emerald-100 border-emerald-400/50',
    other: 'bg-slate-800/70 text-slate-100 border-slate-400/50',
  },
  kind: {
    attack: {
      header: 'text-red-200 border-red-400/60',
      bar: 'border-l-red-500',
      button: `${themedButton} bg-red-600 hover:bg-red-500`,
      rowOpen: 'border-red-400/80 bg-red-950/40',
    },
    spell: {
      header: 'text-purple-200 border-purple-400/60',
      bar: 'border-l-purple-400',
      button: `${themedButton} bg-purple-600 hover:bg-purple-500`,
      rowOpen: 'border-purple-400/80 bg-purple-950/40',
    },
    feature: {
      header: 'text-amber-200 border-amber-400/60',
      bar: 'border-l-amber-400',
      button: `${themedButton} bg-amber-600 hover:bg-amber-500`,
      rowOpen: 'border-amber-400/80 bg-amber-950/40',
    },
    basic: {
      header: 'text-emerald-200 border-emerald-400/60',
      bar: 'border-l-emerald-400',
      button: `${themedButton} bg-emerald-700 hover:bg-emerald-600`,
      rowOpen: 'border-emerald-400/80 bg-emerald-950/40',
    },
  },
  tag: 'border-white/25 text-theme-primary',
  pipOn: 'bg-accent-yellow border-accent-yellow',
  pipOff: 'bg-transparent border-white/40',
};

const spellLevelHeading = (level: number): string => {
  if (level === 0) return 'Cantrips';
  const suffix = level === 1 ? 'st' : level === 2 ? 'nd' : level === 3 ? 'rd' : 'th';
  return `${level}${suffix} level`;
};

const UsesPips: React.FC<{ current: number; max: number; palette: Palette }> = ({ current, max, palette }) => {
  if (max > 10) {
    return <span className={`text-xs font-semibold ${palette.text}`}>{current}/{max}</span>;
  }
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${current} of ${max} uses left`}>
      {Array.from({ length: max }, (_, index) => (
        <span key={index} className={`w-2.5 h-2.5 rounded-full border ${index < current ? palette.pipOn : palette.pipOff}`} />
      ))}
    </span>
  );
};

const OptionRow: React.FC<{
  option: CombatOption;
  open: boolean;
  palette: Palette;
  onToggle: () => void;
  onRoll: (option: CombatOption, roll: CombatRoll) => void;
  onUse: (option: CombatOption) => void;
}> = ({ option, open, palette, onToggle, onRoll, onUse }) => {
  const primary = option.rolls[0];
  const kind = palette.kind[option.kind];
  return (
    <div className={`rounded-lg border-l-4 ${kind.bar} ${open ? `border ${kind.rowOpen}` : palette.row}`} data-testid={`combat-option-${option.id}`}>
      <div className="flex items-start gap-2 px-3 py-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex-1 min-w-0 text-left"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${palette.muted} ${open ? '' : '-rotate-90'}`} />
            <span className={`font-semibold text-sm ${palette.text}`}>{option.name}</span>
            <span className={`text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded border ${palette.cost[option.cost]}`}>
              {option.costLabel}
            </span>
            <span className={`text-[10px] uppercase tracking-wide ${palette.muted}`}>{option.source}</span>
            {option.uses && option.uses.max > 0 && (
              <UsesPips current={option.uses.current} max={option.uses.max} palette={palette} />
            )}
          </div>
          {option.summary && (
            <p className={`mt-0.5 pl-5 text-xs ${palette.muted} ${open ? '' : 'line-clamp-1'}`}>{option.summary}</p>
          )}
        </button>
        {primary && (
          <button
            type="button"
            onClick={() => onRoll(option, primary)}
            className={`${kind.button} shrink-0`}
            aria-label={`${primary.label}: ${option.name}`}
          >
            {primary.kind === 'attack' ? `${formatModifier(primary.modifier)} ${primary.label}` : primary.label}
          </button>
        )}
      </div>

      {open && (
        <div className={`px-3 pb-3 pt-1 ml-5 space-y-2 border-t ${palette.divider}`}>
          {option.stats.length > 0 && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {option.stats.map(stat => (
                <div key={stat.label} className="flex gap-1.5 min-w-0">
                  <dt className={`shrink-0 font-semibold ${palette.text}`}>{stat.label}:</dt>
                  <dd className={`min-w-0 ${palette.muted}`}>{stat.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {option.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {option.tags.map(tag => (
                <span key={tag} className={`text-[10px] px-1.5 py-0.5 rounded border ${palette.tag}`}>{tag}</span>
              ))}
            </div>
          )}
          {option.description ? (
            <p className={`text-xs leading-relaxed whitespace-pre-line ${palette.text}`}>{option.description}</p>
          ) : option.kind === 'spell' ? (
            <p className={`text-xs italic ${palette.muted}`}>Loading spell text...</p>
          ) : null}
          {(option.rolls.length > 0 || option.uses) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {option.rolls.map(roll => (
                <button key={roll.label} type="button" className={kind.button} onClick={() => onRoll(option, roll)}>
                  {roll.label}{roll.kind === 'attack' ? ` ${formatModifier(roll.modifier)}` : ` ${roll.notation}`}
                </button>
              ))}
              {option.uses && (
                <button
                  type="button"
                  className={kind.button}
                  disabled={option.uses.current <= 0}
                  onClick={() => onUse(option)}
                >
                  Use ({option.uses.current}/{option.uses.max} {option.uses.label})
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const AttacksAndActions: React.FC<AttacksAndActionsProps> = ({
  character,
  onDiceRoll,
  onUpdateCharacter,
  layoutMode = 'modern',
}) => {
  const palette = layoutMode === 'paper-sheet' ? PAPER : THEMED;
  const [, setTextVersion] = useState(0);
  const [costFilter, setCostFilter] = useState<ActionCost | 'all'>('all');
  const [kindFilter, setKindFilter] = useState<ActionKind | 'all'>('all');
  const [damageOnly, setDamageOnly] = useState(false);
  const [healingOnly, setHealingOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState<Set<ActionKind>>(new Set(['spell', 'basic']));

  useEffect(() => {
    const { spells, feats } = lazyTextSlugs(character);
    if (spells.length === 0 && feats.length === 0) return;
    let active = true;
    const featRecords = feats
      .map(slug => getFeatBySlug(slug, character.edition))
      .filter((feat): feat is NonNullable<typeof feat> => Boolean(feat));
    Promise.all([
      ...spells.map(spell => loadSpellText(spell).catch(() => undefined)),
      ...featRecords.map(feat => loadFeatDescription(feat).catch(() => undefined)),
    ]).then(() => {
      if (active) setTextVersion(version => version + 1);
    });
    return () => { active = false; };
  }, [character]);

  // Rebuilt every render so text that finished loading (setTextVersion) shows up.
  const options = buildCombatOptions(character);

  const needle = query.trim().toLowerCase();
  const matchesSearch = (option: CombatOption) =>
    !needle
    || option.name.toLowerCase().includes(needle)
    || option.summary.toLowerCase().includes(needle)
    || option.source.toLowerCase().includes(needle)
    || option.tags.some(tag => tag.toLowerCase().includes(needle));
  const matchesToggles = (option: CombatOption) =>
    (!damageOnly || option.dealsDamage) && (!healingOnly || option.heals);

  const searched = options.filter(option => matchesSearch(option) && matchesToggles(option));
  const visible = searched.filter(option =>
    (costFilter === 'all' || option.cost === costFilter)
    && (kindFilter === 'all' || option.kind === kindFilter));

  const costCount = (cost: ActionCost) =>
    searched.filter(option => option.cost === cost && (kindFilter === 'all' || option.kind === kindFilter)).length;
  const kindCount = (kind: ActionKind) =>
    searched.filter(option => option.kind === kind && (costFilter === 'all' || option.cost === costFilter)).length;

  const toggleRow = (id: string) => setOpenRows(previous => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const toggleGroup = (kind: ActionKind) => setClosedGroups(previous => {
    const next = new Set(previous);
    if (next.has(kind)) next.delete(kind);
    else next.add(kind);
    return next;
  });
  const expandAll = () => {
    setClosedGroups(new Set());
    setOpenRows(new Set(visible.map(option => option.id)));
  };
  const collapseAll = () => setOpenRows(new Set());
  const clearFilters = () => {
    setCostFilter('all');
    setKindFilter('all');
    setDamageOnly(false);
    setHealingOnly(false);
    setQuery('');
  };

  const handleRoll = (option: CombatOption, roll: CombatRoll) => {
    const label = roll.kind === 'attack'
      ? `${option.name} ${roll.label}`
      : roll.kind === 'check'
        ? `${option.name}: ${roll.label} Check`
        : `${option.name} ${roll.label}`;
    onDiceRoll({
      id: `${option.id}-${roll.kind}-${crypto.randomUUID()}`,
      notation: roll.notation,
      type: roll.kind === 'attack' ? 'attack' : roll.kind === 'check' ? 'skill' : 'complex',
      description: label,
      label,
      damageNotation: roll.damageNotation,
      damageType: roll.damageType,
      diceResults: [],
      modifier: roll.modifier,
      total: roll.modifier,
      timestamp: Date.now(),
    });
  };

  const handleUse = (option: CombatOption) => {
    if (!option.uses || option.uses.current <= 0) return;
    onUpdateCharacter(consumeResource(character, option.uses.resourceId));
  };

  const attacks = attacksPerAction(character);
  const castingStats = classCastingStats(character);
  const castingSummary = character.spellcasting
    ? castingStats.length > 1
      ? castingStats.map(item => `${item.className} ${formatModifier(item.spellAttackBonus)} / DC ${item.spellSaveDC}`)
      : [`Spell attack ${formatModifier(character.spellcasting.spellAttackBonus)} · Save DC ${character.spellcasting.spellSaveDC}`]
    : [];

  const filtered = costFilter !== 'all' || kindFilter !== 'all' || damageOnly || healingOnly || needle !== '';

  const activeFilters = [
    costFilter !== 'all' ? ACTION_COST_LABELS[costFilter] : '',
    kindFilter !== 'all' ? ACTION_KIND_LABELS[kindFilter] : '',
    damageOnly ? 'Deals damage' : '',
    healingOnly ? 'Healing' : '',
    needle ? `"${query.trim()}"` : '',
  ].filter(Boolean);

  return (
    <div className={`space-y-3 ${palette.text}`}>
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${palette.muted}`}>
        <span><span className={palette.stat}>{options.length}</span> options</span>
        <span>Attack action: <span className={palette.stat}>{attacks}</span> attack{attacks > 1 ? 's' : ''}</span>
        {castingSummary.map(line => <span key={line} className={palette.stat}>{line}</span>)}
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setFiltersOpen(open => !open)}
          aria-expanded={filtersOpen}
          className={`w-full flex items-center gap-2 pb-1 border-b text-xs font-bold uppercase tracking-wider font-cinzel ${palette.text} ${palette.divider}`}
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${filtersOpen ? '' : '-rotate-90'}`} />
          Filters
          {activeFilters.length > 0 && (
            <span className={`font-normal normal-case tracking-normal ${palette.stat}`}>{activeFilters.join(' · ')}</span>
          )}
        </button>
        {filtersOpen && (
        <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by action cost">
          <button type="button" className={palette.chip(costFilter === 'all')} onClick={() => setCostFilter('all')}>
            All costs
          </button>
          {COST_ORDER.map(cost => (
            <button
              key={cost}
              type="button"
              className={palette.chip(costFilter === cost)}
              aria-pressed={costFilter === cost}
              onClick={() => setCostFilter(previous => (previous === cost ? 'all' : cost))}
            >
              {ACTION_COST_LABELS[cost]} ({costCount(cost)})
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by type">
          <button type="button" className={palette.chip(kindFilter === 'all')} onClick={() => setKindFilter('all')}>
            All types
          </button>
          {KIND_ORDER.map(kind => (
            <button
              key={kind}
              type="button"
              className={palette.chip(kindFilter === kind)}
              aria-pressed={kindFilter === kind}
              onClick={() => {
                setKindFilter(previous => (previous === kind ? 'all' : kind));
                setClosedGroups(groups => {
                  const next = new Set(groups);
                  next.delete(kind);
                  return next;
                });
              }}
            >
              {ACTION_KIND_LABELS[kind]} ({kindCount(kind)})
            </button>
          ))}
          <button type="button" className={palette.chip(damageOnly)} aria-pressed={damageOnly} onClick={() => setDamageOnly(value => !value)}>
            Deals damage
          </button>
          <button type="button" className={palette.chip(healingOnly)} aria-pressed={healingOnly} onClick={() => setHealingOnly(value => !value)}>
            Healing
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex-1 min-w-[10rem]">
            <Search className={`absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${palette.muted}`} />
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search attacks, spells, features"
              aria-label="Search combat options"
              className={`w-full pl-7 pr-2 py-1 rounded-md border text-xs ${palette.input}`}
            />
          </label>
          <button type="button" className={palette.chip(false)} onClick={expandAll}>Expand all</button>
          <button type="button" className={palette.chip(false)} onClick={collapseAll}>Collapse all</button>
          {filtered && (
            <button type="button" className={palette.chip(false)} onClick={clearFilters}>Clear filters</button>
          )}
        </div>
        </div>
        )}
      </div>

      {visible.length === 0 && (
        <p className={`text-sm italic ${palette.muted}`}>No options match these filters.</p>
      )}

      {KIND_ORDER.map(kind => {
        const rows = visible.filter(option => option.kind === kind);
        if (rows.length === 0) return null;
        const closed = closedGroups.has(kind);
        return (
          <section key={kind} className="space-y-1.5">
            <button
              type="button"
              onClick={() => toggleGroup(kind)}
              aria-expanded={!closed}
              aria-label={`${ACTION_KIND_LABELS[kind]} section, ${rows.length}`}
              className={`w-full flex items-center gap-2 pb-1 border-b text-xs font-bold uppercase tracking-wider font-cinzel ${palette.kind[kind].header}`}
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${closed ? '-rotate-90' : ''}`} />
              {ACTION_KIND_LABELS[kind]}
              <span className="font-normal normal-case tracking-normal">({rows.length})</span>
            </button>
            {!closed && rows.map((option, index) => {
              const previous = rows[index - 1];
              const levelHeading = kind === 'spell'
                && option.spellLevel !== undefined
                && (!previous || previous.spellLevel !== option.spellLevel);
              return (
                <React.Fragment key={option.id}>
                  {levelHeading && (
                    <p className={`pt-1 text-[11px] uppercase tracking-wide font-semibold ${palette.muted}`}>
                      {spellLevelHeading(option.spellLevel ?? 0)}
                    </p>
                  )}
                  <OptionRow
                    option={option}
                    open={openRows.has(option.id)}
                    palette={palette}
                    onToggle={() => toggleRow(option.id)}
                    onRoll={handleRoll}
                    onUse={handleUse}
                  />
                </React.Fragment>
              );
            })}
          </section>
        );
      })}
    </div>
  );
};
