export type ZombieTypeId = 'basic' | 'runner' | 'tank'

export type ZombieTypeConfig = {
  id: ZombieTypeId
  name: string
  maxHp: number
  speedPxPerSec: number
  contactDamage: number
  scoreValue: number
  textureKey: string
  // Placeholder-sprite sizing only (see placeholderSprites.ts); a real
  // sprite sheet makes this irrelevant.
  sizePx: number
  colorHex: number
}
