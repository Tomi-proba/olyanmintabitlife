// Deterministic PRNG (mulberry32). Same seed -> same sequence, so a save file
// fully reproduces future randomness: the engine stores only the 32-bit
// integer state, not any derived values.
export type Rng = {
  next: () => number // float in [0, 1)
  getState: () => number
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0
  return {
    next() {
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
    getState() {
      return a >>> 0
    },
  }
}

// Convenience helpers built on top of an Rng, used by later phases (events,
// market returns) as well as tests.
export function rngRange(rng: Rng, min: number, max: number): number {
  return min + rng.next() * (max - min)
}

export function rngChance(rng: Rng, probability: number): boolean {
  return rng.next() < probability
}

// Standard-normal sample via Box-Muller, built on the engine's own uniform
// PRNG so every stochastic process in the sim (market indices included)
// stays seeded/deterministic.
export function gaussianNoise(rng: Rng): number {
  const u1 = Math.max(1e-9, rng.next())
  const u2 = rng.next()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

// Weighted pick among a non-empty list of items (e.g. which eligible event
// fires this month-slot). Weights need not sum to 1 - they are relative.
export function rngPick<T>(rng: Rng, items: T[], weights: number[]): T {
  const total = weights.reduce((sum, w) => sum + w, 0)
  let roll = rng.next() * total
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i]
    if (roll <= 0) return items[i]
  }
  return items[items.length - 1]
}
