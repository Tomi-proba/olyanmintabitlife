import { describe, expect, it } from 'vitest'
import { MINIMUM_WAGE_GROSS_MONTHLY_HUF } from '../../config/economy'
import { TRADES } from '../../config/trades'
import { createRng } from '../rng'
import { calculateFlatRateTax } from '../tax'
import {
  advanceEmployee,
  advanceSoleTrader,
  advanceTraining,
  advanceTradeForMonth,
  canBecomeSoleTrader,
  skillLevelFromXp,
  startSoleTrader,
  startTradeTraining,
  type SoleTraderState,
  type TradeEmployeeState,
} from '../trade'

describe('calculateFlatRateTax', () => {
  it('applies the deemed cost ratio before SZJA', () => {
    const result = calculateFlatRateTax(1_000_000, false)
    expect(result.taxableBaseHuf).toBeCloseTo(550_000, 6) // 1 - 45% cost ratio
    expect(result.szjaHuf).toBeCloseTo(550_000 * 0.15, 6)
  })

  it('floors the social contribution base at the minimum wage for a full-time trader', () => {
    const lowRevenue = calculateFlatRateTax(100_000, true)
    expect(lowRevenue.socialContributionHuf).toBeCloseTo(MINIMUM_WAGE_GROSS_MONTHLY_HUF * 0.185, 6)
  })

  it('does not apply the minimum-wage floor for a part-time trader', () => {
    const lowRevenue = calculateFlatRateTax(100_000, false)
    const taxableBase = 100_000 * 0.55
    expect(lowRevenue.socialContributionHuf).toBeCloseTo(taxableBase * 0.185, 6)
    expect(lowRevenue.socialContributionHuf).toBeLessThan(MINIMUM_WAGE_GROSS_MONTHLY_HUF * 0.185)
  })
})

describe('skillLevelFromXp', () => {
  it('starts at level 1 and caps at level 5', () => {
    expect(skillLevelFromXp(0)).toBe(1)
    expect(skillLevelFromXp(10_000_000)).toBe(5)
  })

  it('crosses level boundaries at level^2 * 200', () => {
    expect(skillLevelFromXp(2 ** 2 * 200 - 1)).toBe(1)
    expect(skillLevelFromXp(2 ** 2 * 200)).toBe(2)
  })
})

describe('training', () => {
  it('evening/weekend format takes longer than full-time', () => {
    const fullTime = startTradeTraining('villanyszerelo', 'teljes_ido')
    const evening = startTradeTraining('villanyszerelo', 'esti_hetvegi')
    expect(evening.monthsRemaining).toBeGreaterThan(fullTime.monthsRemaining)
  })

  it('graduates into a segéd position once months remaining hits zero', () => {
    let training = startTradeTraining('villanyszerelo', 'teljes_ido')
    const totalMonths = training.monthsRemaining
    for (let i = 0; i < totalMonths - 1; i++) {
      training = advanceTraining(training) as typeof training
    }
    expect(training.stage).toBe('kepzes')
    const graduated = advanceTraining(training)
    expect(graduated.stage).toBe('segéd')
  })
})

describe('advanceEmployee', () => {
  it('pays the apprentice wage while a segéd', () => {
    const segéd: TradeEmployeeState = { stage: 'segéd', trade: 'villanyszerelo', xp: 0, monthsInStage: 0 }
    const result = advanceEmployee(segéd)
    expect(result.netWageHuf).toBe(TRADES.villanyszerelo.apprenticeNetWageHuf)
    expect(result.promoted).toBe(false)
  })

  it('promotes to alkalmazott once enough xp accrues, with a higher wage', () => {
    let state: TradeEmployeeState = { stage: 'segéd', trade: 'villanyszerelo', xp: 0, monthsInStage: 0 }
    let promoted = false
    for (let i = 0; i < 20 && !promoted; i++) {
      const result = advanceEmployee(state)
      state = result.next as TradeEmployeeState
      promoted = result.promoted
    }
    expect(promoted).toBe(true)
    expect(state.stage).toBe('alkalmazott')
    const next = advanceEmployee(state)
    expect(next.netWageHuf).toBe(TRADES.villanyszerelo.qualifiedEmployeeNetWageHuf)
  })
})

describe('canBecomeSoleTrader', () => {
  it('requires alkalmazott stage and enough months in that stage', () => {
    const tooEarly: TradeEmployeeState = {
      stage: 'alkalmazott',
      trade: 'villanyszerelo',
      xp: 10_000,
      monthsInStage: 1,
    }
    const ready: TradeEmployeeState = { ...tooEarly, monthsInStage: 12 }
    const stillSegéd: TradeEmployeeState = { ...ready, stage: 'segéd' }
    expect(canBecomeSoleTrader(tooEarly)).toBe(false)
    expect(canBecomeSoleTrader(ready)).toBe(true)
    expect(canBecomeSoleTrader(stillSegéd)).toBe(false)
  })
})

describe('advanceSoleTrader', () => {
  function baseTrader(overrides: Partial<SoleTraderState> = {}): SoleTraderState {
    return {
      stage: 'vallalkozo',
      trade: 'villanyszerelo',
      isFullTime: true,
      xp: 2_000,
      reputationScore: 50,
      hourlyRateHuf: TRADES.villanyszerelo.marketHourlyRateHuf,
      allocatedHoursPerMonth: 160,
      ...overrides,
    }
  }

  it('reduces billable hours when priced well above the market rate', () => {
    const rng = createRng(1)
    const marketPriced = advanceSoleTrader(baseTrader(), 0, rng)
    const overpriced = advanceSoleTrader(
      baseTrader({ hourlyRateHuf: TRADES.villanyszerelo.marketHourlyRateHuf * 2.5 }),
      0,
      createRng(1),
    )
    expect(overpriced.billableHours).toBeLessThan(marketPriced.billableHours)
  })

  it('caps billable hours at the allocated hours even if demand is higher', () => {
    const rng = createRng(1)
    const result = advanceSoleTrader(baseTrader({ allocatedHoursPerMonth: 5, hourlyRateHuf: 1 }), 0, rng)
    expect(result.billableHours).toBeLessThanOrEqual(5)
  })

  it('keeps monthly net income within a realistic order of magnitude', () => {
    const rng = createRng(7)
    const result = advanceSoleTrader(baseTrader(), 5, rng)
    // A single qualified tradesperson working solo should not be clearing
    // tens of millions a month - sanity bound, not a precise prediction.
    expect(result.netIncomeHuf).toBeGreaterThan(-200_000)
    expect(result.netIncomeHuf).toBeLessThan(3_000_000)
  })
})

describe('advanceTradeForMonth (orchestration)', () => {
  it('passes through unchanged when there is no active trade', () => {
    const career = { label: 'Gyakornok', netMonthlyIncomeHuf: 280_000, weeklyHours: 20 }
    const result = advanceTradeForMonth(undefined, career, undefined, 0, createRng(1))
    expect(result.trade).toBeUndefined()
    expect(result.career).toBe(career)
    expect(result.tradeIncomeHuf).toBe(0)
  })

  it('replaces the career with the segéd job the month training completes', () => {
    const training = startTradeTraining('klima', 'teljes_ido')
    const almostDone = { ...training, monthsRemaining: 1 }
    const career = { label: 'Gyakornok', netMonthlyIncomeHuf: 280_000, weeklyHours: 20 }
    const result = advanceTradeForMonth(almostDone, career, undefined, 0, createRng(1))
    expect(result.trade?.stage).toBe('segéd')
    expect(result.career.netMonthlyIncomeHuf).toBe(TRADES.klima.apprenticeNetWageHuf)
    expect(result.tradeEvent).toContain('Képzés kész')
  })

  it('adds sole-trader net income on top of the existing career when part-time', () => {
    const trader = startSoleTrader('viz_gaz_futes', false, 3_000)
    const career = { label: 'Alkalmazott szerelő', netMonthlyIncomeHuf: 440_000, weeklyHours: 40 }
    const result = advanceTradeForMonth(
      trader,
      career,
      { hourlyRateHuf: trader.hourlyRateHuf, allocatedHoursPerMonth: 40 },
      0,
      createRng(3),
    )
    expect(result.career).toBe(career) // main job untouched while mellékállásban
    expect(result.tradeIncomeHuf).not.toBe(0)
  })
})
