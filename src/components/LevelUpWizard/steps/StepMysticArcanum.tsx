/**
 * Level-Up Wizard - Mystic Arcanum Step
 *
 * Warlock: one spell of the level granted at 11, 13, 15, or 17.
 */

import React, { useState } from 'react';
import { Character, LevelUpChoices } from '../../../types/dnd';
import { LevelUpData } from '../../../data/classProgression';
import { getSpellsForClass } from '../../../services/dataService';

interface StepMysticArcanumProps {
  character: Character;
  levelUpData: LevelUpData;
  choices: LevelUpChoices;
  updateChoices: (choices: Partial<LevelUpChoices>) => void;
  onNext: () => void;
  onPrev: () => void;
}

const spellLevelFrom = (description: string): number => {
  const match = description.match(/(\d+)(?:st|nd|rd|th)-level/);
  return match ? Number(match[1]) : 6;
};

export const StepMysticArcanum: React.FC<StepMysticArcanumProps> = ({
  character,
  levelUpData,
  choices: _choices,
  updateChoices,
  onNext,
  onPrev,
}) => {
  const choice = levelUpData.choices.find(item => item.type === 'mystic-arcanum');
  const spellLevel = spellLevelFrom(choice?.description ?? '');
  const spells = getSpellsForClass('warlock', character.edition).filter(spell => spell.level === spellLevel);
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-2xl font-bold text-accent-red mb-2">Mystic Arcanum</h3>
        <p className="text-theme-secondary">
          {choice?.description ?? `Choose 1 ${spellLevel}th-level warlock spell`}.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-96 overflow-y-auto">
        {spells.length === 0 && (
          <p className="text-sm text-theme-secondary">No warlock spells of this level are available.</p>
        )}
        {spells.map(spell => {
          const picked = selected === spell.slug;
          return (
            <button
              key={spell.slug}
              type="button"
              onClick={() => setSelected(spell.slug)}
              className={`text-left px-3 py-2 rounded-lg border ${
                picked
                  ? 'border-accent-red bg-theme-tertiary text-theme-primary'
                  : 'border-theme-primary bg-theme-primary text-theme-primary hover:border-accent-red'
              }`}
            >
              {spell.name}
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
            if (!selected) return;
            updateChoices({ mysticArcanumChosen: { level: spellLevel, slug: selected } });
            onNext();
          }}
          disabled={!selected}
          className="px-6 py-3 bg-accent-red text-white font-semibold rounded-lg hover:bg-opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
