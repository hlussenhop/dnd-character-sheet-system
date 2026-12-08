import React from 'react';
import type { Character } from '../../types/dnd';
import {
  CANNON_MODES,
  armorerModels,
  artificerClassLevel,
  elixirCount,
  elixirEffects,
  infusedItemCap,
} from '../../utils/artificer';

interface ArtificerPanelProps {
  character: Character;
  onUpdateCharacter?: (character: Character) => void;
}

const subclassKey = (slug?: string | null): string => (slug ?? '').toLowerCase().replace(/-2024$/, '');

/** Uses, replicated items, and the subclass gadgets an Artificer tracks on the sheet. */
export const ArtificerPanel: React.FC<ArtificerPanelProps> = ({ character, onUpdateCharacter }) => {
  const level = artificerClassLevel(character);
  if (level < 1) return null;
  const update = (next: Character) => onUpdateCharacter?.(next);
  const resources = character.resources ?? [];
  const cap = infusedItemCap(level, character);
  const replicated = (character.inventory ?? []).filter(item => item.replicated).length;
  const key = subclassKey(character.subclass);
  const armorerExtra = key === 'armorer' && level >= 9
    ? (character.edition === '2024'
      ? ' One extra item must be armor.'
      : ' Two extra items must be pieces of Arcane Armor.')
    : '';
  const state = character.artificerState ?? {};

  const spend = (id: string, delta: number) => {
    update({
      ...character,
      resources: resources.map(resource => resource.id === id
        ? { ...resource, currentUses: Math.min(resource.maxUses, Math.max(0, (resource.currentUses ?? resource.maxUses) + delta)) }
        : resource),
    });
  };

  const toggleReplicated = (index: number) => {
    update({
      ...character,
      inventory: (character.inventory ?? []).map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        if (item.replicated) return { ...item, replicated: false };
        if (replicated >= cap) return item;
        return { ...item, replicated: true };
      }),
    });
  };

  const soul = resources.find(resource => resource.id === 'soul-of-artifice');
  const soulUses = soul ? (soul.currentUses ?? soul.maxUses) : 1;
  const endInfusion = () => {
    const inventory = [...(character.inventory ?? [])];
    const index = inventory.findIndex(item => item.replicated);
    if (index < 0 || soulUses < 1) return;
    inventory[index] = { ...inventory[index], replicated: false };
    const nextResources = soul
      ? resources.map(resource => resource.id === 'soul-of-artifice'
        ? { ...resource, currentUses: Math.max(0, (resource.currentUses ?? resource.maxUses) - 1) }
        : resource)
      : [...resources, { id: 'soul-of-artifice', name: 'Soul of Artifice', description: 'End one infusion to drop to 1 hit point instead of 0', maxUses: 1, currentUses: 0, rechargeType: 'long-rest' as const }];
    update({ ...character, hitPoints: 1, inventory, resources: nextResources });
  };

  return (
    <div className="p-4 bg-theme-secondary rounded-xl shadow-lg border-l-4 border-amber-500 space-y-4">
      <h3 className="text-lg font-bold text-amber-300">Artificer</h3>

      {resources.length > 0 && (
        <div className="space-y-2">
          {resources.map(resource => (
            <div key={resource.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="text-theme-primary">{resource.name}</span>
              <span className="flex items-center gap-2">
                <button type="button" className="px-2 py-0.5 rounded bg-theme-tertiary" onClick={() => spend(resource.id, -1)}>-</button>
                <span>{resource.currentUses ?? resource.maxUses} / {resource.maxUses}</span>
                <button type="button" className="px-2 py-0.5 rounded bg-theme-tertiary" onClick={() => spend(resource.id, 1)}>+</button>
              </span>
            </div>
          ))}
        </div>
      )}

      {cap > 0 && (
        <div>
          <div className="text-sm font-semibold text-theme-primary mb-1">
            {character.edition === '2024' ? 'Replicated items' : 'Infused items'} ({replicated} / {cap})
            {armorerExtra}
          </div>
          <div className="space-y-1">
            {(character.inventory ?? []).map((item, index) => (
              <label key={`${item.equipmentSlug}-${index}`} className="flex items-center gap-2 text-sm text-theme-secondary">
                <input
                  type="checkbox"
                  checked={item.replicated === true}
                  onChange={() => toggleReplicated(index)}
                />
                {item.customItem?.name || item.magicItemSlug || item.equipmentSlug}
              </label>
            ))}
          </div>
        </div>
      )}

      {key === 'alchemist' && (
        <div>
          <div className="text-sm font-semibold text-theme-primary mb-1">Experimental elixirs ({elixirCount(character.edition, level)})</div>
          {Array.from({ length: elixirCount(character.edition, level) }, (_, index) => (
            <select
              key={index}
              value={state.elixirs?.[index] ?? ''}
              onChange={event => {
                const elixirs = [...(state.elixirs ?? [])];
                elixirs[index] = event.target.value;
                update({ ...character, artificerState: { ...state, elixirs } });
              }}
              className="mt-1 w-full rounded border border-theme-border bg-theme-tertiary px-2 py-1 text-sm"
            >
              <option value="">Effect</option>
              {elixirEffects(character.edition).map(effect => <option key={effect} value={effect}>{effect}</option>)}
            </select>
          ))}
        </div>
      )}

      {key === 'armorer' && (
        <label className="block text-sm">
          <span className="font-semibold text-theme-primary">Arcane Armor model</span>
          <select
            value={state.armorModel ?? ''}
            onChange={event => update({ ...character, artificerState: { ...state, armorModel: event.target.value } })}
            className="mt-1 w-full rounded border border-theme-border bg-theme-tertiary px-2 py-1"
          >
            <option value="">Choose a model</option>
            {armorerModels(character.edition).map(model => <option key={model} value={model}>{model}</option>)}
          </select>
        </label>
      )}

      {key === 'artillerist' && (
        <div className="text-sm space-y-1">
          <div className="font-semibold text-theme-primary">
            {character.edition === '2024'
              ? 'Eldritch Cannon (lasts 1 hour)'
              : `Eldritch Cannon (AC 18, ${5 * level} HP)`}
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={state.cannon?.present === true}
              onChange={event => update({
                ...character,
                artificerState: { ...state, cannon: { present: event.target.checked, size: state.cannon?.size ?? 'Small', mode: state.cannon?.mode ?? CANNON_MODES[0] } },
              })}
            />
            Cannon present
          </label>
          {state.cannon?.present && (
            <div className="flex gap-2">
              <select
                value={state.cannon.size}
                onChange={event => update({ ...character, artificerState: { ...state, cannon: { ...state.cannon!, size: event.target.value as 'Small' | 'Tiny' } } })}
                className="rounded border border-theme-border bg-theme-tertiary px-2 py-1"
              >
                <option value="Small">Small</option>
                <option value="Tiny">Tiny</option>
              </select>
              {character.edition !== '2024' && (
                <select
                  value={state.cannon.mode}
                  onChange={event => update({ ...character, artificerState: { ...state, cannon: { ...state.cannon!, mode: event.target.value } } })}
                  className="rounded border border-theme-border bg-theme-tertiary px-2 py-1"
                >
                  {CANNON_MODES.map(mode => <option key={mode} value={mode}>{mode}</option>)}
                </select>
              )}
            </div>
          )}
        </div>
      )}

      {character.edition !== '2024' && level >= 20 && character.hitPoints === 0 && (
        <button
          type="button"
          className="px-3 py-1 rounded bg-theme-tertiary text-sm disabled:opacity-50"
          disabled={soulUses < 1 || replicated < 1}
          onClick={endInfusion}
        >
          End an infusion and drop to 1 hit point
        </button>
      )}

      {key === 'battle-smith' && (
        <label className="block text-sm">
          <span className="font-semibold text-theme-primary">
            Steel Defender ({character.edition === '2024' ? 'steel-defender-2024' : 'steel-defender'}) HP
          </span>
          <input
            type="number"
            min={0}
            value={state.defenderHp ?? ''}
            onChange={event => update({ ...character, artificerState: { ...state, defenderHp: Number(event.target.value) } })}
            className="mt-1 w-full rounded border border-theme-border bg-theme-tertiary px-2 py-1"
          />
        </label>
      )}
    </div>
  );
};
