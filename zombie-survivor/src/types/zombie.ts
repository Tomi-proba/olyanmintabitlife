export type ZombieTypeId = 'basic' | 'runner' | 'tank'

export type ZombieTypeConfig = {
  id: ZombieTypeId
  name: string
  maxHp: number
  speedPxPerSec: number
  contactDamage: number
  scoreValue: number
  // A separate currency from score (score is a this-run performance
  // number for the game-over screen; money is what a later
  // unlock/upgrade shop would spend) - kept as its own field now so that
  // shop can tune the economy independently of score balance.
  moneyValue: number
  textureKey: string
  // Placeholder-sprite sizing only (see placeholderSprites.ts); a real
  // sprite sheet makes this irrelevant.
  sizePx: number
  colorHex: number
}
