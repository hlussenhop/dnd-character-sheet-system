import type { AppSpell } from '../services/dataService';

/** Whether a spell matches a value from the spell filter dropdown. An empty filter matches everything. */
export const matchesSpellListFilter = (spell: AppSpell, filter: string): boolean => {
  if (!filter) return true;
  if (filter === 'concentration') return spell.concentration;
  if (filter === 'ritual') return spell.ritual;
  if (filter === 'bonus') return spell.castingTime.toLowerCase().includes('bonus');
  if (filter === 'reaction') return spell.castingTime.toLowerCase().includes('reaction');
  if (filter.startsWith('level:')) return spell.level === Number(filter.slice('level:'.length));
  if (filter.startsWith('school:')) return spell.school === filter.slice('school:'.length);
  if (filter.startsWith('damage:')) return spell.damageType === filter.slice('damage:'.length);
  return true;
};
