import React, { useState } from 'react';
import { Character } from '../../types/dnd';
import { FeatModal } from '../FeatModal';
import { getFeatBySlug } from '../../services/dataService';
import { SubclassFeatureList } from './SubclassFeatureList';
import { ClassFeatureList } from './ClassFeatureList';
import { sheetClassFeatures } from '../../utils/classFeatureLevels';

interface FeaturesAndTraitsBoxProps {
  character: Character;
  onFeatureClick?: (feature: string) => void;
  onUpdateCharacter?: (character: Character) => void;
}

/**
 * FeaturesAndTraitsBox - Large scrollable features area matching official D&D 5e sheet
 *
 * Combines all features in a single unified scrollable box:
 * - Racial traits
 * - Class features (with level badges)
 * - Subclass features (with level badges)
 * - Selected feats
 */
export const FeaturesAndTraitsBox: React.FC<FeaturesAndTraitsBoxProps> = ({
  character,
  onFeatureClick,
  onUpdateCharacter,
}) => {
  const [featModalState, setFeatModalState] = useState<{ isOpen: boolean; featSlug: string | null }>({
    isOpen: false,
    featSlug: null
  });

  const openFeatModal = (featSlug: string) => {
    setFeatModalState({ isOpen: true, featSlug });
  };

  const closeFeatModal = () => {
    setFeatModalState({ isOpen: false, featSlug: null });
  };
  const { classRows, otherRows } = sheetClassFeatures(character);

  return (
    <div className="border-2 border-[#1e140a] bg-[#fcf6e3] rounded-sm shadow-md p-3">
      <div className="text-xs font-cinzel font-bold text-[#3d2817] uppercase tracking-wide mb-2">
        Features & Traits
      </div>

      {/* Scrollable content area */}
      <div className="overflow-y-auto min-h-[400px] max-h-[600px] space-y-3 features-scroll pr-1">
        {/* Class Features */}
        {classRows.length > 0 && (
          <div>
            <div className="text-xs font-cinzel font-semibold text-[#8b4513] uppercase mb-1.5">
              Class Features
            </div>
            <ClassFeatureList
              rows={classRows}
              onFeatureClick={onFeatureClick}
              variant="paper"
            />
          </div>
        )}

        {/* Subclass Features */}
        {(character.subclass || character.classes?.some(entry => entry.subclass)) && (
          <div>
            <div className="text-xs font-cinzel font-semibold text-[#8b4513] uppercase mb-1.5">
              Subclass Features
            </div>
            <SubclassFeatureList
              character={character}
              onFeatureClick={onFeatureClick}
              onUpdateCharacter={onUpdateCharacter}
              variant="paper"
            />
          </div>
        )}

        {/* Legacy Class Features */}
        {otherRows.length > 0 && (
          <div>
            <div className="text-xs font-cinzel font-semibold text-[#8b4513] uppercase mb-1.5">
              Other Features
            </div>
            <ClassFeatureList rows={otherRows} onFeatureClick={onFeatureClick} variant="paper" />
          </div>
        )}

        {/* Selected Feats */}
        {character.selectedFeats && character.selectedFeats.length > 0 && (
          <div>
            <div className="text-xs font-cinzel font-semibold text-[#8b4513] uppercase mb-1.5">
              Feats
            </div>
            <div className="space-y-1">
              {character.selectedFeats.map((featSlug, index) => (
                <div
                  key={`feat-${index}`}
                  className="text-xs homemade-apple-regular text-[#3d2817] leading-tight cursor-pointer hover:text-accent-gold transition-colors"
                  onClick={() => openFeatModal(featSlug)}
                >
                  • {getFeatBySlug(featSlug, character.edition)?.name ?? featSlug}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {classRows.length === 0 &&
         otherRows.length === 0 &&
         !character.subclass &&
         !character.classes?.some(entry => entry.subclass) &&
         !character.featuresAndTraits?.classFeatures?.length &&
         !character.selectedFeats?.length && (
          <div className="text-xs homemade-apple-regular text-[#3d2817]/50 italic text-center py-8">
            No features or traits to display
          </div>
        )}
      </div>

      {/* Feat Modal */}
      <FeatModal
        edition={character.edition}
        featSlug={featModalState.featSlug || ''}
        isOpen={featModalState.isOpen}
        onClose={closeFeatModal}
      />

      {/* Custom scrollbar styles */}
      <style>{`
        .features-scroll::-webkit-scrollbar {
          width: 8px;
        }
        .features-scroll::-webkit-scrollbar-track {
          background: #f5ebd2;
          border-radius: 4px;
        }
        .features-scroll::-webkit-scrollbar-thumb {
          background: #8b4513;
          border-radius: 4px;
        }
        .features-scroll::-webkit-scrollbar-thumb:hover {
          background: #a0522d;
        }
      `}</style>
    </div>
  );
};
