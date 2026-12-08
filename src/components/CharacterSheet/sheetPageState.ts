import { Character } from '../../types/dnd';
import { asList } from '../../utils/normalizeCharacter';

const TRAIT_SPELLS = new Set(['Infernal Legacy']);

export function characterHasSpellPage(character: Character): boolean {
  if (character.spellcasting) return true;
  return asList<string>(character.featuresAndTraits?.speciesTraits).some(trait => TRAIT_SPELLS.has(trait));
}
