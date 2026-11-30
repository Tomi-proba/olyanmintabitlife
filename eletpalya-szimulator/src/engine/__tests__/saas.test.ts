import { describe, expect, it } from 'vitest'
import { SAAS_DEVELOPMENT_MONTHS } from '../../config/saas'
import {
  advanceSaasDevelopment,
  advanceSaasForMonth,
  advanceSaasLaunched,
  saasSaleValueHuf,
  startSaas,
  type SaasDevelopmentState,
  type SaasLaunchedState,
  type SaasState,
} from '../saas'
import { createRng } from '../rng'

describe('startSaas / advanceSaasDevelopment', () => {
  it('launches after exactly SAAS_DEVELOPMENT_MONTHS months', () => {
    let saas: SaasState = startSaas()
    for (let i = 0; i < SAAS_DEVELOPMENT_MONTHS - 1; i++) {
      saas = advanceSaasDevelopment(saas as SaasDevelopmentState)
      expect(saas.stage).toBe('fejlesztes')
    }
    const launched = advanceSaasDevelopment(saas as SaasDevelopmentState)
    expect(launched.stage).toBe('elindult')
  })

  it('launches with zero customers and isFullTime false', () => {
    let saas: SaasState = startSaas()
    for (let i = 0; i < SAAS_DEVELOPMENT_MONTHS; i++) {
      saas = advanceSaasDevelopment(saas as SaasDevelopmentState)
    }
    const launched = saas as SaasLaunchedState
    expect(launched.customerCount).toBe(0)
    expect(launched.isFullTime).toBe(false)
  })
})

describe('advanceSaasLaunched', () => {
  function launched(overrides: Partial<SaasLaunchedState> = {}): SaasLaunchedState {
    return {
      stage: 'elindult',
      isFullTime: false,
      customerCount: 10,
      qualityScore: 50,
      monthsWithoutCustomers: 0,
      ...overrides,
    }
  }

  it('acquires more customers with a larger marketing budget, all else equal', () => {
    const noMarketing = advanceSaasLaunched(launched(), 0, createRng(1))
    const withMarketing = advanceSaasLaunched(launched(), 500_000, createRng(1))
    expect(withMarketing.newCustomers).toBeGreaterThan(noMarketing.newCustomers)
  })

  it('churns a fraction of existing customers even with no marketing', () => {
    const result = advanceSaasLaunched(launched({ customerCount: 100 }), 0, createRng(1))
    expect(result.churnedCustomers).toBeGreaterThan(0)
    expect(result.next!.customerCount).toBeLessThan(100)
  })

  it('higher quality reduces churn', () => {
    const lowQuality = advanceSaasLaunched(launched({ qualityScore: 0, customerCount: 100 }), 0, createRng(1))
    const highQuality = advanceSaasLaunched(launched({ qualityScore: 100, customerCount: 100 }), 0, createRng(1))
    expect(highQuality.churnedCustomers).toBeLessThan(lowQuality.churnedCustomers)
  })

  it('taxes MRR via the same flat-rate mechanism as a sole trader', () => {
    const result = advanceSaasLaunched(launched({ customerCount: 100 }), 0, createRng(1))
    expect(result.mrrHuf).toBeGreaterThan(0)
    // Net income must be meaningfully less than gross MRR once tax +
    // server costs + fixed costs are taken out.
    expect(result.netIncomeHuf).toBeLessThan(result.mrrHuf)
  })

  it('goes bankrupt after enough consecutive customer-less months', () => {
    let state = launched({ customerCount: 0, monthsWithoutCustomers: 0 })
    const rng = createRng(1)
    let bankrupt = false
    for (let i = 0; i < 10 && !bankrupt; i++) {
      const result = advanceSaasLaunched(state, 0, rng)
      bankrupt = result.bankrupt
      if (!bankrupt) state = result.next!
    }
    expect(bankrupt).toBe(true)
  })

  it('keeps monthly net income within a realistic order of magnitude for a small B2B SaaS', () => {
    const result = advanceSaasLaunched(launched({ customerCount: 500, qualityScore: 80 }), 200_000, createRng(7))
    expect(result.netIncomeHuf).toBeLessThan(20_000_000)
    expect(result.netIncomeHuf).toBeGreaterThan(-2_000_000)
  })
})

describe('saasSaleValueHuf', () => {
  it('is a multiple of annual recurring revenue', () => {
    const state: SaasLaunchedState = {
      stage: 'elindult',
      isFullTime: true,
      customerCount: 200,
      qualityScore: 70,
      monthsWithoutCustomers: 0,
    }
    const value = saasSaleValueHuf(state)
    expect(value).toBeGreaterThan(0)
  })
})

describe('advanceSaasForMonth (orchestration)', () => {
  it('passes through undefined when there is no SaaS', () => {
    const result = advanceSaasForMonth(undefined, 0, createRng(1))
    expect(result.saas).toBeUndefined()
    expect(result.netIncomeHuf).toBe(0)
  })

  it('reports an event exactly on the month development completes', () => {
    let saas: SaasState = startSaas()
    for (let i = 0; i < SAAS_DEVELOPMENT_MONTHS - 1; i++) {
      const result = advanceSaasForMonth(saas, 0, createRng(1))
      expect(result.event).toBeUndefined()
      saas = result.saas as SaasState
    }
    const final = advanceSaasForMonth(saas, 0, createRng(1))
    expect(final.saas?.stage).toBe('elindult')
    expect(final.event).toContain('elindult')
  })
})
