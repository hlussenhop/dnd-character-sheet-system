import React, { useState, useMemo, useCallback } from 'react';
import { X, Plus, Minus, PencilRuler, Sparkles } from 'lucide-react';
import { Character, CustomItem } from '../../types/dnd';
import { CustomItemModal } from './CustomItemModal';
import { loadEquipment } from '../../services/dataService';
import { useMagicItemIndex } from '../../hooks/useMagicItemIndex';
import { spellScrollIndex } from '../../utils/spellScrolls';
import { EMPTY_ITEM_FILTERS, filterLibraryItems, gearLibraryItems, magicLibraryItems, type ItemLibraryFilters } from '../../utils/itemLibrary';
import { ItemFilters } from '../ItemLibrary/ItemFilters';

interface EquipmentManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  onAddItems: (items: { equipmentSlug: string; quantity: number; kind?: 'gear' | 'magic' | 'custom'; customItem?: CustomItem }[]) => void;
}

interface PendingItem {
  equipmentSlug: string;
  quantity: number;
  name: string;
  kind: 'gear' | 'magic' | 'custom';
  customItem?: CustomItem;
}

const PAGE = 60;

export const EquipmentManagerModal: React.FC<EquipmentManagerModalProps> = ({
  isOpen,
  onClose,
  character,
  onAddItems,
}) => {
  const [filters, setFilters] = useState<ItemLibraryFilters>({ ...EMPTY_ITEM_FILTERS, edition: character.edition });
  const changeFilters = useCallback((next: ItemLibraryFilters) => {
    setFilters({ ...next, edition: character.edition });
  }, [character.edition]);
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [tooltipData, setTooltipData] = useState<{
    presetName: string;
    items: { equipmentSlug: string; quantity: number }[];
    position: { x: number; y: number };
  } | null>(null);

  const allEquipment = useMemo(() => loadEquipment(), []);
  const magicIndex = useMagicItemIndex();
  const library = useMemo(() => [
    ...gearLibraryItems(allEquipment),
    ...magicLibraryItems(magicIndex ?? []),
    ...magicLibraryItems(spellScrollIndex()),
  ].filter(item => item.edition === character.edition), [allEquipment, magicIndex, character.edition]);
  const results = useMemo(
    () => filterLibraryItems(library, { ...filters, edition: character.edition }),
    [library, filters, character.edition],
  );
  const filterKey = JSON.stringify({ ...filters, edition: character.edition });
  const [page, setPage] = useState({ key: '', extra: 0 });
  const extra = page.key === filterKey ? page.extra : 0;
  const visible = results.slice(0, PAGE + extra);

  // Get current inventory quantities
  const getCurrentQuantity = (slug: string, kind: 'gear' | 'magic'): number => {
    const item = character.inventory?.find(row => (
      kind === 'magic' ? row.magicItemSlug === slug : row.equipmentSlug === slug && !row.magicItemSlug
    ));
    return item?.quantity || 0;
  };

  const samePending = (item: PendingItem, slug: string, kind: PendingItem['kind']) => (
    item.equipmentSlug === slug && item.kind === kind
  );

  const addToPending = (slug: string, name: string, kind: 'gear' | 'magic') => {
    setPendingItems(prev => {
      if (!prev.some(item => samePending(item, slug, kind))) {
        return [...prev, { equipmentSlug: slug, quantity: 1, name, kind }];
      }
      return prev.map(item => (
        samePending(item, slug, kind) ? { ...item, quantity: item.quantity + 1 } : item
      ));
    });
  };

  const updatePendingQuantity = (slug: string, kind: PendingItem['kind'], quantity: number) => {
    setPendingItems(prev => (
      quantity <= 0
        ? prev.filter(item => !samePending(item, slug, kind))
        : prev.map(item => (samePending(item, slug, kind) ? { ...item, quantity } : item))
    ));
  };

  // Add all pending items to inventory
  const addPendingItems = () => {
    if (pendingItems.length > 0) {
      onAddItems(pendingItems.map(item => ({
        equipmentSlug: item.equipmentSlug,
        quantity: item.quantity,
        kind: item.kind,
        customItem: item.customItem,
      })));
      setPendingItems([]);
      onClose();
    }
  };

  // Quick add presets
  const quickAddPresets = {
    'Basic Adventuring Gear': [
      { equipmentSlug: 'backpack', quantity: 1 },
      { equipmentSlug: 'rations-1-day', quantity: 5 },
      { equipmentSlug: 'waterskin', quantity: 1 },
      { equipmentSlug: 'torch', quantity: 10 }
    ],
    'Common Loot': [
      { equipmentSlug: 'gold-piece', quantity: 25 },
      { equipmentSlug: 'shortsword', quantity: 1 },
      { equipmentSlug: 'leather', quantity: 1 }
    ],
    'Quest Reward': [
      { equipmentSlug: 'gold-piece', quantity: 50 },
      { equipmentSlug: 'potion-of-healing', quantity: 1 }
    ],
    "Delver's Pack": [
      { equipmentSlug: 'crowbar', quantity: 1 },
      { equipmentSlug: 'chalk-1-piece', quantity: 5 },
      { equipmentSlug: 'thieves-tools', quantity: 1 },
      { equipmentSlug: 'healers-kit', quantity: 1 },
      { equipmentSlug: 'signal-whistle', quantity: 1 }
    ],
    "Cheap Tricks Pack": [
      { equipmentSlug: 'ball-bearings', quantity: 1 },
      { equipmentSlug: 'caltrops', quantity: 20 }
    ],
    "Wilderness Survivor Kit": [
      { equipmentSlug: 'bedroll', quantity: 1 },
      { equipmentSlug: 'fishing-tackle', quantity: 1 },
      { equipmentSlug: 'hunting-trap', quantity: 1 },
      { equipmentSlug: 'antitoxin', quantity: 2 }
    ],
    "Urban Infiltrator Kit": [
      { equipmentSlug: 'manacles', quantity: 1 },
      { equipmentSlug: 'crowbar', quantity: 1 },
      { equipmentSlug: 'sealing-wax', quantity: 1 },
      { equipmentSlug: 'soap', quantity: 1 }
    ],
    "Vampire Hunter Kit": [
      { equipmentSlug: 'holy-water-flask', quantity: 5 },
      { equipmentSlug: 'dagger', quantity: 1 },
      { equipmentSlug: 'oil-flask', quantity: 5 },
      { equipmentSlug: 'healers-kit', quantity: 1 }
    ]
  };

  const applyQuickPreset = (presetName: string) => {
    const preset = quickAddPresets[presetName as keyof typeof quickAddPresets];
    if (preset) {
      onAddItems(preset);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-theme-secondary border border-theme-primary rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 p-6 border-b border-theme-primary">
          <h2 className="text-2xl font-bold text-theme-primary">Equipment Manager</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCreatingCustom(true)}
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg flex items-center gap-2 transition-colors text-sm"
              title="Make your own item"
            >
              <PencilRuler className="w-4 h-4" />
              Custom Item
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-theme-tertiary rounded-lg transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 max-h-[calc(90vh-11rem)] flex-1 overflow-hidden">
          {/* Main Content */}
          <div className="flex-1 p-6 overflow-y-auto">
            <div className="mb-6">
              <ItemFilters
                items={library}
                filters={{ ...filters, edition: character.edition }}
                showEdition={false}
                onChange={changeFilters}
              />
            </div>

            {!magicIndex && (
              <p className="mb-3 text-sm text-theme-muted">Magic items are still loading. Gear is ready to filter.</p>
            )}
            <p className="mb-3 text-sm text-theme-muted">
              {results.length} item{results.length === 1 ? '' : 's'}
            </p>

            {/* Equipment Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {visible.map(item => {
                const currentQty = getCurrentQuantity(item.slug, item.kind);
                const pendingItem = pendingItems.find(pending => samePending(pending, item.slug, item.kind));
                return (
                  <div key={`${item.kind}:${item.slug}`} className="bg-theme-tertiary/50 p-4 rounded-lg border border-theme-primary">
                    <div className="flex items-start justify-between mb-2 gap-2">
                      <div className="flex-1">
                        <h3 className="font-semibold text-theme-primary text-sm">{item.name}</h3>
                        <p className="text-xs text-theme-muted capitalize">
                          {item.category}
                          {item.rarity ? ` • ${item.rarity}` : ''}
                          {item.kind === 'magic' ? ' • Magic' : ''}
                        </p>
                      </div>
                      {currentQty > 0 && (
                        <span className="text-xs bg-accent-green px-2 py-1 rounded">Owned: {currentQty}</span>
                      )}
                    </div>
                    <div className="text-xs text-theme-muted mb-3">{item.summary}</div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => addToPending(item.slug, item.name, item.kind)}
                        className="px-3 py-1 bg-accent-green hover:bg-accent-green-dark text-white text-xs rounded transition-colors"
                      >
                        Add
                      </button>
                      {item.kind === 'magic' && <Sparkles className="w-3.5 h-3.5 text-accent-yellow" />}
                      {pendingItem && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => updatePendingQuantity(item.slug, item.kind, pendingItem.quantity - 1)}
                            className="w-6 h-6 bg-red-600 hover:bg-red-700 text-white rounded flex items-center justify-center text-xs"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-sm font-medium min-w-[2rem] text-center">{pendingItem.quantity}</span>
                          <button
                            onClick={() => updatePendingQuantity(item.slug, item.kind, pendingItem.quantity + 1)}
                            className="w-6 h-6 bg-green-600 hover:bg-green-700 text-white rounded flex items-center justify-center text-xs"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {visible.length < results.length && (
              <div className="mb-6 text-center">
                <button
                  type="button"
                  onClick={() => setPage({ key: filterKey, extra: extra + PAGE })}
                  className="px-4 py-2 bg-theme-tertiary text-theme-primary rounded-lg hover:bg-theme-quaternary transition-colors"
                >
                  Show {Math.min(PAGE, results.length - visible.length)} more
                  <span className="text-theme-muted"> ({results.length - visible.length} left)</span>
                </button>
              </div>
            )}

            {results.length === 0 && (
              <div className="text-center py-8 text-theme-muted">
                No equipment found matching your search.
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="w-80 border-l border-theme-primary p-6 overflow-y-auto">
            {/* Pending Items */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-theme-primary mb-3">Items to Add</h3>
              {pendingItems.length > 0 ? (
                <div className="space-y-2">
                  {pendingItems.map(item => (
                    <div key={`${item.kind}:${item.equipmentSlug}`} className="flex items-center justify-between bg-theme-tertiary/50 p-2 rounded">
                      <div className="flex-1">
                        <div className="font-medium text-sm text-theme-primary">{item.name}</div>
                        <div className="text-xs text-theme-muted">×{item.quantity}</div>
                      </div>
                      <button
                        onClick={() => updatePendingQuantity(item.equipmentSlug, item.kind, 0)}
                        className="text-red-400 hover:text-red-300"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-theme-muted italic">No items selected</div>
              )}
            </div>

            {/* Quick Presets */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-theme-primary mb-3">Quick Add</h3>
              <div className="space-y-2">
                {Object.entries(quickAddPresets).map(([presetName, items]) => (
                  <button
                    key={presetName}
                    onClick={() => applyQuickPreset(presetName)}
                    onMouseEnter={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTooltipData({
                        presetName,
                        items,
                        position: { x: rect.right + 10, y: rect.top }
                      });
                    }}
                    onMouseLeave={() => setTooltipData(null)}
                    className="w-full p-3 bg-theme-tertiary hover:bg-theme-hover rounded-lg text-left transition-colors"
                  >
                    <div className="font-medium text-theme-primary text-sm">{presetName}</div>
                    <div className="text-xs text-theme-muted mt-1">
                      {items.length} item{items.length !== 1 ? 's' : ''}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap justify-between items-center gap-3 p-6 border-t border-theme-primary">
          <div className="text-sm text-theme-muted">
            {pendingItems.length > 0 && `${pendingItems.length} item${pendingItems.length !== 1 ? 's' : ''} ready to add`}
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-theme-quaternary hover:bg-theme-hover rounded-lg text-theme-primary transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={addPendingItems}
              disabled={pendingItems.length === 0}
              className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-lg text-white transition-colors ${
                pendingItems.length > 0
                  ? 'bg-accent-green hover:bg-accent-green-dark'
                  : 'bg-gray-600 cursor-not-allowed'
              }`}
            >
              Add to Inventory ({pendingItems.reduce((sum, item) => sum + item.quantity, 0)})
            </button>
          </div>
        </div>

        {/* Preset Tooltip */}
        {tooltipData && (
          <div
            className="fixed z-50 bg-theme-secondary border border-theme-primary rounded-lg shadow-lg p-3 max-w-xs"
            style={{
              left: tooltipData.position.x,
              top: tooltipData.position.y,
              pointerEvents: 'none'
            }}
          >
            <div className="text-sm font-medium text-theme-primary mb-2">{tooltipData.presetName}</div>
            <div className="space-y-1">
              {tooltipData.items.map((item, index) => {
                const equipment = allEquipment.find(eq => eq.slug === item.equipmentSlug);
                return (
                  <div key={index} className="text-xs text-theme-muted">
                    • {equipment?.name || item.equipmentSlug} ×{item.quantity}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {creatingCustom && (
        <CustomItemModal
          description="It joins the items waiting to be added"
          submitLabel="Add to list"
          onClose={() => setCreatingCustom(false)}
          onSave={(item, quantity) => {
            const name = item.name.trim() || 'Custom item';
            setPendingItems(prev => [...prev, {
              equipmentSlug: `custom:${crypto.randomUUID()}`,
              quantity,
              name,
              kind: 'custom',
              customItem: { ...item, name },
            }]);
            setCreatingCustom(false);
          }}
        />
      )}
    </div>
  );
};
