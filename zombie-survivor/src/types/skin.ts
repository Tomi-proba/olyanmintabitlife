export type SkinRarity = 'common' | 'rare' | 'epic' | 'legendary'
export type SkinTargetType = 'player' | 'weapon' | 'attachment'

export const SKIN_RARITY_COLORS: Record<SkinRarity, string> = {
  common: '#d1d5db',
  rare: '#60a5fa',
  epic: '#c084fc',
  legendary: '#facc15',
}

export type SkinConfig = {
  id: string
  name: string
  rarity: SkinRarity
  targetType: SkinTargetType
  // Omitted = applies to every item of targetType (e.g. a camo that
  // fits any weapon). Set = only offered for that one specific
  // weapon/attachment id - lets a registry mix universal and
  // weapon-exclusive skins.
  targetId?: string
  // The real sprite key a future sprite-sheet swap would preload under
  // this name (same convention as utils/placeholderSprites.ts) - not
  // resolved to an actual texture yet.
  spriteKey: string
  // Placeholder-only stand-in for spriteKey until real art exists: a
  // flat tint applied to whatever placeholder shape is already on
  // screen. Nothing downstream should read this once spriteKey resolves
  // to real art.
  placeholderTintHex: number
}
