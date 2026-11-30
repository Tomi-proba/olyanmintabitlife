import { beforeEach, describe, expect, it } from 'vitest'
import { MIN_FOUNDING_CAPITAL_HUF } from '../../config/company'
import {
  foundCompanyAction,
  hireEmployeeAction,
  hireForemanAction,
  investInProcessesAction,
} from '../actions'
import { resetEmployeeIdCounterForTests } from '../company'
import { nextMonth } from '../nextMonth'
import { createRng } from '../rng'
import { defaultDecisions, initialState, type Decisions } from '../state'
import { startSoleTrader } from '../trade'

beforeEach(() => {
  resetEmployeeIdCounterForTests()
})

function soleTraderState(isFullTime: boolean, cashHuf: number) {
  const state = initialState({ netMonthlyIncomeHuf: 0, weeklyHours: 0, startingSavingsHuf: cashHuf })
  return { ...state, trade: startSoleTrader('villanyszerelo', isFullTime, 5_000) }
}

describe('foundCompanyAction', () => {
  it('refuses when not a full-time sole trader', () => {
    const state = soleTraderState(false, 10_000_000)
    const result = foundCompanyAction(state, 'tao')
    expect(result).toBe(state)
  })

  it('refuses when there is not enough founding capital', () => {
    const state = soleTraderState(true, MIN_FOUNDING_CAPITAL_HUF - 1)
    const result = foundCompanyAction(state, 'tao')
    expect(result).toBe(state)
  })

  it('deducts the founding capital, clears the sole-trader track, and opens the first department', () => {
    const state = soleTraderState(true, 10_000_000)
    const result = foundCompanyAction(state, 'tao')
    expect(result.finances.cash).toBeCloseTo(10_000_000 - MIN_FOUNDING_CAPITAL_HUF, 6)
    expect(result.trade).toBeUndefined()
    expect(result.company?.departments.villanyszerelo).toBeDefined()
    expect(result.company?.taxRegime).toBe('tao')
  })
})

describe('hireEmployeeAction / hireForemanAction / investInProcessesAction', () => {
  it('opens a brand-new department on first hire into an untouched trade', () => {
    const state = foundCompanyAction(soleTraderState(true, 10_000_000), 'tao')
    const result = hireEmployeeAction(state, 'klima')
    expect(result.company?.departments.klima?.recruitingMonthsRemaining).toBeGreaterThan(0)
  })

  it('hireForemanAction raises autonomy and is idempotent once already hired', () => {
    const state = foundCompanyAction(soleTraderState(true, 10_000_000), 'tao')
    const once = hireForemanAction(state, 'villanyszerelo')
    const twice = hireForemanAction(once, 'villanyszerelo')
    expect(once.company?.departments.villanyszerelo?.autonomyScore).toBeGreaterThan(0)
    expect(twice.company?.departments.villanyszerelo?.autonomyScore).toBe(
      once.company?.departments.villanyszerelo?.autonomyScore,
    )
  })

  it('investInProcessesAction spends cash and raises autonomy, refusing without enough cash', () => {
    const state = foundCompanyAction(soleTraderState(true, 10_000_000), 'tao')
    const poor = { ...state, finances: { ...state.finances, cash: 100 } }
    expect(investInProcessesAction(poor, 'villanyszerelo')).toBe(poor)

    const result = investInProcessesAction(state, 'villanyszerelo')
    expect(result.finances.cash).toBeLessThan(state.finances.cash)
    expect(result.company?.departments.villanyszerelo?.autonomyScore).toBeGreaterThan(0)
  })
})

describe('nextMonth with an active company', () => {
  it('accumulates after-tax profit into company cash, separate from personal cash', () => {
    const state = foundCompanyAction(soleTraderState(true, 10_000_000), 'tao')
    const cashBefore = state.finances.cash
    const after = nextMonth(state, defaultDecisions, createRng(1))
    expect(after.finances.cash).toBeCloseTo(cashBefore - after.livingCostHuf, 1)
    expect(after.company?.companyCashHuf).not.toBe(0)
  })

  it('pays out a requested dividend net of SZJA+szocho into personal cash', () => {
    let state = foundCompanyAction(soleTraderState(true, 10_000_000), 'tao')
    state = { ...state, company: { ...state.company!, companyCashHuf: 2_000_000 } }
    const decisions: Decisions = { ...defaultDecisions, company: { hourlyRateHufByDepartment: {}, dividendWithdrawalHuf: 1_000_000 } }
    const after = nextMonth(state, decisions, createRng(1))
    expect(after.company?.companyCashHuf).toBeLessThan(2_000_000)
    const report = after.history[0]
    expect(report.dividendNetHuf).toBeCloseTo(1_000_000 * 0.72, 0)
  })

  it('never pays out more dividend than the company actually has in cash that month', () => {
    let state = foundCompanyAction(soleTraderState(true, 10_000_000), 'tao')
    // Enough cash on hand that this month's own (small, loss-making - no
    // employees yet) operating result doesn't wipe it out, so the
    // withdrawal clamp itself is what's under test.
    state = { ...state, company: { ...state.company!, companyCashHuf: 200_000 } }
    const decisions: Decisions = {
      ...defaultDecisions,
      company: { hourlyRateHufByDepartment: {}, dividendWithdrawalHuf: 5_000_000 },
    }
    const after = nextMonth(state, decisions, createRng(1))
    // The requested 5M was far more than available - the payout must have
    // been clamped down, not granted in full.
    expect(after.history[0].dividendNetHuf ?? 0).toBeLessThan(5_000_000 * 0.72)
    expect(after.company!.companyCashHuf).toBeGreaterThanOrEqual(0)
  })

  it('resets the yearly szocho cap tracker in January', () => {
    let state = foundCompanyAction(soleTraderState(true, 10_000_000), 'tao')
    state = { ...state, dividendSzochoPaidThisYearHuf: 2_000_000, date: { year: 2026, month: 12 } }
    const after = nextMonth(state, defaultDecisions, createRng(1))
    expect(after.date.month).toBe(1)
    expect(after.dividendSzochoPaidThisYearHuf).toBe(0)
  })
})
