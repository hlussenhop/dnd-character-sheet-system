import type { Character } from '../types/dnd';
import { loadFeatures } from '../services/dataService';
import { getFeatureDescription } from './featureDescriptions';
import { describeCharacterSubclassFeature } from './subclassCatalog';
import { findOptionalFeatureByName } from './optionalFeatures';
import { classFeatureDescription } from './levelUpUtils';

export interface FeatureText {
  description: string;
  source?: string;
}

let srdFeatures: ReturnType<typeof loadFeatures> | undefined;

/** Text for a feature name: subclass, SRD, trait table, optional feature, then the class progression. */
export function describeFeature(character: Character | undefined, name: string): FeatureText | undefined {
  const subclassText = character ? describeCharacterSubclassFeature(character, name) : undefined;
  if (subclassText) return { description: subclassText, source: 'Subclass' };

  srdFeatures ??= loadFeatures();
  const srdFeature = srdFeatures.find(feature => feature.name === name);
  if (srdFeature?.desc && srdFeature.desc.length > 0) {
    return { description: srdFeature.desc.join('\n\n'), source: 'SRD' };
  }

  const featureDesc = getFeatureDescription(name, character?.edition);
  if (featureDesc) return featureDesc;

  const optional = findOptionalFeatureByName(name, character?.edition);
  if (optional?.description) return { description: optional.description, source: optional.source };

  const classText = character
    ? classFeatureDescription(character.classSlug ?? '', character.edition, name)
    : undefined;
  return classText ? { description: classText, source: 'Class' } : undefined;
}
