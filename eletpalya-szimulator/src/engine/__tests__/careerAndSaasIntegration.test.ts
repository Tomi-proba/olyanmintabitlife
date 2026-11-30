import { describe, expect, it } from 'vitest'
import { SAAS_DEVELOPMENT_MONTHS } from '../../config/saas'
import {
  convertSaasToFullTimeAction,
  sellSaasAction,
  startCorporateCareerAction,
  startSaasAction,
  switchJobAction,
} from '../actions'
import { nextMonth } from '../nextMonth'
import { createRng } from '../rng'
import { defaultDecisions, initialState, type Decisions } from '../state'
import { grossToNetEmploymentIncome } from '../tax'

describe('startCorporateCareerAction', () => {
  it('refuses while still a student', () => {
    const state = initialState({
      netMonthlyIncomeHuf: 280_000,
      weeklyHours: 20,
      startingSavingsHuf: 0,
      monthsUntilGraduation: 6,
    })
    expect(startCorporateCareerAction(state)).toBe(state)
  })

  it('starts a junior career once graduated, replacing the main job', () => {
    const state = initialState({
      netMonthlyIncomeHuf: 280_000,
      weeklyHours: 20,
      startingSavingsHuf: 0,
      monthsUntilGraduation: 0,
    })
    const result = startCorporateCareerAction(state)
    expect(result.corporateCareer?.level).toBe('junior')
    expect(result.career.netMonthlyIncomeHuf).toBeCloseTo(
      grossToNetEmploymentIncome(result.corporateCareer!.grossWageHuf, result.age).netHuf,
      6,
    )
  })

  it('refuses if a corporate career already exists', () => {
    const state = startCorporateCareerAction(
      initialState({ netMonthlyIncomeHuf: 0, weeklyHours: 0, startingSavingsHuf: 0, monthsUntilGraduation: 0 }),
    )
    expect(startCorporateCareerAction(state)).toBe(state)
  })
})

describe('switchJobAction', () => {
  it('is a no-op without a corporate career', () => {
    const state = initialState({ netMonthlyIncomeHuf: 0, weeklyHours: 0, startingSavingsHuf: 0 })
    expect(switchJobAction(state)).toBe(state)
  })

  it('updates career income to match the new corporateCareer wage', () => {
    const withCareer = startCorporateCareerAction(
      initialState({ netMonthlyIncomeHuf: 0, weeklyHours: 0, startingSavingsHuf: 0, monthsUntilGraduation: 0 }),
    )
    const result = switchJobAction(withCareer)
    if (!result.corporateCareer!.isUnemployed) {
      expect(result.career.netMonthlyIncomeHuf).toBeCloseTo(
        grossToNetEmploymentIncome(result.corporateCareer!.grossWageHuf, result.age).netHuf,
        6,
      )
    } else {
      expect(result.career.netMonthlyIncomeHuf).toBe(0)
    }
  })
})

describe('nextMonth: graduation countdown', () => {
  it('ticks down monthsUntilGraduation and allows starting a corporate career once it hits 0', () => {
    let state = initialState({
      netMonthlyIncomeHuf: 280_000,
      weeklyHours: 20,
      startingSavingsHuf: 0,
      monthsUntilGraduation: 1,
    })
    state = nextMonth(state, defaultDecisions, createRng(1))
    expect(state.monthsUntilGraduation).toBe(0)
    const withCareer = startCorporateCareerAction(state)
    expect(withCareer.corporateCareer).toBeDefined()
  })

  it('never goes negative', () => {
    let state = initialState({
      netMonthlyIncomeHuf: 280_000,
      weeklyHours: 20,
      startingSavingsHuf: 0,
      monthsUntilGraduation: 0,
    })
    state = nextMonth(state, defaultDecisions, createRng(1))
    expect(state.monthsUntilGraduation).toBe(0)
  })
})

describe('SaaS actions + nextMonth', () => {
  it('startSaasAction begins the development stage', () => {
    const state = initialState({ netMonthlyIncomeHuf: 280_000, weeklyHours: 20, startingSavingsHuf: 0 })
    const result = startSaasAction(state)
    expect(result.saas?.stage).toBe('fejlesztes')
  })

  it('launches automatically via nextMonth after the development period', () => {
    let state = startSaasAction(
      initialState({ netMonthlyIncomeHuf: 280_000, weeklyHours: 20, startingSavingsHuf: 0 }),
    )
    for (let i = 0; i < SAAS_DEVELOPMENT_MONTHS; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i + 1))
    }
    expect(state.saas?.stage).toBe('elindult')
  })

  it('convertSaasToFullTimeAction zeroes the main job income', () => {
    let state = startSaasAction(
      initialState({ netMonthlyIncomeHuf: 280_000, weeklyHours: 20, startingSavingsHuf: 0 }),
    )
    for (let i = 0; i < SAAS_DEVELOPMENT_MONTHS; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i + 1))
    }
    const fullTime = convertSaasToFullTimeAction(state)
    expect(fullTime.saas && 'isFullTime' in fullTime.saas && fullTime.saas.isFullTime).toBe(true)
    expect(fullTime.career.netMonthlyIncomeHuf).toBe(0)
  })

  it('sellSaasAction removes the SaaS and credits cash', () => {
    let state = startSaasAction(
      initialState({ netMonthlyIncomeHuf: 280_000, weeklyHours: 20, startingSavingsHuf: 0 }),
    )
    for (let i = 0; i < SAAS_DEVELOPMENT_MONTHS; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i + 1))
    }
    const cashBefore = state.finances.cash
    const result = sellSaasAction(state)
    expect(result.saas).toBeUndefined()
    expect(result.finances.cash).toBeGreaterThanOrEqual(cashBefore)
  })

  it('feeds the marketing budget decision into customer acquisition', () => {
    let state = startSaasAction(
      initialState({ netMonthlyIncomeHuf: 280_000, weeklyHours: 20, startingSavingsHuf: 50_000_000 }),
    )
    for (let i = 0; i < SAAS_DEVELOPMENT_MONTHS; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i + 1))
    }
    const decisions: Decisions = { ...defaultDecisions, saasMarketingBudgetHuf: 1_000_000 }
    const after = nextMonth(state, decisions, createRng(99))
    expect(after.saas && 'customerCount' in after.saas && after.saas.customerCount).toBeGreaterThan(0)
  })
})
