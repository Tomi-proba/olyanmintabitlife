import type { SkinConfig, SkinTargetType } from '../types/skin'

// Architecture-first, per spec: a handful of concrete skins now to prove
// the registry/equip/save path end to end, real art and a bigger catalog
// later. Adding a skin is just a new entry here (plus, for a weapon skin
// meant for one specific gun, pointing targetId at that weapon's id) -
// nothing in Player/GunsmithScene/SaveSystem needs to change.
export const SKINS: SkinConfig[] = [
  // Player skins.
  { id: 'player_desert', name: 'Sivatagi', rarity: 'common', targetType: 'player', spriteKey: 'player_desert', placeholderTintHex: 0xd2b48c },
  { id: 'player_jungle', name: 'Dzsungel', rarity: 'common', targetType: 'player', spriteKey: 'player_jungle', placeholderTintHex: 0x4d7c3f },
  { id: 'player_arctic', name: 'Sarkvidéki', rarity: 'rare', targetType: 'player', spriteKey: 'player_arctic', placeholderTintHex: 0xe5e7eb },
  { id: 'player_neon', name: 'Neon', rarity: 'legendary', targetType: 'player', spriteKey: 'player_neon', placeholderTintHex: 0xff2fd6 },

  // Universal weapon skins (targetId omitted - offered for every gun).
  { id: 'weapon_black', name: 'Matt fekete', rarity: 'common', targetType: 'weapon', spriteKey: 'weapon_black', placeholderTintHex: 0x1f2937 },
  { id: 'weapon_gold', name: 'Arany', rarity: 'epic', targetType: 'weapon', spriteKey: 'weapon_gold', placeholderTintHex: 0xeab308 },

  // Weapon-exclusive skin, to demonstrate targetId narrowing - only
  // offered when customizing the pistol specifically.
  { id: 'weapon_pistol_crimson', name: 'Vérvörös', rarity: 'rare', targetType: 'weapon', targetId: 'pistol', spriteKey: 'weapon_pistol_crimson', placeholderTintHex: 0xb91c1c },
]

export function skinsFor(targetType: SkinTargetType, targetId?: string): SkinConfig[] {
  return SKINS.filter(
    (skin) => skin.targetType === targetType && (skin.targetId === undefined || skin.targetId === targetId),
  )
}
