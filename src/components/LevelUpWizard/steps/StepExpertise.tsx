import React, { useState } from 'react';
import { Character, LevelUpChoices, SkillName } from '../../../types/dnd';
import { LevelUpData } from '../../../data/classProgression';

interface StepExpertiseProps {
  character: Character;
  levelUpData: LevelUpData;
  choices: LevelUpChoices;
  updateChoices: (choices: Partial<LevelUpChoices>) => void;
  onNext: () => void;
  onPrev: () => void;
}

const skillLabel = (skill: string) => skill.replace(/([A-Z])/g, ' $1').trim();

export const StepExpertise: React.FC<StepExpertiseProps> = ({
  character,
  levelUpData,
  choices: _choices,
  updateChoices,
  onNext,
  onPrev,
}) => {
  const count = levelUpData.choices.find(choice => choice.type === 'skill-expertise')?.count ?? 2;
  const isWizard = (character.classSlug || character.class).toLowerCase() === 'wizard';
  const scholarSkills = new Set<SkillName>(['Arcana', 'History', 'Investigation', 'Medicine', 'Nature', 'Religion']);
  const available = (Object.keys(character.skills) as SkillName[]).filter(skill => {
    const entry = character.skills[skill];
    if (isWizard && !scholarSkills.has(skill)) return false;
    return entry.proficient && !entry.expertise && !character.expertiseSkills?.includes(skill);
  });
  const [selected, setSelected] = useState<SkillName[]>([]);

  const toggle = (skill: SkillName) => {
    setSelected(current => (
      current.includes(skill)
        ? current.filter(item => item !== skill)
        : current.length < count ? [...current, skill] : current
    ));
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-2xl font-bold text-accent-red mb-2">Expertise</h3>
        <p className="text-theme-secondary">
          Choose {count} skill proficiencies. Your proficiency bonus is doubled for those checks.
        </p>
      </div>

      <div className="bg-theme-primary rounded-lg p-4">
        <p className="text-theme-primary">
          Selected: <span className="text-accent-red font-bold">{selected.length}</span> / {count}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {available.map(skill => {
          const picked = selected.includes(skill);
          return (
            <button
              key={skill}
              type="button"
              onClick={() => toggle(skill)}
              className={`text-left px-3 py-2 rounded-lg border ${
                picked
                  ? 'border-accent-red bg-theme-tertiary text-theme-primary'
                  : 'border-theme-primary bg-theme-primary text-theme-primary hover:border-accent-red'
              }`}
            >
              {skillLabel(skill)}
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
            updateChoices({ expertiseChosen: selected });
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
