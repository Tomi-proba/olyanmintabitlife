import type { AttachmentSlotType } from './attachment'

export type FireMode = 'single' | 'auto' | 'burst' | 'shotgun'
export type WeaponCategory = 'pistol' | 'smg' | 'rifle' | 'shotgun' | 'sniper'

export type WeaponStats = {
  id: string
  name: string
  category: WeaponCategory
  // Not every weapon has every slot - see data/weapons.ts.
  availableSlots: AttachmentSlotType[]
  // Per-projectile damage - for 'shotgun' this is PER PELLET, so a shot's
  // total potential damage is damage * pelletsPerShot.
  damage: number
  // 'single'/'auto'/'shotgun': rounds per minute between individual shots.
  // 'burst': bursts per minute between burst *starts* (not individual
  // shots within a burst - those use burstIntervalMs).
  fireRateRpm: number
  magazineSize: number
  reloadTimeMs: number
  spreadDeg: number
  rangePx: number
  projectileSpeedPxPerSec: number
  // Visual kick strength (0-1ish). Not yet applied to anything - the
  // screen shake/sprite kickback juice that would read this is phase 7.
  recoil: number
  fireMode: FireMode
  // 'burst' only.
  burstCount?: number
  burstIntervalMs?: number
  // 'shotgun' only.
  pelletsPerShot?: number
}
