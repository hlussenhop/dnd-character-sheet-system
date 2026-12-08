/**
 * Artificer rules shared by creation, level-up, and the character sheet.
 * 2014 is Tasha's Cauldron of Everything. 2024 is Eberron: Forge of the Artificer.
 * Counts marked inferred are not in the converted source markdown.
 */

import type { ResourceTracker } from '../data/classProgression'
import type { Character, CharacterCreationData, Edition } from '../types/dnd'
import { getSubclass } from '../services/dataService'

const classLevel = (character: Pick<Character, 'class' | 'classSlug' | 'level' | 'classes'>, slug: string): number => {
  const entries = character.classes?.filter(entry => entry?.classSlug && entry.level > 0) ?? []
  if (entries.length > 0) return entries.find(entry => entry.classSlug === slug)?.level ?? 0
  const own = (character.classSlug || character.class || '').toLowerCase()
  return own === slug ? Math.max(0, character.level || 0) : 0
}

const attunedCount = (character: Character): number =>
  character.inventory?.filter(item => item.attuned).length ?? 0

/** Quoted in EFA: 2 prepared at level 1, 6 at level 5. The other entries follow that column. */
export const ARTIFICER_PREPARED_2024 = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15]

/**
 * Plans known from level 1. Four at level 2 is quoted. Later +1s are inferred from the
 * plan tables, which open at levels 6, 10, and 14, plus one more at 18.
 */
export const ARTIFICER_PLANS_KNOWN_2024 = [0, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 7, 7, 7, 7, 8, 8, 8]

/** Infused or replicated items. 2014 is the TCE column. 2024 uses the same cap; the EFA column was not in the markdown. */
export const baseInfusedItemCap = (level: number): number => {
  if (level < 2) return 0
  if (level < 6) return 2
  if (level < 10) return 3
  if (level < 14) return 4
  if (level < 18) return 5
  return 6
}

/** Armor plans a 2024 Armorer's extra Replicate Magic Item plan must use. */
export const ARMOR_PLAN_SLUGS = ['plan-armor-plus1', 'plan-armor-plus2', 'plan-armor-of-resistance', 'plan-elven-chain']

const subclassIs2024 = (subclass?: string | null, edition?: Edition): boolean =>
  edition === '2024' || (subclass ?? '').toLowerCase().endsWith('-2024')

const subclassKey = (slug?: string | null): string => (slug ?? '').toLowerCase().replace(/-2024$/, '')

/** Base cap, plus the Armorer's extra items: two Arcane Armor pieces in 2014, one armor item in 2024. */
export const infusedItemCap = (
  level: number,
  character?: Pick<Character, 'edition' | 'subclass'>,
): number => {
  const cap = baseInfusedItemCap(level)
  if (subclassKey(character?.subclass) !== 'armorer' || level < 9) return cap
  return cap + (subclassIs2024(character?.subclass, character?.edition) ? 1 : 2)
}

export const artificerClassLevel = (character: Pick<Character, 'class' | 'classSlug' | 'level' | 'classes'>): number =>
  classLevel(character, 'artificer')

export const artificerPreparedLimit = (edition: Edition, level: number, intelligenceModifier: number): number => {
  if (edition === '2024') {
    return ARTIFICER_PREPARED_2024[Math.min(Math.max(level, 1), 20) - 1] ?? 2
  }
  return Math.max(1, intelligenceModifier + Math.floor(level / 2))
}

const intUses = (character: Character, minimum = 1): number =>
  Math.max(minimum, character.abilities?.INT?.modifier ?? 0)

/** Maximum uses for an Artificer resource, or null when this id is not one of them. */
export const artificerResourceMax = (id: string, character: Character): number | null => {
  switch (id) {
    case 'flash-of-genius':
    case 'tinkers-magic':
      return intUses(character)
    case 'spell-storing-item':
      return Math.max(2, intUses(character) * 2)
    case 'soul-of-artifice':
      return 1
    default:
      return null
  }
}

/** Add any Artificer resources the character qualifies for, then set their maxima. */
export const ensureArtificerResources = (character: Character): void => {
  const level = artificerClassLevel(character)
  if (level < 1 && character.classSlug !== 'artificer') return
  const edition = character.edition
  character.resources = (character.resources ?? []).filter(resource => resource.id !== 'infuse-item' && resource.id !== 'replicate-magic-item')
  const have = new Set(character.resources.map(resource => resource.id))
  const missing = startingArtificerResources(edition, level || character.level).filter(resource => !have.has(resource.id))
  if (missing.length > 0) character.resources = [...(character.resources ?? []), ...missing]
  refreshArtificerResources(character)
  ensureTinkersMending(character)
}

/** 2024 Tinker's Magic grants Mending in addition to the cantrips the player chooses. */
export const ensureTinkersMending = (character: Character): void => {
  if (character.edition !== '2024') return
  const level = artificerClassLevel(character)
  if (level < 1 && character.classSlug !== 'artificer') return
  const casting = character.spellcasting
  if (!casting) return
  if (!casting.cantripsKnown.includes('mending')) {
    casting.cantripsKnown = [...casting.cantripsKnown, 'mending']
  }
  const record = casting.classSpells?.artificer
  if (record && !record.cantrips.includes('mending')) {
    casting.classSpells = {
      ...casting.classSpells,
      artificer: { ...record, cantrips: [...record.cantrips, 'mending'] },
    }
  }
}

/** Rewrite Artificer resource maxima from Intelligence and class level. */
export const refreshArtificerResources = (character: Character): void => {
  if (!character.resources?.length) return
  if (artificerClassLevel(character) === 0 && character.classSlug !== 'artificer' && character.class?.toLowerCase() !== 'artificer') return
  for (const resource of character.resources) {
    const max = artificerResourceMax(resource.id, character)
    if (max === null) continue
    const wasFull = (resource.currentUses ?? resource.maxUses) >= resource.maxUses
    resource.maxUses = max
    resource.currentUses = wasFull ? max : Math.min(resource.currentUses ?? max, max)
  }
}

/** Resources a new Artificer already qualifies for. Maxima are filled by refreshArtificerResources. */
export const startingArtificerResources = (edition: Edition, level: number): ResourceTracker[] => {
  const resources: ResourceTracker[] = []
  const add = (id: string, name: string, description: string, minLevel: number) => {
    if (level < minLevel) return
    resources.push({ id, name, description, maxUses: 1, rechargeType: 'long-rest', currentUses: 1 })
  }
  if (edition === '2024') add('tinkers-magic', "Tinker's Magic", "Create a temporary item with tinker's tools", 1)
  add('flash-of-genius', 'Flash of Genius', 'Add Intelligence to a failed check or save', 7)
  add('spell-storing-item', 'Spell-Storing Item', 'Produce the stored spell', 11)
  if (edition !== '2024') add('soul-of-artifice', 'Soul of Artifice', 'End one infusion to drop to 1 hit point instead of 0', 20)
  return resources
}

/**
 * 2024 short rest. Advanced Artifice (14) returns one Flash of Genius use.
 * Soul of Artifice (20) returns all of them while at least one item is attuned.
 */
export const regainArtificerOnShortRest = (character: Character): Character => {
  if (character.edition !== '2024') return character
  const level = artificerClassLevel(character)
  if (level < 14) return character
  const resources = character.resources?.map(resource => {
    if (resource.id !== 'flash-of-genius') return resource
    const current = resource.currentUses ?? 0
    const next = level >= 20 && attunedCount(character) >= 1
      ? resource.maxUses
      : Math.min(resource.maxUses, current + 1)
    return { ...resource, currentUses: next }
  })
  return resources ? { ...character, resources } : character
}

export interface SubclassProficiencyGrant {
  armor: string[]
  weapons: string[]
  /** Tools the subclass grants. Ones the character already has are replaced with other artisan's tools. */
  tools: string[]
}

/** Proficiencies the subclass text grants at level 3. */
export const subclassProficiencyGrant = (subclassSlug?: string | null, edition?: Edition): SubclassProficiencyGrant => {
  const modern = subclassIs2024(subclassSlug, edition)
  switch (subclassKey(subclassSlug)) {
    case 'alchemist':
      return { armor: [], weapons: [], tools: modern ? ["Alchemist's Supplies", 'Herbalism Kit'] : ["Alchemist's Supplies"] }
    case 'armorer':
      return { armor: ['Heavy Armor'], weapons: [], tools: ["Smith's Tools"] }
    case 'artillerist':
      return { armor: [], weapons: modern ? ['Martial Ranged Weapons'] : [], tools: ["Woodcarver's Tools"] }
    case 'battle-smith':
      return { armor: [], weapons: ['Martial Weapons'], tools: ["Smith's Tools"] }
    default:
      return { armor: [], weapons: [], tools: [] }
  }
}

export const hasTool = (tools: string[] | undefined, tool: string): boolean =>
  (tools ?? []).some(entry => entry.toLowerCase() === tool.toLowerCase())

export const missingArtisanToolCount = (
  edition: Edition,
  _level: number,
  subclassSlug: string | null | undefined,
  currentTools: string[],
  picked: string[],
): number => {
  const grant = subclassProficiencyGrant(subclassSlug, edition)
  const replacements = grant.tools.filter(tool => hasTool(currentTools, tool)).length
  const countsAsFree = (tool: string) => {
    if (hasTool(currentTools, tool)) return false
    const granted = grant.tools.some(named => named.toLowerCase() === tool.toLowerCase())
    if (granted && !hasTool(currentTools, tool)) return false
    return true
  }
  const free = new Set(picked.filter(countsAsFree).map(tool => tool.toLowerCase()))
  return Math.max(0, 1 + replacements - free.size)
}

/** Subclass tools the character already has, each of which is replaced by another artisan's tool. */
export const subclassToolsAlreadyKnown = (
  subclassSlug: string | null | undefined,
  tools: string[],
  edition?: Edition,
): string[] => subclassProficiencyGrant(subclassSlug, edition).tools.filter(tool => hasTool(tools, tool))

export const ARTISAN_TOOL_NAMES = [
  "Alchemist's Supplies",
  "Brewer's Supplies",
  "Calligrapher's Supplies",
  "Carpenter's Tools",
  "Cartographer's Tools",
  "Cobbler's Tools",
  "Cook's Utensils",
  "Glassblower's Tools",
  "Jeweler's Tools",
  "Leatherworker's Tools",
  "Mason's Tools",
  "Painter's Supplies",
  "Potter's Tools",
  "Smith's Tools",
  "Tinker's Tools",
  "Weaver's Tools",
  "Woodcarver's Tools",
]

export const creationArtisanToolsMissing = (data: Pick<CharacterCreationData, 'classSlug' | 'edition' | 'level' | 'subclassSlug' | 'artisanTools'>): number => {
  if (data.classSlug?.toLowerCase() !== 'artificer') return 0
  return missingArtisanToolCount(data.edition, data.level || 1, data.subclassSlug, ["Thieves' Tools", "Tinker's Tools"], data.artisanTools ?? [])
}

const ARMORER_WEAPON = /thunder gauntlet|lightning launcher|force demolisher/

export const battleSmithIntAttack = (character: Character, magical: boolean): boolean =>
  magical && subclassKey(character.subclass) === 'battle-smith'

export const armorerIntWeapon = (character: Character, weaponName: string): boolean =>
  subclassKey(character.subclass) === 'armorer' && ARMORER_WEAPON.test(weaponName.toLowerCase())

export const hasToolExpertise = (character: Character): boolean =>
  character.edition !== '2024'
  && artificerClassLevel(character) >= 6

/** Proficiency added to a tool check. Tool Expertise doubles it. The ability modifier is chosen when the check is called. */
export const toolCheckBonus = (character: Character): number => {
  const bonus = character.proficiencyBonus ?? 0
  return hasToolExpertise(character) ? bonus * 2 : bonus
}

/** 2014 Soul of Artifice: +1 to saves for each attuned item. The 2024 feature does not grant this. */
export const soulOfArtificeSaveBonus = (character: Character): number => {
  if (character.edition === '2024') return 0
  if (artificerClassLevel(character) < 20) return 0
  return attunedCount(character)
}

export const elixirCount = (edition: Edition, level: number): number => {
  if (level < 3) return 0
  if (edition === '2024') {
    if (level < 5) return 2
    if (level < 9) return 3
    if (level < 15) return 4
    return 5
  }
  if (level < 6) return 1
  if (level < 15) return 2
  return 3
}

export const elixirEffects = (edition: Edition): string[] => edition === '2024'
  ? ['Healing', 'Swiftness', 'Resilience', 'Boldness', 'Flight', 'Choose another row']
  : ['Healing', 'Swiftness', 'Resilience', 'Boldness', 'Flight', 'Transformation']

export const armorerModels = (edition: Edition): string[] =>
  edition === '2024' ? ['Guardian', 'Infiltrator', 'Dreadnaught'] : ['Guardian', 'Infiltrator']

export const CANNON_MODES = ['Flamethrower', 'Force Ballista', 'Protector']

/** Subclass spells that are always prepared. `exact` keeps only the grants at that level. */
export const subclassGrantedSpells = (subclassSlug: string | null | undefined, level: number, exact = false): string[] => {
  const grants = getSubclass(subclassSlug ?? undefined)?.grantedSpells ?? []
  return grants.filter(grant => exact ? grant.level === level : grant.level <= level).flatMap(grant => grant.slugs)
}

/** Add armor, weapons, and a subclass tool the character does not already have. */
export const applySubclassProficiencies = (character: Character, subclassSlug?: string | null): void => {
  const slug = subclassSlug ?? character.subclass
  const grant = subclassProficiencyGrant(slug, character.edition)
  if (!character.proficiencies) character.proficiencies = { armor: [], weapons: [], tools: [] }
  const add = (list: string[] | undefined, next: string[]) => [...new Set([...(list ?? []), ...next])]
  character.proficiencies.armor = add(character.proficiencies.armor, grant.armor)
  character.proficiencies.weapons = add(character.proficiencies.weapons, grant.weapons)
  const missingTools = grant.tools.filter(tool => !hasTool(character.proficiencies?.tools, tool))
  if (missingTools.length > 0) {
    character.proficiencies.tools = add(character.proficiencies.tools, missingTools)
  }
}
