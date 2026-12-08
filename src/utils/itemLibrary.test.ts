import { describe, expect, it } from 'vitest';
import { EMPTY_ITEM_FILTERS, filterLibraryItems, searchEditionLibrary, type LibraryItem } from './itemLibrary';

const items: LibraryItem[] = [
  { slug: 'candle', kind: 'gear', name: 'Candle', edition: '2014', source: 'PHB', category: 'Adventuring Gear', rarity: '', attunement: false, summary: '1 cp', costCp: 1 },
  { slug: 'dagger', kind: 'gear', name: 'Dagger', edition: '2014', source: 'PHB', category: 'Weapon', rarity: '', attunement: false, summary: '2 gp', costCp: 200 },
  { slug: 'dagger-2024', kind: 'gear', name: 'Dagger', edition: '2024', source: 'XPHB', category: 'Weapon', rarity: '', attunement: false, summary: '2 gp', costCp: 200 },
  { slug: 'bag-of-holding', kind: 'magic', name: 'Bag of Holding', edition: '2014', source: 'DMG', category: 'Wondrous item', rarity: 'uncommon', attunement: false, summary: 'uncommon', costCp: null },
  { slug: 'staff-of-power', kind: 'magic', name: 'Staff of Power', edition: '2014', source: 'DMG', category: 'Staff', rarity: 'very rare', attunement: true, summary: 'very rare', costCp: 5000 },
];

describe('filterLibraryItems', () => {
  it('filters by kind, edition, rarity, and search', () => {
    expect(filterLibraryItems(items, { ...EMPTY_ITEM_FILTERS, kind: 'magic' }).map(item => item.slug))
      .toEqual(['bag-of-holding', 'staff-of-power']);
    expect(filterLibraryItems(items, { ...EMPTY_ITEM_FILTERS, edition: '2024' }).map(item => item.slug))
      .toEqual(['dagger-2024']);
    expect(filterLibraryItems(items, { ...EMPTY_ITEM_FILTERS, rarities: ['very rare'], attunement: true }).map(item => item.slug))
      .toEqual(['staff-of-power']);
    expect(filterLibraryItems(items, { ...EMPTY_ITEM_FILTERS, search: 'bag' }).map(item => item.slug))
      .toEqual(['bag-of-holding']);
  });

  it('keeps items at or under a gold cap and hides unpriced ones', () => {
    expect(filterLibraryItems(items, { ...EMPTY_ITEM_FILTERS, maxGold: 2 }).map(item => item.slug))
      .toEqual(['candle', 'dagger', 'dagger-2024']);
    expect(filterLibraryItems(items, { ...EMPTY_ITEM_FILTERS, maxGold: 0 }).map(item => item.slug))
      .toEqual([]);
    expect(filterLibraryItems(items, { ...EMPTY_ITEM_FILTERS, maxGold: 50 }).map(item => item.slug))
      .toEqual(['candle', 'dagger', 'dagger-2024', 'staff-of-power']);
  });

  it('searches the whole catalog and keeps the character edition', () => {
    expect(searchEditionLibrary(items, 'dagger', '2024').map(item => item.slug)).toEqual(['dagger-2024']);
    expect(searchEditionLibrary(items, 'bag', '2014').map(item => item.slug)).toEqual(['bag-of-holding']);
    expect(searchEditionLibrary(items, 'bag', '2024')).toEqual([]);
    expect(searchEditionLibrary(items, '   ', '2014')).toEqual([]);
  });

  it('sorts magic items by rarity and leaves gear after them', () => {
    const sorted = filterLibraryItems(items, { ...EMPTY_ITEM_FILTERS, sort: 'rarity' });
    expect(sorted.map(item => item.slug)).toEqual(['bag-of-holding', 'staff-of-power', 'candle', 'dagger', 'dagger-2024']);
  });
});
