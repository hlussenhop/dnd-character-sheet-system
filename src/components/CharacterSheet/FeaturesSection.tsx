import React, { useState } from 'react';
import { Character } from '../../types/dnd';
import { getFeatBySlug } from '../../services/dataService';
import { FeatModal } from '../FeatModal';
import { asList } from '../../utils/normalizeCharacter';
import { ArtificerPanel } from './ArtificerPanel';
import { SubclassFeatureList } from './SubclassFeatureList';
import { ClassFeatureList } from './ClassFeatureList';
import { optionalFeatureRows, sheetClassFeatures } from '../../utils/classFeatureLevels';

/** Two columns that stack on their own, so a tall box does not push the other column down. */
export const FeatureColumns: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const items = React.Children.toArray(children);
  const columns = [items.filter((_, index) => index % 2 === 0), items.filter((_, index) => index % 2 === 1)];
  return (
    <div className="flex items-start gap-4">
      {columns.map((column, index) => (
        <div key={index} className="flex min-w-0 flex-1 flex-col gap-4">
          {column}
        </div>
      ))}
    </div>
  );
};

const OptionalFeatureList: React.FC<{ character: Character; onFeatureClick: (feature: string) => void }> = ({ character, onFeatureClick }) => {
  const rows = optionalFeatureRows(character);
  if (rows.length === 0) return null;
  return (
    <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-orange-500">
      <h3 className="text-lg font-bold text-accent-yellow-light mb-2">Class Options</h3>
      <div className="space-y-2 text-sm text-theme-tertiary">
        <ClassFeatureList rows={rows} onFeatureClick={onFeatureClick} />
      </div>
    </div>
  );
};

const FeatList: React.FC<{ character: Character }> = ({ character }) => {
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const feats = asList<string>(character.selectedFeats);
  if (feats.length === 0) return null;
  return (
    <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-cyan-500">
      <h3 className="text-lg font-bold text-cyan-400 mb-2">Feats</h3>
      <div className="grid grid-cols-1 gap-2">
        {feats.map(featSlug => {
          const feat = getFeatBySlug(featSlug, character.edition);
          return (
            <button
              key={featSlug}
              type="button"
              onClick={() => setOpenSlug(featSlug)}
              className="p-2 bg-theme-tertiary rounded border border-cyan-700 text-left hover:border-cyan-400 transition-colors"
            >
              <div className="font-semibold text-cyan-300 text-sm">{feat?.name ?? featSlug}</div>
            </button>
          );
        })}
      </div>
      <FeatModal
        featSlug={openSlug ?? ''}
        edition={character.edition}
        isOpen={openSlug !== null}
        onClose={() => setOpenSlug(null)}
      />
    </div>
  );
};

interface FeaturesSectionProps {
  character: Character;
  onFeatureClick: (feature: string) => void;
  onUpdateCharacter?: (character: Character) => void;
  layoutMode?: string;
}

export const FeaturesSection: React.FC<FeaturesSectionProps> = ({
  character,
  onFeatureClick,
  onUpdateCharacter,
  layoutMode = 'modern',
}) => {
  const handwritingClass = layoutMode === 'paper-sheet' ? 'font-handwriting' : '';
  const speciesTraits = asList<string>(character.featuresAndTraits?.speciesTraits);
  const { classRows, otherRows } = sheetClassFeatures(character);

  // Classic layout: feature boxes in two columns
  if (layoutMode === 'classic-dnd') {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-red-500">Features & Traits</h2>
        <FeatureColumns>
          <ArtificerPanel character={character} onUpdateCharacter={onUpdateCharacter} />
          {/* Personality section */}
          <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-blue-500">
            <h3 className="text-lg font-bold text-accent-blue-light mb-2">Personality, Ideals, Bonds & Flaws</h3>
            <ul className="list-disc list-inside space-y-1 text-sm text-theme-tertiary">
              <li><span className="font-semibold text-theme-primary">Personality:</span> <span className={handwritingClass}>{character.featuresAndTraits?.personality}</span></li>
              <li><span className="font-semibold text-theme-primary">Ideals:</span> <span className={handwritingClass}>{character.featuresAndTraits?.ideals}</span></li>
              <li><span className="font-semibold text-theme-primary">Bonds:</span> <span className={handwritingClass}>{character.featuresAndTraits?.bonds}</span></li>
              <li><span className="font-semibold text-theme-primary">Flaws:</span> <span className={handwritingClass}>{character.featuresAndTraits?.flaws}</span></li>
            </ul>
          </div>

           {/* Species Traits */}
           <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-green-500">
             <h3 className="text-lg font-bold text-accent-green-light mb-2">Species Traits</h3>
             <div className="flex flex-wrap gap-2">
               {speciesTraits.map((trait, index) => (
                 <button
                   key={`r-${index}`}
                   onClick={() => onFeatureClick(trait)}
                   className="px-2 py-1 bg-accent-green-dark text-theme-primary text-xs rounded hover:bg-accent-green transition-colors cursor-pointer"
                 >
                   {trait}
                 </button>
               ))}
             </div>
            </div>

           {/* Background Features */}
           {character.featuresAndTraits.backgroundFeatures && character.featuresAndTraits.backgroundFeatures.length > 0 && (
             <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-blue-500">
               <h3 className="text-lg font-bold text-accent-blue-light mb-2">Background Features</h3>
               <div className="space-y-2">
                 {character.featuresAndTraits.backgroundFeatures.map((feature, index) => (
                   <div key={`bg-${index}`} className="border border-theme-primary rounded p-3">
                     <button
                       onClick={() => onFeatureClick(feature.name)}
                       className="font-medium text-theme-primary hover:text-accent-yellow-light transition-colors cursor-pointer text-left w-full"
                     >
                       {feature.name}
                     </button>
                     <p className="text-xs text-theme-muted mt-1">{feature.description}</p>
                   </div>
                 ))}
               </div>
             </div>
           )}

          {/* Musical Instrument Proficiencies */}
          {character.featuresAndTraits.musicalInstrumentProficiencies && character.featuresAndTraits.musicalInstrumentProficiencies.length > 0 && (
            <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-purple-500">
              <h3 className="text-lg font-bold text-purple-400 mb-2">Musical Instruments</h3>
              <div className="flex flex-wrap gap-2">
                {character.featuresAndTraits.musicalInstrumentProficiencies.map((instrument, index) => (
                  <span
                    key={`instrument-${index}`}
                    className="px-2 py-1 bg-purple-700 text-white text-xs rounded"
                  >
                    {instrument}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Class Features */}
          {classRows.length > 0 && (
            <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-orange-500">
              <h3 className="text-lg font-bold text-orange-400 mb-2">Class Features</h3>
              <div className="space-y-2 text-sm text-theme-tertiary max-h-96 overflow-y-auto">
                <ClassFeatureList rows={classRows} onFeatureClick={onFeatureClick} />
              </div>
            </div>
          )}

          {/* Subclass Features */}
          {(character.subclass || character.classes?.some(entry => entry.subclass)) && (
            <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-accent-purple">
              <h3 className="text-lg font-bold text-accent-purple-light mb-2">Subclass Features</h3>
              <div className="space-y-2 text-sm text-theme-tertiary max-h-96 overflow-y-auto">
                <SubclassFeatureList
                  character={character}
                  onFeatureClick={onFeatureClick}
                  onUpdateCharacter={onUpdateCharacter}
                />
              </div>
            </div>
          )}

          {/* Legacy Class Features */}
          {otherRows.length > 0 && (
            <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-yellow-500">
              <h3 className="text-lg font-bold text-accent-yellow-light mb-2">Other Class Features</h3>
              <div className="space-y-2 text-sm text-theme-tertiary">
                <ClassFeatureList rows={otherRows} onFeatureClick={onFeatureClick} />
              </div>
            </div>
          )}

          <FeatList character={character} />
          <OptionalFeatureList character={character} onFeatureClick={onFeatureClick} />
        </FeatureColumns>
      </div>
    );
  }

  // Modern layout: feature boxes in two columns
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-red-500">Features & Traits</h2>
      <FeatureColumns>
      <ArtificerPanel character={character} onUpdateCharacter={onUpdateCharacter} />

      <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-blue-500">
        <h3 className="text-lg font-bold text-accent-blue-light mb-2">Personality, Ideals, Bonds & Flaws</h3>
        <ul className="list-disc list-inside space-y-1 text-sm text-theme-tertiary">
          <li><span className="font-semibold text-theme-primary">Personality:</span> <span className={handwritingClass}>{character.featuresAndTraits?.personality}</span></li>
          <li><span className="font-semibold text-theme-primary">Ideals:</span> <span className={handwritingClass}>{character.featuresAndTraits?.ideals}</span></li>
          <li><span className="font-semibold text-theme-primary">Bonds:</span> <span className={handwritingClass}>{character.featuresAndTraits?.bonds}</span></li>
          <li><span className="font-semibold text-theme-primary">Flaws:</span> <span className={handwritingClass}>{character.featuresAndTraits?.flaws}</span></li>
        </ul>
      </div>
        <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-green-500">
          <h3 className="text-lg font-bold text-accent-green-light mb-2">Species Traits</h3>
          <div className="flex flex-wrap gap-2">
            {speciesTraits.map((trait, index) => (
              <button
                key={`r-${index}`}
                onClick={() => onFeatureClick(trait)}
                className="px-2 py-1 bg-accent-green-dark text-theme-primary text-xs rounded hover:bg-accent-green transition-colors cursor-pointer"
              >
                {trait}
              </button>
            ))}
          </div>
        </div>
        {/* Class Features */}
        <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-orange-500">
          <h3 className="text-lg font-bold text-orange-400 mb-2">Class Features</h3>
          <div className="space-y-2 text-sm text-theme-tertiary max-h-96 overflow-y-auto">
            {classRows.length > 0 ? (
              <ClassFeatureList rows={classRows} onFeatureClick={onFeatureClick} />
            ) : (
              <p className="text-sm text-theme-disabled italic">No class features available</p>
            )}
          </div>
        </div>

        {/* Subclass Features */}
        <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-accent-purple">
          <h3 className="text-lg font-bold text-accent-purple-light mb-2">Subclass Features</h3>
          <div className="space-y-2 text-sm text-theme-tertiary max-h-96 overflow-y-auto">
            <SubclassFeatureList
              character={character}
              onFeatureClick={onFeatureClick}
              onUpdateCharacter={onUpdateCharacter}
            />
            {!character.subclass && !character.classes?.some(entry => entry.subclass) && (
              <p className="text-sm text-theme-disabled italic">No subclass selected</p>
            )}
          </div>
        </div>

        {otherRows.length > 0 && (
          <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-yellow-500">
            <h3 className="text-lg font-bold text-accent-yellow-light mb-2">Other Class Features</h3>
            <div className="space-y-2 text-sm text-theme-tertiary">
              <ClassFeatureList rows={otherRows} onFeatureClick={onFeatureClick} />
            </div>
          </div>
        )}
        <FeatList character={character} />
        {!character.featuresAndTraits.classFeatures?.length && !(character.selectedFeats && character.selectedFeats.length > 0) && (
          <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-cyan-500">
            <h3 className="text-lg font-bold text-cyan-400 mb-2">Feats</h3>
            <p className="text-sm text-theme-disabled italic">No additional features</p>
          </div>
        )}
        <OptionalFeatureList character={character} onFeatureClick={onFeatureClick} />
      </FeatureColumns>
    </div>
  );
};
