import type { Edition } from '../types/dnd';
import { monsterSourceLabel } from './monsterUtils';

export type SpeciesGroupFilter = 'core' | 'expanded';
export type SpeciesPickerSort = 'name' | 'source' | 'speed';

const SPECIES_SOURCE_LABELS: Record<string, string> = {
  'PHB 2024': "Player's Handbook (2024)",
  SCAG: "Sword Coast Adventurer's Guide",
};

export const SPECIES_PICKER_TAGS: { id: string; label: string }[] = [
  { id: 'monstrous', label: 'Monstrous' },
  { id: 'fey', label: 'Fey' },
  { id: 'planar', label: 'Planar' },
  { id: 'elemental', label: 'Elemental' },
  { id: 'undead', label: 'Undead' },
  { id: 'construct', label: 'Construct' },
  { id: 'draconic', label: 'Draconic' },
  { id: 'dragonmark', label: 'Dragonmark' },
  { id: 'eberron', label: 'Eberron' },
  { id: 'ravenloft', label: 'Ravenloft' },
  { id: 'lorwyn', label: 'Lorwyn' },
  { id: 'wildemount', label: 'Wildemount' },
  { id: 'exotic', label: 'Exotic' },
];

export function speciesSourceLabel(source?: string): string {
  if (!source) return '';
  return SPECIES_SOURCE_LABELS[source] ?? monsterSourceLabel(source);
}

export interface SpeciesPickerEntry {
  slug: string;
  name: string;
  edition: Edition;
  source: string;
  speed: number;
  core?: boolean;
  expanded?: boolean;
  tags?: string[];
  creatureType?: string;
  species_traits?: string[];
}

export interface SpeciesPickerFilters {
  search: string;
  groups: SpeciesGroupFilter[];
  sources: string[];
  tags: string[];
  sort: SpeciesPickerSort;
}

export const EMPTY_SPECIES_PICKER_FILTERS: SpeciesPickerFilters = {
  search: '',
  groups: [],
  sources: [],
  tags: [],
  sort: 'name',
};

/** Chosen filters beyond search and sort. */
export function speciesFilterCount(filters: SpeciesPickerFilters): number {
  return filters.groups.length + filters.sources.length + filters.tags.length;
}

export function filterPickerSpecies<T extends SpeciesPickerEntry>(
  species: T[],
  filters: SpeciesPickerFilters,
): T[] {
  const tokens = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
  const matched = species.filter(entry => speciesMatchesFilters(entry, filters, tokens));

  return [...matched].sort(SORTERS[filters.sort]);
}

/** One row in the species picker. Later printings of the same name are versions of that row. */
export interface SpeciesPickerGroup<T extends SpeciesPickerEntry> {
  key: string;
  label: string;
  members: T[];
}

const QUALIFIER = /^(.*) \((.+)\)$/;

function dedupeBySlug<T extends SpeciesPickerEntry>(species: T[]): T[] {
  const seen = new Set<string>();
  return species.filter(entry => {
    if (seen.has(entry.slug)) return false;
    seen.add(entry.slug);
    return true;
  });
}

/**
 * Collapse "Dragonborn (Chromatic)" into the Dragonborn row when that exact parent name
 * exists in the same edition. Every row label is unique.
 */
export function groupPickerSpecies<T extends SpeciesPickerEntry>(species: T[]): SpeciesPickerGroup<T>[] {
  const unique = dedupeBySlug(species);
  const parentByEditionName = new Map(unique.map(entry => [`${entry.edition}\0${entry.name}`, entry]));
  const groups: SpeciesPickerGroup<T>[] = [];
  const indexByKey = new Map<string, number>();

  for (const entry of unique) {
    const base = entry.name.match(QUALIFIER)?.[1];
    const parent = base ? parentByEditionName.get(`${entry.edition}\0${base}`) : undefined;
    const key = parent?.slug ?? entry.slug;
    const existing = indexByKey.get(key);
    if (existing === undefined) {
      indexByKey.set(key, groups.length);
      groups.push({ key, label: parent?.name ?? entry.name, members: [entry] });
    } else {
      groups[existing].members.push(entry);
    }
  }

  for (const group of groups) {
    group.members.sort((a, b) => {
      if (a.slug === group.key) return -1;
      if (b.slug === group.key) return 1;
      return a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug);
    });
    const head = group.members.find(member => member.slug === group.key);
    group.label = head?.name ?? group.members[0].name;
  }

  return disambiguateLabels(groups);
}

/** Label for one printing inside a grouped row. */
export function speciesVersionLabel(entry: SpeciesPickerEntry): string {
  const match = entry.name.match(QUALIFIER);
  const source = speciesSourceLabel(entry.source);
  if (match && source) return `${match[2]} — ${source}`;
  if (match) return match[2];
  return source || entry.name;
}

/**
 * Display name for a flat species list. The record name is used as-is, and a shared name
 * gains its edition, then its book, until every entry reads differently.
 */
export function uniqueSpeciesNames<T extends SpeciesPickerEntry>(species: T[]): Map<string, string> {
  const labels = new Map(species.map(entry => [entry.slug, entry.name]));
  const nameCounts = countLabels(species.map(entry => entry.name));
  for (const entry of species) {
    if ((nameCounts.get(entry.name) ?? 0) > 1) labels.set(entry.slug, `${entry.name} (${entry.edition})`);
  }
  const editionCounts = countLabels([...labels.values()]);
  for (const entry of species) {
    const label = labels.get(entry.slug) ?? entry.name;
    if ((editionCounts.get(label) ?? 0) > 1) {
      labels.set(entry.slug, `${label} · ${speciesSourceLabel(entry.source)}`);
    }
  }
  return labels;
}

/** Version labels for a row, unique even when two printings would read the same. */
export function speciesVersionLabels<T extends SpeciesPickerEntry>(members: T[]): Map<string, string> {
  const labels = new Map(members.map(member => [member.slug, speciesVersionLabel(member)]));
  const counts = countLabels([...labels.values()]);
  for (const member of members) {
    const label = labels.get(member.slug) ?? member.name;
    if ((counts.get(label) ?? 0) > 1) {
      const source = speciesSourceLabel(member.source);
      labels.set(member.slug, source && !label.includes(source) ? `${label} — ${source}` : `${label} (${member.edition})`);
    }
  }
  return labels;
}

function speciesMatchesFilters(entry: SpeciesPickerEntry, filters: SpeciesPickerFilters, tokens: string[]): boolean {
  if (filters.groups.length > 0) {
    const group = entry.core ? 'core' : 'expanded';
    if (!filters.groups.includes(group)) return false;
  }
  if (filters.sources.length > 0 && !filters.sources.includes(entry.source)) return false;
  if (filters.tags.length > 0 && !filters.tags.some(tag => entry.tags?.includes(tag))) return false;
  if (tokens.length === 0) return true;
  const haystack = [
    entry.name,
    entry.edition,
    speciesSourceLabel(entry.source),
    entry.creatureType ?? '',
    (entry.tags ?? []).join(' '),
    (entry.species_traits ?? []).join(' '),
  ].join(' ').toLowerCase();
  return tokens.every(token => haystack.includes(token));
}

function countLabels(labels: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  return counts;
}

function disambiguateLabels<T extends SpeciesPickerEntry>(groups: SpeciesPickerGroup<T>[]): SpeciesPickerGroup<T>[] {
  const withEdition = countLabels(groups.map(group => group.label));
  const labeled = groups.map(group =>
    (withEdition.get(group.label) ?? 0) > 1
      ? { ...group, label: `${group.label} (${group.members[0].edition})` }
      : group,
  );
  const withSource = countLabels(labeled.map(group => group.label));
  return labeled.map(group =>
    (withSource.get(group.label) ?? 0) > 1
      ? { ...group, label: `${group.label} · ${speciesSourceLabel(group.members[0].source)}` }
      : group,
  );
}

const byName = (a: SpeciesPickerEntry, b: SpeciesPickerEntry) =>
  a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug);

const SORTERS: Record<SpeciesPickerSort, (a: SpeciesPickerEntry, b: SpeciesPickerEntry) => number> = {
  name: byName,
  source: (a, b) => speciesSourceLabel(a.source).localeCompare(speciesSourceLabel(b.source)) || byName(a, b),
  speed: (a, b) => b.speed - a.speed || byName(a, b),
};
