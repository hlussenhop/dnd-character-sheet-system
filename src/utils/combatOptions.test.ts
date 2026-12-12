import { describe, it, expect } from 'vitest'
import type { Character, CharacterCreationData } from '../types/dnd'
import { BACKGROUNDS, findSpellBySlug } from '../services/dataService'
import { loadSpellText } from '../services/spellText'
import { calculateCharacterStats } from './characterCreationUtils'
import {
  attacksPerAction,
  buildCombatOptions,
  classifyActionText,
  lazyTextSlugs,
  martialArtsDie,
  spellCost,
  spellMechanics,
} from './combatOptions'

const create = (overrides: Partial<CharacterCreationData> & { scores?: Partial<Record<string, number>> }) => {
  const edition = overrides.edition ?? '2024'
  const { scores, ...rest } = overrides
  return calculateCharacterStats({
    name: 'Test',
    level: 1,
    edition,
    classSlug: 'fighter',
    speciesSlug: 'human',
    abilities: { STR: 16, DEX: 14, CON: 14, INT: 10, WIS: 10, CHA: 10, ...scores },
    abilityScoreMethod: 'custom',
    background: (BACKGROUNDS.find(b => b.edition === edition) ?? BACKGROUNDS[0]).slug,
    alignment: 'Neutral Good',
    selectedSkills: [],
    selectedMusicalInstruments: [],
    equipmentChoices: [],
    hpCalculationMethod: 'max',
    spellSelection: { selectedCantrips: [], preparedSpells: [], knownSpells: [], spellbook: [] },
    ...rest,
  } as unknown as CharacterCreationData)
}

const armed = (character: Character, weapons: string[], mastery: string[] = []): Character => ({
  ...character,
  equippedWeapons: weapons,
  weaponMastery: mastery,
})

const wizard = (spells: { cantrips: string[]; prepared: string[] }): Character => {
  const base = create({ classSlug: 'wizard', level: 5, scores: { INT: 16 } })
  return {
    ...base,
    spellcasting: {
      ...base.spellcasting!,
      cantripsKnown: spells.cantrips,
      preparedSpells: spells.prepared,
      spellbook: [...spells.prepared, 'magic-missile'],
      spellcastingType: 'wizard',
    },
  }
}

describe('action text classification', () => {
  it('reads the action economy from rules text', () => {
    expect(classifyActionText('You can use a bonus action to regain hit points.')?.cost).toBe('bonus')
    expect(classifyActionText('When a creature hits you, you can take a Reaction to halve the damage.')?.cost).toBe('reaction')
    expect(classifyActionText('As an action, you present your holy symbol.')?.cost).toBe('action')
    expect(classifyActionText('You can take the Magic action to shape your power.')?.cost).toBe('action')
    expect(classifyActionText('Once per turn, when you hit a creature, you deal extra damage.')).toEqual({ cost: 'other', label: 'On attack' })
    expect(classifyActionText('You learn two languages of your choice.')).toBeUndefined()
  })

  it('maps spell casting times to costs and keeps reaction triggers', () => {
    expect(spellCost('1 action').cost).toBe('action')
    expect(spellCost('1 bonus action').cost).toBe('bonus')
    expect(spellCost('1 reaction, which you take when you are hit by an attack roll')).toEqual({
      cost: 'reaction',
      label: 'Reaction',
      trigger: 'which you take when you are hit by an attack roll',
    })
    expect(spellCost('1 minute')).toEqual({ cost: 'other', label: '1 minute' })
  })
})

describe('spell mechanics', () => {
  it('scales cantrip dice and counts Eldritch Blast beams', async () => {
    const fireBolt = findSpellBySlug('fire-bolt')!
    const text = await loadSpellText(fireBolt)
    expect(spellMechanics(fireBolt, text?.description ?? '', 1, text?.atHigherLevels))
      .toMatchObject({ attack: true, damage: { dice: '1d10', type: 'fire' } })
    expect(spellMechanics(fireBolt, text?.description ?? '', 11, text?.atHigherLevels).damage?.dice).toBe('3d10')

    const legacyBolt = findSpellBySlug('fire-bolt-2014')!
    const legacyText = (await loadSpellText(legacyBolt))?.description ?? ''
    expect(spellMechanics(legacyBolt, legacyText, 5).damage?.dice).toBe('2d10')

    const blast = findSpellBySlug('eldritch-blast')!
    const blastText = await loadSpellText(blast)
    const mechanics = spellMechanics(blast, blastText?.description ?? '', 11, blastText?.atHigherLevels)
    expect(mechanics.beams).toBe(3)
    expect(mechanics.damage?.dice).toBe('1d10')
  })

  it('reads saves and healing', async () => {
    const fireball = findSpellBySlug('fireball')!
    const fireballText = (await loadSpellText(fireball))?.description ?? ''
    expect(spellMechanics(fireball, fireballText, 5)).toMatchObject({ attack: false, save: 'Dexterity', damage: { dice: '8d6', type: 'fire' } })

    const mark = findSpellBySlug('hunters-mark') ?? findSpellBySlug("hunter's-mark")!
    const markText = (await loadSpellText(mark))?.description ?? ''
    expect(spellMechanics(mark, markText, 3).damage?.dice).toBe('1d6')

    const cure = findSpellBySlug('cure-wounds')!
    const cureText = (await loadSpellText(cure))?.description ?? ''
    expect(spellMechanics(cure, cureText, 1).heal).toEqual({ dice: '2d8', addModifier: true })
  })
})

describe('buildCombatOptions', () => {
  it('lists an equipped 2024 weapon with mastery, versatile damage, and Extra Attack', () => {
    const fighter = armed(create({ level: 5 }), ['longsword'], ['longsword'])
    expect(attacksPerAction(fighter)).toBe(2)
    const options = buildCombatOptions(fighter)
    const sword = options.find(option => option.id === 'weapon:longsword:0')!
    expect(sword.kind).toBe('attack')
    expect(sword.costLabel).toBe('Action (×2)')
    expect(sword.tags).toContain('Mastery: Sap')
    expect(sword.rolls.map(roll => roll.label)).toEqual(['Attack', 'Damage', 'Two-handed damage'])
    expect(sword.rolls[0].notation).toBe('1d20+6')
    expect(sword.rolls[0].damageNotation).toBe('1d8+3')
    expect(sword.description).toMatch(/Sap \(mastery\)/)
  })

  it('adds an off-hand attack for two light weapons without the ability modifier', () => {
    const rogue = armed(create({ classSlug: 'rogue', level: 1, scores: { DEX: 16 } }), ['dagger', 'dagger'])
    const offhand = buildCombatOptions(rogue).find(option => option.id === 'offhand-attack')!
    expect(offhand.cost).toBe('bonus')
    expect(offhand.rolls[1].notation).toBe('1d4')
  })

  it('uses saving throws for 2024 grapple and contests for 2014', () => {
    const modern = buildCombatOptions(create({ level: 1 }))
    expect(modern.find(option => option.id === 'grapple')?.summary).toMatch(/^DC 13 /)
    const classic = buildCombatOptions(create({ level: 1, edition: '2014' }))
    expect(classic.find(option => option.id === 'grapple')?.rolls[0].label).toBe('Athletics')
  })

  it('includes class features with their resource uses and rolls', () => {
    const fighter = create({ level: 2 })
    const options = buildCombatOptions(fighter)
    const secondWind = options.find(option => option.id === 'class:second-wind')!
    expect(secondWind.cost).toBe('bonus')
    expect(secondWind.uses).toMatchObject({ resourceId: 'second-wind', max: 2 })
    expect(secondWind.rolls[0]).toMatchObject({ kind: 'heal', notation: '1d10+2' })
    expect(options.some(option => option.id === 'class:action-surge')).toBe(true)
    expect(options.filter(option => option.name === 'Second Wind')).toHaveLength(1)
  })

  it('gives monks their Martial Arts die on Unarmed Strikes', () => {
    const monk = create({ classSlug: 'monk', level: 5, scores: { DEX: 16, STR: 10 } })
    expect(martialArtsDie(monk)).toBe('1d8')
    const strike = buildCombatOptions(monk).find(option => option.id === 'unarmed-strike')!
    expect(strike.rolls[1].notation).toBe('1d8+3')
  })

  it('lists prepared spells and cantrips with attack, save, and reaction triggers', async () => {
    const caster = wizard({ cantrips: ['fire-bolt'], prepared: ['shield', 'fireball'] })
    await Promise.all(lazyTextSlugs(caster).spells.map(spell => loadSpellText(spell)))
    expect(lazyTextSlugs(caster).spells).toHaveLength(0)

    const spells = buildCombatOptions(caster).filter(option => option.kind === 'spell')
    expect(spells.map(option => option.name)).toEqual(['Fire Bolt', 'Shield', 'Fireball'])
    expect(spells.some(option => option.name === 'Magic Missile')).toBe(false)

    const bolt = spells[0]
    const attack = caster.spellcasting!.spellAttackBonus
    expect(bolt.summary).toContain(`+${attack} to hit`)
    expect(bolt.summary).toContain('2d10 fire')
    const shield = spells[1]
    expect(shield.cost).toBe('reaction')
    expect(shield.stats.find(stat => stat.label === 'Trigger')?.value).toMatch(/hit by an attack roll/)
    const fireball = spells[2]
    expect(fireball.summary).toContain(`DC ${caster.spellcasting!.spellSaveDC} DEX`)
    expect(fireball.dealsDamage).toBe(true)
  })

  it('lists basic actions for the edition', () => {
    const modern = buildCombatOptions(create({ level: 1 })).filter(option => option.kind === 'basic').map(option => option.name)
    expect(modern).toEqual(expect.arrayContaining(['Dash', 'Dodge', 'Influence', 'Study', 'Magic', 'Utilize']))
    const classic = buildCombatOptions(create({ level: 1, edition: '2014' })).filter(option => option.kind === 'basic').map(option => option.name)
    expect(classic).toContain('Use an Object')
    expect(classic).not.toContain('Influence')
  })
})
