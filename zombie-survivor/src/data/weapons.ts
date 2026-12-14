import type { WeaponStats } from '../types/weapon'

// 4 weapons, one per required fire mode (single/auto/burst/shotgun) so
// every mode actually gets exercised. Adding a 5th weapon (e.g. a sniper)
// later is just a new entry here plus adding it to STARTER_LOADOUT -
// nothing in Player/GameScene needs to change.

export const PISTOL: WeaponStats = {
  id: 'pistol',
  name: 'Pisztoly',
  category: 'pistol',
  availableSlots: ['barrel', 'magazine'],
  damage: 18,
  fireRateRpm: 300,
  magazineSize: 12,
  reloadTimeMs: 900,
  spreadDeg: 2,
  rangePx: 840,
  projectileSpeedPxPerSec: 1040,
  recoil: 0.15,
  fireMode: 'single',
}

export const SMG: WeaponStats = {
  id: 'smg',
  name: 'Géppisztoly',
  category: 'smg',
  availableSlots: ['barrel', 'optic', 'underbarrel', 'magazine'],
  damage: 9,
  fireRateRpm: 720,
  magazineSize: 30,
  reloadTimeMs: 1400,
  spreadDeg: 5,
  rangePx: 640,
  projectileSpeedPxPerSec: 1120,
  recoil: 0.25,
  fireMode: 'auto',
}

export const RIFLE: WeaponStats = {
  id: 'rifle',
  name: 'Gépkarabély',
  category: 'rifle',
  availableSlots: ['barrel', 'optic', 'underbarrel', 'magazine', 'stock'],
  damage: 22,
  fireRateRpm: 180,
  magazineSize: 24,
  reloadTimeMs: 1800,
  spreadDeg: 3,
  rangePx: 960,
  projectileSpeedPxPerSec: 1240,
  recoil: 0.4,
  fireMode: 'burst',
  burstCount: 3,
  burstIntervalMs: 70,
}

export const SHOTGUN: WeaponStats = {
  id: 'shotgun',
  name: 'Sörétes',
  category: 'shotgun',
  availableSlots: ['barrel', 'underbarrel', 'stock'],
  damage: 7,
  fireRateRpm: 70,
  magazineSize: 6,
  reloadTimeMs: 2200,
  spreadDeg: 18,
  rangePx: 440,
  projectileSpeedPxPerSec: 1000,
  recoil: 0.7,
  fireMode: 'shotgun',
  pelletsPerShot: 8,
}

// No unlock/progression system yet (that's a later, separately scoped
// feature) - the player simply starts with all of them equipped.
export const STARTER_LOADOUT: WeaponStats[] = [PISTOL, SMG, RIFLE, SHOTGUN]
