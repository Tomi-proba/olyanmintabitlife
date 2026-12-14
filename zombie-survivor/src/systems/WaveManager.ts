import { getWaveComposition, SPAWN_INTERVAL_MS, WAVE_CLEAR_DELAY_MS, WAVE_START_DELAY_MS } from '../data/waves'
import type { ZombieTypeId } from '../types/zombie'

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

// Owns only *when* and *what type* to spawn next - GameScene still decides
// *where* (spawn position) and does the actual Zombie construction, so
// this class has no tilemap/physics dependency at all.
export class WaveManager {
  waveNumber = 0

  private queue: ZombieTypeId[] = []
  private waveActive = false
  // Lazily set from update()'s OWN first `time` argument rather than a
  // timestamp captured separately at construction - a Phaser Scene's
  // `time.now` read inside create() is not reliably in sync with the
  // clock update() receives on a scene restart (stale from the scene's
  // previous run), which previously made wave 1 start instantly after a
  // restart instead of waiting WAVE_START_DELAY_MS.
  private nextWaveAt: number | null = null
  private nextSpawnAt = 0

  get isWaveActive(): boolean {
    return this.waveActive
  }

  get remainingInQueue(): number {
    return this.queue.length
  }

  // Call once per frame. Returns the zombie type(s) to spawn right now
  // (almost always 0 or 1 - spawns drip-feed rather than appearing all at
  // once).
  update(time: number, aliveZombieCount: number): ZombieTypeId[] {
    if (this.nextWaveAt === null) {
      this.nextWaveAt = time + WAVE_START_DELAY_MS
    }

    if (!this.waveActive) {
      if (time >= this.nextWaveAt) {
        this.beginWave(time)
      }
      return []
    }

    if (this.queue.length === 0) {
      if (aliveZombieCount === 0) {
        this.waveActive = false
        this.nextWaveAt = time + WAVE_CLEAR_DELAY_MS
      }
      return []
    }

    if (time < this.nextSpawnAt) return []
    this.nextSpawnAt = time + SPAWN_INTERVAL_MS
    return [this.queue.shift()!]
  }

  private beginWave(time: number): void {
    this.waveNumber += 1
    this.waveActive = true
    this.nextSpawnAt = time

    const composition = getWaveComposition(this.waveNumber)
    const queue: ZombieTypeId[] = []
    for (const [typeId, count] of Object.entries(composition) as [ZombieTypeId, number][]) {
      for (let i = 0; i < count; i++) queue.push(typeId)
    }
    this.queue = shuffle(queue)
  }
}
