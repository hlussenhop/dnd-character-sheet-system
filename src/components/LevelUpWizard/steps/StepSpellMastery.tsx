/**
 * Level-Up Wizard - Spell Mastery Step
 *
 * Wizard 18: one 1st-level spell and one 2nd-level spell from the spellbook.
 */

import React, { useState } from 'react';
import { Character, LevelUpChoices } from '../../../types/dnd';
import { LevelUpData } from '../../../data/classProgression';
import { SPELL_DATABASE } from '../../../services/dataService';

interface StepSpellMasteryProps {
  character: Character;
  levelUpData: LevelUpData;
  choices: LevelUpChoices;
  updateChoices: (choices: Partial<LevelUpChoices>) => void;
  onNext: () => void;
  onPrev: () => void;
}

const spellName = (slug: string) => SPELL_DATABASE.find(spell => spell.slug === slug)?.name ?? slug;

const bookSpells = (character: Character, level: number): string[] => {
  const book = character.spellcasting?.spellbook ?? [];
  return book.filter(slug => SPELL_DATABASE.find(spell => spell.slug === slug)?.level === level);
};

export const StepSpellMastery: React.FC<StepSpellMasteryProps> = ({
  character,
  levelUpData: _levelUpData,
  choices: _choices,
  updateChoices,
  onNext,
  onPrev,
}) => {
  const firstLevel = bookSpells(character, 1);
  const secondLevel = bookSpells(character, 2);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');

  const column = (title: string, spells: string[], picked: string, choose: (slug: string) => void) => (
    <div className="space-y-2">
      <h4 className="font-semibold text-theme-primary">{title}</h4>
      {spells.length === 0 && (
        <p className="text-sm text-theme-secondary">No spells of this level are in your spellbook.</p>
      )}
      {spells.map(slug => (
        <button
          key={slug}
          type="button"
          onClick={() => choose(picked === slug ? '' : slug)}
          className={`w-full text-left px-3 py-2 rounded-lg border ${
            picked === slug
              ? 'border-accent-red bg-theme-tertiary text-theme-primary'
              : 'border-theme-primary bg-theme-primary text-theme-primary hover:border-accent-red'
          }`}
        >
          {spellName(slug)}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-2xl font-bold text-accent-red mb-2">Spell Mastery</h3>
        <p className="text-theme-secondary">
          Choose 1 level 1 and 1 level 2 spell from your spellbook.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
        {column('Level 1', firstLevel, first, setFirst)}
        {column('Level 2', secondLevel, second, setSecond)}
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
            updateChoices({ spellMasteryChosen: { first, second } });
            onNext();
          }}
          disabled={!first || !second}
          className="px-6 py-3 bg-accent-red text-white font-semibold rounded-lg hover:bg-opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
