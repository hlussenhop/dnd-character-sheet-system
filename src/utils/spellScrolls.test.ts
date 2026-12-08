import { describe, expect, it } from 'vitest'
import { SPELL_DATABASE } from '../services/dataService'
import { getMagicItem } from '../services/magicItems'
import { EMPTY_ITEM_FILTERS, filterLibraryItems, magicLibraryItems } from './itemLibrary'
import { spellScrollBySlug, spellScrollIndex, spellScrollSlug } from './spellScrolls'

describe('spell scrolls', () => {
  const scrolls = spellScrollIndex()

  it('builds one unique scroll for every spell', () => {
    expect(scrolls).toHaveLength(SPELL_DATABASE.length)
    expect(new Set(scrolls.map(item => item.slug)).size).toBe(scrolls.length)
    expect(scrolls.every(item => item.itemType === 'Scroll' && !item.attunement)).toBe(true)
  })

  it('prices a 2024 cantrip and leaves a 3rd-level scroll unpriced', () => {
    const fireball = scrolls.find(item => item.slug === spellScrollSlug('fireball'))
    expect(fireball).toMatchObject({
      name: 'Spell Scroll of Fireball',
      edition: '2024',
      source: 'XPHB',
      rarity: 'uncommon',
      valueCp: undefined,
    })
    const thaumaturgy = spellScrollBySlug(spellScrollSlug('thaumaturgy'))
    expect(thaumaturgy).toMatchObject({
      name: 'Spell Scroll of Thaumaturgy',
      edition: '2024',
      rarity: 'common',
      valueCp: 3000,
    })
  })

  it('keeps the 2014 and 2024 copies apart', () => {
    const older = spellScrollBySlug(spellScrollSlug('fireball-2014'))
    expect(older).toMatchObject({
      name: 'Spell Scroll of Fireball',
      edition: '2014',
      source: 'PHB',
      rarity: 'uncommon',
      valueCp: undefined,
    })
    expect(older?.slug).not.toBe(spellScrollSlug('fireball'))
  })

  it('finds a scroll by the spell name', () => {
    const found = filterLibraryItems(magicLibraryItems(scrolls), { ...EMPTY_ITEM_FILTERS, search: 'fireball' })
    expect(found.map(item => item.slug)).toEqual(expect.arrayContaining([
      'spell-scroll-of-fireball',
      'spell-scroll-of-fireball-2014',
    ]))
    expect(found.every(item => item.costCp === null)).toBe(true)
  })

  it('loads the scroll rules and the spell text', async () => {
    const item = await getMagicItem('spell-scroll-of-fireball')
    expect(item?.name).toBe('Spell Scroll of Fireball')
    expect(item?.description).toContain("The spell's save DC is 15")
    expect(item?.description).toContain('attack bonus is +7')
    expect(item?.description).toContain('5 days and 150 gp')
    expect(item?.description).toContain("Player's Handbook")
    expect(item?.description).toContain('A bright streak flashes')
    expect(item?.description).toContain('The damage increases by 1d6')
    expect(await getMagicItem('spell-scroll-of-fireball')).toBe(item)
  })
})
