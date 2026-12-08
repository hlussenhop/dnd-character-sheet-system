/**
 * Level-Up Wizard - Weapon Mastery Step
 *
 * Choose the weapons whose mastery properties this character can use.
 */

import React, { useState } from 'react';
import { Character, LevelUpChoices } from '../../../types/dnd';
import { LevelUpData } from '../../../data/classProgression';
import { loadEquipment } from '../../../services/dataService';
import masteryProperties from '../../../data/srd/2024/5e-SRD-Weapon-Mastery-Properties.json';

interface StepWeaponMasteryProps {
  character: Character;
  levelUpData: LevelUpData;
  choices: LevelUpChoices;
  updateChoices: (choices: Partial<LevelUpChoices>) => void;
  onNext: () => void;
  onPrev: () => void;
}

const masteryText = new Map(masteryProperties.map(property => [property.index, property.description]));

const isProficient = (weaponName: string, category: string | undefined, proficiencies: string[]): boolean => {
  const names = proficiencies.map(name => name.toLowerCase());
  if (category === 'Simple' && names.some(name => name.includes('simple'))) return true;
  if (category === 'Martial' && names.some(name => name.includes('martial'))) return true;
  const weapon = weaponName.toLowerCase();
  return names.some(name => name === weapon || name.includes(weapon));
};

export const StepWeaponMastery: React.FC<StepWeaponMasteryProps> = ({
  character,
  levelUpData,
  choices: _choices,
  updateChoices,
  onNext,
  onPrev,
}) => {
  const count = levelUpData.choices.find(choice => choice.type === 'weapon-mastery')?.count ?? 1;
  const already = new Set(character.weaponMastery ?? []);
  const proficiencies = character.proficiencies?.weapons ?? [];
  const weapons = loadEquipment().filter(item => {
    if (String(item.year) !== character.edition) return false;
    if (item.equipment_category !== 'Weapon') return false;
    if (item.weapon_category !== 'Simple' && item.weapon_category !== 'Martial') return false;
    if (already.has(item.slug)) return false;
    return isProficient(item.name, item.weapon_category, proficiencies);
  });
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (slug: string) => {
    setSelected(current => (
      current.includes(slug)
        ? current.filter(item => item !== slug)
        : current.length < count ? [...current, slug] : current
    ));
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-2xl font-bold text-accent-red mb-2">Weapon Mastery</h3>
        <p className="text-theme-secondary">
          Choose {count} weapon{count === 1 ? '' : 's'} you are proficient with. You can change one mastered weapon after a long rest.
        </p>
      </div>

      <div className="bg-theme-primary rounded-lg p-4">
        <p className="text-theme-primary">
          Selected: <span className="text-accent-red font-bold">{selected.length}</span> / {count}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-96 overflow-y-auto">
        {weapons.map(weapon => {
          const picked = selected.includes(weapon.slug);
          const mastery = weapon.mastery?.name;
          const detail = weapon.mastery ? masteryText.get(weapon.mastery.index) : undefined;
          return (
            <button
              key={weapon.slug}
              type="button"
              onClick={() => toggle(weapon.slug)}
              title={detail}
              className={`text-left px-3 py-2 rounded-lg border ${
                picked
                  ? 'border-accent-red bg-theme-tertiary text-theme-primary'
                  : 'border-theme-primary bg-theme-primary text-theme-primary hover:border-accent-red'
              }`}
            >
              <span className="font-semibold">{weapon.name}</span>
              {mastery && <span className="block text-sm text-theme-secondary">{mastery}</span>}
            </button>
          );
        })}
      </div>

      <div className="flex justify-between pt-4">
        <button
          type="button"
          onClick={onPrev}
          className="px-6 py-3 bg-theme-quaternary text-theme-primary font-semibold rounded-lg"
        >
          Back
        </button>
        <button
          type="button"
          onClick={() => {
            updateChoices({ weaponMasteriesChosen: selected });
            onNext();
          }}
          disabled={selected.length !== count}
          className="px-6 py-3 bg-accent-red text-white font-semibold rounded-lg hover:bg-opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
