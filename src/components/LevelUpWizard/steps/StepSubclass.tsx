/**
 * Level-Up Wizard - Subclass Step
 *
 * Choose a subclass (usually at level 3)
 */

import React, { useState } from 'react';
import { Character, LevelUpChoices } from '../../../types/dnd';
import { LevelUpData } from '../../../data/classProgression';
import { loadSubclasses } from '../../../services/dataService';
import { ARTISAN_TOOL_NAMES, subclassToolsAlreadyKnown } from '../../../utils/artificer';

interface StepSubclassProps {
  character: Character;
  levelUpData: LevelUpData;
  choices: LevelUpChoices;
  updateChoices: (choices: Partial<LevelUpChoices>) => void;
  onNext: () => void;
  onPrev: () => void;
}

export const StepSubclass: React.FC<StepSubclassProps> = ({
  character,
  levelUpData: _levelUpData,
  choices,
  updateChoices,
  onNext,
  onPrev
}) => {
  const [selectedSubclass, setSelectedSubclass] = useState<string>('');
  const [replacements, setReplacements] = useState<string[]>([]);
  const owned = character.proficiencies?.tools ?? [];
  const alreadyKnown = (character.classSlug ?? character.class).toLowerCase() === 'artificer'
    ? subclassToolsAlreadyKnown(selectedSubclass, owned, character.edition)
    : [];
  const replacementsReady = replacements.filter(Boolean).length >= alreadyKnown.length;

  // Load subclasses for this character's class
  const allSubclasses = loadSubclasses().filter(
    s => !s.edition || s.edition === character.edition
  );
  const classSubclasses = allSubclasses.filter(
    s => s.class.toLowerCase() === character.class.toLowerCase()
  );

  const handleNext = () => {
    const picked = replacements.filter(Boolean);
    const tools = picked.length > 0
      ? [...new Set([...(choices.artisanTools ?? []), ...picked])]
      : choices.artisanTools;
    updateChoices({ subclassChosen: selectedSubclass, artisanTools: tools });
    onNext();
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-2xl font-bold text-accent-red mb-2">
          Choose Your Subclass
        </h3>
        <p className="text-theme-secondary">
          Select a {character.class} subclass to gain specialized abilities.
        </p>
      </div>

      <div className="max-h-96 overflow-y-auto space-y-3">
        {classSubclasses.map((subclass) => (
          <button
            key={subclass.slug}
            onClick={() => setSelectedSubclass(subclass.slug)}
            className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
              selectedSubclass === subclass.slug
                ? 'border-accent-red bg-theme-tertiary'
                : 'border-theme-primary bg-theme-primary hover:border-accent-red'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h4 className="font-semibold text-accent-red mb-1">{subclass.name}</h4>
                <p className="text-sm text-theme-secondary">{subclass.description || subclass.detailedDescription || subclass.desc.join(' ')}</p>
              </div>
              <div className={`flex-shrink-0 ml-4 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                selectedSubclass === subclass.slug ? 'border-accent-red bg-accent-red' : 'border-theme-primary'
              }`}>
                {selectedSubclass === subclass.slug && (
                  <svg className="w-3 h-3 text-theme-primary" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                )}
              </div>
            </div>
          </button>
        ))}
      </div>

      {alreadyKnown.map((tool, index) => (
        <label key={tool} className="block">
          <span className="text-sm font-semibold text-theme-primary">
            You already have {tool}. Choose a different artisan's tool.
          </span>
          <select
            value={replacements[index] ?? ''}
            onChange={event => {
              const next = [...replacements];
              next[index] = event.target.value;
              setReplacements(next);
            }}
            className="mt-1 w-full rounded-lg border border-theme-primary bg-theme-primary px-3 py-2 text-theme-primary"
          >
            <option value="">Choose a tool</option>
            {ARTISAN_TOOL_NAMES.filter(name => !owned.some(item => item.toLowerCase() === name.toLowerCase()) && !replacements.some((picked, pickedIndex) => pickedIndex !== index && picked === name)).map(name => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
      ))}

      {/* Navigation */}
      <div className="flex justify-between pt-4">
        <button
          onClick={onPrev}
          className="px-6 py-3 bg-theme-primary text-theme-primary font-semibold rounded-lg hover:bg-opacity-80 transition-colors border border-theme-primary"
        >
          Back
        </button>
        <button
          onClick={handleNext}
          disabled={!selectedSubclass || !replacementsReady}
          className="px-6 py-3 bg-accent-red text-white font-semibold rounded-lg hover:bg-opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
