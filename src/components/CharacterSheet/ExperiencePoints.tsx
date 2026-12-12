import React, { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { Character } from '../../types/dnd';

interface ExperiencePointsProps {
  character: Character;
  onUpdateCharacter: (character: Character) => void | Promise<void>;
  onLevelUp: (characterId: string) => void;
}

/** XP required to be each level, index 0 is level 1. */
const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
  85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];

export const ExperiencePoints: React.FC<ExperiencePointsProps> = ({
  character,
  onUpdateCharacter,
  onLevelUp,
}) => {
  const [xpInput, setXpInput] = useState('');
  const atMax = character.level >= 20;
  const currentLevelXP = XP_THRESHOLDS[character.level - 1] ?? 0;
  const nextLevelXP = atMax ? currentLevelXP : (XP_THRESHOLDS[character.level] ?? currentLevelXP);
  const currentXP = character.experiencePoints || 0;
  const xpToNext = Math.max(0, nextLevelXP - currentXP);
  const span = nextLevelXP - currentLevelXP;
  const progressPercent = atMax || span <= 0
    ? 100
    : Math.min(100, Math.max(0, ((currentXP - currentLevelXP) / span) * 100));
  const canLevel = !atMax && currentXP >= nextLevelXP;

  const addXP = () => {
    const xpToAdd = parseInt(xpInput, 10);
    if (!Number.isFinite(xpToAdd) || xpToAdd <= 0) return;

    onUpdateCharacter({
      ...character,
      experiencePoints: currentXP + xpToAdd,
    });
    setXpInput('');
  };

  return (
    <div className="space-y-3">
      <div className="text-center">
        <div className="text-3xl font-bold text-theme-primary mb-1">
          {currentXP.toLocaleString()}
        </div>
        <div className="text-sm text-theme-muted">Total XP</div>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-theme-muted">Level {character.level}</span>
          <span className="text-theme-muted">{atMax ? 'Maximum' : `Level ${character.level + 1}`}</span>
        </div>
        <div className="w-full bg-theme-tertiary rounded-full h-3">
          <div
            className="bg-gradient-to-r from-yellow-500 to-yellow-400 h-3 rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="text-center text-sm text-theme-muted">
          {atMax ? 'Maximum level' : `${xpToNext.toLocaleString()} XP to next level`}
        </div>
      </div>

      <form
        className="flex gap-2"
        onSubmit={event => {
          event.preventDefault();
          addXP();
        }}
      >
        <input
          type="number"
          value={xpInput}
          onChange={event => setXpInput(event.target.value)}
          placeholder="Enter XP to add"
          aria-label="Experience to add"
          className="flex-1 px-3 py-2 input-handwritten focus:border-yellow-500"
        />
        <button
          type="submit"
          className="px-4 py-2 bg-accent-yellow-dark hover:bg-accent-yellow rounded text-sm font-medium transition-colors flex items-center gap-1"
        >
          <TrendingUp className="w-4 h-4" />
          Add XP
        </button>
      </form>

      {canLevel && (
        <button
          type="button"
          onClick={() => onLevelUp(character.id)}
          className="w-full py-2 bg-accent-yellow-dark hover:bg-accent-yellow rounded-lg text-sm font-medium transition-colors"
        >
          Level up to {character.level + 1}
        </button>
      )}

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="bg-theme-tertiary/50 p-2 rounded text-center">
          <div className="text-accent-yellow-light font-semibold">This Level</div>
          <div className="text-theme-tertiary">{currentLevelXP.toLocaleString()} XP</div>
        </div>
        <div className="bg-theme-tertiary/50 p-2 rounded text-center">
          <div className="text-accent-yellow-light font-semibold">Next Level</div>
          <div className="text-theme-tertiary">{atMax ? '—' : `${nextLevelXP.toLocaleString()} XP`}</div>
        </div>
      </div>
    </div>
  );
};
