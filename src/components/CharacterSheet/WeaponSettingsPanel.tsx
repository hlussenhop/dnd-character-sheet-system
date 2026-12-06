import React, { useState } from 'react';
import type { WeaponCustomization } from '../../types/dnd';

const DAMAGE_TYPES = [
  'Acid', 'Bludgeoning', 'Cold', 'Fire', 'Force', 'Lightning', 'Necrotic',
  'Piercing', 'Poison', 'Psychic', 'Radiant', 'Slashing', 'Thunder',
];

interface WeaponSettingsPanelProps {
  weaponName: string;
  baseDamageDice?: string;
  baseDamageType?: string;
  value: WeaponCustomization | undefined;
  onSave: (custom: WeaponCustomization) => void;
  onCancel: () => void;
}

const inputClass = 'w-full px-2 py-1.5 rounded-lg border border-theme-primary bg-theme-tertiary text-theme-primary text-sm';
const labelClass = 'block text-xs font-semibold text-theme-muted uppercase mb-1';

const numberOrUndefined = (raw: string): number | undefined => {
  if (raw.trim() === '' || raw.trim() === '-') return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? Math.trunc(value) : undefined;
};

export const WeaponSettingsPanel: React.FC<WeaponSettingsPanelProps> = ({
  weaponName,
  baseDamageDice,
  baseDamageType,
  value,
  onSave,
  onCancel,
}) => {
  const [draft, setDraft] = useState<WeaponCustomization>(value ?? {});
  const set = <K extends keyof WeaponCustomization>(key: K, next: WeaponCustomization[K]) =>
    setDraft(current => ({ ...current, [key]: next }));

  return (
    <div className="bg-theme-tertiary/50 p-4 rounded-lg space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-theme-primary uppercase">Weapon settings</h3>
        <p className="text-xs text-theme-muted">These change this weapon's attack card and rolls. Leave a field blank to keep the book value.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="md:col-span-2">
          <span className={labelClass}>Name</span>
          <input
            type="text"
            className={inputClass}
            placeholder={draft.magicBonus ? `+${draft.magicBonus} ${weaponName}` : weaponName}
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
          <p className="text-[11px] text-theme-muted mt-1">Added to attack and damage, like Enhanced Weapon or Magic Weapon.</p>
        </div>

        <label className="flex items-start gap-2 pt-5">
          <input
            type="checkbox"
            checked={Boolean(draft.magical || draft.magicBonus)}
            disabled={Boolean(draft.magicBonus)}
            onChange={event => set('magical', event.target.checked || undefined)}
            className="mt-0.5"
          />
          <span className="text-sm text-theme-primary">
            Magical
            <span className="block text-[11px] text-theme-muted">Counts as magic for resistance even without a bonus.</span>
          </span>
        </label>

        <label className="flex items-start gap-2 md:col-span-2">
          <input
            type="checkbox"
            checked={Boolean(draft.requiresAttunement)}
            onChange={event => set('requiresAttunement', event.target.checked || undefined)}
            className="mt-0.5"
          />
          <span className="text-sm text-theme-primary">
            Requires attunement
            <span className="block text-[11px] text-theme-muted">Uses an attunement slot. Its bonuses only apply while attuned.</span>
          </span>
        </label>

        <label>
          <span className={labelClass}>Extra to hit</span>
          <input
            type="number"
            className={inputClass}
            placeholder="0"
            value={draft.attackBonus ?? ''}
            onChange={event => set('attackBonus', numberOrUndefined(event.target.value))}
          />
        </label>

        <label>
          <span className={labelClass}>Extra damage (flat)</span>
          <input
            type="number"
            className={inputClass}
            placeholder="0"
            value={draft.damageBonus ?? ''}
            onChange={event => set('damageBonus', numberOrUndefined(event.target.value))}
          />
        </label>

        <label>
          <span className={labelClass}>Damage dice</span>
          <input
            type="text"
            className={inputClass}
            placeholder={baseDamageDice || '1d8'}
            value={draft.damageDice ?? ''}
            onChange={event => set('damageDice', event.target.value)}
          />
        </label>

        <label>
          <span className={labelClass}>Damage type</span>
          <select
            className={inputClass}
            value={draft.damageType ?? ''}
            onChange={event => set('damageType', event.target.value || undefined)}
          >
            <option value="">{baseDamageType ? `Book (${baseDamageType})` : 'Book value'}</option>
            {DAMAGE_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>

        <label>
          <span className={labelClass}>Bonus damage dice</span>
          <input
            type="text"
            className={inputClass}
            placeholder="e.g. 1d6"
            value={draft.extraDamageDice ?? ''}
            onChange={event => set('extraDamageDice', event.target.value)}
          />
        </label>

        <label>
          <span className={labelClass}>Bonus damage type</span>
          <select
            className={inputClass}
            value={draft.extraDamageType ?? ''}
            onChange={event => set('extraDamageType', event.target.value || undefined)}
          >
            <option value="">None</option>
            {DAMAGE_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>

        <label className="md:col-span-2">
          <span className={labelClass}>Other effects</span>
          <textarea
            className={`${inputClass} min-h-[70px]`}
            placeholder="Sheds light, 4 charges to blind an attacker, ignores loading..."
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
