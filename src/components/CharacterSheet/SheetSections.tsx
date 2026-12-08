import React, { useEffect, useState } from 'react';

export const SHEET_SECTION_ID = 'character-sheet';
export const FEATURES_SECTION_ID = 'character-features';
export const INVENTORY_SECTION_ID = 'character-inventory';
export const SPELLS_SECTION_ID = 'character-spells';
export const NOTES_SECTION_ID = 'character-notes';

interface SheetSectionsProps {
  showSpells: boolean;
  sheet: React.ReactNode;
  features: React.ReactNode;
  inventory: React.ReactNode;
  spells?: React.ReactNode;
  notes: React.ReactNode;
  variant?: 'sheet' | 'paper';
}

const Divider = () => (
  <div role="separator" className="border-b border-accent-red-dark" />
);

export const SheetSections: React.FC<SheetSectionsProps> = ({
  showSpells,
  sheet,
  features,
  inventory,
  spells,
  notes,
  variant = 'sheet',
}) => {
  const sections = [
    { id: SHEET_SECTION_ID, label: 'Sheet', content: sheet },
    { id: FEATURES_SECTION_ID, label: 'Features', content: features },
    { id: INVENTORY_SECTION_ID, label: 'Inventory', content: inventory },
    ...(showSpells ? [{ id: SPELLS_SECTION_ID, label: 'Spells', content: spells }] : []),
    { id: NOTES_SECTION_ID, label: 'Notes', content: notes },
  ];
  const [active, setActive] = useState(SHEET_SECTION_ID);
  const paper = variant === 'paper';

  useEffect(() => {
    const ids = [
      SHEET_SECTION_ID,
      FEATURES_SECTION_ID,
      INVENTORY_SECTION_ID,
      ...(showSpells ? [SPELLS_SECTION_ID] : []),
      NOTES_SECTION_ID,
    ];
    const nodes = ids
      .map(id => document.getElementById(id))
      .filter((node): node is HTMLElement => node !== null);
    if (nodes.length === 0) return undefined;
    const observer = new IntersectionObserver(entries => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((left, right) => right.intersectionRatio - left.intersectionRatio)[0];
      if (visible?.target.id) setActive(visible.target.id);
    }, { rootMargin: '-15% 0px -55% 0px', threshold: [0.15, 0.4] });
    nodes.forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [showSpells]);

  const jump = (id: string) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex items-start gap-3">
      <nav
        aria-label="Sheet sections"
        className="sticky top-4 z-20 flex shrink-0 flex-col gap-2"
      >
        {sections.map(section => {
          const selected = active === section.id;
          return (
            <button
              key={section.id}
              type="button"
              aria-current={selected ? 'true' : undefined}
              onClick={() => jump(section.id)}
              className={`rounded-lg px-3.5 py-2 text-base font-cinzel font-semibold tracking-wide [writing-mode:vertical-lr] ${
                selected
                  ? 'bg-red-600 text-white'
                  : paper
                    ? 'border border-[#1e140a] bg-[#fcf6e3] text-[#1e140a] hover:bg-[#f3e6c4]'
                    : 'bg-theme-secondary text-theme-muted hover:bg-theme-tertiary hover:text-white'
              }`}
            >
              {section.label}
            </button>
          );
        })}
      </nav>
      <div className="min-w-0 flex-1 space-y-10">
        {sections.map(section => (
          <section
            key={section.id}
            id={section.id}
            className={section.id === SHEET_SECTION_ID ? 'scroll-mt-4' : 'scroll-mt-8 space-y-8'}
          >
            {section.id !== SHEET_SECTION_ID && <Divider />}
            {section.content}
          </section>
        ))}
      </div>
    </div>
  );
};
