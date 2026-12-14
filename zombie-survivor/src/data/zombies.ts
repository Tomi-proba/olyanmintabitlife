import type { ZombieTypeConfig, ZombieTypeId } from '../types/zombie'

export const ZOMBIE_TYPES: Record<ZombieTypeId, ZombieTypeConfig> = {
  basic: {
    id: 'basic',
    name: 'Alap zombi',
    maxHp: 40,
    speedPxPerSec: 45,
    contactDamage: 8,
    scoreValue: 10,
    textureKey: 'zombie-basic',
    sizePx: 28,
    colorHex: 0x4ade80,
  },
  runner: {
    id: 'runner',
    name: 'Futó zombi',
    maxHp: 20,
    speedPxPerSec: 95,
    contactDamage: 6,
    scoreValue: 15,
    textureKey: 'zombie-runner',
    sizePx: 22,
    colorHex: 0xfacc15,
  },
  tank: {
    id: 'tank',
    name: 'Tank zombi',
    maxHp: 140,
    speedPxPerSec: 28,
    contactDamage: 16,
    scoreValue: 30,
    textureKey: 'zombie-tank',
    sizePx: 36,
    colorHex: 0x991b1b,
  },
}
