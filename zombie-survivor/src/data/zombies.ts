import type { ZombieTypeConfig, ZombieTypeId } from '../types/zombie'

// All 3 types share the same atlas frame (CHARACTERS_ATLAS_KEY's
// "zoimbie1_hold.png") - differentiated purely by tint and display
// scale, the same data-driven knobs the placeholder circles used.
const ZOMBIE_FRAME = 'zoimbie1_hold.png'

export const ZOMBIE_TYPES: Record<ZombieTypeId, ZombieTypeConfig> = {
  basic: {
    id: 'basic',
    name: 'Alap zombi',
    maxHp: 40,
    speedPxPerSec: 90,
    contactDamage: 8,
    scoreValue: 10,
    moneyValue: 5,
    frameName: ZOMBIE_FRAME,
    colorTintHex: 0x4ade80,
    displayScale: 1,
  },
  runner: {
    id: 'runner',
    name: 'Futó zombi',
    maxHp: 20,
    speedPxPerSec: 190,
    contactDamage: 6,
    scoreValue: 15,
    moneyValue: 6,
    frameName: ZOMBIE_FRAME,
    colorTintHex: 0xfacc15,
    displayScale: 0.8,
  },
  tank: {
    id: 'tank',
    name: 'Tank zombi',
    maxHp: 140,
    speedPxPerSec: 56,
    contactDamage: 16,
    scoreValue: 30,
    moneyValue: 20,
    frameName: ZOMBIE_FRAME,
    colorTintHex: 0x991b1b,
    displayScale: 1.4,
  },
}
