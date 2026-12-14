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
  // Frame name within the shared CHARACTERS_ATLAS_KEY atlas (see
  // config/assets.ts) - all 3 types currently reuse the same pose,
  // differentiated by colorTintHex/displayScale below.
  frameName: string
  colorTintHex: number
  displayScale: number
}
