import React, { useRef, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Shuffle, MoreHorizontal } from 'lucide-react';
import { StepProps } from '../types/wizard.types';
import { loadClasses, getCantripsByClass, getLeveledSpellsByClass, getSpellsForClass, AppSpell, SPELLS_KNOWN_BY_CLASS, SPELL_DATABASE } from '../../../services/dataService';
import SpellDetailsModal from '../../SpellDetailsModal';
import { SpellBlurb } from '../../SpellBlurb';
import { calculateFeaturesForLevel } from '../../../utils/highLevelCreationUtils';
import {
  cleanupInvalidSpellSelections,
  getAvailableSpellLevels,
  getMaxPreparedSpells,
  cantripsKnownForCreation,
  offersSpellsAtLevel,
  randomSpellSelection,
} from '../../../utils/spellUtils';
const RandomizeButton: React.FC<{ onClick: () => void; title?: string; className?: string }> = ({
  onClick,
  title = "Randomize this section",
  className = ""
}) => {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-2 bg-accent-purple hover:bg-accent-purple-light rounded-lg text-white text-sm font-medium transition-colors flex items-center gap-2 ${className}`}
      title={title}
    >
      <Shuffle className="w-4 h-4" />
      Randomize
    </button>
  );
};

const PickButtons: React.FC<{
  options: string[];
  selected: string[];
  labelFor: (slug: string) => string;
  onToggle: (slug: string) => void;
}> = ({ options, selected, labelFor, onToggle }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto mb-3">
    {options.length === 0 && <p className="text-sm text-theme-secondary">No spells of this level are available yet.</p>}
    {options.map(slug => {
      const picked = selected.includes(slug);
      return (
        <button
          key={slug}
          type="button"
          onClick={() => onToggle(slug)}
          className={`text-left px-3 py-2 rounded-lg border ${
            picked
              ? 'border-accent-red bg-theme-secondary text-theme-text'
              : 'border-theme-border bg-theme-secondary/50 text-theme-text'
          }`}
        >
          {labelFor(slug)}
        </button>
      );
    })}
  </div>
);

export const Step4Spells: React.FC<StepProps> = ({ data, updateData, nextStep, prevStep, getNextStepLabel }) => {
  const allClasses = loadClasses(data.edition);
  const selectedClass = allClasses.find(c => c.slug === data.classSlug);
  const hasProcessedAutoAdvance = useRef(false);

  // Modal state
  const [selectedSpellForModal, setSelectedSpellForModal] = useState<AppSpell | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Auto-advance and validation effects (must be called before any conditional returns)
  const spellStepApplies = offersSpellsAtLevel(data.classSlug, data.level, data.abilities, {
    edition: data.edition,
    divineOrder: data.divineOrder,
    primalOrder: data.primalOrder,
  });

  useEffect(() => {
    if (!hasProcessedAutoAdvance.current && !spellStepApplies) {
      hasProcessedAutoAdvance.current = true;
      nextStep();
    }
  }, [spellStepApplies, nextStep]);

  // Clear invalid spell selections if they exceed current limits
  useEffect(() => {
    if (selectedClass?.spellcasting) {
      const cleanedSelection = cleanupInvalidSpellSelections(
        data.spellSelection,
        data.classSlug,
        data.level,
        data.abilities,
        { edition: data.edition, divineOrder: data.divineOrder, primalOrder: data.primalOrder },
      );

      // Check if anything changed
      const hasChanges = JSON.stringify(cleanedSelection) !== JSON.stringify(data.spellSelection);

      if (hasChanges) {
        updateData({ spellSelection: cleanedSelection });
      }
    }
  }, [selectedClass, data.spellSelection, data.abilities, data.classSlug, data.level, data.edition, data.divineOrder, data.primalOrder, updateData]);

  // If not a spellcaster or has no spells available, skip this step
  if (!spellStepApplies || !selectedClass?.spellcasting) {
    return <div className='text-center text-theme-muted'>This class doesn't have spells available at level {data.level}. Advancing...</div>;
  }

  const spellcasting = selectedClass.spellcasting!;
  const spellcastingType = spellcasting.type;
  const availableCantrips = getCantripsByClass(data.classSlug, data.edition, data.background, data.subclassSlug || undefined)
    .filter(spell => !(data.classSlug === 'artificer' && data.edition === '2024' && spell.slug === 'mending'));

  // Get all available spell levels based on character level
  const availableSpellLevels = getAvailableSpellLevels(data.classSlug, data.level, data.edition);

  // Get all spells from available levels
  const availableSpells: AppSpell[] = availableSpellLevels.flatMap(level =>
    getLeveledSpellsByClass(data.classSlug, level, data.edition, data.background, data.subclassSlug || undefined)
  );

  // Calculate level-aware cantrip and spell counts
  const cantripsKnownAtLevel = cantripsKnownForCreation(data.classSlug, data.level, {
    edition: data.edition,
    divineOrder: data.divineOrder,
    primalOrder: data.primalOrder,
  });

  // Calculate max spells based on caster type
  let maxPreparedSpellsAtLevel: number;
  if (spellcastingType === 'prepared') {
    maxPreparedSpellsAtLevel = getMaxPreparedSpells(data.abilities, spellcasting.ability, data.level, data.classSlug, data.edition);
  } else if (spellcastingType === 'known') {
    // For known casters, use level-aware spells known data
    maxPreparedSpellsAtLevel = (SPELLS_KNOWN_BY_CLASS as Record<string, Record<string, number>>)[data.classSlug]?.[data.level] || spellcasting.spellsKnownOrPrepared;
  } else {
    maxPreparedSpellsAtLevel = spellcasting.spellsKnownOrPrepared;
  }

  // Modal handlers
  const openSpellModal = (spell: AppSpell) => {
    setSelectedSpellForModal(spell);
    setIsModalOpen(true);
  };

  const closeSpellModal = () => {
    setSelectedSpellForModal(null);
    setIsModalOpen(false);
  };

  const selectSpellFromModal = () => {
    if (!selectedSpellForModal) return;

    // Determine which toggle function to call based on spell type and context
    if (selectedSpellForModal.level === 0) {
      // Cantrip
      handleCantripToggle(selectedSpellForModal.slug);
    } else {
      // Spell - determine the appropriate field based on spellcasting type
      let field: keyof typeof data.spellSelection = 'preparedSpells';
      if (spellcastingType === 'known') {
        field = 'knownSpells';
      } else if (spellcastingType === 'wizard') {
        // For wizard, check if we're in spellbook or daily prep mode
        // This is a simplification - in practice we'd need more context
        field = 'spellbook';
      }
      handleSpellToggle(selectedSpellForModal.slug, field);
    }

    // Close modal after selection
    closeSpellModal();
  };

  const handleCantripToggle = (spellSlug: string) => {
    const current = data.spellSelection.selectedCantrips;
    const isSelected = current.includes(spellSlug);

    if (isSelected) {
      // Deselect
      updateData({
        spellSelection: {
          ...data.spellSelection,
          selectedCantrips: current.filter(s => s !== spellSlug),
        },
      });
    } else if (current.length < cantripsKnownAtLevel) {
      // Select (if under limit)
      updateData({
        spellSelection: {
          ...data.spellSelection,
          selectedCantrips: [...current, spellSlug],
        },
      });
    }
  };

  const handleSpellToggle = (spellSlug: string, field: keyof typeof data.spellSelection) => {
    const current = (data.spellSelection[field] as string[]) || [];
    const isSelected = current.includes(spellSlug);

    // Determine max count based on field and spell type
    const maxCount = (field === 'preparedSpells' || field === 'knownSpells') ? maxPreparedSpellsAtLevel : spellcasting.spellsKnownOrPrepared;

    if (isSelected) {
      // Deselect
      updateData({
        spellSelection: {
          ...data.spellSelection,
          [field]: current.filter(s => s !== spellSlug),
        },
      });
    } else if (current.length < maxCount) {
      // Select (if under limit)
      updateData({
        spellSelection: {
          ...data.spellSelection,
          [field]: [...current, spellSlug],
        },
      });
    }
  };

  const cantripsComplete = data.spellSelection.selectedCantrips.length === cantripsKnownAtLevel;

  let spellsComplete = false;
  if (spellcastingType === 'known') {
    spellsComplete = (data.spellSelection.knownSpells?.length || 0) === maxPreparedSpellsAtLevel;
  } else if (spellcastingType === 'prepared') {
    spellsComplete = (data.spellSelection.preparedSpells?.length || 0) === maxPreparedSpellsAtLevel;
  } else if (spellcastingType === 'wizard') {
    const spellbookComplete = (data.spellSelection.spellbook?.length || 0) === 6;
    const dailyPreparedMax = getMaxPreparedSpells(data.abilities, 'INT', data.level);
    const dailyComplete = (data.spellSelection.dailyPrepared?.length || 0) === dailyPreparedMax;
    spellsComplete = spellbookComplete && dailyComplete;
  }

  const creationFeatures = calculateFeaturesForLevel(data.classSlug, data.edition, data.level);
  const masteryChoice = creationFeatures?.requiredChoices.find(choice => choice.choice.type === 'spell-mastery');
  const signatureChoice = creationFeatures?.requiredChoices.find(choice => choice.choice.type === 'signature-spells');
  const arcanumChoices = creationFeatures?.requiredChoices.filter(choice => choice.choice.type === 'mystic-arcanum') ?? [];
  const spellBySlug = (slug: string) => SPELL_DATABASE.find(spell => spell.slug === slug);
  const book = data.spellSelection.spellbook ?? [];
  const bookOfLevel = (level: number) => book.filter(slug => spellBySlug(slug)?.level === level);
  const arcanumLevel = (description: string) => {
    const match = description.match(/(\d+)(?:st|nd|rd|th)-level/);
    return match ? Number(match[1]) : 0;
  };
  const masteryComplete = !masteryChoice || Boolean(data.spellMastery?.first && data.spellMastery?.second);
  const signatureComplete = !signatureChoice || (data.signatureSpells?.length ?? 0) === (signatureChoice.choice.count ?? 2);
  const arcanumComplete = arcanumChoices.every(choice =>
    (data.mysticArcanum ?? []).some(pick => pick.level === arcanumLevel(choice.choice.description))
  );
  const allSelectionsComplete = cantripsComplete && spellsComplete && masteryComplete && signatureComplete && arcanumComplete;



  // Generate validation feedback messages
  const getValidationMessages = (): string[] => {
    const messages: string[] = [];

    // Check cantrips
    if (!cantripsComplete) {
      const remaining = cantripsKnownAtLevel - data.spellSelection.selectedCantrips.length;
      messages.push(`Pick ${remaining} more cantrip${remaining !== 1 ? 's' : ''}`);
    }

    // Check spells based on type
    if (spellcastingType === 'known') {
      if (!spellsComplete) {
        const current = data.spellSelection.knownSpells?.length || 0;
        const remaining = maxPreparedSpellsAtLevel - current;
        messages.push(`Select ${remaining} more known spell${remaining !== 1 ? 's' : ''}`);
      }
    } else if (spellcastingType === 'prepared') {
      if (!spellsComplete) {
        const current = data.spellSelection.preparedSpells?.length || 0;
        const remaining = maxPreparedSpellsAtLevel - current;
        messages.push(`Select ${remaining} more prepared spell${remaining !== 1 ? 's' : ''}`);
      }
    } else if (spellcastingType === 'wizard') {
      const spellbookCurrent = data.spellSelection.spellbook?.length || 0;
      const spellbookRequired = 6;
      if (spellbookCurrent < spellbookRequired) {
        const remaining = spellbookRequired - spellbookCurrent;
        messages.push(`Add ${remaining} more spell${remaining !== 1 ? 's' : ''} to spellbook`);
      }

      const dailyPreparedMax = getMaxPreparedSpells(data.abilities, 'INT', data.level);
      const dailyPreparedCurrent = data.spellSelection.dailyPrepared?.length || 0;
      if (dailyPreparedCurrent < dailyPreparedMax) {
        const remaining = dailyPreparedMax - dailyPreparedCurrent;
        messages.push(`Prepare ${remaining} more daily spell${remaining !== 1 ? 's' : ''}`);
      }
    }

    return messages;
  };

  const validationMessages = getValidationMessages();

  // Spell mode description
  const modeDescription = spellcastingType === 'wizard'
    ? 'Choose spells for your spellbook. You can prepare a subset of these each day.'
    : spellcastingType === 'prepared'
    ? 'Choose spells to prepare. You can change your prepared spells after a long rest.'
    : 'Choose spells your character knows. These are permanent until you level up.';

  return (
    <div className='space-y-6'>
      <div className='flex justify-between items-start'>
        <div>
          <h3 className='text-xl font-bold text-red-300'>Select Your Spells</h3>
          <p className='text-sm text-theme-muted mt-1'>
            {selectedClass.name} - {modeDescription}
          </p>
          <p className='text-xs text-purple-300 mt-1'>
            Spellcasting Ability: <span className='font-bold'>{spellcasting.ability}</span>
          </p>
        </div>
        <RandomizeButton
          onClick={() => {
            updateData({
              spellSelection: randomSpellSelection(
                data.classSlug,
                data.level,
                data.edition,
                data.abilities,
                data.background,
                data.subclassSlug || undefined,
                { divineOrder: data.divineOrder, primalOrder: data.primalOrder },
              ),
            });
          }}
          title="Randomize spell selection"
        />
      </div>

      {/* Cantrips Section */}
      {cantripsKnownAtLevel > 0 && (
      <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4 space-y-3">
        <h4 className="text-lg font-bold text-accent-yellow-light">
          Cantrips ({data.spellSelection.selectedCantrips.length} / {cantripsKnownAtLevel} selected)
        </h4>
        <p className="text-xs text-theme-muted">
          Cantrips are 0-level spells that can be cast at will, without expending spell slots.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {availableCantrips.map((spell) => {
            const isSelected = data.spellSelection.selectedCantrips.includes(spell.slug);
            const canSelect = data.spellSelection.selectedCantrips.length < cantripsKnownAtLevel;

            return (
              <div className="relative">
                <button
                  onClick={() => handleCantripToggle(spell.slug)}
                  disabled={!isSelected && !canSelect}
                  className={`w-full p-3 rounded-lg border-2 text-left transition-all ${
                    isSelected
                      ? 'bg-blue-900 border-blue-500'
                      : canSelect
                      ? 'bg-theme-tertiary border-theme-primary hover:border-blue-400'
                      : 'bg-theme-secondary border-theme-secondary opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="font-semibold text-white">{spell.name}</div>
                      <div className="text-xs text-purple-300">{spell.school}</div>
                    </div>
                    {isSelected && <Check className="w-5 h-5 text-accent-green-light" />}
                  </div>
                  <div className="text-xs text-theme-muted mt-2 line-clamp-2">
                    <SpellBlurb spell={spell} />
                  </div>
                  <div className="text-xs text-theme-disabled mt-1">
                    {spell.castingTime} • {spell.range}
                    {spell.concentration && ' • Concentration'}
                  </div>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    openSpellModal(spell);
                  }}
                  className="absolute top-2 right-2 w-6 h-6 bg-theme-secondary hover:bg-theme-primary rounded-full flex items-center justify-center text-theme-muted hover:text-white transition-colors z-10"
                  title="View full spell details"
                >
                  <MoreHorizontal className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Spell Selection Sections - Varies by spellcasting type */}
      {spellcastingType === 'wizard' && (
        <>
          {/* Wizard Spellbook Section */}
          <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4 space-y-3">
            <h4 className="text-lg font-bold text-accent-yellow-light">
              Spellbook ({data.spellSelection.spellbook?.length || 0} / 6 selected)
            </h4>
            <p className="text-xs text-theme-muted">
              Choose 6 1st-level spells for your permanent spellbook. You can prepare a subset of these each day.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {availableSpells.map((spell) => {
                const isSelected = data.spellSelection.spellbook?.includes(spell.slug) || false;
                const canSelect = (data.spellSelection.spellbook?.length || 0) < 6;

                return (
                  <div className="relative">
                    <button
                      onClick={() => handleSpellToggle(spell.slug, 'spellbook')}
                      disabled={!isSelected && !canSelect}
                      className={`w-full p-3 rounded-lg border-2 text-left transition-all ${
                        isSelected
                          ? 'bg-blue-900 border-blue-500'
                          : canSelect
                          ? 'bg-theme-tertiary border-theme-primary hover:border-blue-400'
                          : 'bg-theme-secondary border-theme-secondary opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="font-semibold text-white">{spell.name}</div>
                          <div className="text-xs text-purple-300">{spell.school}</div>
                        </div>
                        {isSelected && <Check className="w-5 h-5 text-accent-green-light" />}
                      </div>
                      <div className="text-xs text-theme-muted mt-2 line-clamp-2">
                        <SpellBlurb spell={spell} />
                      </div>
                      <div className="text-xs text-theme-disabled mt-1">
                        {spell.castingTime} • {spell.range}
                        {spell.concentration && ' • Concentration'}
                        {spell.ritual && ' • Ritual'}
                      </div>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openSpellModal(spell);
                      }}
                      className="absolute top-2 right-2 w-6 h-6 bg-theme-secondary hover:bg-theme-primary rounded-full flex items-center justify-center text-theme-muted hover:text-white transition-colors z-10"
                      title="View full spell details"
                    >
                      <MoreHorizontal className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Wizard Daily Preparation Section */}
          <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4 space-y-3">
            <h4 className="text-lg font-bold text-accent-yellow-light">
              Daily Preparation ({data.spellSelection.dailyPrepared?.length || 0} / {getMaxPreparedSpells(data.abilities, 'INT', data.level)} selected)
            </h4>
            <p className="text-xs text-theme-muted">
              Choose spells to prepare for today from your spellbook. You can change this after a long rest.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(data.spellSelection.spellbook || []).map((spellSlug) => {
                const spell = availableSpells.find(s => s.slug === spellSlug);
                if (!spell) return null;

                const isSelected = data.spellSelection.dailyPrepared?.includes(spell.slug) || false;
                const maxPrepared = getMaxPreparedSpells(data.abilities, 'INT', data.level);
                const canSelect = (data.spellSelection.dailyPrepared?.length || 0) < maxPrepared;

                return (
                  <div className="relative">
                    <button
                      onClick={() => handleSpellToggle(spell.slug, 'dailyPrepared')}
                      disabled={!isSelected && !canSelect}
                      className={`w-full p-3 rounded-lg border-2 text-left transition-all ${
                        isSelected
                          ? 'bg-green-900 border-green-500'
                          : canSelect
                          ? 'bg-theme-tertiary border-theme-primary hover:border-green-400'
                          : 'bg-theme-secondary border-theme-secondary opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="font-semibold text-white">{spell.name}</div>
                          <div className="text-xs text-purple-300">{spell.school}</div>
                        </div>
                        {isSelected && <Check className="w-5 h-5 text-accent-green-light" />}
                      </div>
                      <div className="text-xs text-theme-muted mt-2 line-clamp-2">
                        <SpellBlurb spell={spell} />
                      </div>
                      <div className="text-xs text-theme-disabled mt-1">
                        {spell.castingTime} • {spell.range}
                        {spell.concentration && ' • Concentration'}
                        {spell.ritual && ' • Ritual'}
                      </div>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openSpellModal(spell);
                      }}
                      className="absolute top-2 right-2 w-6 h-6 bg-theme-secondary hover:bg-theme-primary rounded-full flex items-center justify-center text-theme-muted hover:text-white transition-colors z-10"
                      title="View full spell details"
                    >
                      <MoreHorizontal className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {spellcastingType === 'known' && (
        <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4 space-y-3">
          <h4 className="text-lg font-bold text-accent-yellow-light">
            Spells Known ({data.spellSelection.knownSpells?.length || 0} / {maxPreparedSpellsAtLevel} selected)
          </h4>
          <p className="text-xs text-theme-muted">
            These are the spells your character knows permanently. You can change them when you level up.
          </p>

          {/* Group spells by level */}
          {availableSpellLevels.map(spellLevel => {
            const spellsOfLevel = availableSpells.filter(s => s.level === spellLevel);
            if (spellsOfLevel.length === 0) return null;

            return (
              <div key={spellLevel} className="space-y-2">
                <h5 className="text-sm font-semibold text-accent-blue-light">
                  Level {spellLevel} Spells
                </h5>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {spellsOfLevel.map((spell) => {
                    const isSelected = data.spellSelection.knownSpells?.includes(spell.slug) || false;
                    const canSelect = (data.spellSelection.knownSpells?.length || 0) < maxPreparedSpellsAtLevel;

                    return (
                      <div className="relative">
                        <button
                          onClick={() => handleSpellToggle(spell.slug, 'knownSpells')}
                          disabled={!isSelected && !canSelect}
                          className={`w-full p-3 rounded-lg border-2 text-left transition-all ${
                            isSelected
                              ? 'bg-blue-900 border-blue-500'
                              : canSelect
                              ? 'bg-theme-tertiary border-theme-primary hover:border-blue-400'
                              : 'bg-theme-secondary border-theme-secondary opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="font-semibold text-white">{spell.name}</div>
                              <div className="text-xs text-purple-300">{spell.school}</div>
                            </div>
                            {isSelected && <Check className="w-5 h-5 text-accent-green-light" />}
                          </div>
                          <div className="text-xs text-theme-muted mt-2 line-clamp-2">
                            <SpellBlurb spell={spell} />
                          </div>
                          <div className="text-xs text-theme-disabled mt-1">
                            {spell.castingTime} • {spell.range}
                            {spell.concentration && ' • Concentration'}
                            {spell.ritual && ' • Ritual'}
                          </div>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openSpellModal(spell);
                          }}
                          className="absolute top-2 right-2 w-6 h-6 bg-theme-secondary hover:bg-theme-primary rounded-full flex items-center justify-center text-theme-muted hover:text-white transition-colors z-10"
                          title="View full spell details"
                        >
                          <MoreHorizontal className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {spellcastingType === 'prepared' && (
        <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4 space-y-3">
          <h4 className="text-lg font-bold text-accent-yellow-light">
            Prepared Spells ({data.spellSelection.preparedSpells?.length || 0} / {maxPreparedSpellsAtLevel} selected)
          </h4>
          <p className="text-xs text-theme-muted">
            Choose spells to prepare. You can change your prepared spells after a long rest.
          </p>

          {/* Group spells by level */}
          {availableSpellLevels.map(spellLevel => {
            const spellsOfLevel = availableSpells.filter(s => s.level === spellLevel);
            if (spellsOfLevel.length === 0) return null;

            return (
              <div key={spellLevel} className="space-y-2">
                <h5 className="text-sm font-semibold text-accent-blue-light">
                  Level {spellLevel} Spells
                </h5>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {spellsOfLevel.map((spell) => {
                    const isSelected = data.spellSelection.preparedSpells?.includes(spell.slug) || false;
                    const canSelect = (data.spellSelection.preparedSpells?.length || 0) < maxPreparedSpellsAtLevel;

                    return (
                      <div className="relative">
                        <button
                          onClick={() => handleSpellToggle(spell.slug, 'preparedSpells')}
                          disabled={!isSelected && !canSelect}
                          className={`w-full p-3 rounded-lg border-2 text-left transition-all ${
                            isSelected
                              ? 'bg-blue-900 border-blue-500'
                              : canSelect
                              ? 'bg-theme-tertiary border-theme-primary hover:border-blue-400'
                              : 'bg-theme-secondary border-theme-secondary opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="font-semibold text-white">{spell.name}</div>
                              <div className="text-xs text-purple-300">{spell.school}</div>
                            </div>
                            {isSelected && <Check className="w-5 h-5 text-accent-green-light" />}
                          </div>
                          <div className="text-xs text-theme-muted mt-2 line-clamp-2">
                            <SpellBlurb spell={spell} />
                          </div>
                          <div className="text-xs text-theme-disabled mt-1">
                            {spell.castingTime} • {spell.range}
                            {spell.concentration && ' • Concentration'}
                            {spell.ritual && ' • Ritual'}
                          </div>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openSpellModal(spell);
                          }}
                          className="absolute top-2 right-2 w-6 h-6 bg-theme-secondary hover:bg-theme-primary rounded-full flex items-center justify-center text-theme-muted hover:text-white transition-colors z-10"
                          title="View full spell details"
                        >
                          <MoreHorizontal className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Navigation */}
      <div className='space-y-2'>
        <div className='flex justify-between'>
          <button
            onClick={() => {
              prevStep();
            }}
            className='px-4 py-2 bg-theme-quaternary text-white rounded-lg hover:bg-theme-hover flex items-center gap-2'
          >
            <ArrowLeft className='w-4 h-4' />
            Back
          </button>
          <button
            onClick={nextStep}
            disabled={!allSelectionsComplete}
            className={`px-4 py-2 rounded-lg flex items-center gap-2 ${
              allSelectionsComplete
                ? 'bg-accent-red-dark text-white hover:bg-accent-red'
                : 'bg-theme-tertiary text-theme-disabled cursor-not-allowed'
            }`}
          >
            Next: {getNextStepLabel?.() || 'Continue'}
            <ArrowRight className='w-4 h-4' />
          </button>
        </div>

        {(masteryChoice || signatureChoice || arcanumChoices.length > 0) && (
          <div className="space-y-4">
            {masteryChoice && (
              <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4">
                <h4 className="font-bold text-theme-primary mb-2">Spell Mastery</h4>
                <p className="text-sm text-theme-secondary mb-3">Choose 1 level 1 and 1 level 2 spell from your spellbook.</p>
                <PickButtons
                  options={bookOfLevel(1)}
                  selected={data.spellMastery?.first ? [data.spellMastery.first] : []}
                  labelFor={slug => spellBySlug(slug)?.name ?? slug}
                  onToggle={slug => updateData({
                    spellMastery: {
                      first: data.spellMastery?.first === slug ? '' : slug,
                      second: data.spellMastery?.second ?? '',
                    },
                  })}
                />
                <PickButtons
                  options={bookOfLevel(2)}
                  selected={data.spellMastery?.second ? [data.spellMastery.second] : []}
                  labelFor={slug => spellBySlug(slug)?.name ?? slug}
                  onToggle={slug => updateData({
                    spellMastery: {
                      first: data.spellMastery?.first ?? '',
                      second: data.spellMastery?.second === slug ? '' : slug,
                    },
                  })}
                />
              </div>
            )}
            {signatureChoice && (
              <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4">
                <h4 className="font-bold text-theme-primary mb-2">Signature Spells</h4>
                <p className="text-sm text-theme-secondary mb-3">
                  Choose {signatureChoice.choice.count ?? 2} level 3 spells from your spellbook.
                </p>
                <PickButtons
                  options={bookOfLevel(3)}
                  selected={data.signatureSpells ?? []}
                  labelFor={slug => spellBySlug(slug)?.name ?? slug}
                  onToggle={slug => {
                    const current = data.signatureSpells ?? [];
                    const limit = signatureChoice.choice.count ?? 2;
                    const next = current.includes(slug)
                      ? current.filter(item => item !== slug)
                      : current.length < limit ? [...current, slug] : current;
                    updateData({ signatureSpells: next });
                  }}
                />
              </div>
            )}
            {arcanumChoices.map(choice => {
              const level = arcanumLevel(choice.choice.description);
              const options = getSpellsForClass('warlock', data.edition).filter(spell => spell.level === level);
              const selected = (data.mysticArcanum ?? []).find(pick => pick.level === level)?.slug;
              return (
                <div key={choice.level} className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4">
                  <h4 className="font-bold text-theme-primary mb-2">Mystic Arcanum</h4>
                  <p className="text-sm text-theme-secondary mb-3">{choice.choice.description}</p>
                  <PickButtons
                    options={options.map(spell => spell.slug)}
                    selected={selected ? [selected] : []}
                    labelFor={slug => options.find(spell => spell.slug === slug)?.name ?? slug}
                    onToggle={slug => {
                      const rest = (data.mysticArcanum ?? []).filter(pick => pick.level !== level);
                      updateData({
                        mysticArcanum: selected === slug ? rest : [...rest, { level, slug }],
                      });
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Validation Feedback */}
        {!allSelectionsComplete && validationMessages.length > 0 && (
          <div className='flex justify-end'>
            <div className='text-sm text-orange-400 space-y-1'>
              {validationMessages.map((message, index) => (
                <div key={index}>• {message}</div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Spell Details Modal */}
      <SpellDetailsModal
        spell={selectedSpellForModal}
        isOpen={isModalOpen}
        onClose={closeSpellModal}
        onSelect={selectSpellFromModal}
        isSelected={selectedSpellForModal ? (
          selectedSpellForModal.level === 0
            ? data.spellSelection.selectedCantrips.includes(selectedSpellForModal.slug)
            : spellcastingType === 'known'
            ? (data.spellSelection.knownSpells?.includes(selectedSpellForModal.slug) || false)
            : spellcastingType === 'prepared'
            ? (data.spellSelection.preparedSpells?.includes(selectedSpellForModal.slug) || false)
            : spellcastingType === 'wizard'
            ? ((data.spellSelection.spellbook?.includes(selectedSpellForModal.slug) || false) ||
               (data.spellSelection.dailyPrepared?.includes(selectedSpellForModal.slug) || false))
            : false
        ) : false}
        canSelect={selectedSpellForModal ? (
          selectedSpellForModal.level === 0
            ? data.spellSelection.selectedCantrips.length < cantripsKnownAtLevel
            : spellcastingType === 'known'
            ? (data.spellSelection.knownSpells?.length || 0) < maxPreparedSpellsAtLevel
            : spellcastingType === 'prepared'
            ? (data.spellSelection.preparedSpells?.length || 0) < maxPreparedSpellsAtLevel
            : spellcastingType === 'wizard'
            ? (((data.spellSelection.spellbook?.length || 0) < 6) ||
               ((data.spellSelection.dailyPrepared?.length || 0) < getMaxPreparedSpells(data.abilities, 'INT', data.level)))
            : false
        ) : false}
      />
    </div>
  );
};