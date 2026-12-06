import React from 'react';
import { Shield, Sword, Package } from 'lucide-react';
import { Character } from '../../types/dnd';
import { equipmentForSlug } from '../../utils/customItems';
import { asList } from '../../utils/normalizeCharacter';
import { formatModifier } from '../../utils/formatters';
import { weaponAttackBonus, weaponDamageText, weaponDisplayName } from '../../utils/weaponAttack';
import { armorAcText, armorDisplayName, armorPieceAcBonus } from '../../utils/armorCustom';

interface ActiveEquipmentPanelProps {
  character: Character;
  onUnequipItem?: (itemSlug: string) => void;
}

export const ActiveEquipmentPanel: React.FC<ActiveEquipmentPanelProps> = ({
  character,
  onUnequipItem,
}) => {
  // Get equipped armor details
  const equippedArmor = character.equippedArmor
    ? equipmentForSlug(character, character.equippedArmor)
    : null;

  // Get equipped weapons (excluding shields)
  const equippedWeapons = character.equippedWeapons?.filter(slug => {
    const item = equipmentForSlug(character, slug);
    return item && item.equipment_category !== 'Armor'; // Exclude shields
  }) || [];

  // Get equipped shield
  const equippedShield = character.equippedWeapons?.find(slug => {
    const item = equipmentForSlug(character, slug);
    return item?.equipment_category === 'Armor' && item.armor_category === 'Shield';
  });
  const shieldItem = equippedShield ? equipmentForSlug(character, equippedShield) : undefined;

  // Calculate AC breakdown
  const getACBreakdown = () => {
    const breakdown = [];
    breakdown.push(`Base: 10 + ${character.abilities.DEX.modifier >= 0 ? '+' : ''}${character.abilities.DEX.modifier} DEX`);

    if (equippedArmor && equippedArmor.armor_class) {
      const name = armorDisplayName(character, equippedArmor);
      const base = equippedArmor.armor_class.base + armorPieceAcBonus(character, equippedArmor.slug);
      if (equippedArmor.armor_category === 'Light') {
        breakdown.push(`${name}: ${base} + full DEX bonus`);
      } else if (equippedArmor.armor_category === 'Medium') {
        const dexBonus = Math.min(character.abilities.DEX.modifier, equippedArmor.armor_class.max_bonus || 2);
        breakdown.push(`${name}: ${base} + ${dexBonus} DEX (max ${equippedArmor.armor_class.max_bonus || 2})`);
      } else if (equippedArmor.armor_category === 'Heavy') {
        breakdown.push(`${name}: ${base} (no DEX bonus)`);
      }
    }

    if (equippedShield) {
      const shield = equipmentForSlug(character, equippedShield);
      if (shield) {
        breakdown.push(`${armorDisplayName(character, shield)}: ${armorAcText(character, shield)} AC`);
      }
    }

    return breakdown;
  };

  return (
    <div className="space-y-4">
      {/* Equipped Armor Section */}
      <div>
        <div className="flex items-center gap-2 text-emerald-300 mb-2">
          <Shield className="w-4 h-4" />
          <span className="text-sm font-semibold">Armor</span>
        </div>
        {equippedArmor ? (
          <div className="bg-theme-tertiary/50 p-3 rounded-lg">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="font-semibold text-theme-primary">{armorDisplayName(character, equippedArmor)}</div>
                <div className="text-sm text-theme-tertiary">
                  AC: {getACBreakdown().slice(1).join(' + ')}
                </div>
                {equippedArmor.weight && (
                  <div className="text-xs text-theme-muted">
                    Weight: {equippedArmor.weight} lbs
                  </div>
                )}
              </div>
              {onUnequipItem && (
                <button
                  onClick={() => onUnequipItem(equippedArmor.slug)}
                  className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white text-xs rounded ml-2 flex-shrink-0"
                  title="Unequip armor"
                >
                  Unequip
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="text-sm text-theme-muted italic">No armor equipped</div>
        )}
      </div>

      {/* Equipped Weapons Section */}
      <div>
        <div className="flex items-center gap-2 text-emerald-300 mb-2">
          <Sword className="w-4 h-4" />
          <span className="text-sm font-semibold">Weapons</span>
        </div>
        {equippedWeapons.length > 0 ? (
          <div className="space-y-2">
            {equippedWeapons.map((weaponSlug, index) => {
              const weapon = equipmentForSlug(character, weaponSlug);
              if (!weapon) return null;

              return (
                <div key={index} className="bg-theme-tertiary/50 p-3 rounded-lg">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="font-semibold text-theme-primary">{weaponDisplayName(character, weapon)}</div>
                      <div className="text-sm text-theme-tertiary">
                        {formatModifier(weaponAttackBonus(character, weapon))} to hit • {weapon.weapon_range || 'Melee'} • {weaponDamageText(character, weapon)}
                      </div>
                      {weapon.weight && (
                        <div className="text-xs text-theme-muted">
                          Weight: {weapon.weight} lbs
                        </div>
                      )}
                      {asList<string>(character.weaponMastery).includes(weapon.slug) && (
                        <div className="text-xs text-amber-400 mt-1">
                          Mastered
                        </div>
                      )}
                    </div>
                    {onUnequipItem && (
                      <button
                        onClick={() => onUnequipItem(weapon.slug)}
                        className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white text-xs rounded ml-2 flex-shrink-0"
                        title="Unequip weapon"
                      >
                        Unequip
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-sm text-theme-muted italic">No weapons equipped</div>
        )}
      </div>

      {/* Equipped Shield Section */}
      {equippedShield && (
        <div>
          <div className="flex items-center gap-2 text-emerald-300 mb-2">
            <Shield className="w-4 h-4" />
            <span className="text-sm font-semibold">Shield</span>
          </div>
          <div className="bg-theme-tertiary/50 p-3 rounded-lg">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="font-semibold text-theme-primary">
                  {shieldItem ? armorDisplayName(character, shieldItem) : 'Unknown Shield'}
                </div>
                <div className="text-sm text-theme-tertiary">
                  AC: {shieldItem ? armorAcText(character, shieldItem) : '+2'}
                </div>
                {shieldItem?.weight ? (
                  <div className="text-xs text-theme-muted">
                    Weight: {shieldItem.weight} lbs
                  </div>
                ) : null}
              </div>
              {onUnequipItem && (
                <button
                  onClick={() => onUnequipItem(equippedShield)}
                  className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white text-xs rounded ml-2 flex-shrink-0"
                  title="Unequip shield"
                >
                  Unequip
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Active Items Section */}
      <div>
        <div className="flex items-center gap-2 text-emerald-300 mb-2">
          <Package className="w-4 h-4" />
          <span className="text-sm font-semibold">Active Items</span>
        </div>
        {character.inventory?.some(item => item.equipped) ? (
          <div className="space-y-2">
            {character.inventory
              .filter(item => item.equipped)
              .map((item, index) => {
                const itemData = equipmentForSlug(character, item.equipmentSlug);
                return (
                  <div key={index} className="bg-theme-tertiary/50 p-2 rounded-lg">
                    <div className="font-semibold text-theme-primary text-sm">{itemData?.name || item.equipmentSlug}</div>
                    <div className="text-xs text-theme-muted">Equipped</div>
                  </div>
                );
              })}
          </div>
        ) : (
          <div className="text-sm text-theme-muted italic">No active items</div>
        )}
      </div>
    </div>
  );
};