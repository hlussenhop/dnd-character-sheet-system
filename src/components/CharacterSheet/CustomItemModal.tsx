import React, { useState } from 'react';
import { PencilRuler, X } from 'lucide-react';
import type { CustomArmorStats, CustomItem, CustomWeaponStats } from '../../types/dnd';
import { CUSTOM_DAMAGE_TYPES, CUSTOM_ITEM_CATEGORIES, CUSTOM_ITEM_RARITIES, CUSTOM_WEAPON_PROPERTIES } from '../../utils/customItems';

interface CustomItemModalProps {
  /** Existing item to edit. Leave out to create one. */
  item?: CustomItem;
  quantity?: number;
  attuned?: boolean;
  canAttune?: boolean;
  error?: string;
  /** Shown under the title. The add-item dialog uses this while the item is only queued. */
  description?: string;
  submitLabel?: string;
  onSave: (item: CustomItem, quantity: number) => void;
  onDelete?: () => void;
  onToggleAttunement?: (attuned: boolean) => void;
  onClose: () => void;
}

const inputClass = 'w-full px-2 py-1.5 rounded-lg border border-theme-primary bg-theme-tertiary text-theme-primary text-sm';
const labelClass = 'block text-xs font-semibold text-theme-muted uppercase mb-1';

const decimalOrUndefined = (raw: string): number | undefined => {
  if (raw.trim() === '') return undefined;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
};

const numberOrBlank = (raw: string): number | undefined => {
  if (raw.trim() === '' || raw.trim() === '-') return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? Math.trunc(value) : undefined;
};

export const CustomItemModal: React.FC<CustomItemModalProps> = ({
  item,
  quantity: startQuantity = 1,
  attuned = false,
  canAttune = true,
  error,
  description = 'Saved with this character on your account',
  submitLabel,
  onSave,
  onDelete,
  onToggleAttunement,
  onClose,
}) => {
  const [draft, setDraft] = useState<CustomItem>(item ?? { name: '', category: 'Adventuring Gear' });
  const [quantity, setQuantity] = useState(startQuantity);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof CustomItem>(key: K, next: CustomItem[K]) =>
    setDraft(current => ({ ...current, [key]: next }));
  const setWeapon = (patch: Partial<CustomWeaponStats>) => setDraft(current => ({
    ...current,
    weapon: { category: 'Simple', range: 'Melee', damageDice: '', damageType: 'Slashing', ...current.weapon, ...patch },
  }));
  const setArmor = (patch: Partial<CustomArmorStats>) => setDraft(current => ({
    ...current,
    armor: { category: 'Light', baseAc: patch.category === 'Shield' ? 2 : 11, ...current.armor, ...patch },
  }));
  const toggleProperty = (name: string) => {
    const current = draft.weapon?.properties ?? [];
    setWeapon({ properties: current.includes(name) ? current.filter(property => property !== name) : [...current, name] });
  };
  const editing = Boolean(item);
  const weaponReady = draft.category !== 'Weapon' || Boolean(draft.weapon?.damageDice.trim() && draft.weapon.damageType.trim());
  const armorReady = draft.category !== 'Armor' || Number.isFinite(draft.armor?.baseAc);
  const canSave = draft.name.trim() !== '' && quantity > 0 && weaponReady && armorReady;
  const showsRange = draft.weapon?.range === 'Ranged' || draft.weapon?.properties?.includes('Thrown');
  const categories = CUSTOM_ITEM_CATEGORIES.includes(draft.category)
    ? CUSTOM_ITEM_CATEGORIES
    : [draft.category, ...CUSTOM_ITEM_CATEGORIES];

  return (
    <div className="fixed inset-0 backdrop-blur-md flex items-center justify-center z-[60] p-4" onClick={onClose}>
      <div
        className="bg-theme-secondary border border-theme-primary rounded-lg max-w-xl w-full max-h-[90vh] overflow-y-auto"
        onClick={event => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-item-title"
      >
        <div className="flex items-center justify-between p-5 border-b border-theme-primary">
          <div className="flex items-center gap-3">
            <PencilRuler className="w-6 h-6 text-emerald-400" />
            <div>
              <h2 id="custom-item-title" className="text-xl font-bold text-theme-primary">
                {editing ? item?.name : 'New custom item'}
              </h2>
              <p className="text-sm text-theme-muted">{description}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-theme-tertiary rounded-lg" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          className="p-5 space-y-4"
          onSubmit={event => {
            event.preventDefault();
            if (canSave) onSave(draft, quantity);
          }}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="md:col-span-2">
              <span className={labelClass}>Name</span>
              <input
                type="text"
                className={inputClass}
                placeholder="Grandfather's compass"
                value={draft.name}
                onChange={event => set('name', event.target.value)}
                autoFocus
                required
              />
            </label>

            <label>
              <span className={labelClass}>Type</span>
              <select
                className={inputClass}
                value={draft.category}
                onChange={event => {
                  const category = event.target.value;
                  setDraft(current => ({
                    ...current,
                    category,
                    weapon: category === 'Weapon' ? current.weapon : undefined,
                    armor: category === 'Armor' ? current.armor ?? { category: 'Light', baseAc: 11 } : undefined,
                  }));
                }}
              >
                {categories.map(category => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>

            <div>
              <span className={labelClass}>Quantity</span>
              <div className="flex items-center rounded-lg border border-theme-primary text-theme-primary w-fit">
                <button
                  type="button"
                  onClick={() => setQuantity(current => Math.max(1, current - 1))}
                  className="w-9 h-8 hover:bg-theme-tertiary rounded-l-lg"
                  aria-label="One fewer"
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  className="w-14 h-8 text-center bg-transparent text-sm font-semibold"
                  value={quantity}
                  onChange={event => setQuantity(Math.max(1, Math.trunc(Number(event.target.value)) || 1))}
                  aria-label="Quantity"
                />
                <button
                  type="button"
                  onClick={() => setQuantity(current => current + 1)}
                  className="w-9 h-8 hover:bg-theme-tertiary rounded-r-lg"
                  aria-label="One more"
                >
                  +
                </button>
              </div>
            </div>

            <label>
              <span className={labelClass}>Weight each (lb)</span>
              <input
                type="number"
                min={0}
                step="any"
                className={inputClass}
                placeholder="0"
                value={draft.weight ?? ''}
                onChange={event => set('weight', decimalOrUndefined(event.target.value))}
              />
            </label>

            <label>
              <span className={labelClass}>Value each (gp)</span>
              <input
                type="number"
                min={0}
                step="any"
                className={inputClass}
                placeholder="0"
                value={draft.valueGp ?? ''}
                onChange={event => set('valueGp', decimalOrUndefined(event.target.value))}
              />
            </label>

            {draft.category === 'Weapon' && (
              <>
                <label>
                  <span className={labelClass}>Weapon category</span>
                  <select className={inputClass} value={draft.weapon?.category ?? 'Simple'} onChange={event => setWeapon({ category: event.target.value as CustomWeaponStats['category'] })}>
                    <option value="Simple">Simple</option>
                    <option value="Martial">Martial</option>
                  </select>
                </label>
                <label>
                  <span className={labelClass}>Range</span>
                  <select className={inputClass} value={draft.weapon?.range ?? 'Melee'} onChange={event => setWeapon({ range: event.target.value as CustomWeaponStats['range'] })}>
                    <option value="Melee">Melee</option>
                    <option value="Ranged">Ranged</option>
                  </select>
                </label>
                <label>
                  <span className={labelClass}>Damage dice</span>
                  <input className={inputClass} placeholder="1d8" value={draft.weapon?.damageDice ?? ''} onChange={event => setWeapon({ damageDice: event.target.value })} required />
                </label>
                <label>
                  <span className={labelClass}>Damage type</span>
                  <select className={inputClass} value={draft.weapon?.damageType ?? 'Slashing'} onChange={event => setWeapon({ damageType: event.target.value })}>
                    {CUSTOM_DAMAGE_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                  </select>
                </label>
                <div className="md:col-span-2">
                  <span className={labelClass}>Properties</span>
                  <div className="flex flex-wrap gap-2">
                    {CUSTOM_WEAPON_PROPERTIES.map(name => (
                      <label key={name} className="flex items-center gap-1 text-sm text-theme-primary">
                        <input type="checkbox" checked={Boolean(draft.weapon?.properties?.includes(name))} onChange={() => toggleProperty(name)} />
                        {name}
                      </label>
                    ))}
                  </div>
                </div>
                {showsRange && (
                  <>
                    <label>
                      <span className={labelClass}>Normal range (ft)</span>
                      <input type="number" min={0} className={inputClass} value={draft.weapon?.rangeNormal ?? ''} onChange={event => setWeapon({ rangeNormal: decimalOrUndefined(event.target.value) })} />
                    </label>
                    <label>
                      <span className={labelClass}>Long range (ft)</span>
                      <input type="number" min={0} className={inputClass} value={draft.weapon?.rangeLong ?? ''} onChange={event => setWeapon({ rangeLong: decimalOrUndefined(event.target.value) })} />
                    </label>
                  </>
                )}
                {draft.weapon?.properties?.includes('Versatile') && (
                  <label>
                    <span className={labelClass}>Two-handed dice</span>
                    <input className={inputClass} placeholder="1d10" value={draft.weapon.versatileDice ?? ''} onChange={event => setWeapon({ versatileDice: event.target.value })} />
                  </label>
                )}
                <div>
                  <span className={labelClass}>Magic bonus</span>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map(bonus => (
                      <button key={bonus} type="button" onClick={() => setWeapon({ magicBonus: bonus || undefined })} className={`flex-1 px-2 py-1.5 rounded-lg text-sm ${(draft.weapon?.magicBonus ?? 0) === bonus ? 'bg-indigo-600 text-white' : 'bg-theme-tertiary text-theme-secondary'}`}>
                        {bonus === 0 ? 'None' : `+${bonus}`}
                      </button>
                    ))}
                  </div>
                </div>
                <label>
                  <span className={labelClass}>Extra to hit</span>
                  <input type="number" className={inputClass} value={draft.weapon?.attackBonus ?? ''} onChange={event => setWeapon({ attackBonus: numberOrBlank(event.target.value) })} />
                </label>
                <label>
                  <span className={labelClass}>Extra damage</span>
                  <input type="number" className={inputClass} value={draft.weapon?.damageBonus ?? ''} onChange={event => setWeapon({ damageBonus: numberOrBlank(event.target.value) })} />
                </label>
                <label>
                  <span className={labelClass}>Bonus damage dice</span>
                  <input className={inputClass} placeholder="1d6" value={draft.weapon?.extraDamageDice ?? ''} onChange={event => setWeapon({ extraDamageDice: event.target.value })} />
                </label>
                <label>
                  <span className={labelClass}>Bonus damage type</span>
                  <select className={inputClass} value={draft.weapon?.extraDamageType ?? ''} onChange={event => setWeapon({ extraDamageType: event.target.value || undefined })}>
                    <option value="">None</option>
                    {CUSTOM_DAMAGE_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                  </select>
                </label>
              </>
            )}

            {draft.category === 'Armor' && (
              <>
                <label>
                  <span className={labelClass}>Armor type</span>
                  <select
                    className={inputClass}
                    value={draft.armor?.category ?? 'Light'}
                    onChange={event => {
                      const category = event.target.value as CustomArmorStats['category'];
                      const baseAc = { Light: 11, Medium: 14, Heavy: 16, Shield: 2 }[category];
                      setArmor(category === draft.armor?.category ? { category } : { category, baseAc });
                    }}
                  >
                    <option value="Light">Light</option>
                    <option value="Medium">Medium</option>
                    <option value="Heavy">Heavy</option>
                    <option value="Shield">Shield</option>
                  </select>
                </label>
                <label>
                  <span className={labelClass}>{draft.armor?.category === 'Shield' ? 'AC bonus' : 'Base AC'}</span>
                  <input type="number" className={inputClass} required value={draft.armor?.baseAc ?? ''} onChange={event => setArmor({ baseAc: Number(event.target.value) })} />
                </label>
                {draft.armor?.category === 'Medium' && (
                  <label>
                    <span className={labelClass}>Max Dexterity</span>
                    <input type="number" className={inputClass} value={draft.armor.maxDex ?? 2} onChange={event => setArmor({ maxDex: numberOrBlank(event.target.value) })} />
                  </label>
                )}
                <div>
                  <span className={labelClass}>Magic bonus</span>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map(bonus => (
                      <button key={bonus} type="button" onClick={() => setArmor({ magicBonus: bonus || undefined })} className={`flex-1 px-2 py-1.5 rounded-lg text-sm ${(draft.armor?.magicBonus ?? 0) === bonus ? 'bg-indigo-600 text-white' : 'bg-theme-tertiary text-theme-secondary'}`}>
                        {bonus === 0 ? 'None' : `+${bonus}`}
                      </button>
                    ))}
                  </div>
                </div>
                <label>
                  <span className={labelClass}>Extra AC</span>
                  <input type="number" className={inputClass} value={draft.armor?.acBonus ?? ''} onChange={event => setArmor({ acBonus: numberOrBlank(event.target.value) })} />
                </label>
                <label>
                  <span className={labelClass}>Strength minimum</span>
                  <input type="number" min={0} className={inputClass} value={draft.armor?.strengthMinimum ?? ''} onChange={event => setArmor({ strengthMinimum: numberOrBlank(event.target.value) })} />
                </label>
                <label className="flex items-start gap-2">
                  <input type="checkbox" checked={Boolean(draft.armor?.stealthDisadvantage)} onChange={event => setArmor({ stealthDisadvantage: event.target.checked || undefined })} className="mt-0.5" />
                  <span className="text-sm text-theme-primary">Disadvantage on Stealth</span>
                </label>
              </>
            )}

            <label className="md:col-span-2">
              <span className={labelClass}>Description and effects</span>
              <textarea
                className={`${inputClass} min-h-[90px]`}
                placeholder="What it looks like, what it does, where you found it..."
                value={draft.description ?? ''}
                onChange={event => set('description', event.target.value)}
              />
            </label>

            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={Boolean(draft.magical)}
                onChange={event => set('magical', event.target.checked || undefined)}
                className="mt-0.5"
              />
              <span className="text-sm text-theme-primary">Magical</span>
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
                <span className="block text-[11px] text-theme-muted">
                  {draft.category === 'Weapon' || draft.category === 'Armor'
                    ? 'Its bonus waits until you attune. Damage dice and base AC still apply.'
                    : 'Lists it in the attunement panel.'}
                </span>
              </span>
            </label>

            {draft.magical && (
              <label>
                <span className={labelClass}>Rarity</span>
                <select
                  className={`${inputClass} capitalize`}
                  value={draft.rarity ?? ''}
                  onChange={event => set('rarity', event.target.value || undefined)}
                >
                  <option value="">None</option>
                  {CUSTOM_ITEM_RARITIES.map(rarity => <option key={rarity} value={rarity}>{rarity}</option>)}
                </select>
              </label>
            )}
          </div>

          {error && <p className="text-sm text-accent-red">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-theme-primary">
            <div className="flex gap-2">
              {onDelete && (
                confirmDelete ? (
                  <button
                    type="button"
                    onClick={onDelete}
                    className="px-3 py-2 rounded-lg text-sm bg-accent-red hover:bg-accent-red-light text-white"
                  >
                    Confirm delete
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="px-3 py-2 rounded-lg text-sm text-accent-red hover:bg-accent-red/10"
                  >
                    Delete
                  </button>
                )
              )}
              {onToggleAttunement && item?.requiresAttunement && (
                <button
                  type="button"
                  onClick={() => onToggleAttunement(!attuned)}
                  disabled={!attuned && !canAttune}
                  className={`px-3 py-2 rounded-lg text-sm disabled:opacity-40 ${
                    attuned ? 'bg-accent-red hover:bg-accent-red-light text-white' : 'bg-accent-yellow text-cyan-950'
                  }`}
                  title={attuned ? 'End attunement' : canAttune ? 'Attune' : 'No attunement slots left'}
                >
                  {attuned ? 'End attunement' : 'Attune'}
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 rounded-lg text-sm bg-theme-quaternary hover:bg-theme-hover text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canSave}
                className="px-3 py-2 rounded-lg text-sm bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
              >
                {submitLabel ?? (editing ? 'Save' : 'Add to inventory')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
