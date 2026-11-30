import { describe, expect, it } from 'vitest'
import { STOCK_INDEX_INITIAL } from '../../config/investments'
import { createRng } from '../rng'
import {
  advanceInvestments,
  advanceStockIndex,
  withdrawFromEtf,
  withdrawFromTbsz,
  type InvestmentAccounts,
} from '../investments'

describe('advanceStockIndex', () => {
  it('stays positive and produces both up and down months over a long horizon', () => {
    let index = STOCK_INDEX_INITIAL
    const rng = createRng(1)
    const returns: number[] = []
    for (let i = 0; i < 300; i++) {
      const result = advanceStockIndex(index, rng)
      returns.push(result.monthlyReturn)
      index = result.indexValue
      expect(index).toBeGreaterThan(0)
    }
    expect(returns.some((r) => r > 0)).toBe(true)
    expect(returns.some((r) => r < 0)).toBe(true)
  })

  it('occasionally produces a crash-sized drop', () => {
    let index = STOCK_INDEX_INITIAL
    const rng = createRng(2)
    let sawCrash = false
    for (let i = 0; i < 2000; i++) {
      const result = advanceStockIndex(index, rng)
      index = result.indexValue
      if (result.monthlyReturn <= -0.15) sawCrash = true
    }
    expect(sawCrash).toBe(true)
  })
})

describe('advanceInvestments', () => {
  function emptyAccounts(): InvestmentAccounts {
    return { etfBalanceHuf: 0, etfCostBasisHuf: 0, tbszBalanceHuf: 0, tbszCostBasisHuf: 0 }
  }

  it('applies the same monthly market return to both etf and tbsz balances', () => {
    const accounts: InvestmentAccounts = { ...emptyAccounts(), etfBalanceHuf: 1_000_000, tbszBalanceHuf: 1_000_000 }
    const result = advanceInvestments(accounts, STOCK_INDEX_INITIAL, 0, 0, createRng(1))
    const etfReturn = result.accounts.etfBalanceHuf / 1_000_000 - 1
    const tbszReturn = result.accounts.tbszBalanceHuf / 1_000_000 - 1
    expect(etfReturn).toBeCloseTo(tbszReturn, 9)
    expect(etfReturn).toBeCloseTo(result.monthlyReturn, 9)
  })

  it('adds a contribution on top of the market return and to the cost basis', () => {
    const result = advanceInvestments(emptyAccounts(), STOCK_INDEX_INITIAL, 100_000, 50_000, createRng(1))
    expect(result.accounts.etfCostBasisHuf).toBe(100_000)
    expect(result.accounts.tbszCostBasisHuf).toBe(50_000)
    expect(result.accounts.etfBalanceHuf).toBeCloseTo(100_000, 6)
  })
})

describe('withdrawFromEtf', () => {
  it('taxes only the gain portion at 15%', () => {
    // 2M balance on 1M cost basis -> 50% of any withdrawal is gain.
    const result = withdrawFromEtf(2_000_000, 1_000_000, 1_000_000)
    const expectedTax = 1_000_000 * 0.5 * 0.15
    expect(result.taxHuf).toBeCloseTo(expectedTax, 6)
    expect(result.netHuf).toBeCloseTo(1_000_000 - expectedTax, 6)
  })

  it('charges no tax when withdrawing at or below cost basis (no gain yet)', () => {
    const result = withdrawFromEtf(900_000, 1_000_000, 500_000)
    expect(result.taxHuf).toBe(0)
  })

  it('never withdraws more than the available balance', () => {
    const result = withdrawFromEtf(100_000, 50_000, 1_000_000)
    expect(result.grossHuf).toBe(100_000)
    expect(result.remainingBalanceHuf).toBe(0)
  })
})

describe('withdrawFromTbsz', () => {
  it('is fully tax-free once held 5+ years', () => {
    const result = withdrawFromTbsz(2_000_000, 1_000_000, 1_000_000, { year: 2020, month: 1 }, { year: 2026, month: 1 })
    expect(result.taxHuf).toBe(0)
    expect(result.netHuf).toBe(1_000_000)
  })

  it('taxes the gain at the normal rate if broken before 5 years', () => {
    const result = withdrawFromTbsz(2_000_000, 1_000_000, 1_000_000, { year: 2025, month: 1 }, { year: 2026, month: 1 })
    const expectedTax = 1_000_000 * 0.5 * 0.15
    expect(result.taxHuf).toBeCloseTo(expectedTax, 6)
  })
})
