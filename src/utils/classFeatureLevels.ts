import type { Character } from '../types/dnd'
import { getFeaturesByClass } from '../services/dataService'
import { getClassProgression } from './levelUpUtils'
import { getClassEntries } from './multiclass'
import { asList } from './normalizeCharacter'
import {
  getOptionalFeature,
  OPTIONAL_FEATURE_PROGRESSION,
  type OptionalFeature,
} from './optionalFeatures'

export interface LeveledFeature {
  name: string
  level: number
}

const dedupeHighest = (rows: LeveledFeature[]): LeveledFeature[] => {
  const byName = new Map<string, LeveledFeature>()
  rows.forEach(row => {
    const existing = byName.get(row.name)
    if (!existing || row.level > existing.level) byName.set(row.name, row)
  })
  return [...byName.values()]
}

/** Level this class feature was gained. A later copy named "Feature (18)" uses 18. The plain name uses the first level. */
export function classFeatureLevel(character: Character, name: string): number {
  const levelTag = name.match(/ \((\d+)\)$/)
  const stated = levelTag ? Number(levelTag[1]) : 0
  const withoutLevel = levelTag ? name.slice(0, name.length - levelTag[0].length) : name

  if (stated > 0) {
    let matched = false
    getClassEntries(character).forEach(entry => {
      const bare = withoutLevel.replace(new RegExp(` \\(${entry.class}\\)$`), '')
      const progression = getClassProgression(entry.classSlug, character.edition)
      if (progression?.features.some(feature =>
        feature.name === bare && feature.level === stated && feature.level <= entry.level
      )) matched = true
    })
    if (matched) return stated
  }

  let lowest = 0
  getClassEntries(character).forEach(entry => {
    const bare = withoutLevel.replace(new RegExp(` \\(${entry.class}\\)$`), '')
    const progression = getClassProgression(entry.classSlug, character.edition)
    const fromProgression = progression?.features
      .filter(feature => feature.level <= entry.level && (feature.name === bare || feature.name === withoutLevel))
      .map(feature => feature.level) ?? []
    const source = fromProgression.length > 0
      ? fromProgression
      : getFeaturesByClass(entry.classSlug, entry.level)
        .filter(feature => feature.name === bare || feature.name === withoutLevel)
        .map(feature => feature.level)
    source.forEach(level => {
      if (lowest === 0 || level < lowest) lowest = level
    })
  })
  return lowest
}

/** Class features to show, with the level each one was gained. */
export function sheetClassFeatures(character: Character): { classRows: LeveledFeature[]; otherRows: LeveledFeature[] } {
  const srd = dedupeHighest((character.srdFeatures?.classFeatures ?? []).map(feature => ({
    name: feature.name,
    level: feature.level,
  })))
  const traits = asList<string>(character.featuresAndTraits?.classFeatures).map(name => ({
    name,
    level: classFeatureLevel(character, name),
  }))
  if (srd.length === 0) return { classRows: traits, otherRows: [] }
  const shown = new Set(srd.map(row => row.name))
  return { classRows: srd, otherRows: traits.filter(row => !shown.has(row.name)) }
}

const featureTypeFor = (character: Character, feature: OptionalFeature): string => {
  const granted = new Set<string>()
  getClassEntries(character).forEach(entry => {
    OPTIONAL_FEATURE_PROGRESSION.forEach(row => {
      if (row.classSlug === entry.classSlug && row.edition === character.edition) granted.add(row.featureType)
    })
  })
  return feature.featureTypes.find(type => granted.has(type)) ?? feature.featureTypes[0] ?? ''
}

/** Levels at which this class gains another option of this kind, up to the class level. */
function gainLevels(character: Character, featureType: string): number[] {
  const levels: number[] = []
  getClassEntries(character).forEach(entry => {
    const rows = OPTIONAL_FEATURE_PROGRESSION.filter(row =>
      row.classSlug === entry.classSlug
      && row.edition === character.edition
      && row.featureType === featureType
      && (row.subclassSlug === null || row.subclassSlug === entry.subclass),
    )
    let previous = 0
    for (let level = 1; level <= entry.level; level += 1) {
      const known = rows.reduce((sum, row) => sum + (row.knownByLevel[level - 1] ?? 0), 0)
      for (let count = previous; count < known; count += 1) levels.push(level)
      previous = known
    }
  })
  if (levels.length > 0 || !featureType.startsWith('FS:')) return levels.sort((left, right) => left - right)

  getClassEntries(character).forEach(entry => {
    const style = getClassProgression(entry.classSlug, character.edition)?.features.find(feature =>
      feature.level <= entry.level && (
        feature.name === 'Fighting Style'
        || feature.choices?.some(choice => choice.type === 'fighting-style')
      ),
    )
    if (style) levels.push(style.level)
  })
  return levels.sort((left, right) => left - right)
}

/** Chosen class options, such as Archery, with the level they were gained. */
export function optionalFeatureRows(character: Character): LeveledFeature[] {
  const slugs = [...new Set([
    ...asList<string>(character.optionalFeatures),
    ...(character.fightingStyle ? [character.fightingStyle] : []),
    ...asList<string>(character.eldritchInvocations),
  ])]
  const chosen = slugs.flatMap(slug => {
    const feature = getOptionalFeature(slug, character.edition)
    return feature ? [{ slug, feature }] : []
  })
  const levelBySlug = new Map<string, number>()
  const byType = new Map<string, typeof chosen>()
  chosen.forEach(item => {
    const type = featureTypeFor(character, item.feature)
    const group = byType.get(type) ?? []
    group.push(item)
    byType.set(type, group)
  })
  byType.forEach((items, type) => {
    const levels = gainLevels(character, type)
    items.forEach((item, index) => {
      const level = levels[index] ?? levels[levels.length - 1] ?? 0
      if (level > 0) levelBySlug.set(item.slug, level)
    })
  })
  ;(character.levelHistory ?? []).forEach(record => {
    const picked = [...(record.optionalFeaturesChosen ?? []), record.fightingStyleChosen].filter((slug): slug is string => !!slug)
    picked.forEach(slug => levelBySlug.set(slug, record.classLevel ?? record.level))
  })
  return chosen.map(item => ({ name: item.feature.name, level: levelBySlug.get(item.slug) ?? 0 }))
}

/** Rows grouped by level, lowest first. A level of 0 stays in its own trailing group. */
export function groupFeaturesByLevel(rows: LeveledFeature[]): Array<{ level: number; rows: LeveledFeature[] }> {
  const groups = new Map<number, LeveledFeature[]>()
  rows.forEach(row => {
    const group = groups.get(row.level) ?? []
    group.push(row)
    groups.set(row.level, group)
  })
  return [...groups.entries()]
    .sort((left, right) => {
      if (left[0] === 0) return 1
      if (right[0] === 0) return -1
      return left[0] - right[0]
    })
    .map(([level, group]) => ({ level, rows: group }))
}
