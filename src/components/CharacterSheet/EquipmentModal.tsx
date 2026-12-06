import React, { useState } from 'react';
import { X, Shield, Sword, Package, Heart, Eye, Settings, Sparkles } from 'lucide-react';
import { ArmorCustomization, Edition, Equipment, WeaponCustomization } from '../../types/dnd';
import { searchEquipment, type PackLine } from '../../utils/equipmentMatching';
import { WeaponSettingsPanel } from './WeaponSettingsPanel';
import { ArmorSettingsPanel } from './ArmorSettingsPanel';

const PackContentsEditor: React.FC<{
  lines: PackLine[];
  editable: boolean;
  query: string;
  edition?: Edition;
  onQuery: (query: string) => void;
  onChange?: (contents: PackLine[]) => void;
}> = ({ lines, editable, query, edition, onQuery, onChange }) => {
  const matches = searchEquipment(query, edition).filter(
    item => !lines.some(line => line.item_index === item.slug),
  );
  const change = (index: number, delta: number) => {
    if (!onChange) return;
    onChange(lines.flatMap((line, lineIndex) => {
      if (lineIndex !== index) return [line];
      const quantity = line.quantity + delta;
      return quantity > 0 ? [{ ...line, quantity }] : [];
    }));
  };
  const add = (name: string, slug: string) => {
    if (!onChange) return;
    const existing = lines.findIndex(line => line.item_index === slug);
    if (existing >= 0) change(existing, 1);
    else onChange([...lines, { item_index: slug, item_name: name, quantity: 1 }]);
    onQuery('');
  };

  return (
    <div className="bg-theme-tertiary/50 p-4 rounded-lg">
      <h3 className="text-sm font-semibold text-theme-muted uppercase mb-2">Contents</h3>
      {editable && (
        <div className="mb-3">
          <input
            value={query}
            onChange={event => onQuery(event.target.value)}
            placeholder="Add an item"
            aria-label="Add an item to this pack"
            className="w-full rounded-md border border-theme-primary bg-theme-secondary px-3 py-2 text-sm text-theme-primary"
          />
          {matches.length > 0 && (
            <ul className="mt-1 max-h-40 overflow-y-auto rounded-md border border-theme-primary">
              {matches.map(item => (
                <li key={item.slug}>
                  <button
                    type="button"
                    onClick={() => add(item.name, item.slug)}
                    className="w-full px-2 py-1.5 text-left text-sm text-theme-primary hover:bg-theme-tertiary"
                  >
                    {item.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {lines.length === 0 ? (
        <p className="text-sm text-theme-muted">This pack is empty.</p>
      ) : (
        <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
          {lines.map((content, index) => (
            <div key={content.item_index || index} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate text-theme-primary">{content.item_name}</span>
              {editable ? (
                <span className="flex shrink-0 items-center rounded-md border border-theme-primary text-theme-primary">
                  <button
                    type="button"
                    onClick={() => change(index, -1)}
                    className="w-8 h-8 hover:bg-accent-red/80 hover:text-white rounded-l-md"
                    aria-label={`Remove one ${content.item_name}`}
                  >
                    −
                  </button>
                  <span className="min-w-6 text-center">{content.quantity}</span>
                  <button
                    type="button"
                    onClick={() => change(index, 1)}
                    className="w-8 h-8 hover:bg-accent-green/80 hover:text-white rounded-r-md"
                    aria-label={`Add one ${content.item_name}`}
                  >
                    +
                  </button>
                </span>
              ) : (
                <span className="text-theme-muted">×{content.quantity}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface EquipmentModalProps {
  equipment: Equipment | null;
  isOpen: boolean;
  onClose: () => void;
  onEquip?: () => void;
  onUnequip?: () => void;
  canEquip?: boolean;
  equipError?: string;
  /** Weapon edits saved on the inventory row. Settings only show when `onSaveWeaponCustom` is set. */
  weaponCustom?: WeaponCustomization;
  onSaveWeaponCustom?: (custom: WeaponCustomization) => void;
  /** Current attack line for this weapon, e.g. { toHit: '+8', damage: '1d8+5 piercing' }. */
  weaponSummary?: { name: string; toHit: string; damage: string };
  /** Armor and shield edits. Settings only show when `onSaveArmorCustom` is set. */
  armorCustom?: ArmorCustomization;
  onSaveArmorCustom?: (custom: ArmorCustomization) => void;
  /** e.g. { name: '+1 Chain Mail', ac: '16 + 1 from settings' }. */
  armorSummary?: { name: string; ac: string };
  /** Open with the settings already showing. */
  startEditing?: boolean;
  /** Attunement for a weapon or armor marked as requiring it. The button shows when `onToggleAttunement` is set. */
  attuned?: boolean;
  canAttune?: boolean;
  onToggleAttunement?: (attuned: boolean) => void;
  /** Copies in the inventory. The stepper shows when both callbacks are set. */
  quantity?: number;
  onAddOne?: () => void;
  onRemoveOne?: () => void;
  /** Items inside this pack. The printed kit is used when this is omitted. */
  packContents?: PackLine[];
  onChangePackContents?: (contents: PackLine[]) => void;
  edition?: Edition;
}

export const EquipmentModal: React.FC<EquipmentModalProps> = ({
  equipment,
  isOpen,
  onClose,
  onEquip,
  onUnequip,
  canEquip = true,
  equipError,
  weaponCustom,
  onSaveWeaponCustom,
  weaponSummary,
  armorCustom,
  onSaveArmorCustom,
  armorSummary,
  startEditing = false,
  attuned = false,
  canAttune = true,
  onToggleAttunement,
  quantity,
  onAddOne,
  onRemoveOne,
  packContents,
  onChangePackContents,
  edition,
}) => {
  const [editing, setEditing] = useState(startEditing);
  const [packQuery, setPackQuery] = useState('');
  if (!isOpen || !equipment) return null;
  const canEditWeapon = equipment.equipment_category === 'Weapon' && Boolean(onSaveWeaponCustom);
  const canEditArmor = equipment.equipment_category === 'Armor' && Boolean(onSaveArmorCustom);
  const custom = canEditWeapon ? weaponCustom : canEditArmor ? armorCustom : undefined;
  const title = weaponSummary?.name ?? armorSummary?.name ?? equipment.name;
  const settingsLabel = canEditArmor ? (equipment.armor_category === 'Shield' ? 'Shield settings' : 'Armor settings') : 'Weapon settings';
  const close = () => {
    setEditing(false);
    onClose();
  };

  const getEquipmentIcon = (equipment: Equipment) => {
    if (equipment.equipment_category === 'Armor') {
      return equipment.armor_category === 'Shield' ? <Shield className="w-6 h-6" /> : <Shield className="w-6 h-6" />;
    }
    if (equipment.equipment_category === 'Weapon') {
      return <Sword className="w-6 h-6" />;
    }
    return <Package className="w-6 h-6" />;
  };

  const getEquipmentTypeColor = (equipment: Equipment) => {
    if (equipment.equipment_category === 'Armor') return 'text-blue-400';
    if (equipment.equipment_category === 'Weapon') return 'text-red-400';
    return 'text-green-400';
  };

  return (
    <div className="fixed inset-0 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-theme-secondary border border-theme-primary rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between p-6 border-b border-theme-primary">
          <div className="flex items-center gap-3">
            <div className={getEquipmentTypeColor(equipment)}>
              {getEquipmentIcon(equipment)}
            </div>
            <div>
              <h2 className="text-xl font-bold text-theme-primary">{title}</h2>
              <p className="text-sm text-theme-muted capitalize">
                {equipment.equipment_category}
                {equipment.armor_category && ` • ${equipment.armor_category}`}
                {equipment.weapon_category && ` • ${equipment.weapon_category}`}
                {title !== equipment.name && ` • ${equipment.name}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {(canEditWeapon || canEditArmor) && (
              <button
                type="button"
                onClick={() => setEditing(current => !current)}
                className={`p-2 rounded-lg transition-colors ${editing ? 'bg-indigo-600 text-white' : 'hover:bg-theme-tertiary'}`}
                title={settingsLabel}
                aria-label={settingsLabel}
                aria-pressed={editing}
              >
                <Settings className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={close}
              className="p-2 hover:bg-theme-tertiary rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="min-h-0 max-h-[calc(90vh-9rem)] flex-1 space-y-6 overflow-y-auto p-6">
          {onAddOne && onRemoveOne && quantity !== undefined && (
            <div className="flex items-center justify-between gap-3 bg-theme-tertiary/50 p-3 rounded-lg">
              <div>
                <div className="text-xs font-semibold text-theme-muted uppercase">Quantity</div>
                <p className="text-sm text-theme-secondary">Add or remove copies of this item</p>
              </div>
              <div className="flex items-center rounded-md border border-theme-primary text-theme-primary">
                <button
                  type="button"
                  onClick={onRemoveOne}
                  className="w-9 h-9 hover:bg-accent-red/80 hover:text-white rounded-l-md"
                  aria-label={quantity > 1 ? 'Remove one' : 'Remove from inventory'}
                >
                  −
                </button>
                <span className="min-w-8 text-center font-semibold">{quantity}</span>
                <button
                  type="button"
                  onClick={onAddOne}
                  className="w-9 h-9 hover:bg-accent-green/80 hover:text-white rounded-r-md"
                  aria-label="Add one"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {editing && canEditWeapon && onSaveWeaponCustom && (
            <WeaponSettingsPanel
              weaponName={equipment.name}
              baseDamageDice={equipment.damage?.damage_dice}
              baseDamageType={equipment.damage?.damage_type}
              value={weaponCustom}
              onCancel={() => setEditing(false)}
              onSave={custom => {
                onSaveWeaponCustom(custom);
                setEditing(false);
              }}
            />
          )}

          {editing && canEditArmor && onSaveArmorCustom && (
            <ArmorSettingsPanel
              armorName={equipment.name}
              isShield={equipment.armor_category === 'Shield'}
              value={armorCustom}
              onCancel={() => setEditing(false)}
              onSave={next => {
                onSaveArmorCustom(next);
                setEditing(false);
              }}
            />
          )}

          {(weaponSummary || armorSummary) && (
            <div className="bg-theme-tertiary/50 p-3 rounded-lg flex flex-wrap items-center gap-x-4 gap-y-1">
              {weaponSummary && (
                <>
                  <div>
                    <span className="text-xs font-semibold text-theme-muted uppercase mr-2">Attack</span>
                    <span className="text-lg font-bold text-theme-primary">{weaponSummary.toHit} to hit</span>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-theme-muted uppercase mr-2">Damage</span>
                    <span className="text-lg font-bold text-theme-primary">{weaponSummary.damage}</span>
                  </div>
                </>
              )}
              {armorSummary && (
                <div>
                  <span className="text-xs font-semibold text-theme-muted uppercase mr-2">AC</span>
                  <span className="text-lg font-bold text-theme-primary">{armorSummary.ac}</span>
                </div>
              )}
              {(custom?.magical || custom?.magicBonus) && (
                <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-indigo-600/30 border border-indigo-400/50 text-indigo-100">
                  <Sparkles className="w-3 h-3" />
                  Magical
                </span>
              )}
              {custom?.requiresAttunement && (
                <span className={`text-xs px-2 py-0.5 rounded border ${
                  attuned
                    ? 'bg-accent-yellow/20 border-accent-yellow/50 text-accent-yellow-light'
                    : 'bg-theme-tertiary border-theme-primary text-theme-muted'
                }`}>
                  {attuned ? 'Attuned' : 'Not attuned: bonuses off'}
                </span>
              )}
            </div>
          )}

          {custom?.notes && (
            <div className="bg-indigo-900/20 border border-indigo-500/30 p-4 rounded-lg">
              <h3 className="text-sm font-semibold text-indigo-200 uppercase mb-2">Effects</h3>
              <p className="text-sm text-theme-primary whitespace-pre-line">{custom.notes}</p>
            </div>
          )}
          {/* Basic Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {equipment.cost && (
              <div className="bg-theme-tertiary/50 p-3 rounded-lg">
                <div className="text-xs font-semibold text-theme-muted uppercase">Cost</div>
                <div className="text-lg font-bold text-theme-primary">
                  {equipment.cost.quantity} {equipment.cost.unit.toUpperCase()}
                </div>
              </div>
            )}
            {equipment.weight && (
              <div className="bg-theme-tertiary/50 p-3 rounded-lg">
                <div className="text-xs font-semibold text-theme-muted uppercase">Weight</div>
                <div className="text-lg font-bold text-theme-primary">{equipment.weight} lbs</div>
              </div>
            )}
            {equipment.armor_class && (
              <div className="bg-theme-tertiary/50 p-3 rounded-lg">
                <div className="text-xs font-semibold text-theme-muted uppercase">AC</div>
                <div className="text-lg font-bold text-theme-primary">
                  {equipment.armor_class.base}
                  {equipment.armor_class.dex_bonus && ' + DEX'}
                  {equipment.armor_class.max_bonus && ` (max +${equipment.armor_class.max_bonus})`}
                </div>
              </div>
            )}
            {equipment.damage && (
              <div className="bg-theme-tertiary/50 p-3 rounded-lg">
                <div className="text-xs font-semibold text-theme-muted uppercase">Damage</div>
                <div className="text-lg font-bold text-theme-primary">
                  {equipment.damage.damage_dice}
                  {equipment.damage.damage_type && ` ${equipment.damage.damage_type}`}
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {equipment.description && (
            <div className="bg-theme-tertiary/50 p-4 rounded-lg">
              <h3 className="text-sm font-semibold text-theme-muted uppercase mb-2">Description</h3>
              <p className="text-sm text-theme-primary leading-relaxed">{equipment.description}</p>
            </div>
          )}

          {/* Contents (for equipment packs) */}
          {(packContents ?? equipment.contents)?.length || onChangePackContents ? (
            <PackContentsEditor
              lines={packContents ?? equipment.contents ?? []}
              editable={Boolean(onChangePackContents)}
              query={packQuery}
              edition={edition}
              onQuery={setPackQuery}
              onChange={onChangePackContents}
            />
          ) : null}

          {/* Special Properties */}
          {(equipment.properties || equipment.mastery || equipment.str_minimum || equipment.stealth_disadvantage) && (
            <div className="bg-theme-tertiary/50 p-4 rounded-lg">
              <h3 className="text-sm font-semibold text-theme-muted uppercase mb-3">Properties</h3>
              <div className="space-y-2">
                {equipment.properties && equipment.properties.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-theme-muted uppercase mb-1">Special</div>
                    <div className="flex flex-wrap gap-1">
                      {equipment.properties.map((prop, idx) => (
                        <span key={idx} className="px-2 py-1 bg-accent-blue/20 text-accent-blue text-xs rounded">
                          {prop.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {equipment.mastery && (
                  <div>
                    <div className="text-xs font-semibold text-theme-muted uppercase mb-1">Weapon Mastery</div>
                    <span className="px-2 py-1 bg-amber-900/50 border border-amber-500/50 text-amber-300 text-xs rounded">
                      {equipment.mastery.name}
                    </span>
                  </div>
                )}
                {equipment.str_minimum && (
                  <div className="flex items-center gap-2">
                    <Heart className="w-4 h-4 text-red-400" />
                    <span className="text-sm text-theme-primary">
                      Requires Strength {equipment.str_minimum}
                    </span>
                  </div>
                )}
                {equipment.stealth_disadvantage && (
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-yellow-400" />
                    <span className="text-sm text-theme-primary">
                      Disadvantage on Stealth checks
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Requirements & Restrictions */}
          {(equipment.str_minimum || equipment.stealth_disadvantage) && (
            <div className="bg-yellow-900/20 border border-yellow-500/30 p-4 rounded-lg">
              <h3 className="text-sm font-semibold text-yellow-400 uppercase mb-2">Requirements & Restrictions</h3>
              <div className="space-y-1 text-sm text-theme-primary">
                {equipment.str_minimum && (
                  <div>• Strength {equipment.str_minimum} required</div>
                )}
                {equipment.stealth_disadvantage && (
                  <div>• Disadvantage on Stealth checks</div>
                )}
              </div>
            </div>
          )}

          {/* Error Message */}
          {equipError && (
            <div className="bg-red-900/20 border border-red-500/30 p-4 rounded-lg">
              <div className="flex items-center gap-2">
                <X className="w-4 h-4 text-red-400" />
                <span className="text-sm text-red-300">{equipError}</span>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex shrink-0 justify-between items-center p-6 border-t border-theme-primary">
          <button
            onClick={close}
            className="px-4 py-2 bg-theme-quaternary hover:bg-theme-hover rounded-lg text-white transition-colors"
          >
            Close
          </button>

          <div className="flex gap-3">
            {onToggleAttunement && (
              <button
                onClick={() => onToggleAttunement(!attuned)}
                disabled={!attuned && !canAttune}
                className={`px-4 py-2 rounded-lg transition-colors disabled:opacity-40 ${
                  attuned ? 'bg-accent-red hover:bg-accent-red-light text-white' : 'bg-accent-yellow text-cyan-950'
                }`}
                title={attuned ? 'End attunement' : canAttune ? 'Attune to this weapon' : 'No attunement slots left'}
              >
                {attuned ? 'End attunement' : 'Attune'}
              </button>
            )}
            {onUnequip && (
              <button
                onClick={onUnequip}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              >
                Unequip
              </button>
            )}
            {onEquip && (
              <button
                onClick={onEquip}
                disabled={!canEquip}
                className={`px-4 py-2 rounded-lg text-white transition-colors ${
                  canEquip
                    ? 'bg-green-600 hover:bg-green-700'
                    : 'bg-gray-600 cursor-not-allowed'
                }`}
              >
                {canEquip ? 'Equip' : 'Cannot Equip'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};