import React from 'react'
import { groupFeaturesByLevel, LeveledFeature } from '../../utils/classFeatureLevels'

interface ClassFeatureListProps {
  rows: LeveledFeature[]
  onFeatureClick?: (name: string) => void
  variant?: 'sheet' | 'paper'
}

/** Class features grouped by the level they were gained. Each row carries its own L badge. */
export const ClassFeatureList: React.FC<ClassFeatureListProps> = ({
  rows,
  onFeatureClick,
  variant = 'sheet',
}) => {
  const paper = variant === 'paper'
  const groups = groupFeaturesByLevel(rows)
  if (groups.length === 0) return null

  return (
    <div className="space-y-3">
      {groups.map(group => (
        <div key={group.level} className="space-y-1.5">
          {group.rows.map(row => (
            <div key={`${group.level}-${row.name}`} className="flex items-center gap-2">
              {row.level > 0 && (
                <span className={paper
                  ? 'text-[9px] font-cinzel font-bold bg-[#8b4513] text-[#fcf6e3] px-1 py-0.5 rounded-sm shrink-0'
                  : 'text-xs bg-orange-700 text-theme-primary px-1.5 py-0.5 rounded font-mono shrink-0'}
                >
                  L{row.level}
                </span>
              )}
              <button
                type="button"
                onClick={() => onFeatureClick?.(row.name)}
                className={paper
                  ? 'min-w-0 flex-1 p-0 text-left text-xs leading-snug homemade-apple-regular text-[#3d2817]'
                  : 'min-w-0 flex-1 p-0 text-left text-sm leading-snug hover:text-accent-yellow-light transition-colors cursor-pointer'}
              >
                {row.name}
              </button>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
