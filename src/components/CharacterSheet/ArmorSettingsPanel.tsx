import React, { useState } from 'react';
import type { ArmorCustomization } from '../../types/dnd';

interface ArmorSettingsPanelProps {
  armorName: string;
  isShield: boolean;
  value: ArmorCustomization | undefined;
  onSave: (custom: ArmorCustomization) => void;
  onCancel: () => void;
}

const inputClass = 'w-full px-2 py-1.5 rounded-lg border border-theme-primary bg-theme-tertiary text-theme-primary text-sm';
const labelClass = 'block text-xs font-semibold text-theme-muted uppercase mb-1';

const numberOrUndefined = (raw: string): number | undefined => {
  if (raw.trim() === '' || raw.trim() === '-') return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? Math.trunc(value) : undefined;
};

export const ArmorSettingsPanel: React.FC<ArmorSettingsPanelProps> = ({ armorName, isShield, value, onSave, onCancel }) => {
  const [draft, setDraft] = useState<ArmorCustomization>(value ?? {});
  const set = <K extends keyof ArmorCustomization>(key: K, next: ArmorCustomization[K]) =>
    setDraft(current => ({ ...current, [key]: next }));
  const piece = isShield ? 'shield' : 'armor';

  return (
    <div className="bg-theme-tertiary/50 p-4 rounded-lg space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-theme-primary uppercase">{isShield ? 'Shield' : 'Armor'} settings</h3>
        <p className="text-xs text-theme-muted">AC changes apply while this {piece} is equipped. Leave a field blank to keep the book value.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="md:col-span-2">
          <span className={labelClass}>Name</span>
          <input
            type="text"
            className={inputClass}
            placeholder={draft.magicBonus ? `+${draft.magicBonus} ${armorName}` : armorName}
            value={draft.name ?? ''}
            onChange={event => set('name', event.target.value)}
          />
        </label>

        <div>
          <span className={labelClass}>Magic bonus</span>
          <div className="flex gap-1">
            {[0, 1, 2, 3].map(bonus => (
              <button
                key={bonus}
                type="button"
                onClick={() => set('magicBonus', bonus || undefined)}
                className={`flex-1 px-2 py-1.5 rounded-lg text-sm transition-colors ${
                  (draft.magicBonus ?? 0) === bonus
                    ? 'bg-indigo-600 text-white'
                    : 'bg-theme-tertiary text-theme-secondary hover:bg-theme-quaternary'
                }`}
              >
                {bonus === 0 ? 'None' : `+${bonus}`}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-theme-muted mt-1">Added to AC, like +1 armor or the Enhanced Defense infusion.</p>
        </div>

        <label>
          <span className={labelClass}>Extra AC</span>
          <input
            type="number"
            className={inputClass}
            placeholder="0"
            value={draft.acBonus ?? ''}
            onChange={event => set('acBonus', numberOrUndefined(event.target.value))}
          />
          <p className="text-[11px] text-theme-muted mt-1">Any other change, positive or negative.</p>
        </label>

        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={Boolean(draft.magical || draft.magicBonus)}
            disabled={Boolean(draft.magicBonus)}
            onChange={event => set('magical', event.target.checked || undefined)}
            className="mt-0.5"
          />
          <span className="text-sm text-theme-primary">
            Magical
            <span className="block text-[11px] text-theme-muted">Counts as a magic item even without a bonus.</span>
          </span>
        </label>

        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={Boolean(draft.requiresAttunement)}
            onChange={event => set('requiresAttunement', event.target.checked || undefined)}
            className="mt-0.5"
          />
          <span className="text-sm text-theme-primary">
            Requires attunement
            <span className="block text-[11px] text-theme-muted">Uses an attunement slot. Its AC bonus only applies while attuned.</span>
          </span>
        </label>

        <label className="md:col-span-2">
          <span className={labelClass}>Other effects</span>
          <textarea
            className={`${inputClass} min-h-[70px]`}
            placeholder="Resistance to fire, no Stealth disadvantage, no Strength requirement..."
            value={draft.notes ?? ''}
            onChange={event => set('notes', event.target.value)}
          />
        </label>
      </div>

      <div className="flex justify-between gap-2">
        <button
          type="button"
          onClick={() => setDraft({})}
          className="px-3 py-2 rounded-lg text-sm bg-theme-quaternary hover:bg-theme-hover text-white"
        >
          Reset to book
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-2 rounded-lg text-sm bg-theme-quaternary hover:bg-theme-hover text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="px-3 py-2 rounded-lg text-sm bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};
