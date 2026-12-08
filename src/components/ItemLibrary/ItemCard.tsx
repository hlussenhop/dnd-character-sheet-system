import React from 'react';
import { formatCopperPrice, type LibraryItem } from '../../utils/itemLibrary';
import { monsterSourceLabel } from '../../utils/monsterUtils';

interface ItemCardProps {
  item: LibraryItem;
  onView: () => void;
}

const RARITY_ACCENT: Record<string, string> = {
  common: 'border-l-theme-muted',
  uncommon: 'border-l-emerald-500',
  rare: 'border-l-blue-500',
  'very rare': 'border-l-purple-500',
  legendary: 'border-l-amber-500',
  artifact: 'border-l-red-500',
};

const RARITY_TEXT: Record<string, string> = {
  common: 'text-theme-secondary',
  uncommon: 'text-emerald-400',
  rare: 'text-blue-400',
  'very rare': 'text-purple-300',
  legendary: 'text-amber-300',
  artifact: 'text-red-300',
};

const priceLabel = (item: LibraryItem): string | null => {
  if (item.costCp === null) return null;
  return item.kind === 'gear' ? item.summary : formatCopperPrice(item.costCp);
};

export const ItemCard: React.FC<ItemCardProps> = ({ item, onView }) => {
  const rarity = item.rarity.toLowerCase();
  const accent = item.kind === 'magic' ? RARITY_ACCENT[rarity] ?? 'border-l-accent-yellow' : 'border-l-theme-primary';
  const price = priceLabel(item);

  return (
    <button
      type="button"
      onClick={onView}
      className={`group text-left w-full h-full bg-theme-secondary border border-theme-primary border-l-4 ${accent} rounded-xl p-4 hover:bg-theme-tertiary focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue transition-colors`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-bold text-theme-primary leading-snug">{item.name}</h3>
        <span className="text-[11px] px-2 py-0.5 rounded-full bg-theme-tertiary text-theme-muted shrink-0">{item.edition}</span>
      </div>

      <p className="text-sm text-theme-secondary mt-2">
        <span className="capitalize">{item.category}</span>
        {item.kind === 'magic' && item.rarity && (
          <span className={`capitalize ${RARITY_TEXT[rarity] ?? 'text-accent-yellow-light'}`}> · {item.rarity}</span>
        )}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span className="text-theme-primary font-medium">
          {price ?? (item.kind === 'magic' ? 'Magic item' : item.summary)}
        </span>
        <span className="text-theme-muted truncate">{monsterSourceLabel(item.source)}</span>
      </div>

      {item.attunement && (
        <span className="inline-block mt-2 text-[11px] px-2 py-0.5 rounded bg-accent-yellow/15 text-accent-yellow-light">
          Requires attunement
        </span>
      )}
    </button>
  );
};
