import { describe, expect, it } from 'vitest';
import type { Character } from '../types/dnd';
import { jsonReady } from '../services/firebase/characterCloud';
import {
  addCustomItem,
  customItemSummary,
  equipmentForSlug,
  setCustomItemQuantity,
  updateCustomItem,
} from './customItems';
import { attunedItemCount, setGearAttunement } from './magicItemInventory';
import { recalculateAC } from '../services/characterService';
import { weaponAttackBonus, weaponDamageText } from './weaponAttack';
import { armorAcText, armorCustomAcBonus } from './armorCustom';
import { canEquipItem } from './equipmentValidation';

const base = {
  id: 'c1',
  level: 1,
  class: 'Fighter',
  inventory: [{ equipmentSlug: 'rope-hempen-50-feet', quantity: 1, equipped: false }],
} as unknown as Character;

const added = () => addCustomItem(base, {
  name: '  Grandfather\'s Compass ',
  category: 'Wondrous Item',
  weight: 0.5,
  valueGp: 0,
  description: '',
  magical: true,
  requiresAttunement: true,
}, 2);

const customRow = (character: Character) => character.inventory!.find(row => row.customItem)!;

describe('custom items', () => {
  it('adds its own row with a unique custom slug and drops empty fields', () => {
    const character = added();
    const row = customRow(character);
    expect(character.inventory).toHaveLength(2);
    expect(row.equipmentSlug).toMatch(/^custom:/);
    expect(row.quantity).toBe(2);
    expect(row.customItem).toEqual({
      name: 'Grandfather\'s Compass',
      category: 'Wondrous Item',
      weight: 0.5,
      magical: true,
      requiresAttunement: true,
    });
    const again = addCustomItem(character, { name: 'Grandfather\'s Compass', category: 'Other' });
    expect(new Set(again.inventory!.map(item => item.equipmentSlug)).size).toBe(3);
  });

  it('survives the cloud save cleanup unchanged', () => {
    const character = added();
    expect(JSON.parse(JSON.stringify(jsonReady(character)))).toEqual(JSON.parse(JSON.stringify(character)));
  });

  it('edits, attunes, and frees the slot when attunement is turned off', () => {
    let character = added();
    const slug = customRow(character).equipmentSlug;
    character = setGearAttunement(character, slug, true).character;
    expect(attunedItemCount(character)).toBe(1);

    character = updateCustomItem(character, slug, { name: 'Compass', category: 'Other', weight: 1 });
    expect(customRow(character).customItem).toEqual({ name: 'Compass', category: 'Other', weight: 1 });
    expect(customRow(character).attuned).toBeUndefined();
    expect(setGearAttunement(character, slug, true).error).toBe('This item does not require attunement.');
  });

  it('changes quantity and removes the row at zero', () => {
    const character = added();
    const slug = customRow(character).equipmentSlug;
    expect(customRow(setCustomItemQuantity(character, slug, 5)).quantity).toBe(5);
    const removed = setCustomItemQuantity(character, slug, 0);
    expect(removed.inventory).toHaveLength(1);
    expect(removed.inventory![0].equipmentSlug).toBe('rope-hempen-50-feet');
  });

  it('summarizes type, value, and weight', () => {
    expect(customItemSummary({ name: 'Gem', category: 'Treasure', valueGp: 50, weight: 0 })).toEqual(['Treasure', '50 gp']);
  });
});

const hero = {
  id: 'hero',
  level: 5,
  class: 'Fighter',
  proficiencyBonus: 3,
  abilities: { STR: { score: 16, modifier: 3 }, DEX: { score: 14, modifier: 2 } },
  proficiencies: { weapons: ['Martial Weapons', 'Simple Weapons'] },
  armorClass: 12,
  inventory: [],
} as unknown as Character;

const wear = (character: Character) => {
  const slug = customRow(character).equipmentSlug;
  return { ...character, equippedWeapons: [slug], inventory: character.inventory!.map(row => ({ ...row, equipped: true })) };
};

describe('custom weapon and armor stats', () => {
  it('rolls a martial melee weapon with Strength, proficiency, and its dice', () => {
    const worn = wear(addCustomItem(hero, {
      name: 'Oathblade',
      category: 'Weapon',
      weapon: {
        category: 'Martial',
        range: 'Melee',
        damageDice: '1d8',
        damageType: 'Slashing',
        properties: ['Versatile'],
        versatileDice: '1d10',
        magicBonus: 1,
      },
    }));
    const blade = equipmentForSlug(worn, customRow(worn).equipmentSlug)!;
    expect(blade.weapon_category).toBe('Martial');
    expect(blade.two_handed_damage?.damage_dice).toBe('1d10');
    expect(weaponAttackBonus(worn, blade)).toBe(7);
    expect(weaponDamageText(worn, blade)).toBe('1d8+4 Slashing');
  });

  it('uses Dexterity for a finesse or ranged weapon', () => {
    const agile = {
      ...hero,
      abilities: { STR: { score: 10, modifier: 0 }, DEX: { score: 18, modifier: 4 } },
    } as unknown as Character;
    const finesse = wear(addCustomItem(agile, {
      name: 'Needle',
      category: 'Weapon',
      weapon: { category: 'Simple', range: 'Melee', damageDice: '1d4', damageType: 'Piercing', properties: ['Finesse'] },
    }));
    expect(weaponAttackBonus(finesse, equipmentForSlug(finesse, customRow(finesse).equipmentSlug)!)).toBe(7);

    const bow = wear(addCustomItem(agile, {
      name: 'Longbow',
      category: 'Weapon',
      weapon: { category: 'Martial', range: 'Ranged', damageDice: '1d8', damageType: 'Piercing', rangeNormal: 150, rangeLong: 600 },
    }));
    const item = equipmentForSlug(bow, customRow(bow).equipmentSlug)!;
    expect(item.range).toEqual({ normal: 150, long: 600 });
    expect(weaponAttackBonus(bow, item)).toBe(7);
  });

  it('holds magic bonuses until the weapon is attuned', () => {
    const worn = wear(addCustomItem(hero, {
      name: 'Oathblade',
      category: 'Weapon',
      requiresAttunement: true,
      weapon: { category: 'Martial', range: 'Melee', damageDice: '1d8', damageType: 'Slashing', magicBonus: 1, extraDamageDice: '1d6', extraDamageType: 'Fire' },
    }));
    const blade = equipmentForSlug(worn, customRow(worn).equipmentSlug)!;
    expect(weaponAttackBonus(worn, blade)).toBe(6);
    expect(weaponDamageText(worn, blade)).toBe('1d8+3 Slashing');

    const attuned = setGearAttunement(worn, blade.slug, true).character;
    expect(weaponAttackBonus(attuned, blade)).toBe(7);
    expect(weaponDamageText(attuned, blade)).toBe('1d8+4 Slashing + 1d6 Fire');
  });

  it('adds a custom shield base and magic bonus while worn, then removes both', () => {
    const made = addCustomItem({ ...hero, equippedArmor: 'chain-mail-2014', armorClass: 16 }, {
      name: 'Tower Shield',
      category: 'Armor',
      requiresAttunement: true,
      armor: { category: 'Shield', baseAc: 3, magicBonus: 1 },
    });
    const slug = customRow(made).equipmentSlug;
    const worn = { ...made, equippedWeapons: [slug] };
    expect(armorAcText(worn, equipmentForSlug(worn, slug)!)).toBe('+3');
    expect(armorCustomAcBonus(worn)).toBe(0);
    expect(recalculateAC(worn)).toBe(19);

    const attuned = setGearAttunement(worn, slug, true).character;
    expect(armorAcText(attuned, equipmentForSlug(attuned, slug)!)).toBe('+4');
    expect(recalculateAC(attuned)).toBe(20);

    const removed = setCustomItemQuantity(attuned, slug, 0);
    expect(removed.equippedWeapons).toEqual([]);
    expect(recalculateAC(removed)).toBe(16);
  });

  it('keeps catalog chain mail and a normal shield at their book totals', () => {
    const fighter = {
      ...hero,
      equippedArmor: 'chain-mail-2014',
      equippedWeapons: ['shield-2014'],
      inventory: [
        { equipmentSlug: 'chain-mail-2014', quantity: 1, equipped: true },
        { equipmentSlug: 'shield-2014', quantity: 1, equipped: true },
      ],
    } as unknown as Character;
    expect(recalculateAC(fighter)).toBe(18);
  });

  it('drops range and versatile dice that no longer apply', () => {
    const made = addCustomItem(hero, {
      name: 'Blade',
      category: 'Weapon',
      weapon: {
        category: 'Martial',
        range: 'Melee',
        damageDice: '1d8',
        damageType: 'Slashing',
        properties: ['Finesse'],
        rangeNormal: 20,
        versatileDice: '1d10',
      },
    });
    const weapon = customRow(made).customItem?.weapon;
    expect(weapon?.rangeNormal).toBeUndefined();
    expect(weapon?.versatileDice).toBeUndefined();
    expect(weapon?.properties).toEqual(['Finesse']);
  });

  it('unequips body armor when it is changed into a shield', () => {
    const made = addCustomItem(hero, {
      name: 'Coat',
      category: 'Armor',
      armor: { category: 'Light', baseAc: 12 },
    });
    const slug = customRow(made).equipmentSlug;
    const worn = {
      ...made,
      equippedArmor: slug,
      inventory: made.inventory?.map(row => ({ ...row, equipped: true })),
    };
    const shield = updateCustomItem(worn, slug, {
      name: 'Coat',
      category: 'Armor',
      armor: { category: 'Shield', baseAc: 2 },
    });
    expect(shield.equippedArmor).toBeUndefined();
    expect(customRow(shield).equipped).toBe(false);
  });

  it('refuses a two-handed custom weapon while a shield is worn, and the reverse', () => {
    const made = addCustomItem({ ...hero, equippedWeapons: ['shield-2014'] }, {
      name: 'Greatblade',
      category: 'Weapon',
      weapon: { category: 'Martial', range: 'Melee', damageDice: '2d6', damageType: 'Slashing', properties: ['Two-Handed'] },
    });
    const weapon = equipmentForSlug(made, customRow(made).equipmentSlug)!;
    expect(canEquipItem(made, weapon).reason).toMatch(/shield/i);

    const holder = { ...hero, equippedWeapons: [weapon.slug], inventory: made.inventory };
    const shield = equipmentForSlug(holder, 'shield-2014')!;
    expect(canEquipItem(holder, shield).reason).toMatch(/two-handed/i);
  });

  it('refuses armor the character is not strong enough to wear', () => {
    const weak = {
      ...hero,
      abilities: { STR: { score: 10, modifier: 0 }, DEX: { score: 14, modifier: 2 } },
    } as unknown as Character;
    const made = addCustomItem(weak, {
      name: 'Plate',
      category: 'Armor',
      armor: { category: 'Heavy', baseAc: 18, strengthMinimum: 15 },
    });
    const plate = equipmentForSlug(made, customRow(made).equipmentSlug)!;
    expect(canEquipItem(made, plate).reason).toMatch(/15 Strength/);
  });

  it('unequips a custom weapon when its type changes', () => {
    const worn = wear(addCustomItem(hero, {
      name: 'Oathblade',
      category: 'Weapon',
      weapon: { category: 'Martial', range: 'Melee', damageDice: '1d8', damageType: 'Slashing' },
    }));
    const slug = customRow(worn).equipmentSlug;
    const retired = updateCustomItem(worn, slug, { name: 'Oathblade', category: 'Treasure' });
    expect(retired.equippedWeapons).toEqual([]);
    expect(customRow(retired).customItem).not.toHaveProperty('weapon');
    expect(customRow(retired).equipped).toBe(false);
  });
});
