import type { WeaponStats } from '../types/weapon'

// One weapon for phase 2. A real, multi-weapon, attachment-aware system
// (data/attachments.ts, WeaponStatsCalculator) is phase 3-4 - this file
// just has to exist and be the single source of weapon numbers so that
// system has somewhere to grow into.
export const PISTOL: WeaponStats = {
  id: 'pistol',
  name: 'Pisztoly',
  damage: 18,
  fireRateRpm: 300,
  magazineSize: 12,
  reloadTimeMs: 900,
  spreadDeg: 2,
  rangePx: 420,
  projectileSpeedPxPerSec: 520,
  fireMode: 'single',
}
