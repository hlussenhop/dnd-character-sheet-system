import React, { useState } from 'react';
import { Sparkles, Star } from 'lucide-react';
import { Character } from '../../types/dnd';
import { useMagicItemIndex } from '../../hooks/useMagicItemIndex';
import { loadEquipment } from '../../services/dataService';
import {
  attunedItemCount,
  attunementSlotCount,
  setMagicAttunement,
  setGearAttunement,
  withMagicAcChange,
} from '../../utils/magicItemInventory';
import { weaponDisplayName } from '../../utils/weaponAttack';
import { armorDisplayName } from '../../utils/armorCustom';
import { MagicItemDetailModal } from './MagicItemDetailModal';

interface AttunementSlotsProps {
  character: Character;
  /** Without it the panel only shows the slots. */
  onUpdateCharacter?: (character: Character) => void;
}

interface AttunableRow {
  key: string;
  name: string;
  attuned: boolean;
  magicItemSlug?: string;
  equipmentSlug: string;
}

export const AttunementSlots: React.FC<AttunementSlotsProps> = ({ character, onUpdateCharacter }) => {
  const index = useMagicItemIndex();
  const [error, setError] = useState('');
  const [detailSlug, setDetailSlug] = useState<string | null>(null);
  const maxSlots = attunementSlotCount(character);
  const usedSlots = attunedItemCount(character);
  const bySlug = new Map((index ?? []).map(item => [item.slug, item]));
  const equipment = loadEquipment();

  const rows: AttunableRow[] = (character.inventory ?? []).flatMap(item => {
    if (item.magicItemSlug) {
      const magic = bySlug.get(item.magicItemSlug);
      if (!item.attuned && !magic?.attunement) return [];
      return [{
        key: `magic:${item.magicItemSlug}`,
        name: magic?.name ?? item.magicItemSlug,
        attuned: Boolean(item.attuned),
        magicItemSlug: item.magicItemSlug,
        equipmentSlug: item.equipmentSlug,
      }];
    }
    if (
      !item.attuned &&
      !item.weaponCustom?.requiresAttunement &&
      !item.armorCustom?.requiresAttunement &&
      !item.customItem?.requiresAttunement
    ) return [];
    const gear = equipment.find(eq => eq.slug === item.equipmentSlug);
    const name = item.customItem
      ? item.customItem.name
      : !gear
        ? item.equipmentSlug
        : gear.equipment_category === 'Armor' ? armorDisplayName(character, gear) : weaponDisplayName(character, gear);
    return [{
      key: `gear:${item.equipmentSlug}`,
      name,
      attuned: Boolean(item.attuned),
      equipmentSlug: item.equipmentSlug,
    }];
  });
  rows.sort((left, right) => Number(right.attuned) - Number(left.attuned) || left.name.localeCompare(right.name));

  const change = (row: AttunableRow, attuned: boolean) => {
    if (!onUpdateCharacter) return;
    const result = row.magicItemSlug
      ? setMagicAttunement(character, row.magicItemSlug, attuned, true)
      : setGearAttunement(character, row.equipmentSlug, attuned);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError('');
    onUpdateCharacter(withMagicAcChange(character, result.character, index));
  };

  const slotsFull = usedSlots >= maxSlots;
  const detailRow = rows.find(row => row.magicItemSlug === detailSlug);

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-bold text-theme-muted uppercase tracking-wider font-cinzel flex items-center justify-center gap-2">
        <Sparkles className="w-4 h-4 text-accent-yellow" />
        Attunement
      </h3>

      <div className="text-center">
        <div className="text-3xl font-bold text-theme-primary">{usedSlots} / {maxSlots}</div>
        <div className="text-sm text-theme-muted">Items attuned</div>
      </div>

      <div className="flex justify-center gap-2 flex-wrap">
        {Array.from({ length: maxSlots }, (_, slot) => (
          <div
            key={slot}
            className={`w-8 h-8 rounded-full flex items-center justify-center ${
              slot < usedSlots
                ? 'bg-accent-yellow border-2 border-yellow-400 text-cyan-900'
                : 'bg-theme-tertiary text-theme-disabled'
            }`}
          >
            {slot < usedSlots ? <Star className="w-4 h-4 fill-current" /> : <span className="text-xs font-bold">{slot + 1}</span>}
          </div>
        ))}
      </div>

      {error && <p className="text-xs text-accent-red-light text-center">{error}</p>}

      {rows.length > 0 ? (
        <div className="space-y-1">
          {rows.map(row => (
            <div key={row.key} className="flex items-center gap-2 p-2 bg-theme-tertiary/50 rounded">
              <Star className={`w-4 h-4 shrink-0 ${row.attuned ? 'text-accent-yellow-light fill-current' : 'text-theme-disabled'}`} />
              {row.magicItemSlug ? (
                <button
                  type="button"
                  onClick={() => setDetailSlug(row.magicItemSlug ?? null)}
                  className="flex-1 min-w-0 text-left text-sm text-theme-tertiary hover:text-orange-300 truncate"
                >
                  {row.name}
                </button>
              ) : (
                <span className="flex-1 min-w-0 text-sm text-theme-tertiary truncate">{row.name}</span>
              )}
              {onUpdateCharacter && (
                <button
                  type="button"
                  onClick={() => change(row, !row.attuned)}
                  disabled={!row.attuned && slotsFull}
                  className={`px-2 py-0.5 rounded text-xs transition-colors disabled:opacity-40 shrink-0 ${
                    row.attuned ? 'bg-accent-red hover:bg-accent-red-light text-white' : 'bg-accent-yellow text-cyan-950'
                  }`}
                  title={row.attuned ? 'End attunement' : slotsFull ? 'No attunement slots left' : 'Attune'}
                >
                  {row.attuned ? 'End' : 'Attune'}
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-theme-muted text-center">
          No items that need attunement. Add a magic item, or mark a weapon or armor as requiring attunement in its settings.
        </p>
      )}

      <p className="text-xs text-theme-disabled text-center">
        A character attunes to three magic items. An artificer attunes to four at level 10, five at level 14, and six at level 18.
      </p>

      <MagicItemDetailModal
        slug={detailSlug}
        attuned={detailRow?.attuned}
        canAttune={!slotsFull}
        onClose={() => setDetailSlug(null)}
        onAttune={detailRow && onUpdateCharacter ? () => change(detailRow, true) : undefined}
        onEndAttunement={detailRow && onUpdateCharacter ? () => change(detailRow, false) : undefined}
      />
    </div>
  );
};
