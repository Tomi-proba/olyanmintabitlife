import { describe, expect, it } from 'vitest'
import { buildLifeSummary } from '../lifeSummary'
import type { FeedEntry, GameDate, MonthlyReport } from '../state'

function report(overrides: Partial<MonthlyReport> & { date: GameDate; age: number }): MonthlyReport {
  return {
    incomeHuf: 0,
    bondInterestHuf: 0,
    livingCostHuf: 0,
    netCashFlowHuf: 0,
    netWorthHuf: 0,
    ...overrides,
  }
}

describe('buildLifeSummary', () => {
  it('returns zeroed defaults for an empty history', () => {
    const summary = buildLifeSummary([])
    expect(summary.finalAge).toBe(0)
    expect(summary.finalNetWorthHuf).toBe(0)
    expect(summary.peakNetWorthDate).toBeUndefined()
  })

  it('finds the peak net worth and its date, even when net worth later falls', () => {
    const history: MonthlyReport[] = [
      report({ date: { year: 2026, month: 1 }, age: 21, netWorthHuf: 100 }),
      report({ date: { year: 2026, month: 2 }, age: 21, netWorthHuf: 500 }),
      report({ date: { year: 2026, month: 3 }, age: 21, netWorthHuf: 200 }),
    ]
    const summary = buildLifeSummary(history)
    expect(summary.peakNetWorthHuf).toBe(500)
    expect(summary.peakNetWorthDate).toEqual({ year: 2026, month: 2 })
    expect(summary.finalNetWorthHuf).toBe(200)
    expect(summary.finalAge).toBe(21)
  })

  it('records the first month passive income exceeds active income', () => {
    const history: MonthlyReport[] = [
      report({ date: { year: 2026, month: 1 }, age: 21, activeIncomeHuf: 500_000, passiveIncomeHuf: 10_000 }),
      report({ date: { year: 2030, month: 6 }, age: 25, activeIncomeHuf: 500_000, passiveIncomeHuf: 600_000 }),
      report({ date: { year: 2031, month: 1 }, age: 26, activeIncomeHuf: 500_000, passiveIncomeHuf: 700_000 }),
    ]
    const summary = buildLifeSummary(history)
    expect(summary.passiveOvertakesActiveDate).toEqual({ year: 2030, month: 6 })
  })

  it('leaves passiveOvertakesActiveDate undefined when it never happens', () => {
    const history: MonthlyReport[] = [
      report({ date: { year: 2026, month: 1 }, age: 21, activeIncomeHuf: 500_000, passiveIncomeHuf: 1_000 }),
    ]
    expect(buildLifeSummary(history).passiveOvertakesActiveDate).toBeUndefined()
  })

  it('records the first month company autonomy crosses the safe-expansion threshold', () => {
    const history: MonthlyReport[] = [
      report({ date: { year: 2026, month: 1 }, age: 30, companyAutonomyAvg: 40 }),
      report({ date: { year: 2027, month: 1 }, age: 31, companyAutonomyAvg: 71 }),
      report({ date: { year: 2028, month: 1 }, age: 32, companyAutonomyAvg: 90 }),
    ]
    expect(buildLifeSummary(history).companyAutonomousDate).toEqual({ year: 2027, month: 1 })
  })

  it('counts total life events from the feed, not the monthly reports', () => {
    const history: MonthlyReport[] = [
      report({ date: { year: 2026, month: 1 }, age: 21 }),
      report({ date: { year: 2026, month: 2 }, age: 21 }),
    ]
    const feed: FeedEntry[] = [
      { date: { year: 2026, month: 1 }, text: 'Betegség' },
      { date: { year: 2026, month: 1 }, text: 'NAV audit' },
      { date: { year: 2026, month: 2 }, text: 'Nagy megrendelés' },
    ]
    expect(buildLifeSummary(history, feed).totalLifeEventCount).toBe(3)
  })
})
