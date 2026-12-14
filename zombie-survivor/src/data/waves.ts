import type { ZombieTypeId } from '../types/zombie'

export const WAVE_START_DELAY_MS = 2000
export const WAVE_CLEAR_DELAY_MS = 3000
export const SPAWN_INTERVAL_MS = 400

// Pure formula instead of a finite hand-written table, so waves never run
// out - tune the constants here, nothing else needs to change.
export function getWaveComposition(waveNumber: number): Partial<Record<ZombieTypeId, number>> {
  const basicCount = 3 + waveNumber * 2
  const runnerCount = waveNumber >= 2 ? Math.floor(waveNumber * 1.5) : 0
  const tankCount = waveNumber >= 4 ? Math.floor(waveNumber / 4) : 0

  return {
    basic: basicCount,
    runner: runnerCount,
    tank: tankCount,
  }
}
