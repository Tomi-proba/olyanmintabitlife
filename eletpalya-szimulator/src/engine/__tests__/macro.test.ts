import { describe, expect, it } from 'vitest'
import {
  INFLATION_MAX,
  INFLATION_MIN,
  MORTGAGE_RATE_MAX,
  MORTGAGE_RATE_MIN,
} from '../../config/macro'
import { advanceMacroRatesAnnually } from '../macro'
import { createRng } from '../rng'

describe('advanceMacroRatesAnnually', () => {
  it('keeps rates within their configured bounds over a long horizon', () => {
    let rates = { inflationRate: 0.04, mortgageBaseRate: 0.06 }
    const rng = createRng(1)
    for (let i = 0; i < 60; i++) {
      rates = advanceMacroRatesAnnually(rates, rng)
      expect(rates.inflationRate).toBeGreaterThanOrEqual(INFLATION_MIN)
      expect(rates.inflationRate).toBeLessThanOrEqual(INFLATION_MAX)
      expect(rates.mortgageBaseRate).toBeGreaterThanOrEqual(MORTGAGE_RATE_MIN)
      expect(rates.mortgageBaseRate).toBeLessThanOrEqual(MORTGAGE_RATE_MAX)
    }
  })

  it('produces both increases and decreases over many years (not monotonic)', () => {
    let rates = { inflationRate: 0.04, mortgageBaseRate: 0.06 }
    const rng = createRng(2)
    const mortgageRates: number[] = []
    for (let i = 0; i < 40; i++) {
      rates = advanceMacroRatesAnnually(rates, rng)
      mortgageRates.push(rates.mortgageBaseRate)
    }
    const increased = mortgageRates.some((r, i) => i > 0 && r > mortgageRates[i - 1])
    const decreased = mortgageRates.some((r, i) => i > 0 && r < mortgageRates[i - 1])
    expect(increased).toBe(true)
    expect(decreased).toBe(true)
  })

  it('is deterministic given the same seed', () => {
    const a = advanceMacroRatesAnnually({ inflationRate: 0.04, mortgageBaseRate: 0.06 }, createRng(7))
    const b = advanceMacroRatesAnnually({ inflationRate: 0.04, mortgageBaseRate: 0.06 }, createRng(7))
    expect(a).toEqual(b)
  })
})
