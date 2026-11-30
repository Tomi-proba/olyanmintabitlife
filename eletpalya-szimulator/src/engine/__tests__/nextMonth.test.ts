import { describe, expect, it } from 'vitest'
import { GOVERNMENT_BOND_ANNUAL_RATE, MAX_AGE, STARTING_RENT_HUF } from '../../config/economy'
import { nextMonth } from '../nextMonth'
import { createRng } from '../rng'
import { defaultDecisions, initialState, netWorth } from '../state'

function freshRng() {
  return createRng(42)
}

describe('nextMonth', () => {
  it('advances the date by one month without wrapping the year', () => {
    const state = initialState({ netMonthlyIncomeHuf: 300_000, weeklyHours: 20, startingSavingsHuf: 0 })
    const after = nextMonth(state, defaultDecisions, freshRng())
    expect(after.date).toEqual({ year: state.date.year, month: 2 })
    expect(after.age).toBe(state.age)
  })

  it('wraps to January and ages up after month 12', () => {
    let state = initialState({ netMonthlyIncomeHuf: 300_000, weeklyHours: 20, startingSavingsHuf: 0 })
    for (let i = 0; i < 11; i++) {
      state = nextMonth(state, defaultDecisions, freshRng())
    }
    expect(state.date.month).toBe(12)
    const after = nextMonth(state, defaultDecisions, freshRng())
    expect(after.date).toEqual({ year: state.date.year + 1, month: 1 })
    expect(after.age).toBe(state.age + 1)
  })

  it('splits a positive salary surplus between cash and bonds by the chosen ratio', () => {
    const state = initialState({
      netMonthlyIncomeHuf: STARTING_RENT_HUF + 100_000,
      weeklyHours: 20,
      startingSavingsHuf: 0,
    })
    const after = nextMonth(state, { bondAllocationRatio: 0.3 }, freshRng())
    // surplus = 100_000, no bond interest yet (bonds start at 0)
    expect(after.finances.cash).toBeCloseTo(70_000, 6)
    expect(after.finances.governmentBonds).toBeCloseTo(30_000, 6)
  })

  it('credits monthly government bond interest at the configured annual rate / 12', () => {
    const state = initialState({ netMonthlyIncomeHuf: STARTING_RENT_HUF, weeklyHours: 20, startingSavingsHuf: 0 })
    state.finances.governmentBonds = 1_200_000
    const after = nextMonth(state, { bondAllocationRatio: 0 }, freshRng())
    const expectedInterest = 1_200_000 * (GOVERNMENT_BOND_ANNUAL_RATE / 12)
    expect(after.finances.governmentBonds).toBeCloseTo(1_200_000 + expectedInterest, 6)
    expect(after.history[0].bondInterestHuf).toBeCloseTo(expectedInterest, 6)
  })

  it('draws a deficit straight from cash, allowing it to go negative', () => {
    const state = initialState({
      netMonthlyIncomeHuf: STARTING_RENT_HUF - 50_000,
      weeklyHours: 20,
      startingSavingsHuf: 10_000,
    })
    const after = nextMonth(state, defaultDecisions, freshRng())
    expect(after.finances.cash).toBeCloseTo(10_000 - 50_000, 6)
  })

  it('is pure: identical inputs produce identical outputs', () => {
    const state = initialState({ netMonthlyIncomeHuf: 400_000, weeklyHours: 20, startingSavingsHuf: 50_000 })
    const a = nextMonth(state, defaultDecisions, createRng(7))
    const b = nextMonth(state, defaultDecisions, createRng(7))
    expect(a).toEqual(b)
  })

  it('ends the game once age exceeds the simulation horizon', () => {
    let state = initialState({ netMonthlyIncomeHuf: 400_000, weeklyHours: 20, startingSavingsHuf: 0 })
    const monthsToSimulate = (MAX_AGE - state.age + 1) * 12
    for (let i = 0; i < monthsToSimulate; i++) {
      state = nextMonth(state, defaultDecisions, freshRng())
    }
    expect(state.gameOver).toBe(true)
    const frozen = nextMonth(state, defaultDecisions, freshRng())
    expect(frozen).toBe(state) // no-op once the game is over
  })

  it('keeps net worth consistent with the sum of its components', () => {
    const state = initialState({ netMonthlyIncomeHuf: 500_000, weeklyHours: 20, startingSavingsHuf: 20_000 })
    const after = nextMonth(state, { bondAllocationRatio: 0.5 }, freshRng())
    expect(netWorth(after)).toBeCloseTo(
      after.finances.cash + after.finances.governmentBonds + after.finances.etfBalanceHuf + after.finances.tbszBalanceHuf,
      6,
    )
    expect(after.history[0].netWorthHuf).toBeCloseTo(netWorth(after), 6)
  })
})
