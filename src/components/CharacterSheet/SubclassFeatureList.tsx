import React from 'react'
import { Character } from '../../types/dnd'
import { getClassEntries } from '../../utils/multiclass'
import { subclassFeatureGroups, SubclassFeatureRow } from '../../utils/subclassCatalog'

interface SubclassFeatureListProps {
  character: Character
  onFeatureClick?: (name: string) => void
  onUpdateCharacter?: (character: Character) => void
  variant?: 'sheet' | 'paper'
}

const choose = (
  character: Character,
  onUpdateCharacter: ((character: Character) => void) | undefined,
  key: string,
  optionId: string,
) => {
  if (!onUpdateCharacter || !optionId) return
  onUpdateCharacter({
    ...character,
    subclassFeatureChoices: { ...(character.subclassFeatureChoices ?? {}), [key]: optionId },
  })
}

const FeatureRow: React.FC<{
  character: Character
  row: SubclassFeatureRow
  onFeatureClick?: (name: string) => void
  onUpdateCharacter?: (character: Character) => void
  variant: 'sheet' | 'paper'
}> = ({ character, row, onFeatureClick, onUpdateCharacter, variant }) => {
  const paper = variant === 'paper'
  const chosen = row.choiceKey ? character.subclassFeatureChoices?.[row.choiceKey] : undefined
  const showPicker = !!row.options && !!row.choiceKey && !!onUpdateCharacter && (!chosen || row.repeatable)
  const levelBadge = (
    <span className={paper
      ? 'text-[9px] font-cinzel font-bold bg-[#8b4513] text-[#fcf6e3] px-1 py-0.5 rounded-sm shrink-0'
      : 'text-xs bg-purple-700 text-theme-primary px-1.5 py-0.5 rounded font-mono shrink-0'}
    >
      L{row.level}
    </span>
  )
  const nameClass = paper
    ? 'min-w-0 flex-1 p-0 text-left text-sm leading-snug font-cinzel font-bold text-[#1e140a]'
    : 'min-w-0 flex-1 p-0 text-left text-sm font-semibold leading-snug hover:text-accent-yellow-light transition-colors cursor-pointer'

  if (!row.options) {
    return (
      <div className="flex items-center gap-1.5">
        {levelBadge}
        <button type="button" onClick={() => onFeatureClick?.(row.name)} className={paper
          ? 'min-w-0 flex-1 p-0 text-left text-xs leading-snug homemade-apple-regular text-[#3d2817]'
          : 'min-w-0 flex-1 p-0 text-left leading-snug hover:text-accent-yellow-light transition-colors cursor-pointer'}
        >
          {row.name}
        </button>
      </div>
    )
  }

  return (
    <div className={paper
      ? 'rounded-sm border-2 border-[#1e140a] bg-[#f5ebd2]'
      : 'rounded-lg border border-purple-700/50 bg-theme-primary/40'}
    >
      <div className={paper
        ? 'flex items-center gap-2 border-b border-[#1e140a]/30 px-2.5 py-2'
        : 'flex items-center gap-2 border-b border-purple-700/40 bg-purple-950/40 px-2.5 py-2'}
      >
        {levelBadge}
        <button type="button" onClick={() => onFeatureClick?.(row.name)} className={nameClass}>
          {row.name}
        </button>
      </div>
      <div className="px-2.5 py-2">
        <div className={paper
          ? 'space-y-1 border-l-2 border-[#1e140a]/25 pl-2.5'
          : 'space-y-1 border-l-2 border-purple-700/50 pl-2.5'}
        >
          {row.options.map(option => (
            <div
              key={option.id}
              data-status={option.selected ? 'selected' : 'unselected'}
              className="flex items-center gap-2 px-2 py-1.5"
            >
              <span
                aria-hidden="true"
                className={paper
                  ? `h-2 w-2 shrink-0 rounded-full border ${option.selected ? 'border-[#8b4513] bg-[#8b4513]' : 'border-[#3d2817]/40'}`
                  : `h-2 w-2 shrink-0 rounded-full border ${option.selected ? 'border-accent-yellow-light bg-accent-yellow-light' : 'border-theme-disabled'}`}
              />
              <button
                type="button"
                onClick={() => onFeatureClick?.(option.label)}
                className={paper
                  ? `min-w-0 flex-1 p-0 text-left text-xs leading-snug homemade-apple-regular ${option.selected ? 'text-[#1e140a]' : 'text-[#3d2817]/70'}`
                  : `min-w-0 flex-1 p-0 text-left text-sm leading-snug hover:text-accent-yellow-light transition-colors cursor-pointer ${option.selected ? 'font-medium text-theme-primary' : 'text-theme-muted'}`}
              >
                {option.label}
              </button>
              <span className={paper
                ? `w-[4.75rem] shrink-0 whitespace-nowrap text-right text-[9px] font-cinzel uppercase leading-none tracking-wide ${option.selected ? 'text-[#8b4513]' : 'text-[#3d2817]/45'}`
                : `w-[4.75rem] shrink-0 whitespace-nowrap text-right text-[10px] font-semibold uppercase leading-none tracking-wide ${option.selected ? 'text-accent-yellow-light' : 'text-theme-disabled'}`}
              >
                {option.selected ? 'Selected' : 'Unselected'}
              </span>
            </div>
          ))}
        </div>
        {showPicker && (
          <select
            aria-label={`Choose ${row.name}`}
            value={chosen ?? ''}
            onChange={event => choose(character, onUpdateCharacter, row.choiceKey!, event.target.value)}
            className={paper
              ? 'mt-2 w-full rounded-sm border border-[#1e140a]/40 bg-[#fcf6e3] px-2 py-1 text-xs text-[#3d2817]'
              : 'mt-2 w-full rounded-lg border border-theme-primary bg-theme-primary px-2 py-1 text-sm text-theme-primary'}
          >
            <option value="">Choose one</option>
            {row.options.map(option => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        )}
      </div>
    </div>
  )
}

/** Subclass features grouped by level, with a choice menu's options nested under it. */
export const SubclassFeatureList: React.FC<SubclassFeatureListProps> = ({
  character,
  onFeatureClick,
  onUpdateCharacter,
  variant = 'sheet',
}) => {
  const entries = getClassEntries(character).filter(entry => entry.subclass)
  const groups = entries.flatMap(entry =>
    subclassFeatureGroups(entry.classSlug, entry.subclass, entry.level, character.subclassFeatureChoices)
      .map(group => ({ ...group, className: entry.class, classSlug: entry.classSlug })),
  )
  if (groups.length === 0) return null
  const showClass = entries.length > 1

  return (
    <div className="space-y-3">
      {groups.map((group, index) => {
        const classHeading = showClass && groups.findIndex(item => item.classSlug === group.classSlug) === index
          ? group.className
          : null
        return (
        <div key={`${group.classSlug}-${group.level}`} className="space-y-2.5">
          {classHeading && (
            <div className={variant === 'paper'
              ? 'text-[10px] font-cinzel font-bold text-[#8b4513] uppercase'
              : 'text-xs font-semibold text-accent-purple-light'}
            >
              {classHeading}
            </div>
          )}
          {group.rows.map(row => (
            <FeatureRow
              key={`${group.classSlug}-${row.level}-${row.name}`}
              character={character}
              row={row}
              onFeatureClick={onFeatureClick}
              onUpdateCharacter={onUpdateCharacter}
              variant={variant}
            />
          ))}
        </div>
        )
      })}
    </div>
  )
}
