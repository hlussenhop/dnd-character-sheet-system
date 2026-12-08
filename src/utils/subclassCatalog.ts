import subclassFeaturesByLevel from '../data/subclassFeaturesByLevel.json'
import type { Character } from '../types/dnd'
import { getClassEntries } from './multiclass'

interface CatalogFeature {
  level: number
  name: string
  description: string
}

interface CatalogSubclass {
  name?: string
  description?: string
  features?: CatalogFeature[]
}

const catalog = subclassFeaturesByLevel as Record<string, Record<string, CatalogSubclass>>

/** A feature is a menu only when its own text grants one feature or option. */
const MENU_PATTERNS = [
  /you gain one of the following features of your choice/i,
  /one of the following feature options of your choice/i,
  /you gain one of the following options of your choice/i,
  /you choose a totem spirit and gain its feature/i,
  /totem animal of your choice/i,
]

export interface SubclassFeatureOption {
  id: string
  label: string
  description: string
}

export interface SubclassFeatureMenu {
  key: string
  level: number
  name: string
  description: string
  options: SubclassFeatureOption[]
  /** The text lets the character replace this choice on a rest. */
  repeatable: boolean
}

export interface SubclassFeatureRow {
  level: number
  name: string
  description: string
  choiceKey?: string
  repeatable?: boolean
  options?: Array<SubclassFeatureOption & { selected: boolean }>
}

export interface SubclassFeatureGroup {
  level: number
  rows: SubclassFeatureRow[]
}

const featureSlug = (name: string, level: number) => {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${base}-${level}`
}

const subclassRecord = (classSlug?: string | null, subclassSlug?: string | null): CatalogSubclass | undefined => {
  if (!classSlug || !subclassSlug) return undefined
  return catalog[classSlug]?.[subclassSlug]
}

const featuresOf = (classSlug?: string | null, subclassSlug?: string | null): CatalogFeature[] =>
  subclassRecord(classSlug, subclassSlug)?.features ?? []

export function subclassFeatureChoiceKey(subclassSlug: string, name: string, level: number): string {
  return `${subclassSlug}|${name}|${level}`
}

/** The choice sentence is a per-use option when it is introduced by "Whenever". */
function isPerUseChoice(description: string, matchIndex: number): boolean {
  const before = description.slice(0, matchIndex)
  const sentenceStart = Math.max(before.lastIndexOf('.'), before.lastIndexOf('\n'))
  return /^whenever\b/i.test(before.slice(sentenceStart + 1).trim())
}

function isChoiceMenu(description: string): boolean {
  return MENU_PATTERNS.some(pattern => {
    const match = pattern.exec(description)
    return !!match && match.index !== undefined && !isPerUseChoice(description, match.index)
  })
}

/** A feature that grants itself at this level, such as Spirit Seeker, is not an option of the menu. */
function grantsItself(description: string): boolean {
  const head = description.slice(0, 240)
  return /\bat \d+(st|nd|rd|th) level\b/i.test(head) || /^\d+(st|nd|rd|th)-level\b/i.test(head)
}

function isRepeatable(description: string): boolean {
  return /replace the chosen option|can change your choice/i.test(description)
}

function firstSentence(paragraph: string): string {
  const match = paragraph.match(/^.*?[.!?](?=\s|$)/)
  return (match?.[0] ?? paragraph).trim()
}

/** Options the book wrote as paragraphs after the choice sentence. */
function inlineOptions(description: string): SubclassFeatureOption[] {
  const paragraphs = description.split(/\n\n+/).map(paragraph => paragraph.trim()).filter(Boolean)
  return paragraphs.slice(1).flatMap((paragraph, index) => {
    if (/^whenever you finish\b/i.test(paragraph)) return []
    return [{ id: `inline:${index}`, label: firstSentence(paragraph), description: paragraph }]
  })
}

function menusIn(features: CatalogFeature[], subclassName: string, subclassSlug: string): SubclassFeatureMenu[] {
  const parents = features.filter(feature => isChoiceMenu(feature.description))
  const parentKeys = new Set(parents.map(feature => `${feature.level}:${feature.name}`))
  const usedAsOption = new Set<string>()
  const menus: SubclassFeatureMenu[] = []

  parents.forEach(parent => {
    const siblings = features.filter(feature =>
      feature.level === parent.level
      && feature.name !== parent.name
      && feature.name !== subclassName
      && !parentKeys.has(`${feature.level}:${feature.name}`)
      && !grantsItself(feature.description)
      && !usedAsOption.has(`${feature.level}:${feature.name}`),
    )
    const named = siblings.length >= 2
    const options = named
      ? siblings.map(feature => ({ id: feature.name, label: feature.name, description: feature.description }))
      : inlineOptions(parent.description)
    if (options.length < 2) return
    if (named) siblings.forEach(feature => usedAsOption.add(`${feature.level}:${feature.name}`))
    const inline = options.some(option => option.id.startsWith('inline:'))
    menus.push({
      key: subclassFeatureChoiceKey(subclassSlug, parent.name, parent.level),
      level: parent.level,
      name: parent.name,
      description: inline ? (parent.description.split(/\n\n/)[0]?.trim() ?? parent.description) : parent.description,
      options,
      repeatable: isRepeatable(parent.description),
    })
  })

  return menus
}

function menusFor(
  classSlug?: string | null,
  subclassSlug?: string | null,
  level?: number,
): SubclassFeatureMenu[] {
  const record = subclassRecord(classSlug, subclassSlug)
  if (!record || !subclassSlug) return []
  const features = (record.features ?? []).filter(feature => level === undefined || feature.level <= level)
  return menusIn(features, record.name ?? '', subclassSlug).filter(menu => level === undefined || menu.level <= level)
}

/** Choice menus the subclass gains at exactly this level. */
export function subclassFeatureMenusAtLevel(
  classSlug: string | undefined,
  subclassSlug: string | null | undefined,
  level: number,
): SubclassFeatureMenu[] {
  return menusFor(classSlug, subclassSlug, level).filter(menu => menu.level === level)
}

/** Choice menus the subclass has reached by this level. */
export function subclassFeatureMenusUpToLevel(
  classSlug: string | undefined,
  subclassSlug: string | null | undefined,
  level: number,
): SubclassFeatureMenu[] {
  return menusFor(classSlug, subclassSlug, level)
}

/** Menu names that still need exactly one stored option. */
export function missingSubclassFeatureChoices(
  classSlug: string | undefined,
  subclassSlug: string | null | undefined,
  level: number,
  choices: Record<string, string> | undefined,
): string[] {
  return subclassFeatureMenusUpToLevel(classSlug, subclassSlug, level)
    .filter(menu => !menu.options.some(option => option.id === choices?.[menu.key]))
    .map(menu => menu.name)
}

/**
 * Subclass features grouped by level. A choice menu is a parent row; its options are nested
 * and marked from the stored choice. The subclass's flavor blurb is left out.
 */
export function subclassFeatureGroups(
  classSlug: string | undefined,
  subclassSlug: string | null | undefined,
  level: number,
  choices?: Record<string, string>,
): SubclassFeatureGroup[] {
  const record = subclassRecord(classSlug, subclassSlug)
  if (!record || !subclassSlug) return []
  const features = (record.features ?? []).filter(feature => feature.level <= level)
  const menus = menusIn(features, record.name ?? '', subclassSlug)
  const optionKeys = new Set(
    menus.flatMap(menu => menu.options
      .filter(option => !option.id.startsWith('inline:'))
      .map(option => `${menu.level}:${option.id}`)),
  )
  const menuByName = new Map(menus.map(menu => [`${menu.level}:${menu.name}`, menu]))
  const rowsByLevel = new Map<number, SubclassFeatureRow[]>()

  features.forEach(feature => {
    if (feature.name === record.name) return
    if (optionKeys.has(`${feature.level}:${feature.name}`)) return
    const menu = menuByName.get(`${feature.level}:${feature.name}`)
    const row: SubclassFeatureRow = menu
      ? {
          level: feature.level,
          name: feature.name,
          description: menu.description,
          choiceKey: menu.key,
          repeatable: menu.repeatable,
          options: menu.options.map(option => ({
            ...option,
            selected: choices?.[menu.key] === option.id,
          })),
        }
      : { level: feature.level, name: feature.name, description: feature.description }
    const rows = rowsByLevel.get(feature.level) ?? []
    rows.push(row)
    rowsByLevel.set(feature.level, rows)
  })

  return [...rowsByLevel.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([groupLevel, rows]) => ({ level: groupLevel, rows }))
}

/** Subclass features the character has at this level, in the sheet's feature shape. */
export function subclassFeaturesUpToLevel(
  classSlug: string | undefined,
  subclassSlug: string | null | undefined,
  level: number,
): Array<{ name: string; slug: string; level: number; source: 'subclass' }> {
  return featuresOf(classSlug, subclassSlug)
    .filter(feature => feature.level <= level)
    .map(feature => ({
      name: feature.name,
      slug: featureSlug(feature.name, feature.level),
      level: feature.level,
      source: 'subclass' as const,
    }))
}

/** Book text for one feature, or for one paragraph of an inline choice. */
export function subclassFeatureDescription(
  classSlug: string | undefined,
  subclassSlug: string | null | undefined,
  name: string,
): string | undefined {
  const record = subclassRecord(classSlug, subclassSlug)
  if (!record || !subclassSlug) return undefined
  const features = record.features ?? []
  const menus = menusIn(features, record.name ?? '', subclassSlug)
  for (const menu of menus) {
    const option = menu.options.find(item => item.id === name || item.label === name)
    if (option) return option.description
  }
  const named = features.find(feature => feature.name === name)
  if (!named) return undefined
  const menu = menus.find(item => item.name === named.name && item.level === named.level)
  if (menu?.options.some(option => option.id.startsWith('inline:'))) {
    return named.description.split(/\n\n/)[0]?.trim()
  }
  return named.description
}

/** Book text for a feature of any class this character has. */
export function describeCharacterSubclassFeature(character: Character, name: string): string | undefined {
  for (const entry of getClassEntries(character)) {
    const text = subclassFeatureDescription(entry.classSlug, entry.subclass, name)
    if (text) return text
  }
  return undefined
}
