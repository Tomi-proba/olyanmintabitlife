import { describe, expect, it } from 'vitest'
import { MAX_AGE, SIMULATION_START_AGE } from '../../config/economy'
import { MIN_FOUNDING_CAPITAL_HUF } from '../../config/company'
import { TRADES } from '../../config/trades'
import { ALL_EVENTS } from '../../content/events'
import { canBecomeSoleTrader } from '../trade'
import {
  foundCompanyAction,
  hireEmployeeAction,
  startCorporateCareerAction,
  startSoleTraderAction,
  startTradeTrainingAction,
} from '../actions'
import { advanceMonth, resolvePendingEventWithDefault } from '../eventEngine'
import { nextMonth } from '../nextMonth'
import { createRng } from '../rng'
import { defaultDecisions, initialState, type Decisions, type GameState } from '../state'

const TOTAL_MONTHS = (MAX_AGE - SIMULATION_START_AGE + 1) * 12

// A finite, not-absurdly-large-or-negative figure: catches NaN/Infinity
// regressions and gross unit errors (e.g. forgetting a /12 or *1000).
// The bounds are deliberately wide (not a precise win/loss check) because
// nominal HUF compounds ~10x over a 59-year, 4%/year-inflation horizon,
// and a passively-run single-department trade business can legitimately
// end up deep in nominal debt - trade/company hourly rates are NOT
// inflation-indexed in this engine (a known simplification), while rent
// explicitly is, so a flat business strategy run unattended for decades
// can plausibly lose real purchasing power. The point of this bound is to
// catch genuine engine bugs (NaN, overflow, a missing /12), not to assert
// every archetype ends up wealthy.
function expectRealisticMagnitude(huf: number) {
  expect(Number.isFinite(huf)).toBe(true)
  expect(huf).toBeGreaterThan(-5_000_000_000)
  expect(huf).toBeLessThan(100_000_000_000)
}

function assertHistoryStaysSane(state: GameState) {
  for (const report of state.history) {
    expectRealisticMagnitude(report.netWorthHuf)
    expect(Number.isFinite(report.livingCostHuf)).toBe(true)
    expect(report.livingCostHuf).toBeGreaterThan(0)
    if (report.energy !== undefined) {
      expect(report.energy).toBeGreaterThanOrEqual(0)
      expect(report.energy).toBeLessThanOrEqual(100)
    }
    if (report.relationshipScore !== undefined) {
      expect(report.relationshipScore).toBeGreaterThanOrEqual(0)
      expect(report.relationshipScore).toBeLessThanOrEqual(100)
    }
  }
}

describe('sanity playthrough: csak alkalmazott (employee only, corporate career)', () => {
  it('runs the full 21-80 life horizon without producing non-finite or absurd figures', () => {
    let state = startCorporateCareerAction(
      initialState({
        netMonthlyIncomeHuf: 0,
        weeklyHours: 0,
        startingSavingsHuf: 500_000,
        monthsUntilGraduation: 0,
        seed: 1,
      }),
    )
    for (let i = 1; i <= TOTAL_MONTHS; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i))
      if (state.gameOver) break
    }
    expect(state.gameOver).toBe(true)
    expect(state.age).toBeGreaterThan(MAX_AGE)
    expect(state.isRetired).toBe(true)
    assertHistoryStaysSane(state)
    expectRealisticMagnitude(state.history[state.history.length - 1].netWorthHuf)
  })
})

describe('sanity playthrough: szerelőcég (trade -> sole trader -> Kft.)', () => {
  it('progresses through training, sole-tradership, and founding a company, staying within realistic bounds', () => {
    let state = startTradeTrainingAction(
      initialState({
        netMonthlyIncomeHuf: 0,
        weeklyHours: 0,
        startingSavingsHuf: 1_000_000,
        monthsUntilGraduation: 0,
        seed: 2,
      }),
      'villanyszerelo',
      'teljes_ido',
    )
    let foundedCompany = false
    let everHiredSomeone = false
    for (let i = 1; i <= TOTAL_MONTHS; i++) {
      // Reinvest fully into the business while building toward founding
      // capital (0% bond allocation), and price at the full market rate
      // once self-employed - still demand-constrained by capacity, so this
      // mainly raises revenue per billable hour rather than starving demand.
      let decisions: Decisions = { ...defaultDecisions, bondAllocationRatio: 0 }
      if (state.trade?.stage === 'vallalkozo') {
        decisions = {
          ...decisions,
          trade: { hourlyRateHuf: TRADES.villanyszerelo.marketHourlyRateHuf, allocatedHoursPerMonth: 200 },
        }
      }
      // Once the company exists, the owner's personal "main job" income is
      // gone (it moved onto the company's books), so withdraw a steady
      // dividend to actually live on - otherwise personal cash would run
      // deeply negative for decades, which is a test-driver gap, not an
      // engine bug.
      if (state.company) {
        decisions = { ...decisions, company: { hourlyRateHufByDepartment: {}, dividendWithdrawalHuf: 300_000 } }
      }
      state = nextMonth(state, decisions, createRng(i))
      if (state.gameOver) break

      if (state.trade?.stage === 'alkalmazott' && canBecomeSoleTrader(state.trade)) {
        state = startSoleTraderAction(state, true)
      }
      if (!foundedCompany && state.trade?.stage === 'vallalkozo' && state.finances.cash >= MIN_FOUNDING_CAPITAL_HUF) {
        state = foundCompanyAction(state, 'kiva')
        foundedCompany = state.company !== undefined
      }
      // Keep the department staffed (up to 3 employees): attrition can
      // empty it out, and a real owner would keep recruiting rather than
      // let the business sit idle for decades.
      if (state.company) {
        const department = state.company.departments.villanyszerelo
        if (department && department.employees.length < 3 && department.recruitingMonthsRemaining === 0) {
          state = hireEmployeeAction(state, 'villanyszerelo')
          everHiredSomeone = true
        }
      }
    }
    expect(state.gameOver).toBe(true)
    expect(foundedCompany).toBe(true)
    expect(everHiredSomeone).toBe(true)
    assertHistoryStaysSane(state)
    expectRealisticMagnitude(state.history[state.history.length - 1].netWorthHuf)
  })
})

describe('sanity playthrough: csak befektet (career income, heavy ETF/bond investing)', () => {
  it('channels most surplus income into investments without blowing up the balances', () => {
    let state = startCorporateCareerAction(
      initialState({
        netMonthlyIncomeHuf: 0,
        weeklyHours: 0,
        startingSavingsHuf: 500_000,
        monthsUntilGraduation: 0,
        seed: 3,
      }),
    )
    const decisions: Decisions = { ...defaultDecisions, bondAllocationRatio: 0.2, etfContributionHuf: 150_000 }
    for (let i = 1; i <= TOTAL_MONTHS; i++) {
      state = nextMonth(state, decisions, createRng(i))
      if (state.gameOver) break
    }
    expect(state.gameOver).toBe(true)
    assertHistoryStaysSane(state)
    expectRealisticMagnitude(state.finances.etfBalanceHuf)
    expectRealisticMagnitude(state.finances.governmentBonds)
    expectRealisticMagnitude(state.history[state.history.length - 1].netWorthHuf)
  })
})

describe('sanity playthrough: with the live event system engaged', () => {
  it('runs the full 21-80 horizon through advanceMonth + the real event library, auto-resolving every pending event with its default choice', () => {
    let state = startCorporateCareerAction(
      initialState({
        netMonthlyIncomeHuf: 0,
        weeklyHours: 0,
        startingSavingsHuf: 5_000_000,
        monthsUntilGraduation: 0,
        seed: 4,
      }),
    )
    for (let i = 1; i <= TOTAL_MONTHS; i++) {
      state = advanceMonth(state, defaultDecisions, createRng(i), ALL_EVENTS)
      let guard = 0
      while (state.pendingEvents.length > 0 && guard < 10) {
        state = resolvePendingEventWithDefault(state, state.pendingEvents[0].instanceId, ALL_EVENTS)
        guard++
      }
      if (state.gameOver) break
    }
    expect(state.gameOver).toBe(true)
    assertHistoryStaysSane(state)
    expect(state.pendingEvents).toHaveLength(0)
    expect(state.feed.length).toBeGreaterThan(0)
    expectRealisticMagnitude(state.history[state.history.length - 1].netWorthHuf)
  })
})
