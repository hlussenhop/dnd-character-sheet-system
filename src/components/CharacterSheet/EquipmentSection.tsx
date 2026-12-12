import React from 'react';
import { Box, Plus, Settings, Sparkles } from 'lucide-react';
import { Character, CustomItem, Equipment } from '../../types/dnd';
import { loadEquipment } from '../../services/dataService';
import { EquipmentModal } from './EquipmentModal';
import { EquipmentManagerModal } from './EquipmentManagerModal';
import { MagicItemDetailModal } from './MagicItemDetailModal';
import { MagicItemPickerModal } from './MagicItemPickerModal';
import { CustomItemModal } from './CustomItemModal';
import {
  addCustomItem,
  equipmentForSlug,
  setCustomItemQuantity,
  updateCustomItem,
} from '../../utils/customItems';
import { recalculateAC } from '../../services/characterService';
import { canEquipItem } from '../../utils/equipmentValidation';
import { asList } from '../../utils/normalizeCharacter';
import { formatModifier } from '../../utils/formatters';
import {
  inventoryRowIsMagic,
  isMagicWeapon,
  weaponAttackBonus,
  weaponCustomization,
  weaponDamageText,
  weaponDisplayName,
  withWeaponCustomization,
} from '../../utils/weaponAttack';
import { useMagicItemIndex } from '../../hooks/useMagicItemIndex';
import { spellScrollIndex } from '../../utils/spellScrolls';
import {
  addMagicItem,
  attunedItemCount,
  attunementSlotCount,
  removeMagicItem,
  setMagicAttunement,
  setGearAttunement,
  withMagicAcChange,
} from '../../utils/magicItemInventory';
import { compareInventoryRows, InventoryOrder } from '../../utils/inventoryOrder';
import {
  armorAcText,
  armorCustomization,
  armorDisplayName,
  isMagicArmor,
  withArmorCustomization,
} from '../../utils/armorCustom';

interface EquipmentSectionProps {
  character: Character;
  onUpdateCharacter: (character: Character) => void;
  onEquipArmor: (characterId: string, armorSlug: string) => void;
  onEquipWeapon: (characterId: string, weaponSlug: string) => void;
  onUnequipItem: (characterId: string, itemSlug: string) => void;
  onAddItem: (characterId: string, equipmentSlug: string, quantity?: number, customItem?: CustomItem) => void;
  onRemoveItem: (characterId: string, equipmentSlug: string, quantity?: number) => void;
  setEquipmentModal: (item: Equipment | null) => void;
  layoutMode?: 'paper-sheet' | 'classic-dnd' | 'modern';
}

export const EquipmentSection: React.FC<EquipmentSectionProps> = ({
  character,
  onUpdateCharacter,
  onEquipArmor,
  onEquipWeapon,
  onUnequipItem,
  onAddItem,
  onRemoveItem,
  setEquipmentModal: _setEquipmentModal,
  layoutMode = 'modern',
}) => {
  const equipmentData = React.useMemo(() => loadEquipment(), []);
  const magicIndex = useMagicItemIndex();
  const magicBySlug = React.useMemo(() => {
    const map = new Map((magicIndex ?? []).map(item => [item.slug, item]));
    spellScrollIndex().forEach(item => map.set(item.slug, item));
    return map;
  }, [magicIndex]);
  const [selectedEquipment, setSelectedEquipment] = React.useState<Equipment | null>(null);
  const [equipError, setEquipError] = React.useState<string>('');
  const [equipmentManagerOpen, setEquipmentManagerOpen] = React.useState(false);
  const [magicPickerOpen, setMagicPickerOpen] = React.useState(false);
  const [magicDetailSlug, setMagicDetailSlug] = React.useState<string | null>(null);
  const [attuneError, setAttuneError] = React.useState('');
  const [filter, setFilter] = React.useState<'all' | 'weapons' | 'armor' | 'gear' | 'equipped' | 'magic' | 'custom'>('all');
  const [order, setOrder] = React.useState<InventoryOrder>('added');
  const [listHeight, setListHeight] = React.useState(() => {
    const saved = Number(localStorage.getItem('inventory-list-height'));
    return Number.isFinite(saved) && saved >= 160 ? saved : 520;
  });
  const [searchTerm, setSearchTerm] = React.useState('');
  const [openWeaponSettings, setOpenWeaponSettings] = React.useState(false);
  /** `new` while creating, otherwise the custom row's equipmentSlug. */
  const [customTarget, setCustomTarget] = React.useState<string | null>(null);
  const [customError, setCustomError] = React.useState('');
  const customRow = customTarget && customTarget !== 'new'
    ? character.inventory?.find(item => item.equipmentSlug === customTarget && item.customItem)
    : undefined;

  const closeCustom = () => {
    setCustomTarget(null);
    setCustomError('');
  };

  const changeCustomAttunement = (slug: string, attuned: boolean) => {
    const result = setGearAttunement(character, slug, attuned);
    if (result.error) {
      setCustomError(result.error);
      setAttuneError(result.error);
      return;
    }
    setCustomError('');
    setAttuneError('');
    saveInventory(result.character);
  };

  const saveInventory = (next: Character) => {
    onUpdateCharacter(withMagicAcChange(character, next, magicIndex));
  };

  const saveCustom = (next: Character, slug?: string) => {
    const synced = withMagicAcChange(character, next, magicIndex);
    const wornArmor = (value: Character) => Boolean(slug && (
      value.equippedArmor === slug || (value.equippedWeapons?.includes(slug) && equipmentForSlug(value, slug)?.armor_category === 'Shield')
    ));
    onUpdateCharacter(wornArmor(character) || wornArmor(next)
      ? { ...synced, armorClass: recalculateAC(next) }
      : synced);
  };

  const startResize = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const handle = event.currentTarget;
    const startY = event.clientY;
    const startHeight = listHeight;
    let next = startHeight;
    handle.setPointerCapture(event.pointerId);
    const move = (pointerEvent: PointerEvent) => {
      next = Math.max(160, startHeight + pointerEvent.clientY - startY);
      setListHeight(next);
    };
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
      localStorage.setItem('inventory-list-height', String(next));
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  };

  const tryEquip = (equipment: Equipment) => {
    const validation = canEquipItem(character, equipment);
    if (!validation.canEquip) {
      setEquipError(validation.reason || 'Cannot equip this item');
      return;
    }
    setEquipError('');
    if (equipment.armor_category === 'Shield' || equipment.equipment_category === 'Weapon') {
      onEquipWeapon(character.id, equipment.slug);
    } else {
      onEquipArmor(character.id, equipment.slug);
    }
  };

  const changeGearAttunement = (slug: string, attuned: boolean) => {
    const result = setGearAttunement(character, slug, attuned);
    if (result.error) {
      setEquipError(result.error);
      return;
    }
    setEquipError('');
    saveInventory(result.character);
  };

  const changeAttunement = (slug: string, attuned: boolean, requiresAttunement: boolean) => {
    const result = setMagicAttunement(character, slug, attuned, requiresAttunement);
    if (result.error) {
      setAttuneError(result.error);
      return;
    }
    setAttuneError('');
    saveInventory(result.character);
  };

  const handleEquipmentClick = (equipment: Equipment, settings = false) => {
    setSelectedEquipment(equipment);
    setOpenWeaponSettings(settings);
    setEquipError('');
  };

  const handleEquipFromModal = () => {
    if (!selectedEquipment) return;

    tryEquip(selectedEquipment);
    if (!canEquipItem(character, selectedEquipment).canEquip) return;

    setSelectedEquipment(null);
    setEquipError('');
  };

  const handleUnequipFromModal = () => {
    if (!selectedEquipment) return;

    onUnequipItem(character.id, selectedEquipment.slug);
    setSelectedEquipment(null);
    setEquipError('');
  };

  // Filter inventory items, then apply the chosen order
  const filteredInventory = (character.inventory || [])
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      const equipment = equipmentForSlug(character, item.equipmentSlug);
      if (!equipment && !item.magicItemSlug && !item.customItem) return false;
      switch (filter) {
        case 'custom':
          return Boolean(item.customItem);
        case 'weapons':
          return equipment?.equipment_category === 'Weapon';
        case 'armor':
          return equipment?.equipment_category === 'Armor';
        case 'gear':
          return !item.customItem && (equipment?.equipment_category === 'Adventuring Gear' || equipment?.equipment_category === 'Tools');
        case 'magic':
          return inventoryRowIsMagic(item);
        case 'equipped':
          return (
            item.equipped ||
            character.equippedArmor === item.equipmentSlug ||
            character.equippedWeapons?.includes(item.equipmentSlug)
          );
        default:
          return true;
      }
    })
    .filter(({ item }) => {
      if (!searchTerm.trim()) return true;
      const equipment = equipmentData.find(eq => eq.slug === item.equipmentSlug);
      const magicName = item.magicItemSlug ? magicBySlug.get(item.magicItemSlug)?.name : undefined;
      const haystack = item.customItem
        ? `${item.customItem.name} ${item.customItem.category}`.toLowerCase()
        : `${magicName || equipment?.name || item.equipmentSlug} ${equipment?.equipment_category || ''}`.toLowerCase();
      return haystack.includes(searchTerm.toLowerCase());
    })
    .sort((left, right) => compareInventoryRows(order, left, right, {
      equipment: slug => equipmentForSlug(character, slug) ?? equipmentData.find(eq => eq.slug === slug),
      magic: slug => magicBySlug.get(slug),
      equippedArmor: character.equippedArmor,
      equippedWeapons: character.equippedWeapons,
    }))
    .map(row => row.item);

  // Determine color scheme based on layout mode
  const isPaperSheet = layoutMode === 'paper-sheet';
  const bgSecondaryClass = isPaperSheet ? 'bg-[#fcf6e3]' : 'bg-theme-secondary';
  const bgTertiaryClass = isPaperSheet ? 'bg-[#f5ebd2]' : 'bg-theme-tertiary/50';
  const hoverBgClass = isPaperSheet ? 'hover:bg-[#ebe1c8]' : 'hover:bg-theme-tertiary';
  const textPrimaryClass = isPaperSheet ? 'text-[#1e140a]' : 'text-theme-primary';
  const textMutedClass = isPaperSheet ? 'text-[#3d2817]' : 'text-theme-muted';
  const textDisabledClass = isPaperSheet ? 'text-[#8b7355]' : 'text-theme-disabled';

  const totalWeight =
    (character.inventory || []).reduce((sum, item) => {
      const eq = equipmentData.find(eq => eq.slug === item.equipmentSlug);
      const magicWeight = item.magicItemSlug ? magicBySlug.get(item.magicItemSlug)?.weight : undefined;
      const wt = item.customItem?.weight || eq?.weight || magicWeight || 0;
      return sum + wt * (item.quantity || 0);
    }, 0);

  return (
    <div className="space-y-4">
      <div className={`flex items-center justify-between pb-2 border-b ${isPaperSheet ? 'border-[#1e140a]/25' : 'border-theme-secondary'}`}>
        <div className="flex items-center gap-2">
          <Box className="w-5 h-5 text-accent-yellow" />
          <h2 className="text-xl font-bold">Inventory</h2>
        </div>
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] font-semibold">
          <span className={textMutedClass}>Loadout</span>
          <span className={`px-2 py-1 rounded-full text-xs ${isPaperSheet ? 'bg-[#f5ebd2]' : 'bg-theme-tertiary'}`}>
            {totalWeight} lb
          </span>
        </div>
      </div>

      <div className={`p-4 ${bgSecondaryClass} rounded-xl shadow-lg ${isPaperSheet ? 'border border-[#1e140a]/25' : ''}`}>
        <div className="mb-3 flex items-center justify-between gap-3 flex-wrap">
          <h3 className="text-lg font-bold text-orange-500">
            Inventory ({character.inventory?.length || 0} items)
          </h3>
          <div className="flex min-w-0 flex-wrap items-center gap-2 justify-end">
            <input
              type="text"
              placeholder="Search items..."
              className={`px-3 py-2 rounded-lg ${isPaperSheet ? 'border border-[#1e140a]/25' : ''} ${textPrimaryClass} ${bgTertiaryClass} ${hoverBgClass} focus:outline-none focus:ring-2 focus:ring-accent-blue/60 text-sm min-w-0 w-full sm:w-48`}
              onChange={(e) => setSearchTerm(e.target.value)}
              value={searchTerm}
            />
            <button
              onClick={() => setEquipmentManagerOpen(true)}
              className="shrink-0 whitespace-nowrap px-3 py-2 bg-accent-blue hover:bg-accent-blue-light text-white rounded-lg flex items-center gap-2 transition-colors"
              title="Add items to inventory"
            >
              <Plus className="w-4 h-4" />
              Add Items
            </button>
            <button
              onClick={() => setMagicPickerOpen(true)}
              className="shrink-0 whitespace-nowrap px-3 py-2 bg-accent-yellow text-cyan-950 rounded-lg flex items-center gap-2 transition-colors"
              title="Add a magic item"
            >
              <Sparkles className="w-4 h-4" />
              Magic Item
            </button>
          </div>
        </div>
        {(attuneError || equipError) && <p className="text-sm text-accent-red mb-2">{attuneError || equipError}</p>}

        <div className="flex flex-wrap gap-2 mb-4">
          {([
            { key: 'all' as const, label: 'All', count: character.inventory?.length || 0 },
            { key: 'equipped' as const, label: 'Equipped', count: character.inventory?.filter(item =>
              item.equipped ||
              character.equippedArmor === item.equipmentSlug ||
              character.equippedWeapons?.includes(item.equipmentSlug)
            ).length || 0 },
            { key: 'weapons' as const, label: 'Weapons', count: character.inventory?.filter(item =>
              equipmentForSlug(character, item.equipmentSlug)?.equipment_category === 'Weapon'
            ).length || 0 },
            { key: 'armor' as const, label: 'Armor', count: character.inventory?.filter(item =>
              equipmentForSlug(character, item.equipmentSlug)?.equipment_category === 'Armor'
            ).length || 0 },
            { key: 'gear' as const, label: 'Gear/Tools', count: character.inventory?.filter(item => {
              if (item.customItem) return false;
              const equipment = equipmentForSlug(character, item.equipmentSlug);
              return equipment?.equipment_category === 'Adventuring Gear' || equipment?.equipment_category === 'Tools';
            }).length || 0 },
            { key: 'magic' as const, label: 'Magic', count: character.inventory?.filter(inventoryRowIsMagic).length || 0 },
            { key: 'custom' as const, label: 'Custom', count: character.inventory?.filter(item => item.customItem).length || 0 }
          ] as const).map(({ key, label, count }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                filter === key
                  ? 'bg-accent-blue text-white shadow-[0_4px_10px_rgba(37,99,235,0.35)]'
                  : `${bgTertiaryClass} ${textMutedClass} ${hoverBgClass}`
              }`}
            >
              {label} ({count})
            </button>
          ))}
          <label className={`ml-auto flex items-center gap-2 text-xs font-medium ${textMutedClass}`}>
            Order
            <select
              aria-label="Order inventory"
              value={order}
              onChange={event => setOrder(event.target.value as InventoryOrder)}
              className={`px-3 py-1 rounded-lg ${isPaperSheet ? 'border border-[#1e140a]/25' : ''} ${bgTertiaryClass} ${textPrimaryClass}`}
            >
              <option value="added">As added</option>
              <option value="name">Name (A–Z)</option>
              <option value="name-desc">Name (Z–A)</option>
              <option value="type">Type</option>
              <option value="weight">Weight</option>
              <option value="value">Value</option>
              <option value="equipped">Equipped first</option>
            </select>
          </label>
        </div>

        {filteredInventory.length === 0 ? (
          <div className={`text-center py-8 ${textDisabledClass}`}>
            <Box className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium mb-2">
              {filter === 'all' ? 'No items in inventory' : `No ${filter} items found`}
            </p>
            <p className="text-sm">
              {filter === 'all' ? 'Equipment is assigned during character creation' : 'Try a different filter'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 content-start gap-3 overflow-y-auto pr-1" style={{ height: listHeight }}>
            {filteredInventory.map((item, idx) => {
              const equipment = item.customItem
                ? equipmentForSlug(character, item.equipmentSlug)
                : equipmentData.find(eq => eq.slug === item.equipmentSlug);
              const magic = item.magicItemSlug ? magicBySlug.get(item.magicItemSlug) : undefined;
              const isWeapon = equipment?.weapon_category !== undefined;
              const isArmor = equipment?.equipment_category === 'Armor';
              const isShield = equipment?.armor_category === 'Shield';
              const isMastered = asList<string>(character.weaponMastery).includes(item.equipmentSlug);
              const masteryProperty = equipment?.mastery;
              const custom = item.customItem;
              const itemWeight = (custom?.weight || equipment?.weight || magic?.weight || 0) * (item.quantity || 0);
              const slotsLeft = attunementSlotCount(character) - attunedItemCount(character);
              const displayName = equipment && (isWeapon || isArmor)
                ? (isWeapon ? weaponDisplayName(character, equipment) : armorDisplayName(character, equipment))
                : custom
                  ? custom.name
                  : item.magicItemSlug
                    ? (magic?.name || item.magicItemSlug)
                    : equipment
                      ? equipment.name
                      : (item.trinket?.short_name || item.equipmentSlug);
              const openDetails = () => {
                if (custom) setCustomTarget(item.equipmentSlug);
                else if (item.magicItemSlug) setMagicDetailSlug(item.magicItemSlug);
                else if (equipment) handleEquipmentClick(equipment);
              };
              const stats = [
                custom && !isWeapon && !isArmor ? custom.category : magic ? magic.itemType : equipment?.equipment_category,
                isWeapon && equipment ? `${formatModifier(weaponAttackBonus(character, equipment))} to hit` : null,
                isWeapon && equipment ? weaponDamageText(character, equipment) : null,
                equipment?.weapon_range,
                isArmor && equipment ? `AC ${armorAcText(character, equipment)}` : null,
                !isWeapon && !isArmor && custom?.valueGp ? `${custom.valueGp} gp` : null,
                `${Math.round(itemWeight * 100) / 100} lb`,
              ].filter(Boolean);
              const actionClass = 'px-2.5 py-1 rounded-md text-xs font-medium transition-colors';
              const canEquip = Boolean(equipment?.equipable && (
                equipment.equipment_category === 'Weapon' || equipment.equipment_category === 'Armor'
              ));
              const equipOrClear = () => {
                if (item.equipped) {
                  setEquipError('');
                  onUnequipItem(character.id, item.equipmentSlug);
                } else if (equipment) tryEquip(equipment);
              };
              const openSettings = () => {
                if (custom) setCustomTarget(item.equipmentSlug);
                else if (item.magicItemSlug) setMagicDetailSlug(item.magicItemSlug);
                else if (equipment) handleEquipmentClick(equipment, isWeapon || isArmor);
              };
              const needsAttunement = Boolean(magic?.attunement || custom?.requiresAttunement);
              const showBadges = custom || item.equipped || item.attuned || item.trinket || magic || (isWeapon && (isMagicWeapon(character, item.equipmentSlug) || (isMastered && masteryProperty))) || (isArmor && isMagicArmor(character, item.equipmentSlug));

              return (
                <div
                  key={idx}
                  className={`${bgTertiaryClass} p-3 rounded-lg flex flex-col gap-2 ${
                    isPaperSheet
                      ? 'border border-[#1e140a]/25'
                      : item.equipped
                        ? 'border border-accent-green'
                        : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={openDetails}
                      className={`font-semibold text-left leading-snug hover:text-orange-300 transition-colors ${textPrimaryClass}`}
                    >
                      {displayName}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.quantity > 1 && (
                        <span className={`text-xs font-semibold ${textMutedClass}`}>×{item.quantity}</span>
                      )}
                      {!canEquip && (
                        <button
                          type="button"
                          onClick={openSettings}
                          className={`p-1 rounded-md ${hoverBgClass} ${textMutedClass}`}
                          title="Item settings"
                          aria-label={`${displayName} settings`}
                        >
                          <Settings className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className={`text-xs ${textMutedClass}`}>{stats.join(' · ')}</p>

                  {custom?.description && (
                    <p className={`text-xs ${textMutedClass} line-clamp-2 whitespace-pre-line`}>{custom.description}</p>
                  )}

                  {showBadges && <div className="flex flex-wrap gap-1">
                    {custom && <span className="text-[11px] bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 px-2 py-0.5 rounded">Custom</span>}
                    {custom?.magical && (
                      <span className="text-[11px] bg-indigo-600/20 border border-indigo-400/50 text-indigo-100 px-2 py-0.5 rounded capitalize">
                        {custom.rarity ? `Magical · ${custom.rarity}` : 'Magical'}
                      </span>
                    )}
                    {item.equipped && <span className="text-[11px] bg-accent-green/20 border border-accent-green text-accent-green px-2 py-0.5 rounded">Equipped</span>}
                    {((isWeapon && isMagicWeapon(character, item.equipmentSlug)) || (isArmor && isMagicArmor(character, item.equipmentSlug))) && (
                      <span className="text-[11px] bg-indigo-600/20 border border-indigo-400/50 text-indigo-100 px-2 py-0.5 rounded">Magical</span>
                    )}
                    {magic && (
                      <span className="text-[11px] bg-accent-yellow/20 border border-accent-yellow/40 text-accent-yellow-light px-2 py-0.5 rounded capitalize">
                        {magic.rarity}
                      </span>
                    )}
                    {needsAttunement && !item.attuned && (
                      <span className={`text-[11px] px-2 py-0.5 rounded ${isPaperSheet ? 'border border-[#1e140a]/25' : 'bg-black/20'} ${textMutedClass}`}>Needs attunement</span>
                    )}
                    {item.attuned && <span className="text-[11px] bg-accent-yellow/30 border border-accent-yellow/50 text-accent-yellow-light px-2 py-0.5 rounded">Attuned</span>}
                    {item.trinket && <span className="text-[11px] bg-purple-600/20 border border-purple-500/40 text-purple-100 px-2 py-0.5 rounded">Trinket</span>}
                    {isWeapon && isMastered && masteryProperty && (
                      <span className="text-[11px] bg-amber-900/30 border border-amber-500/50 text-amber-200 px-2 py-0.5 rounded" title={`Mastery: ${masteryProperty.name}`}>
                        {masteryProperty.name}
                      </span>
                    )}
                  </div>}

                  {(canEquip || needsAttunement) && (
                  <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {canEquip && (
                        <button
                          type="button"
                          onClick={openSettings}
                          className={`${actionClass} ${hoverBgClass} ${textMutedClass} inline-flex items-center gap-1`}
                          title="Item settings"
                          aria-label={`${displayName} settings`}
                        >
                          <Settings className="w-3.5 h-3.5" />
                          Settings
                        </button>
                      )}
                      {equipment?.equipable && equipment.equipment_category === 'Armor' && !isShield && (
                        <button
                          type="button"
                          onClick={equipOrClear}
                          className={`${actionClass} text-white ${item.equipped ? 'bg-accent-red hover:bg-accent-red-light' : 'bg-accent-green hover:bg-accent-green-dark'}`}
                        >
                          {item.equipped ? 'Unequip' : 'Equip'}
                        </button>
                      )}
                      {equipment?.equipable && equipment.equipment_category === 'Weapon' && (
                        <button
                          type="button"
                          onClick={equipOrClear}
                          className={`${actionClass} text-white ${item.equipped ? 'bg-accent-red hover:bg-accent-red-light' : 'bg-accent-blue hover:bg-accent-blue-dark'}`}
                        >
                          {item.equipped ? 'Unequip' : 'Equip'}
                        </button>
                      )}
                      {equipment?.equipable && isShield && (
                        <button
                          type="button"
                          onClick={equipOrClear}
                          className={`${actionClass} text-white ${item.equipped ? 'bg-accent-red hover:bg-accent-red-light' : 'bg-accent-purple hover:bg-accent-purple-dark'}`}
                        >
                          {item.equipped ? 'Unequip' : 'Equip'}
                        </button>
                      )}
                      {magic?.attunement && item.magicItemSlug && (
                        <button
                          type="button"
                          onClick={() => changeAttunement(item.magicItemSlug as string, !item.attuned, true)}
                          disabled={!item.attuned && slotsLeft <= 0}
                          className={`${actionClass} disabled:opacity-40 ${item.attuned ? 'bg-accent-red text-white hover:bg-accent-red-light' : 'bg-accent-yellow text-cyan-950'}`}
                          title={item.attuned ? 'End attunement' : slotsLeft <= 0 ? 'No attunement slots left' : 'Attune'}
                        >
                          {item.attuned ? 'End' : 'Attune'}
                        </button>
                      )}
                      {custom?.requiresAttunement && (
                        <button
                          type="button"
                          onClick={() => changeCustomAttunement(item.equipmentSlug, !item.attuned)}
                          disabled={!item.attuned && slotsLeft <= 0}
                          className={`${actionClass} disabled:opacity-40 ${item.attuned ? 'bg-accent-red text-white hover:bg-accent-red-light' : 'bg-accent-yellow text-cyan-950'}`}
                          title={item.attuned ? 'End attunement' : slotsLeft <= 0 ? 'No attunement slots left' : 'Attune'}
                        >
                          {item.attuned ? 'End' : 'Attune'}
                        </button>
                      )}
                    </div>
                  </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <button
          type="button"
          aria-label="Resize inventory"
          title="Drag to resize inventory"
          onPointerDown={startResize}
          className={`mt-2 flex h-4 w-full cursor-ns-resize touch-none items-center justify-center rounded ${hoverBgClass}`}
        >
          <span className={`h-1 w-16 rounded-full ${isPaperSheet ? 'bg-[#1e140a]/40' : 'bg-theme-quaternary'}`} />
        </button>
      </div>

      <EquipmentModal
        key={`${selectedEquipment?.slug ?? 'none'}-${openWeaponSettings}`}
        equipment={selectedEquipment}
        isOpen={selectedEquipment !== null}
        startEditing={openWeaponSettings}
        weaponCustom={selectedEquipment ? weaponCustomization(character, selectedEquipment.slug) : undefined}
        onSaveWeaponCustom={
          selectedEquipment?.equipment_category === 'Weapon' &&
          character.inventory?.some(item => item.equipmentSlug === selectedEquipment.slug && !item.magicItemSlug)
            ? custom => onUpdateCharacter(withWeaponCustomization(character, selectedEquipment.slug, custom))
            : undefined
        }
        weaponSummary={selectedEquipment?.equipment_category === 'Weapon' ? {
          name: weaponDisplayName(character, selectedEquipment),
          toHit: formatModifier(weaponAttackBonus(character, selectedEquipment)),
          damage: weaponDamageText(character, selectedEquipment),
        } : undefined}
        attuned={Boolean(selectedEquipment && character.inventory?.some(item =>
          item.equipmentSlug === selectedEquipment.slug && !item.magicItemSlug && item.attuned))}
        armorCustom={selectedEquipment ? armorCustomization(character, selectedEquipment.slug) : undefined}
        onSaveArmorCustom={
          selectedEquipment?.equipment_category === 'Armor' &&
          character.inventory?.some(item => item.equipmentSlug === selectedEquipment.slug && !item.magicItemSlug)
            ? custom => saveInventory(withArmorCustomization(character, selectedEquipment.slug, custom))
            : undefined
        }
        armorSummary={selectedEquipment?.equipment_category === 'Armor' ? {
          name: armorDisplayName(character, selectedEquipment),
          ac: armorAcText(character, selectedEquipment),
        } : undefined}
        canAttune={attunementSlotCount(character) > attunedItemCount(character)}
        onToggleAttunement={
          selectedEquipment && (
            selectedEquipment.equipment_category === 'Armor'
              ? armorCustomization(character, selectedEquipment.slug)?.requiresAttunement
              : weaponCustomization(character, selectedEquipment.slug)?.requiresAttunement
          )
            ? attuned => changeGearAttunement(selectedEquipment.slug, attuned)
            : undefined
        }
        onClose={() => {
          setSelectedEquipment(null);
          setOpenWeaponSettings(false);
          setEquipError('');
        }}
        onEquip={selectedEquipment && selectedEquipment.equipable ? handleEquipFromModal : undefined}
        onUnequip={
          selectedEquipment &&
          selectedEquipment.equipable &&
          (character.equippedArmor === selectedEquipment.slug || character.equippedWeapons?.includes(selectedEquipment.slug))
            ? handleUnequipFromModal
            : undefined
        }
        canEquip={selectedEquipment ? canEquipItem(character, selectedEquipment).canEquip : true}
        equipError={equipError}
        quantity={selectedEquipment
          ? character.inventory?.find(item => item.equipmentSlug === selectedEquipment.slug && !item.magicItemSlug)?.quantity
          : undefined}
        edition={character.edition}
        packContents={selectedEquipment?.contents?.length
          ? (character.inventory?.find(item => item.equipmentSlug === selectedEquipment.slug && !item.magicItemSlug)?.contents
            ?? selectedEquipment.contents)
          : undefined}
        onChangePackContents={selectedEquipment?.contents?.length ? contents => {
          const row = character.inventory?.find(item => item.equipmentSlug === selectedEquipment.slug && !item.magicItemSlug);
          if (!row) return;
          saveInventory({
            ...character,
            inventory: (character.inventory || []).map(item =>
              item === row ? { ...item, contents } : item,
            ),
          });
        } : undefined}
        onAddOne={selectedEquipment ? () => onAddItem(character.id, selectedEquipment.slug, 1) : undefined}
        onRemoveOne={selectedEquipment ? () => {
          const row = character.inventory?.find(item => item.equipmentSlug === selectedEquipment.slug && !item.magicItemSlug);
          onRemoveItem(character.id, selectedEquipment.slug, 1);
          if (!row || row.quantity <= 1) {
            setSelectedEquipment(null);
            setOpenWeaponSettings(false);
          }
        } : undefined}
      />

      <EquipmentManagerModal
        isOpen={equipmentManagerOpen}
        onClose={() => setEquipmentManagerOpen(false)}
        character={character}
        onAddItems={(items) => {
          void (async () => {
            for (const item of items) {
              await onAddItem(character.id, item.equipmentSlug, item.quantity, item.customItem);
            }
          })();
          setEquipmentManagerOpen(false);
        }}
      />

      <MagicItemPickerModal
        isOpen={magicPickerOpen}
        character={character}
        onClose={() => setMagicPickerOpen(false)}
        onAdd={item => saveInventory(addMagicItem(character, item.slug))}
      />

      {customTarget && (customTarget === 'new' || customRow) && (
        <CustomItemModal
          key={customTarget}
          item={customRow?.customItem}
          quantity={customRow?.quantity}
          attuned={Boolean(customRow?.attuned)}
          canAttune={attunementSlotCount(character) > attunedItemCount(character)}
          error={customError}
          onClose={closeCustom}
          onSave={(next, quantity) => {
            if (customRow) {
              const updated = updateCustomItem(character, customRow.equipmentSlug, next);
              saveCustom(setCustomItemQuantity(updated, customRow.equipmentSlug, quantity), customRow.equipmentSlug);
            } else {
              saveCustom(addCustomItem(character, next, quantity));
            }
            closeCustom();
          }}
          onDelete={customRow ? () => {
            saveCustom(setCustomItemQuantity(character, customRow.equipmentSlug, 0), customRow.equipmentSlug);
            closeCustom();
          } : undefined}
          onToggleAttunement={customRow ? attuned => changeCustomAttunement(customRow.equipmentSlug, attuned) : undefined}
        />
      )}

      <MagicItemDetailModal
        slug={magicDetailSlug}
        attuned={character.inventory?.some(item => item.magicItemSlug === magicDetailSlug && item.attuned)}
        canAttune={attunementSlotCount(character) > attunedItemCount(character)}
        onClose={() => setMagicDetailSlug(null)}
        onAttune={magicDetailSlug ? () => changeAttunement(magicDetailSlug, true, true) : undefined}
        onEndAttunement={magicDetailSlug ? () => changeAttunement(magicDetailSlug, false, true) : undefined}
        quantity={magicDetailSlug
          ? character.inventory?.find(item => item.magicItemSlug === magicDetailSlug)?.quantity
          : undefined}
        onAddOne={magicDetailSlug ? () => saveInventory(addMagicItem(character, magicDetailSlug)) : undefined}
        onRemoveOne={magicDetailSlug ? () => {
          const row = character.inventory?.find(item => item.magicItemSlug === magicDetailSlug);
          saveInventory(removeMagicItem(character, magicDetailSlug, 1));
          if (!row || row.quantity <= 1) setMagicDetailSlug(null);
        } : undefined}
      />
    </div>
  );
};
