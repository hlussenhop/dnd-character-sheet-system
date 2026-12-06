import React, { useState } from 'react';
import { Check, BookOpen, X } from 'lucide-react';
import { Character } from '../types/dnd';
import { AppSpell } from '../services/dataService';
import { SpellBlurb } from './SpellBlurb';
import { CharacterSpellChoices } from '../utils/multiclass';
import { SpellFilterSelect } from './SpellFilterSelect';
import { matchesSpellListFilter } from '../utils/spellListFilter';

interface SpellChoiceModalProps {
  character: Character;
  choices: CharacterSpellChoices;
  isOpen: boolean;
  onClose: () => void;
  onSave: (selection: { cantrips: string[]; spells: string[] }) => void;
}

const toggleSlug = (selected: string[], slug: string, limit: number): string[] => {
  if (selected.includes(slug)) return selected.filter(item => item !== slug);
  if (selected.length >= limit) return selected;
  return [...selected, slug];
};

const SpellCard: React.FC<{
  spell: AppSpell;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}> = ({ spell, selected, disabled, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    disabled={disabled}
    className={`p-4 rounded-lg border-2 text-left transition-all ${
      selected
        ? 'bg-green-900 border-green-500'
        : disabled
          ? 'bg-theme-secondary border-theme-secondary opacity-50 cursor-not-allowed'
          : 'bg-theme-tertiary border-theme-primary hover:border-green-400'
    }`}
  >
    <div className="font-semibold text-white flex items-center gap-2">
      {spell.name}
      {selected && <Check className="w-4 h-4 text-accent-green-light" />}
    </div>
    <div className="text-xs text-purple-300 mt-1">{spell.school}</div>
    <SpellBlurb spell={spell} className="text-xs text-theme-muted mt-2 line-clamp-2" />
  </button>
);

export const SpellChoiceModal: React.FC<SpellChoiceModalProps> = ({
  character,
  choices,
  isOpen,
  onClose,
  onSave,
}) => {
  const [cantrips, setCantrips] = useState<string[]>(choices.selectedCantrips);
  const [spells, setSpells] = useState<string[]>(choices.selectedSpells);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');

  const needle = query.trim().toLowerCase();
  const matches = (spell: AppSpell) =>
    spell.name.toLowerCase().includes(needle) && matchesSpellListFilter(spell, filter);
  const visibleCantrips = choices.cantrips.filter(matches);
  const visibleSpells = choices.spells.filter(matches);
  const levels = [...new Set(visibleSpells.map(spell => spell.level))].sort((a, b) => a - b);

  if (!isOpen || !character.spellcasting) return null;

  const known = choices.mode === 'known';
  const title = known ? 'Choose Spells' : 'Prepare Spells';

  return (
    <div className="fixed inset-0 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-theme-secondary rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-theme-secondary">
          <div className="flex items-center gap-3">
            <BookOpen className="w-6 h-6 text-accent-blue-light" />
            <div>
              <h2 className="text-xl font-bold text-white">{title}</h2>
              <p className="text-sm text-theme-muted">
                {character.name} — {choices.className} {choices.classLevel}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 hover:bg-theme-tertiary rounded-lg transition-colors">
            <X className="w-5 h-5 text-theme-muted" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search spells"
              aria-label="Search spells"
              className="min-w-[12rem] flex-1 px-3 py-2 rounded-lg bg-theme-tertiary border border-theme-border text-white"
            />
            <SpellFilterSelect
              spells={[...choices.cantrips, ...choices.spells]}
              value={filter}
              onChange={setFilter}
            />
          </div>

          {visibleCantrips.length === 0 && visibleSpells.length === 0 && (
            <p className="text-sm text-theme-muted">No spells match.</p>
          )}

          {choices.cantripLimit > 0 && visibleCantrips.length > 0 && (
            <section className="mb-6">
              <h3 className="text-lg font-bold text-accent-blue-light mb-3">
                Cantrips ({cantrips.length}/{choices.cantripLimit})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleCantrips.map(spell => {
                  const selected = cantrips.includes(spell.slug);
                  return (
                    <SpellCard
                      key={spell.slug}
                      spell={spell}
                      selected={selected}
                      disabled={!selected && cantrips.length >= choices.cantripLimit}
                      onToggle={() => setCantrips(current => toggleSlug(current, spell.slug, choices.cantripLimit))}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {choices.spellLimit > 0 && visibleSpells.length > 0 && (
            <section>
              <h3 className="text-lg font-bold text-accent-yellow-light mb-3">
                {known ? 'Spells known' : 'Prepared spells'} ({spells.length}/{choices.spellLimit})
              </h3>
              {levels.map(level => (
                <div key={level} className="mb-4">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-theme-muted">
                    Level {level}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {visibleSpells.filter(spell => spell.level === level).map(spell => {
                      const selected = spells.includes(spell.slug);
                      return (
                        <SpellCard
                          key={spell.slug}
                          spell={spell}
                          selected={selected}
                          disabled={!selected && spells.length >= choices.spellLimit}
                          onToggle={() => setSpells(current => toggleSlug(current, spell.slug, choices.spellLimit))}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 p-6 border-t border-theme-secondary">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-theme-tertiary hover:bg-theme-quaternary text-white rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave({ cantrips, spells });
              onClose();
            }}
            className="px-4 py-2 bg-accent-blue hover:bg-accent-blue-light text-white rounded-lg transition-colors"
          >
            Save spells
          </button>
        </div>
      </div>
    </div>
  );
};
