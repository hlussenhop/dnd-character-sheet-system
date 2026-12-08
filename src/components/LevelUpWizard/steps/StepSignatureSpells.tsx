/**
 * Level-Up Wizard - Signature Spells Step
 *
 * Wizard 20: two 3rd-level spells from the spellbook.
 */

import React, { useState } from 'react';
import { Character, LevelUpChoices } from '../../../types/dnd';
import { LevelUpData } from '../../../data/classProgression';
import { SPELL_DATABASE } from '../../../services/dataService';

interface StepSignatureSpellsProps {
  character: Character;
  levelUpData: LevelUpData;
  choices: LevelUpChoices;
  updateChoices: (choices: Partial<LevelUpChoices>) => void;
  onNext: () => void;
  onPrev: () => void;
}

const spellName = (slug: string) => SPELL_DATABASE.find(spell => spell.slug === slug)?.name ?? slug;

export const StepSignatureSpells: React.FC<StepSignatureSpellsProps> = ({
  character,
  levelUpData,
  choices: _choices,
  updateChoices,
  onNext,
  onPrev,
}) => {
  const count = levelUpData.choices.find(choice => choice.type === 'signature-spells')?.count ?? 2;
  const spells = (character.spellcasting?.spellbook ?? []).filter(slug =>
    SPELL_DATABASE.find(spell => spell.slug === slug)?.level === 3
  );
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
        <h3 className="text-2xl font-bold text-accent-red mb-2">Signature Spells</h3>
        <p className="text-theme-secondary">
          Choose {count} level 3 spells from your spellbook.
        </p>
      </div>

      <div className="bg-theme-primary rounded-lg p-4">
        <p className="text-theme-primary">
          Selected: <span className="text-accent-red font-bold">{selected.length}</span> / {count}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-96 overflow-y-auto">
        {spells.length === 0 && (
          <p className="text-sm text-theme-secondary">No 3rd-level spells are in your spellbook.</p>
        )}
        {spells.map(slug => {
          const picked = selected.includes(slug);
          return (
            <button
              key={slug}
              type="button"
              onClick={() => toggle(slug)}
              className={`text-left px-3 py-2 rounded-lg border ${
                picked
                  ? 'border-accent-red bg-theme-tertiary text-theme-primary'
                  : 'border-theme-primary bg-theme-primary text-theme-primary hover:border-accent-red'
              }`}
            >
              {spellName(slug)}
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
            updateChoices({ signatureSpellsChosen: selected });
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
