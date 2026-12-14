export type FireMode = 'single' | 'auto'

// Only the stats phase 2 actually uses. computeFinalStats()/attachment
// modifiers, categories and the rest arrive in phase 3-4 - this is
// deliberately not that system yet.
export type WeaponStats = {
  id: string
  name: string
  damage: number
  fireRateRpm: number
  magazineSize: number
  reloadTimeMs: number
  spreadDeg: number
  rangePx: number
  projectileSpeedPxPerSec: number
  fireMode: FireMode
}
