// Discrete player actions: one-off decisions the player makes explicitly
// (start a training, register as a sole trader, ...), as opposed to the
// continuous monthly tick in nextMonth.ts. Each action is a pure function
// (state) -> newState, same purity contract as nextMonth.
import {
  COMPANY_LOAN_RATE_SPREAD_OVER_MORTGAGE,
  COMPANY_LOAN_TERM_YEARS,
  COMPANY_PROPERTY_MIN_EQUITY_RATIO,
  GENERAL_COMPANY_LOAN_MAX_HUF,
  MIN_FOUNDING_CAPITAL_HUF,
  PROCESS_INVESTMENT_COST_HUF,
} from '../config/company'
import {
  OTTHON_START_ANNUAL_RATE,
  SZECHENYI_MAX_PLUS_MAX_HUF,
  SZECHENYI_MAX_PLUS_MAX_YEARS,
  SZECHENYI_MAX_PLUS_RATE,
} from '../config/economy'
import { TBSZ_EXEMPT_AFTER_YEARS } from '../config/investments'
import {
  MORTGAGE_TERM_YEARS,
  OTTHON_START_MAX_PROPERTY_VALUE_HUF,
  OWN_HOME_UTILITIES_MONTHLY_HUF,
  type DistrictId,
} from '../config/realEstate'
import { TRADES, type TradeType } from '../config/trades'
import { careerStateToCareerLike, startCorporateCareer, switchJob } from './career'
import {
  emptyDepartment,
  fireEmployee,
  foundCompany,
  foundHolding,
  hireForeman,
  investInProcesses,
  startRecruiting,
} from './company'
import { computeGainFraction, withdrawFromEtf, withdrawFromTbsz } from './investments'
import {
  canHaveChild,
  canMarry,
  canMoveInTogether,
  haveChild,
  marry,
  moveInTogether,
  WEDDING_COST,
} from './relationships'
import {
  checkMortgageEligibility,
  createCompanyLoan,
  createGeneralCompanyLoan,
  createMortgage,
  maxCompanyLoanByDscr,
  maxPrincipalForPayment,
  prepayLoan,
  szechenyiArrangementFee,
} from './mortgage'
import {
  calculatePurchaseCosts,
  calculateSaleResult,
  currentPropertyValue,
  type Property,
  type PropertyOwnerType,
} from './property'
import { saasSaleValueHuf, startSaas, type SaasLaunchedState } from './saas'
import { calculateCorporateTax, type CorporateTaxRegime } from './tax'
import { canBecomeSoleTrader, startSoleTrader, startTradeTraining, type TrainingFormat } from './trade'
import { createRng } from './rng'
import type { GameState } from './state'

let nextPropertyId = 1
let nextLoanId = 1
export function resetRealEstateIdCountersForTests(): void {
  nextPropertyId = 1
  nextLoanId = 1
}

export function startTradeTrainingAction(
  state: GameState,
  trade: TradeType,
  format: TrainingFormat,
): GameState {
  const def = TRADES[trade]
  const tuitionCostHuf = def.isTrainingFree ? 0 : (def.tuitionFeeHuf ?? 0)
  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - tuitionCostHuf },
    trade: startTradeTraining(trade, format),
  }
}

export function startSoleTraderAction(state: GameState, isFullTime: boolean): GameState {
  if (!state.trade || state.trade.stage !== 'alkalmazott' || !canBecomeSoleTrader(state.trade)) {
    return state
  }
  const trade = startSoleTrader(state.trade.trade, isFullTime, state.trade.xp)
  const career = isFullTime
    ? { label: 'Teljes idejű vállalkozó', netMonthlyIncomeHuf: 0, weeklyHours: 0 }
    : state.career
  return { ...state, trade, career }
}

export function quitTradeAction(state: GameState): GameState {
  return { ...state, trade: undefined }
}

export function foundCompanyAction(state: GameState, taxRegime: CorporateTaxRegime): GameState {
  if (
    !state.trade ||
    state.trade.stage !== 'vallalkozo' ||
    !state.trade.isFullTime ||
    state.finances.cash < MIN_FOUNDING_CAPITAL_HUF
  ) {
    return state
  }
  const company = foundCompany(state.trade.trade, taxRegime, state.trade.reputationScore, state.trade.hourlyRateHuf)
  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - MIN_FOUNDING_CAPITAL_HUF },
    trade: undefined,
    company,
    career: { label: 'Kft. tulajdonos-ügyvezető', netMonthlyIncomeHuf: 0, weeklyHours: 0 },
  }
}

export function hireEmployeeAction(state: GameState, trade: TradeType): GameState {
  if (!state.company) return state
  const existing = state.company.departments[trade] ?? emptyDepartment(trade)
  const department = startRecruiting(existing, trade)
  return {
    ...state,
    company: { ...state.company, departments: { ...state.company.departments, [trade]: department } },
  }
}

export function hireForemanAction(state: GameState, trade: TradeType): GameState {
  if (!state.company) return state
  const existing = state.company.departments[trade]
  if (!existing) return state
  return {
    ...state,
    company: {
      ...state.company,
      departments: { ...state.company.departments, [trade]: hireForeman(existing) },
    },
  }
}

export function investInProcessesAction(state: GameState, trade: TradeType): GameState {
  if (!state.company || state.finances.cash < PROCESS_INVESTMENT_COST_HUF) return state
  const existing = state.company.departments[trade]
  if (!existing) return state
  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - PROCESS_INVESTMENT_COST_HUF },
    company: {
      ...state.company,
      departments: { ...state.company.departments, [trade]: investInProcesses(existing) },
    },
  }
}

export function fireEmployeeAction(state: GameState, trade: TradeType, employeeId: string): GameState {
  if (!state.company) return state
  const existing = state.company.departments[trade]
  if (!existing) return state
  return {
    ...state,
    company: {
      ...state.company,
      departments: { ...state.company.departments, [trade]: fireEmployee(existing, employeeId) },
    },
  }
}

// Fedezetlen, ingatlanhoz nem kötött céges forgóeszközhitel - a rendes havi
// törlesztés és az előtörlesztés (decisions.prepaymentByLoanId) ugyanazon
// az általános loans-feldolgozáson megy keresztül, mint minden más hitel.
export function takeCompanyLoanAction(state: GameState, amountHuf: number): GameState {
  if (!state.company) return state
  const principalHuf = Math.min(Math.max(0, amountHuf), GENERAL_COMPANY_LOAN_MAX_HUF)
  if (principalHuf < 1_000) return state
  const currentCompanyLoanRate = state.macroRates.mortgageBaseRate + COMPANY_LOAN_RATE_SPREAD_OVER_MORTGAGE
  const loan = createGeneralCompanyLoan(`loan-${nextLoanId++}`, principalHuf, currentCompanyLoanRate)
  return {
    ...state,
    company: { ...state.company, companyCashHuf: state.company.companyCashHuf + principalHuf },
    loans: [...state.loans, loan],
  }
}

// A cég saját ETF-egyenlegének kivétele a céges számlára - a nyereségrész
// a kivétel pillanatában a társasági adókulccsal (TAO/KIVA) adózik, a
// tőkerész adómentes, ugyanúgy, mint a személyes ETF-nél (csak ott SZJA).
export function withdrawCompanyEtfAction(state: GameState, amountHuf: number): GameState {
  if (!state.company) return state
  const grossHuf = Math.min(Math.max(0, amountHuf), state.company.etfBalanceHuf)
  const gainFraction = computeGainFraction(state.company.etfBalanceHuf, state.company.etfCostBasisHuf)
  const gainHuf = grossHuf * gainFraction
  const costBasisPortionHuf = grossHuf - gainHuf
  const tax = calculateCorporateTax(gainHuf, state.company.taxRegime)
  return {
    ...state,
    company: {
      ...state.company,
      companyCashHuf: state.company.companyCashHuf + grossHuf - tax.taxHuf,
      etfBalanceHuf: state.company.etfBalanceHuf - grossHuf,
      etfCostBasisHuf: Math.max(0, state.company.etfCostBasisHuf - costBasisPortionHuf),
    },
  }
}

// Állampapír kivétele a céges számlára - adómentes (ugyanaz az
// egyszerűsítés, mint a magánszemélyek állampapírjánál).
export function withdrawCompanyBondsAction(state: GameState, amountHuf: number): GameState {
  if (!state.company) return state
  const grossHuf = Math.min(Math.max(0, amountHuf), state.company.bondsHuf)
  return {
    ...state,
    company: {
      ...state.company,
      companyCashHuf: state.company.companyCashHuf + grossHuf,
      bondsHuf: state.company.bondsHuf - grossHuf,
    },
  }
}

export type PropertyFinancing = { useMortgage: boolean; useOtthonStart: boolean }

export function buyPropertyAction(
  state: GameState,
  district: DistrictId,
  sizeSqm: number,
  isRental: boolean,
  financing: PropertyFinancing,
): GameState {
  const market = state.realEstateMarket[district]
  const priceHuf = sizeSqm * market.pricePerSqmHuf
  const costs = calculatePurchaseCosts(priceHuf, sizeSqm, isRental)

  const wantsOtthonStart =
    financing.useOtthonStart &&
    !state.hasUsedOtthonStart &&
    !isRental &&
    priceHuf <= OTTHON_START_MAX_PROPERTY_VALUE_HUF

  let loanAmountHuf = 0
  if (financing.useMortgage) {
    const netMonthlyIncomeHuf =
      state.history[state.history.length - 1]?.incomeHuf ?? state.career.netMonthlyIncomeHuf
    const existingMonthlyDebtServiceHuf = state.loans.reduce((sum, l) => sum + l.monthlyPaymentHuf, 0)
    const eligibility = checkMortgageEligibility(priceHuf, netMonthlyIncomeHuf, existingMonthlyDebtServiceHuf)
    const annualRate = wantsOtthonStart ? OTTHON_START_ANNUAL_RATE : state.macroRates.mortgageBaseRate
    const termMonths = MORTGAGE_TERM_YEARS * 12
    const maxLoanByJtmHuf = maxPrincipalForPayment(
      eligibility.maxAdditionalMonthlyPaymentHuf,
      annualRate,
      termMonths,
    )
    loanAmountHuf = Math.max(0, Math.min(eligibility.maxLoanByHfmHuf, maxLoanByJtmHuf, priceHuf))
  }

  const downPaymentHuf = priceHuf - loanAmountHuf
  const totalCashNeededHuf = downPaymentHuf + costs.transferTaxHuf + costs.legalFeeHuf + costs.furnishingHuf
  if (totalCashNeededHuf > state.finances.cash) {
    return state
  }

  const propertyId = `prop-${nextPropertyId++}`
  const property: Property = {
    id: propertyId,
    district,
    sizeSqm,
    purchasePriceHuf: priceHuf,
    purchaseDate: state.date,
    isRental,
    ownerType: 'personal',
    monthlyRentAskingHuf: sizeSqm * market.rentPerSqmMonthlyHuf,
    isOccupied: false,
    vacantMonthsStreak: 0,
    conditionScore: 100,
  }

  const loans = [...state.loans]
  const financedWithOtthonStart = wantsOtthonStart && loanAmountHuf > 1_000
  if (loanAmountHuf > 1_000) {
    const loan = createMortgage(
      `loan-${nextLoanId++}`,
      propertyId,
      loanAmountHuf,
      financedWithOtthonStart,
      state.macroRates.mortgageBaseRate,
    )
    loans.push(loan)
    property.loanId = loan.id
  }

  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - totalCashNeededHuf },
    properties: [...state.properties, property],
    loans,
    hasUsedOtthonStart: state.hasUsedOtthonStart || financedWithOtthonStart,
    livingCostHuf: isRental ? state.livingCostHuf : OWN_HOME_UTILITIES_MONTHLY_HUF,
  }
}

export function sellPropertyAction(state: GameState, propertyId: string): GameState {
  const property = state.properties.find((p) => p.id === propertyId)
  if (!property) return state

  const currentValueHuf = currentPropertyValue(property, state.realEstateMarket)
  const sale = calculateSaleResult(property, currentValueHuf, property.purchaseDate, state.date)
  const loan = state.loans.find((l) => l.id === property.loanId)
  const payoffHuf = loan?.principalRemainingHuf ?? 0
  const netCashHuf = sale.netProceedsHuf - payoffHuf

  const wasOwnHome = !property.isRental
  const equivalentRentHuf = property.sizeSqm * state.realEstateMarket[property.district].rentPerSqmMonthlyHuf

  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash + netCashHuf },
    properties: state.properties.filter((p) => p.id !== propertyId),
    loans: state.loans.filter((l) => l.id !== property.loanId),
    livingCostHuf: wasOwnHome ? equivalentRentHuf : state.livingCostHuf,
  }
}

export function prepayMortgageAction(state: GameState, loanId: string, amountHuf: number): GameState {
  const loan = state.loans.find((l) => l.id === loanId)
  if (!loan || amountHuf <= 0 || amountHuf > state.finances.cash) return state
  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - amountHuf },
    loans: state.loans.map((l) => (l.id === loanId ? prepayLoan(l, amountHuf) : l)),
  }
}

// Ugyanaz, mint prepayMortgageAction, csak céges pénzből - a céges
// (ingatlanhoz kötött vagy általános) hitelek előtörlesztése a céges
// számláról megy, nem a tulajdonos személyes készpénzéből.
export function prepayCompanyLoanAction(state: GameState, loanId: string, amountHuf: number): GameState {
  if (!state.company) return state
  const loan = state.loans.find((l) => l.id === loanId && l.ownerType === 'company')
  if (!loan || amountHuf <= 0 || amountHuf > state.company.companyCashHuf) return state
  return {
    ...state,
    company: { ...state.company, companyCashHuf: state.company.companyCashHuf - amountHuf },
    loans: state.loans.map((l) => (l.id === loanId ? prepayLoan(l, amountHuf) : l)),
  }
}

// --- Befektetések (ETF/TBSZ) ---

export function openTbszAction(state: GameState): GameState {
  if (state.finances.tbszOpenedDate) return state
  return { ...state, finances: { ...state.finances, tbszOpenedDate: state.date } }
}

export function withdrawEtfAction(state: GameState, amountHuf: number): GameState {
  if (amountHuf <= 0) return state
  const result = withdrawFromEtf(state.finances.etfBalanceHuf, state.finances.etfCostBasisHuf, amountHuf)
  return {
    ...state,
    finances: {
      ...state.finances,
      cash: state.finances.cash + result.netHuf,
      etfBalanceHuf: result.remainingBalanceHuf,
      etfCostBasisHuf: result.remainingCostBasisHuf,
    },
  }
}

export function withdrawTbszAction(state: GameState, amountHuf: number): GameState {
  if (amountHuf <= 0 || !state.finances.tbszOpenedDate) return state
  const result = withdrawFromTbsz(
    state.finances.tbszBalanceHuf,
    state.finances.tbszCostBasisHuf,
    amountHuf,
    state.finances.tbszOpenedDate,
    state.date,
  )
  const closingOut = result.remainingBalanceHuf <= 0.01
  return {
    ...state,
    finances: {
      ...state.finances,
      cash: state.finances.cash + result.netHuf,
      tbszBalanceHuf: result.remainingBalanceHuf,
      tbszCostBasisHuf: result.remainingCostBasisHuf,
      tbszOpenedDate: closingOut ? undefined : state.finances.tbszOpenedDate,
    },
  }
}

// --- Holding ---

export function foundHoldingAction(state: GameState, taxRegime: CorporateTaxRegime): GameState {
  if (!state.company || state.holding || state.finances.cash < MIN_FOUNDING_CAPITAL_HUF) return state
  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - MIN_FOUNDING_CAPITAL_HUF },
    holding: foundHolding(taxRegime),
  }
}

// --- Céges/holding tulajdonú ingatlan (DSCR, Széchenyi MAX+) ---

export type CompanyPropertyFinancing = { useLoan: boolean; useSzechenyi: boolean }

export function buyCompanyPropertyAction(
  state: GameState,
  owner: Extract<PropertyOwnerType, 'company' | 'holding'>,
  district: DistrictId,
  sizeSqm: number,
  monthlyRentAskingHuf: number,
  financing: CompanyPropertyFinancing,
): GameState {
  const entity = owner === 'company' ? state.company : state.holding
  if (!entity) return state
  const availableCashHuf = owner === 'company' ? state.company!.companyCashHuf : state.holding!.cashHuf

  const market = state.realEstateMarket[district]
  const priceHuf = sizeSqm * market.pricePerSqmHuf
  const costs = calculatePurchaseCosts(priceHuf, sizeSqm, true)

  let loanAmountHuf = 0
  let arrangementFeeHuf = 0
  const currentCompanyLoanRate = state.macroRates.mortgageBaseRate + COMPANY_LOAN_RATE_SPREAD_OVER_MORTGAGE
  if (financing.useLoan) {
    const annualRate = financing.useSzechenyi ? SZECHENYI_MAX_PLUS_RATE : currentCompanyLoanRate
    const termYears = financing.useSzechenyi ? SZECHENYI_MAX_PLUS_MAX_YEARS : COMPANY_LOAN_TERM_YEARS
    const maxByDscrHuf = maxCompanyLoanByDscr(monthlyRentAskingHuf, annualRate, termYears * 12)
    const maxByEquityHuf = priceHuf * (1 - COMPANY_PROPERTY_MIN_EQUITY_RATIO)
    loanAmountHuf = Math.max(0, Math.min(maxByDscrHuf, maxByEquityHuf, priceHuf))
    if (financing.useSzechenyi) {
      loanAmountHuf = Math.min(loanAmountHuf, SZECHENYI_MAX_PLUS_MAX_HUF)
      arrangementFeeHuf = szechenyiArrangementFee(loanAmountHuf)
    }
  }

  const downPaymentHuf = priceHuf - loanAmountHuf
  const totalCashNeededHuf =
    downPaymentHuf + costs.transferTaxHuf + costs.legalFeeHuf + costs.furnishingHuf + arrangementFeeHuf
  if (totalCashNeededHuf > availableCashHuf) return state

  const propertyId = `prop-${nextPropertyId++}`
  const property: Property = {
    id: propertyId,
    district,
    sizeSqm,
    purchasePriceHuf: priceHuf,
    purchaseDate: state.date,
    isRental: true,
    ownerType: owner,
    monthlyRentAskingHuf,
    isOccupied: false,
    vacantMonthsStreak: 0,
    conditionScore: 100,
  }

  const loans = [...state.loans]
  if (loanAmountHuf > 1_000) {
    const loan = createCompanyLoan(
      `loan-${nextLoanId++}`,
      propertyId,
      loanAmountHuf,
      financing.useSzechenyi,
      currentCompanyLoanRate,
      owner,
    )
    loans.push(loan)
    property.loanId = loan.id
  }

  if (owner === 'company') {
    return {
      ...state,
      company: { ...state.company!, companyCashHuf: availableCashHuf - totalCashNeededHuf },
      properties: [...state.properties, property],
      loans,
    }
  }
  return {
    ...state,
    holding: { ...state.holding!, cashHuf: availableCashHuf - totalCashNeededHuf },
    properties: [...state.properties, property],
    loans,
  }
}

// Re-exported so UI code doesn't need to know TBSZ_EXEMPT_AFTER_YEARS lives
// in the investments config.
export const TBSZ_LOCK_YEARS = TBSZ_EXEMPT_AFTER_YEARS

// --- Diplomás karrier ---

export function startCorporateCareerAction(state: GameState): GameState {
  if (state.monthsUntilGraduation > 0 || state.corporateCareer) return state
  const rng = createRng(state.rngState)
  const corporateCareer = startCorporateCareer(rng)
  return {
    ...state,
    rngState: rng.getState(),
    corporateCareer,
    career: careerStateToCareerLike(corporateCareer, state.age),
  }
}

export function switchJobAction(state: GameState): GameState {
  if (!state.corporateCareer || state.corporateCareer.isUnemployed) return state
  const rng = createRng(state.rngState)
  const result = switchJob(state.corporateCareer, state.age, rng)
  return {
    ...state,
    rngState: rng.getState(),
    corporateCareer: result.next,
    career: careerStateToCareerLike(result.next, state.age),
  }
}

// --- SaaS mellékvállalkozás ---

export function startSaasAction(state: GameState): GameState {
  if (state.saas) return state
  return { ...state, saas: startSaas() }
}

export function convertSaasToFullTimeAction(state: GameState): GameState {
  if (!state.saas || state.saas.stage !== 'elindult' || state.saas.isFullTime) return state
  return {
    ...state,
    saas: { ...state.saas, isFullTime: true },
    career: { label: 'Teljes idejű SaaS alapító', netMonthlyIncomeHuf: 0, weeklyHours: 0 },
  }
}

export function sellSaasAction(state: GameState): GameState {
  if (!state.saas || state.saas.stage !== 'elindult') return state
  const saleValueHuf = saasSaleValueHuf(state.saas as SaasLaunchedState)
  return {
    ...state,
    saas: undefined,
    finances: { ...state.finances, cash: state.finances.cash + saleValueHuf },
  }
}

// --- Magánélet: összeköltözés, házasság, gyerek ---

export function moveInTogetherAction(state: GameState): GameState {
  if (!state.relationship || !canMoveInTogether(state.relationship)) return state
  return { ...state, relationship: moveInTogether(state.relationship) }
}

export function proposeMarriageAction(state: GameState): GameState {
  if (!state.relationship || !canMarry(state.relationship) || state.finances.cash < WEDDING_COST) return state
  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - WEDDING_COST },
    relationship: marry(state.relationship),
  }
}

export function haveChildAction(state: GameState): GameState {
  if (!state.relationship || !canHaveChild(state.relationship)) return state
  const result = haveChild(state.relationship)
  return {
    ...state,
    relationship: result.next,
    finances: { ...state.finances, cash: state.finances.cash - result.netOneTimeCostHuf },
  }
}
