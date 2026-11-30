import { describe, expect, it } from 'vitest'
import { CAPITAL_GAINS_TAXABLE_FRACTION_BY_YEAR, DISTRICTS } from '../../config/realEstate'
import {
  advanceMarket,
  advancePropertyMonth,
  calculatePurchaseCosts,
  calculateSaleResult,
  currentPropertyValue,
  initialMarketState,
  type Property,
} from '../property'
import { createRng } from '../rng'

describe('calculatePurchaseCosts', () => {
  it('applies the 4% transfer tax and a legal fee within the spec range', () => {
    const costs = calculatePurchaseCosts(50_000_000, 50, false)
    expect(costs.transferTaxHuf).toBeCloseTo(2_000_000, 6)
    expect(costs.legalFeeHuf).toBeGreaterThanOrEqual(50_000_000 * 0.005)
    expect(costs.legalFeeHuf).toBeLessThanOrEqual(50_000_000 * 0.01)
    expect(costs.furnishingHuf).toBe(0)
  })

  it('adds a furnishing cost only for a rental purchase', () => {
    const rental = calculatePurchaseCosts(50_000_000, 50, true)
    const ownHome = calculatePurchaseCosts(50_000_000, 50, false)
    expect(rental.furnishingHuf).toBeGreaterThan(0)
    expect(rental.totalCashNeededBeforeFinancingHuf).toBeGreaterThan(ownHome.totalCashNeededBeforeFinancingHuf)
  })
})

describe('advanceMarket', () => {
  it('keeps prices positive over a long horizon and does not monotonically increase every month', () => {
    let market = initialMarketState()
    const rng = createRng(1)
    const monthlyReturns: number[] = []
    let prev = market.xi.pricePerSqmHuf
    for (let i = 0; i < 240; i++) {
      market = advanceMarket(market, rng)
      expect(market.xi.pricePerSqmHuf).toBeGreaterThan(0)
      monthlyReturns.push(market.xi.pricePerSqmHuf / prev - 1)
      prev = market.xi.pricePerSqmHuf
    }
    expect(monthlyReturns.some((r) => r < 0)).toBe(true)
  })

  it('stays within a realistic long-run multiple after 40 years', () => {
    let market = initialMarketState()
    const rng = createRng(3)
    for (let i = 0; i < 40 * 12; i++) {
      market = advanceMarket(market, rng)
    }
    const multiple = market.xi.pricePerSqmHuf / DISTRICTS.xi.pricePerSqmHuf
    // ~5% average annual appreciation over 40 years is roughly a 7x
    // multiple; allow generous slack either way for the cycle+noise terms
    // without allowing something absurd like a 100x or a collapse to zero.
    expect(multiple).toBeGreaterThan(1.5)
    expect(multiple).toBeLessThan(25)
  })
})

describe('advancePropertyMonth', () => {
  function rentalProperty(overrides: Partial<Property> = {}): Property {
    return {
      id: 'p1',
      district: 'xi',
      sizeSqm: 50,
      purchasePriceHuf: 50_000_000,
      purchaseDate: { year: 2026, month: 1 },
      isRental: true,
      ownerType: 'personal',
      monthlyRentAskingHuf: 50 * DISTRICTS.xi.rentPerSqmMonthlyHuf,
      isOccupied: true,
      vacantMonthsStreak: 0,
      conditionScore: 100,
      ...overrides,
    }
  }

  it('produces no income or tax for an own-home (non-rental) property', () => {
    const property = rentalProperty({ isRental: false })
    const market = initialMarketState()
    const result = advancePropertyMonth(property, market, createRng(1))
    expect(result.rentalIncomeHuf).toBe(0)
    expect(result.szjaOnRentHuf).toBe(0)
  })

  it('applies 15% SZJA on 90% of the rent (10% cost ratio) while occupied', () => {
    const property = rentalProperty()
    const market = initialMarketState()
    // Run until we land on an occupied month (deterministic rng, but try a
    // few seeds defensively in case the first roll is a vacancy).
    let result = advancePropertyMonth(property, market, createRng(1))
    if (!result.property.isOccupied) {
      result = advancePropertyMonth({ ...property, isOccupied: true }, market, createRng(2))
    }
    if (result.rentalIncomeHuf > 0) {
      const expectedSzja = result.rentalIncomeHuf * 0.9 * 0.15
      expect(result.szjaOnRentHuf).toBeCloseTo(expectedSzja, 6)
    }
  })

  it('increases vacancy likelihood when asking well above market rent', () => {
    const market = initialMarketState()
    let fairVacancies = 0
    let overpricedVacancies = 0
    const trials = 200
    for (let i = 0; i < trials; i++) {
      const fair = advancePropertyMonth(rentalProperty(), market, createRng(i))
      if (!fair.property.isOccupied) fairVacancies++
      const overpriced = advancePropertyMonth(
        rentalProperty({ monthlyRentAskingHuf: 50 * DISTRICTS.xi.rentPerSqmMonthlyHuf * 2.5 }),
        market,
        createRng(i),
      )
      if (!overpriced.property.isOccupied) overpricedVacancies++
    }
    expect(overpricedVacancies).toBeGreaterThan(fairVacancies)
  })

  it('degrades condition over time, net of any offsetting repair events', () => {
    // A single month can occasionally tick up (a repair event fixes
    // things up a little) - check the trend over a couple of years
    // instead of one month, which the base monthly decay must dominate.
    let property = rentalProperty()
    const market = initialMarketState()
    const rng = createRng(1)
    for (let i = 0; i < 24; i++) {
      property = advancePropertyMonth(property, market, rng).property
    }
    expect(property.conditionScore).toBeLessThan(100)
  })
})

describe('currentPropertyValue / calculateSaleResult', () => {
  it('values a property as size times the current district price', () => {
    const property: Property = {
      id: 'p1',
      district: 'xiii',
      sizeSqm: 60,
      purchasePriceHuf: 60 * DISTRICTS.xiii.pricePerSqmHuf,
      purchaseDate: { year: 2026, month: 1 },
      isRental: false,
      ownerType: 'personal',
      monthlyRentAskingHuf: 0,
      isOccupied: false,
      vacantMonthsStreak: 0,
      conditionScore: 100,
    }
    const market = initialMarketState()
    expect(currentPropertyValue(property, market)).toBeCloseTo(60 * market.xiii.pricePerSqmHuf, 6)
  })

  it('taxes 100% of the gain in year 0-1 and 0% from year 5 onward', () => {
    const property: Property = {
      id: 'p1',
      district: 'xiii',
      sizeSqm: 50,
      purchasePriceHuf: 40_000_000,
      purchaseDate: { year: 2026, month: 1 },
      isRental: false,
      ownerType: 'personal',
      monthlyRentAskingHuf: 0,
      isOccupied: false,
      vacantMonthsStreak: 0,
      conditionScore: 100,
    }
    const currentValueHuf = 50_000_000
    const immediate = calculateSaleResult(property, currentValueHuf, property.purchaseDate, {
      year: 2026,
      month: 6,
    })
    const afterFiveYears = calculateSaleResult(property, currentValueHuf, property.purchaseDate, {
      year: 2031,
      month: 1,
    })
    expect(immediate.capitalGainsTaxHuf).toBeCloseTo(10_000_000 * 0.15, 6)
    expect(afterFiveYears.capitalGainsTaxHuf).toBe(0)
    expect(CAPITAL_GAINS_TAXABLE_FRACTION_BY_YEAR[0]).toBe(1)
    expect(CAPITAL_GAINS_TAXABLE_FRACTION_BY_YEAR.at(-1)).toBe(0)
  })

  it('never taxes a loss', () => {
    const property: Property = {
      id: 'p1',
      district: 'xiii',
      sizeSqm: 50,
      purchasePriceHuf: 60_000_000,
      purchaseDate: { year: 2026, month: 1 },
      isRental: false,
      ownerType: 'personal',
      monthlyRentAskingHuf: 0,
      isOccupied: false,
      vacantMonthsStreak: 0,
      conditionScore: 100,
    }
    const result = calculateSaleResult(property, 50_000_000, property.purchaseDate, { year: 2026, month: 6 })
    expect(result.capitalGainsTaxHuf).toBe(0)
  })
})
