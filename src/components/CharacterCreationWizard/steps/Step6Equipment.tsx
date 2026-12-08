import React from 'react';
import { ArrowLeft, ArrowRight, Shuffle, ChevronDown } from 'lucide-react';
import { StepProps } from '../types/wizard.types';
import { EquipmentChoice, EquipmentItem, TrinketData } from '../../../types/dnd';
import { getBackground, loadEquipment } from '../../../services/dataService';
import { findEquipmentByName } from '../../../utils/equipmentMatching';
import {
  buildStartingEquipmentChoices,
  choicesMatchClass,
  isChoiceComplete,
  PICK_LABELS,
  pickOptions,
  randomizeStartingEquipment,
  setChoicePick,
} from '../../../utils/startingEquipment';
import { getAverageStartingWealth, rollStartingWealth } from '../../../services/equipmentService';
import { EquipmentShop } from '../components/EquipmentShop';
import { TrinketRoller } from '../components/TrinketRoller';
import { PurchasedItem } from '../../../types/equipment';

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

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

/** One line of starting gear. A pack can be opened to show its kit. */
const GearLine: React.FC<{ item: EquipmentItem }> = ({ item }) => {
  const [open, setOpen] = React.useState(false);
  const contents = item.slug ? loadEquipment().find(eq => eq.slug === item.slug)?.contents : undefined;
  if (item.type === 'coins') {
    return <div className="text-sm text-accent-yellow-light">{item.quantity} gp</div>;
  }
  return (
    <div className="text-sm">
      <div className="flex items-center gap-1">
        <span className="text-white font-medium">{item.name}</span>
        {item.quantity > 1 && <span className="text-theme-muted">x{item.quantity}</span>}
        {contents && contents.length > 0 && (
          <button
            type="button"
            aria-label={open ? `Hide ${item.name} contents` : `Show ${item.name} contents`}
            onClick={event => { event.stopPropagation(); setOpen(!open); }}
            className="p-0.5 hover:bg-theme-quaternary rounded"
          >
            <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>
      {open && contents && (
        <ul className="ml-3 mt-1 text-xs text-theme-tertiary space-y-0.5">
          {contents.map(line => (
            <li key={line.item_index}>• {line.item_name}{line.quantity > 1 ? ` x${line.quantity}` : ''}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** Fighter loadouts from the 2014 choices: [choice index, option index, picks for that option]. */
const FIGHTER_BUILDS: Record<string, { name: string; description: string; result: string; options: number[]; picks: Record<number, string[]> }> = {
  defender: {
    name: 'The Defender (Tank)',
    description: "Highest Armor Class at level 1. You are the party's protector.",
    result: 'Chain mail, longsword and shield, light crossbow',
    options: [0, 0, 0, 0],
    picks: { 1: ['Longsword'] },
  },
  striker: {
    name: 'The Striker (Two-Handed Damage)',
    description: 'Maximum damage output, giving up the shield for power.',
    result: 'Chain mail, greatsword, longsword, two handaxes',
    options: [0, 1, 1, 0],
    picks: { 1: ['Greatsword', 'Longsword'] },
  },
  archer: {
    name: 'The Archer (Dexterity-Based)',
    description: 'Ranged combat specialist using high Dexterity.',
    result: 'Leather armor, longbow, rapier and shield',
    options: [1, 0, 0, 1],
    picks: { 1: ['Rapier'] },
  },
};

export const Step6Equipment: React.FC<StepProps & { skipToStep?: (step: number) => void }> = ({
  data,
  updateData,
  nextStep,
  prevStep,
  skipToStep,
  getNextStepLabel
}) => {
  const is2024 = data.edition === '2024';
  const baseClass = data.classSlug.replace(/-2024$/, '');
  const background = getBackground(data.background);
  const choices = React.useMemo(() => data.equipmentChoices ?? [], [data.equipmentChoices]);

  // Class gear is rebuilt from the book whenever the class or edition changes
  React.useEffect(() => {
    if (!data.classSlug || choicesMatchClass(data.equipmentChoices, data.classSlug, data.edition)) return;
    const built = buildStartingEquipmentChoices(data.classSlug, data.edition);
    if (built.length === 0 && !data.equipmentChoices?.length) return;
    updateData({
      equipmentChoices: built,
      equipmentChoice: null,
      equipmentGold: 0,
      startingInventory: [],
    });
  }, [data.classSlug, data.edition, data.equipmentChoices, updateData]);

  const takesWealth = !is2024 && data.equipmentChoice === 'gold';
  const gold = data.equipmentGold ?? 0;
  const [rolled, setRolled] = React.useState(takesWealth && (gold > 0 || Boolean(data.startingInventory?.length)));
  const [shopping, setShopping] = React.useState(false);
  const [selectedFighterBuild, setSelectedFighterBuild] = React.useState<string | null>(null);
  const [rolledTrinket, setRolledTrinket] = React.useState<TrinketData | null>(data.selectedTrinket || null);
  const [missingChoices, setMissingChoices] = React.useState<number[]>([]);
  const [showMissingChoicesModal, setShowMissingChoicesModal] = React.useState(false);

  const setChoices = (next: EquipmentChoice[]) => updateData({ equipmentChoices: next });

  const selectOption = (choiceId: string, optionIdx: number) =>
    setChoices(choices.map(choice => choice.choiceId === choiceId ? { ...choice, selected: optionIdx } : choice));

  const selectPick = (choiceId: string, optionIdx: number, itemIdx: number, slug: string) => {
    const equipment = loadEquipment().find(eq => eq.slug === slug);
    if (equipment) setChoices(setChoicePick(choices, choiceId, optionIdx, itemIdx, equipment));
  };

  const handleFighterBuildSelect = (buildKey: string) => {
    const build = FIGHTER_BUILDS[buildKey];
    let next: EquipmentChoice[] = choices.map((choice, index) => ({ ...choice, selected: build.options[index] ?? 0 }));
    Object.entries(build.picks).forEach(([choiceIndex, names]) => {
      const choice = next[Number(choiceIndex)];
      if (!choice || choice.selected === null) return;
      const option = choice.options[choice.selected];
      let nameAt = 0;
      option.forEach((item, itemIdx) => {
        if (!item.pick) return;
        const equipment = pickOptions(item.pick, data.edition).find(eq => eq.name === names[nameAt]);
        nameAt += 1;
        if (equipment) next = setChoicePick(next, choice.choiceId, choice.selected as number, itemIdx, equipment);
      });
    });
    setChoices(next);
    setSelectedFighterBuild(buildKey);
  };

  const chooseGear = () => {
    setRolled(false);
    setShopping(false);
    updateData({ equipmentChoice: null, equipmentGold: 0, startingInventory: [] });
  };

  const takeWealth = (amount: number) => {
    setRolled(true);
    setShopping(true);
    updateData({ equipmentChoice: 'gold', equipmentGold: amount, startingInventory: [] });
  };

  /** Purchases join what was already bought and come out of the gold that is left. */
  const finishShopping = (purchased: PurchasedItem[]) => {
    const spent = purchased.reduce((sum, item) => sum + item.cost_gp * item.quantity, 0);
    const startingInventory = (data.startingInventory ?? []).map(row => ({ ...row }));
    purchased.forEach(item => {
      const equipment = findEquipmentByName(item.name, data.edition);
      if (!equipment) return;
      const existing = startingInventory.find(row => row.equipmentSlug === equipment.slug);
      if (existing) existing.quantity += item.quantity;
      else startingInventory.push({ equipmentSlug: equipment.slug, quantity: item.quantity, equipped: false });
    });
    updateData({ startingInventory, equipmentGold: Math.round((gold - spent) * 100) / 100 });
    setShopping(false);
  };

  const allChoicesMade = takesWealth ? rolled : choices.every(isChoiceComplete);
  const missing = () => choices.map((choice, index) => (isChoiceComplete(choice) ? 0 : index + 1)).filter(Boolean);

  const tryContinue = (go: () => void) => {
    if (allChoicesMade) {
      go();
      return;
    }
    setMissingChoices(missing());
    setShowMissingChoicesModal(true);
  };

  const backgroundItems = Array.isArray(background?.equipment)
    ? background.equipment
    : background?.equipment ? [background.equipment] : [];

  return (
    <div className='space-y-6'>
      <div className='flex justify-between items-start'>
        <div className='flex-1'>
          <h3 className='text-xl font-bold text-red-300'>Select Starting Equipment</h3>
          <p className="text-sm text-theme-muted mt-1">
            {is2024
              ? 'Your class and your background each offer a set of gear or gold instead.'
              : 'Take the equipment your class and background give you, or roll starting wealth and buy your own.'}
          </p>
        </div>
        <RandomizeButton
          onClick={() => {
            const equipment = randomizeStartingEquipment(data.classSlug, data.edition);
            setRolled(false);
            setShopping(false);
            updateData({
              equipmentChoices: equipment.equipmentChoices,
              equipmentChoice: equipment.equipmentChoice,
              equipmentGold: equipment.equipmentGold,
              startingInventory: equipment.startingInventory,
            });
          }}
          title="Randomize equipment choices"
        />
      </div>

      {!is2024 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            onClick={chooseGear}
            className={`p-4 rounded-lg border-2 transition-all text-left ${
              !takesWealth ? 'bg-accent-green-darker border-accent-green' : 'bg-theme-tertiary border-theme-primary hover:border-theme-secondary'
            }`}
          >
            <h5 className="font-semibold text-accent-green-light mb-1">Starting Equipment</h5>
            <p className="text-sm text-theme-tertiary">The gear listed for your class plus your background's equipment.</p>
          </button>
          <button
            onClick={() => {
              if (!takesWealth) {
                setRolled(false);
                updateData({ equipmentChoice: 'gold', equipmentGold: 0, startingInventory: [] });
              }
            }}
            className={`p-4 rounded-lg border-2 transition-all text-left ${
              takesWealth ? 'bg-accent-blue-darker border-accent-blue' : 'bg-theme-tertiary border-theme-primary hover:border-theme-secondary'
            }`}
          >
            <h5 className="font-semibold text-accent-blue-light mb-1">Starting Wealth</h5>
            <p className="text-sm text-theme-tertiary">
              Give up all class and background gear, roll gold, and buy your own.
            </p>
          </button>
        </div>
      )}

      {takesWealth && (
        <div className="space-y-4">
          {!rolled ? (
            <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4 space-y-4">
              <h4 className="text-lg font-bold text-accent-yellow-light">Roll Starting Wealth</h4>
              <p className="text-sm text-theme-muted">Roll your class's starting gold, or take the average.</p>
              <div className="flex gap-3">
                <button
                  onClick={() => takeWealth(rollStartingWealth(data.classSlug))}
                  className="px-4 py-2 bg-accent-purple hover:bg-accent-purple-light rounded-lg text-white font-medium"
                >
                  Roll for Gold
                </button>
                <button
                  onClick={() => takeWealth(getAverageStartingWealth(data.classSlug))}
                  className="px-4 py-2 bg-accent-blue hover:bg-accent-blue-dark rounded-lg text-white font-medium"
                >
                  Take Average
                </button>
              </div>
            </div>
          ) : shopping ? (
            <EquipmentShop
              startingGold={gold}
              onPurchaseComplete={finishShopping}
              onBack={() => setShopping(false)}
            />
          ) : (
            <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4 space-y-2">
              <h4 className="font-semibold text-accent-yellow-light">Starting Wealth</h4>
              {(data.startingInventory ?? []).length > 0 ? (
                <ul className="text-sm text-theme-tertiary space-y-0.5">
                  {(data.startingInventory ?? []).map(row => (
                    <li key={row.equipmentSlug}>
                      • {loadEquipment().find(eq => eq.slug === row.equipmentSlug)?.name ?? row.equipmentSlug}
                      {row.quantity > 1 ? ` x${row.quantity}` : ''}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-theme-muted">Nothing bought yet.</p>
              )}
              <p className="text-sm text-accent-yellow-light">{gold} gp left</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setShopping(true)}
                  className="px-3 py-1.5 bg-accent-blue hover:bg-accent-blue-dark rounded-lg text-white text-sm"
                >
                  Buy more
                </button>
                <button
                  onClick={() => setRolled(false)}
                  className="px-3 py-1.5 bg-theme-quaternary hover:bg-theme-hover rounded-lg text-white text-sm"
                >
                  Roll again
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {!takesWealth && choices.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-lg font-bold text-accent-yellow-light">Class Equipment</h4>
          {choices.map((choice, idx) => (
            <div key={choice.choiceId} className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4 space-y-3">
              <h5 className="font-semibold text-accent-yellow-light">
                {choices.length > 1 ? `${idx + 1}. ` : ''}{choice.options.length > 1 ? choice.description : 'Included'}
              </h5>
              <div className={`grid grid-cols-1 ${choice.options.length > 1 ? 'md:grid-cols-2' : ''} gap-3`}>
                {choice.options.map((option, optionIdx) => {
                  const selected = choice.selected === optionIdx;
                  const multiple = choice.options.length > 1;
                  return (
                    <div
                      key={optionIdx}
                      className={`p-3 rounded-lg border-2 transition-all ${
                        multiple && selected ? 'bg-accent-blue-darker border-blue-500' : 'bg-theme-tertiary border-theme-primary'
                      }`}
                    >
                      {multiple && (
                        <button
                          type="button"
                          onClick={() => selectOption(choice.choiceId, optionIdx)}
                          aria-pressed={selected}
                          className="w-full text-left text-xs font-semibold text-theme-muted uppercase mb-2 hover:text-white"
                        >
                          {selected ? '● ' : '○ '}Option {OPTION_LETTERS[optionIdx] ?? optionIdx + 1}
                        </button>
                      )}
                      <div
                        className={`space-y-1 ${multiple ? 'cursor-pointer' : ''}`}
                        onClick={() => multiple && !selected && selectOption(choice.choiceId, optionIdx)}
                      >
                        {option.map((item, itemIdx) => item.pick ? (
                          <label key={itemIdx} className="block text-sm">
                            <span className="text-theme-muted text-xs">{PICK_LABELS[item.pick]}</span>
                            <select
                              value={item.slug ?? ''}
                              onClick={event => event.stopPropagation()}
                              onChange={event => {
                                if (!selected) selectOption(choice.choiceId, optionIdx);
                                selectPick(choice.choiceId, optionIdx, itemIdx, event.target.value);
                              }}
                              className="mt-0.5 w-full bg-theme-secondary border border-theme-primary rounded px-2 py-1 text-white"
                            >
                              {!item.slug && <option value="">Choose…</option>}
                              {pickOptions(item.pick, data.edition).map(eq => (
                                <option key={eq.slug} value={eq.slug}>{eq.name}</option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <GearLine key={itemIdx} item={item} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {!takesWealth && backgroundItems.length > 0 && (
        is2024 ? (
          <div className="bg-theme-secondary/50 border border-theme-primary rounded-lg p-4 space-y-3">
            <h4 className="text-lg font-bold text-accent-yellow-light">Background Equipment ({background?.name})</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <button
                onClick={() => updateData({ equipmentChoice: 'background', equipmentGold: 0 })}
                className={`p-3 rounded-lg border-2 transition-all text-left ${
                  data.equipmentChoice !== 'gold' ? 'bg-accent-green-darker border-accent-green' : 'bg-theme-tertiary border-theme-primary hover:border-theme-secondary'
                }`}
              >
                <div className="text-xs font-semibold text-theme-muted uppercase mb-2">Option A</div>
                {backgroundItems.map((item, index) => (
                  <div key={index} className="text-sm text-theme-primary">• {item}</div>
                ))}
              </button>
              <button
                onClick={() => updateData({ equipmentChoice: 'gold', equipmentGold: 50 })}
                className={`p-3 rounded-lg border-2 transition-all text-left ${
                  data.equipmentChoice === 'gold' ? 'bg-accent-blue-darker border-accent-blue' : 'bg-theme-tertiary border-theme-primary hover:border-theme-secondary'
                }`}
              >
                <div className="text-xs font-semibold text-theme-muted uppercase mb-2">Option B</div>
                <div className="text-sm text-accent-yellow-light">50 gp</div>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-3 bg-accent-green-darker/20 border border-accent-green-dark rounded-lg">
            <div className="text-xs font-semibold text-accent-green-light mb-2">
              Background Equipment ({background?.name}):
            </div>
            <div className="space-y-1">
              {backgroundItems.map((item, index) => (
                <div key={index} className="text-sm text-theme-tertiary">• {item}</div>
              ))}
            </div>
          </div>
        )
      )}

      {!allChoicesMade && (
        <div className="text-xs text-accent-yellow-light">
          {takesWealth ? 'Roll or take your starting wealth before continuing' : 'Please make all equipment choices before continuing'}
        </div>
      )}

      {baseClass === 'fighter' && !is2024 && !takesWealth && (
        <div className="bg-theme-tertiary/50 border border-theme-primary rounded-lg p-4 space-y-4">
          <h4 className="text-lg font-bold text-accent-yellow-light">Fighter Build Recommendations</h4>
          <p className="text-xs text-theme-muted">
            Set the choices above for a playstyle.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {Object.entries(FIGHTER_BUILDS).map(([key, build]) => (
              <button
                key={key}
                onClick={() => handleFighterBuildSelect(key)}
                className={`border-2 rounded-lg p-3 text-left transition-all ${
                  selectedFighterBuild === key ? 'bg-accent-green-darker border-accent-green' : 'bg-theme-tertiary border-theme-primary hover:bg-theme-quaternary'
                }`}
              >
                <h5 className="font-semibold text-accent-green-light text-sm">{build.name}</h5>
                <p className="text-xs text-theme-tertiary mt-1">{build.description}</p>
                <p className="text-xs text-accent-yellow-light font-medium mt-2">{build.result}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      <TrinketRoller
        onTrinketSelected={(trinket) => {
          updateData({ selectedTrinket: trinket });
          setRolledTrinket(trinket);
        }}
        initialTrinket={rolledTrinket}
      />

      <div className='flex justify-between items-center gap-3'>
        <button onClick={prevStep} className="px-4 py-2 bg-theme-quaternary hover:bg-theme-hover rounded-lg text-white flex items-center">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </button>
        <button
          onClick={() => tryContinue(nextStep)}
          className="px-4 py-2 bg-accent-yellow-dark hover:bg-accent-yellow rounded-lg text-white flex items-center"
        >
          {getNextStepLabel?.() || 'Continue'} <ArrowRight className="w-4 h-4 ml-2" />
        </button>
        <button
          onClick={() => tryContinue(() => skipToStep?.(13))}
          className="px-4 py-2 bg-accent-red hover:bg-accent-red-light rounded-lg text-white flex items-center"
        >
          Skip to Traits <ArrowRight className="w-4 h-4 ml-2" />
        </button>
      </div>

      {showMissingChoicesModal && (
        <div className="fixed inset-0 backdrop-blur-md flex items-center justify-center z-50">
          <div className="bg-theme-secondary border border-theme-primary rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-bold text-accent-yellow-light mb-4">
              Equipment Choices Incomplete
            </h3>
            <p className="text-sm text-theme-tertiary mb-4">
              {takesWealth
                ? 'Roll or take your starting wealth first.'
                : `You still need to make the following equipment choice${missingChoices.length > 1 ? 's' : ''}:`}
            </p>
            {!takesWealth && (
              <ul className="text-sm text-theme-muted mb-6 space-y-1">
                {missingChoices.map(choiceNum => (
                  <li key={choiceNum} className="flex items-center">
                    <span className="text-accent-yellow-light mr-2">•</span>
                    Choice {choiceNum}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex justify-end">
              <button
                onClick={() => setShowMissingChoicesModal(false)}
                className="px-4 py-2 bg-accent-blue hover:bg-accent-blue-dark rounded-lg text-white font-medium"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
