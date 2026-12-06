import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SpellcastingSection } from './SpellcastingSection';
import type { Character } from '../../types/dnd';

vi.mock('../../services/dataService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/dataService')>();
  return {
    ...actual,
    SPELL_DATABASE: [
    {
      slug: 'fire-bolt',
      name: 'Fire Bolt',
      level: 0,
      school: 'Evocation',
      castingTime: 'Action',
      range: '120 feet',
      duration: 'Instantaneous',
      components: { verbal: true, somatic: true, material: false },
      concentration: false,
      ritual: false,
      description: '',
      classes: ['wizard'],
      source: '2024',
      year: 2024,
      damageType: 'Fire',
    },
    {
      slug: 'shield',
      name: 'Shield',
      level: 1,
      school: 'Abjuration',
      castingTime: '1 reaction',
      range: 'Self',
      duration: '1 round',
      components: { verbal: true, somatic: true, material: false },
      concentration: false,
      ritual: false,
      description: '',
      classes: ['wizard'],
      source: '2024',
      year: 2024,
    },
    {
      slug: 'detect-magic',
      name: 'Detect Magic',
      level: 1,
      school: 'Divination',
      castingTime: 'Action',
      range: 'Self',
      duration: '10 minutes',
      components: { verbal: true, somatic: true, material: false },
      concentration: true,
      ritual: true,
      description: '',
      classes: ['wizard'],
      source: '2024',
      year: 2024,
    },
  ],
  };
});

const character = {
  id: 'wiz',
  name: 'Ada',
  class: 'Wizard',
  level: 1,
  edition: '2024',
  abilities: {
    STR: { score: 10, modifier: 0 },
    DEX: { score: 14, modifier: 2 },
    CON: { score: 12, modifier: 1 },
    INT: { score: 16, modifier: 3 },
    WIS: { score: 10, modifier: 0 },
    CHA: { score: 10, modifier: 0 },
  },
  spellcasting: {
    ability: 'INT',
    spellSaveDC: 13,
    spellAttackBonus: 5,
    cantripsKnown: ['fire-bolt'],
    preparedSpells: ['shield', 'detect-magic'],
    spellSlots: [0, 2],
    usedSpellSlots: [],
    spellcastingType: 'wizard',
    cantripChoicesByLevel: {},
  },
} as unknown as Character;

describe('SpellcastingSection filters', () => {
  it('filters the spell list from the dropdown', async () => {
    const user = userEvent.setup();
    render(
      <SpellcastingSection
        character={character}
        onUpdateCharacter={() => {}}
        onSpellPreparation={() => {}}
      />,
    );

    expect(screen.getByText('Fire Bolt')).toBeInTheDocument();
    expect(screen.getByText('Shield')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Cantrips' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Evocation' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Fire' })).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter spells' }), 'concentration');

    expect(screen.getByText('Detect Magic')).toBeInTheDocument();
    expect(screen.queryByText('Fire Bolt')).not.toBeInTheDocument();
    expect(screen.queryByText('Shield')).not.toBeInTheDocument();
  });
});
