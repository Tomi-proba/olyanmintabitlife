import { describe, expect, it } from 'vitest'
import { evaluateMonthlyEvents, type EventsContext } from '../events'
import { createRng } from '../rng'

function baseContext(overrides: Partial<EventsContext> = {}): EventsContext {
  return {
    age: 30,
    energy: 80,
    activeIncomeThisMonthHuf: 500_000,
    isSoleTrader: false,
    soleTraderReputationScore: 0,
    personalPropertyCount: 0,
    ...overrides,
  }
}

describe('evaluateMonthlyEvents', () => {
  it('produces no sole-trader-only events for someone who is not a sole trader', () => {
    let sawBusinessEvent = false
    for (let seed = 1; seed < 500; seed++) {
      const result = evaluateMonthlyEvents(baseContext({ isSoleTrader: false }), createRng(seed))
      if (result.log.some((m) => m.includes('NAV') || m.includes('megrendelés') || m.includes('ügyfél'))) {
        sawBusinessEvent = true
      }
    }
    expect(sawBusinessEvent).toBe(false)
  })

  it('can produce NAV audits, big orders, and unpaid invoices for a sole trader', () => {
    let sawAudit = false
    let sawBigOrder = false
    let sawUnpaid = false
    for (let seed = 1; seed < 3000; seed++) {
      const result = evaluateMonthlyEvents(
        baseContext({ isSoleTrader: true, soleTraderReputationScore: 90 }),
        createRng(seed),
      )
      if (result.log.some((m) => m.includes('NAV'))) sawAudit = true
      if (result.log.some((m) => m.includes('Nagy megrendelés'))) sawBigOrder = true
      if (result.log.some((m) => m.includes('nem fizetett'))) sawUnpaid = true
    }
    expect(sawAudit).toBe(true)
    expect(sawBigOrder).toBe(true)
    expect(sawUnpaid).toBe(true)
  })

  it('never produces a big order below the reputation threshold', () => {
    for (let seed = 1; seed < 2000; seed++) {
      const result = evaluateMonthlyEvents(
        baseContext({ isSoleTrader: true, soleTraderReputationScore: 10 }),
        createRng(seed),
      )
      expect(result.log.some((m) => m.includes('Nagy megrendelés'))).toBe(false)
    }
  })

  it('increases illness chance with age and with low energy', () => {
    function illnessFrequency(context: EventsContext): number {
      let count = 0
      const trials = 4000
      for (let seed = 1; seed <= trials; seed++) {
        const result = evaluateMonthlyEvents(context, createRng(seed))
        if (result.log.some((m) => m.includes('Betegség'))) count++
      }
      return count / trials
    }
    const young = illnessFrequency(baseContext({ age: 25, energy: 80 }))
    const old = illnessFrequency(baseContext({ age: 78, energy: 80 }))
    const tired = illnessFrequency(baseContext({ age: 25, energy: 5 }))
    expect(old).toBeGreaterThan(young)
    expect(tired).toBeGreaterThan(young)
  })

  it('applies a cash loss and energy hit when illness strikes', () => {
    let found = false
    for (let seed = 1; seed < 2000 && !found; seed++) {
      const result = evaluateMonthlyEvents(baseContext({ age: 78, energy: 5 }), createRng(seed))
      if (result.log.some((m) => m.includes('Betegség'))) {
        found = true
        expect(result.cashDeltaHuf).toBeLessThan(0)
        expect(result.energyDelta).toBeLessThan(0)
      }
    }
    expect(found).toBe(true)
  })

  it('applies a special assessment cost scaling with the number of personal properties', () => {
    let totalCostWithOne = 0
    let totalCostWithFive = 0
    for (let seed = 1; seed < 3000; seed++) {
      totalCostWithOne += Math.min(
        0,
        evaluateMonthlyEvents(baseContext({ personalPropertyCount: 1 }), createRng(seed)).cashDeltaHuf,
      )
      totalCostWithFive += Math.min(
        0,
        evaluateMonthlyEvents(baseContext({ personalPropertyCount: 5 }), createRng(seed)).cashDeltaHuf,
      )
    }
    expect(Math.abs(totalCostWithFive)).toBeGreaterThan(Math.abs(totalCostWithOne))
  })
})
