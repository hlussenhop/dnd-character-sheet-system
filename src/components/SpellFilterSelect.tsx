import React from 'react';
import type { AppSpell } from '../services/dataService';

const levelTitle = (level: number): string => {
  if (level === 0) return 'Cantrips';
  const suffix = level === 1 ? 'st' : level === 2 ? 'nd' : level === 3 ? 'rd' : 'th';
  return `${level}${suffix} level`;
};

interface SpellFilterSelectProps {
  spells: AppSpell[];
  value: string;
  onChange: (value: string) => void;
}

const chevron = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%239ca3af' stroke-width='1.8'%3E%3Cpath d='M5 7.5 10 12.5 15 7.5'/%3E%3C/svg%3E")`;

/** Dropdown of the properties, levels, schools, and damage types present on these spells. */
export const SpellFilterSelect: React.FC<SpellFilterSelectProps> = ({
  spells,
  value,
  onChange,
}) => {
  const levels = [...new Set(spells.map(spell => spell.level))].sort((a, b) => a - b);
  const schools = [...new Set(spells.map(spell => spell.school))].sort();
  const damageTypes = [...new Set(spells.flatMap(spell => spell.damageType ? [spell.damageType] : []))].sort();

  return (
    <select
      aria-label="Filter spells"
      value={value}
      onChange={event => onChange(event.target.value)}
      className="min-w-[11rem] cursor-pointer appearance-none rounded-lg border border-theme-border bg-theme-tertiary py-2 pl-3 pr-10 text-sm text-theme-primary"
      style={{
        backgroundImage: chevron,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 0.75rem center',
        backgroundSize: '1rem',
      }}
    >
      <option value="">All spells</option>
      <optgroup label="Properties">
        <option value="concentration">Concentration</option>
        <option value="ritual">Ritual</option>
        <option value="bonus">Bonus action</option>
        <option value="reaction">Reaction</option>
      </optgroup>
      {levels.length > 0 && (
        <optgroup label="Level">
          {levels.map(level => (
            <option key={level} value={`level:${level}`}>{levelTitle(level)}</option>
          ))}
        </optgroup>
      )}
      {schools.length > 0 && (
        <optgroup label="School">
          {schools.map(school => (
            <option key={school} value={`school:${school}`}>{school}</option>
          ))}
        </optgroup>
      )}
      {damageTypes.length > 0 && (
        <optgroup label="Damage">
          {damageTypes.map(damage => (
            <option key={damage} value={`damage:${damage}`}>
              {damage.charAt(0).toUpperCase() + damage.slice(1)}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
};
