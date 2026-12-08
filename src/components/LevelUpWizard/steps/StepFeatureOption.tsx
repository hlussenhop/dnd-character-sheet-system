/**
 * Level-up choice for a subclass feature that grants one option.
 */

import React from 'react';
import { Character, LevelUpChoices } from '../../../types/dnd';
import { LevelUpData } from '../../../data/classProgression';
import { SubclassFeatureMenu } from '../../../utils/subclassCatalog';

interface StepFeatureOptionProps {
  character: Character;
  levelUpData: LevelUpData;
  choices: LevelUpChoices;
  updateChoices: (choices: Partial<LevelUpChoices>) => void;
  onNext: () => void;
  onPrev: () => void;
  menu?: SubclassFeatureMenu;
}

export const StepFeatureOption: React.FC<StepFeatureOptionProps> = ({
  choices,
  updateChoices,
  onNext,
  onPrev,
  menu,
}) => {
  const selected = menu ? choices.subclassFeatureChoices?.[menu.key] : undefined;
  const ready = !!menu && menu.options.some(option => option.id === selected);

  const choose = (optionId: string) => {
    if (!menu) return;
    updateChoices({
      subclassFeatureChoices: { ...(choices.subclassFeatureChoices ?? {}), [menu.key]: optionId },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-2xl font-bold text-accent-red mb-2">
          {menu?.name ?? 'Feature option'}
        </h3>
        <p className="text-theme-secondary">Choose one.</p>
      </div>

      <div className="max-h-96 overflow-y-auto space-y-3">
        {menu?.options.map(option => (
          <button
            key={option.id}
            type="button"
            onClick={() => choose(option.id)}
            className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
              selected === option.id
                ? 'border-accent-red bg-theme-tertiary'
                : 'border-theme-primary bg-theme-primary hover:border-accent-red'
            }`}
          >
            <h4 className="font-semibold text-accent-red mb-1">{option.label}</h4>
            <p className="text-sm text-theme-secondary">{option.description}</p>
          </button>
        ))}
      </div>

      <div className="flex justify-between pt-4">
        <button
          onClick={onPrev}
          className="px-6 py-3 bg-theme-primary text-theme-primary font-semibold rounded-lg hover:bg-opacity-80 transition-colors border border-theme-primary"
        >
          Back
        </button>
        <button
          onClick={onNext}
          disabled={!ready}
          className="px-6 py-3 bg-accent-red text-white font-semibold rounded-lg hover:bg-opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
