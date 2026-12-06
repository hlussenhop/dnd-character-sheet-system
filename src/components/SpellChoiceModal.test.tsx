import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SpellChoiceModal } from './SpellChoiceModal';
import type { Character } from '../types/dnd';
import type { AppSpell } from '../services/dataService';
import type { CharacterSpellChoices } from '../utils/multiclass';

const spell = (overrides: Partial<AppSpell>): AppSpell => ({
  slug: 'spell',
  name: 'Spell',
  level: 1,
  school: 'Evocation',
  castingTime: 'Action',
  range: 'Self',
  duration: 'Instantaneous',
  components: { verbal: true, somatic: true, material: false },
  concentration: false,
  ritual: false,
  description: '',
  classes: ['wizard'],
  source: '2024',
  year: 2024,
  ...overrides,
});

const fireBolt = spell({ slug: 'fire-bolt', name: 'Fire Bolt', level: 0, damageType: 'Fire' });
const shield = spell({ slug: 'shield', name: 'Shield', level: 1, school: 'Abjuration', castingTime: '1 reaction' });
const detectMagic = spell({
  slug: 'detect-magic',
  name: 'Detect Magic',
  level: 1,
  school: 'Divination',
  concentration: true,
  ritual: true,
});

const character = { name: 'Ada', spellcasting: { ability: 'INT' } } as unknown as Character;

const choices: CharacterSpellChoices = {
  classSlug: 'wizard',
  className: 'Wizard',
  classLevel: 1,
  mode: 'prepared',
  cantrips: [fireBolt],
  spells: [shield, detectMagic],
  selectedCantrips: [],
  selectedSpells: [],
  cantripLimit: 3,
  spellLimit: 2,
  fillSpellbook: false,
};

describe('SpellChoiceModal filters', () => {
  it('filters the selection cards from the dropdown', async () => {
    const user = userEvent.setup();
    render(
      <SpellChoiceModal
        character={character}
        choices={choices}
        isOpen
        onClose={() => {}}
        onSave={() => {}}
      />,
    );

    expect(screen.getByText('Fire Bolt')).toBeInTheDocument();
    expect(screen.getByText('Shield')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Abjuration' })).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter spells' }), 'concentration');

    expect(screen.getByText('Detect Magic')).toBeInTheDocument();
    expect(screen.queryByText('Fire Bolt')).not.toBeInTheDocument();
    expect(screen.queryByText('Shield')).not.toBeInTheDocument();
  });
});
