import { GOVERNMENT_BOND_ANNUAL_RATE, MAX_AGE, RETIREMENT_AGE } from '../config/economy'
import { CHILD_MONTHLY_COST_HUF } from '../config/family'
import { advanceCorporateCareer, careerStateToCareerLike } from './career'
import { advanceCompanyMonth, type CompanyState } from './company'
import { evaluateMonthlyEvents } from './events'
import { advanceInvestments } from './investments'
import { advanceMacroRatesAnnually } from './macro'
import { advanceLoanMonth, prepayLoan, type Loan } from './mortgage'
import { calculatePensionHuf } from './pension'
import { advanceMarket, advancePropertyMonth } from './property'
import { advancePartnerRelationshipForMonth } from './relationships'
import type { Rng } from './rng'
import { advanceSaasForMonth } from './saas'
import { type Decisions, type GameState, type MonthlyReport, netWorth } from './state'
import { calculateCorporateTax, calculateDividendTax } from './tax'
import { advanceTradeForMonth } from './trade'
import { advanceWellbeing, computeMonthlyCommittedHours } from './wellbeing'

function applyHourlyRateDecisions(company: CompanyState, decisions: Decisions['company']): CompanyState {
  if (!decisions) return company
  const departments = { ...company.departments }
  for (const [trade, hourlyRateHuf] of Object.entries(decisions.hourlyRateHufByDepartment)) {
    const existing = departments[trade as keyof typeof departments]
    if (existing && typeof hourlyRateHuf === 'number') {
      departments[trade as keyof typeof departments] = { ...existing, hourlyRateHuf }
    }
  }
  return { ...company, departments }
}

// Advances the simulation by exactly one month. Pure: the same (state,
// decisions, rng-at-the-same-internal-state) always produces the same
// result, so saves are fully reproducible. Later phases hang their own
// sub-updates (real estate, investments, ...) off this same function
// without changing its signature.
export function nextMonth(state: GameState, decisions: Decisions, rng: Rng): GameState {
  if (state.gameOver) {
    return state
  }

  const bondInterestHuf = state.finances.governmentBonds * (GOVERNMENT_BOND_ANNUAL_RATE / 12)
  const governmentBondsAfterInterest = state.finances.governmentBonds + bondInterestHuf

  const tradeResult = advanceTradeForMonth(
    state.trade,
    state.career,
    decisions.trade,
    state.date.month - 1,
    rng,
  )
  let career = tradeResult.career
  let trade = tradeResult.trade

  const monthsUntilGraduation = Math.max(0, state.monthsUntilGraduation - 1)

  let corporateCareer = state.corporateCareer
  let careerEvent: string | undefined
  if (corporateCareer) {
    const result = advanceCorporateCareer(corporateCareer, state.age, rng)
    corporateCareer = result.next
    career = careerStateToCareerLike(corporateCareer, state.age)
    careerEvent = result.event
  }

  const saasResult = advanceSaasForMonth(state.saas, decisions.saasMarketingBudgetHuf ?? 0, rng)
  const saas = saasResult.saas
  if (saas?.stage === 'elindult' && saas.isFullTime) {
    career = { label: 'Teljes idejű SaaS alapító', netMonthlyIncomeHuf: 0, weeklyHours: 0 }
  }

  // --- Nyugdíj: a fő állás jövedelme a nyugdíjkorhatár után nyugdíjra
  // vált (önálló vállalkozás/Kft./SaaS főállás ettől függetlenül fut
  // tovább - a nyugdíj csak az alkalmazotti "fő állást" érinti). ---
  let totalCareerIncomeHuf = state.totalCareerIncomeHuf
  let careerEmployedMonths = state.careerEmployedMonths
  if (career.netMonthlyIncomeHuf > 0 && !state.isRetired) {
    totalCareerIncomeHuf += career.netMonthlyIncomeHuf
    careerEmployedMonths += 1
  }

  let isRetired = state.isRetired
  let pensionHuf = state.pensionHuf
  let pensionStarted = false
  if (!isRetired && state.age >= RETIREMENT_AGE) {
    isRetired = true
    pensionHuf = calculatePensionHuf(totalCareerIncomeHuf, careerEmployedMonths)
    pensionStarted = true
    corporateCareer = undefined
    if (trade && (trade.stage === 'segéd' || trade.stage === 'alkalmazott')) {
      trade = undefined
    }
  }
  if (isRetired) {
    career = { label: 'Nyugdíjas', netMonthlyIncomeHuf: pensionHuf ?? 0, weeklyHours: 0 }
  }

  const realEstateMarket = advanceMarket(state.realEstateMarket, rng)

  // --- Properties: split by owner, since a company/holding-owned rental's
  // profit is taxed once at the corporate level (TAO/KIVA), not via the
  // personal 15% SZJA rental rule. ---
  let personalRentalIncomeHuf = 0
  let personalSzjaOnRentHuf = 0
  let personalCondoFeeHuf = 0
  let personalRepairCostHuf = 0
  let companyPropertyProfitHuf = 0
  let holdingPropertyProfitHuf = 0
  const propertyEvents: string[] = []
  const properties = state.properties.map((property) => {
    const rentOverride = decisions.rentAskingByPropertyId?.[property.id]
    const withRent =
      typeof rentOverride === 'number' ? { ...property, monthlyRentAskingHuf: rentOverride } : property
    const result = advancePropertyMonth(withRent, realEstateMarket, rng)
    if (result.event) propertyEvents.push(result.event)
    if (property.ownerType === 'personal') {
      personalRentalIncomeHuf += result.rentalIncomeHuf
      personalSzjaOnRentHuf += result.szjaOnRentHuf
      personalCondoFeeHuf += result.condoFeeAndInsuranceHuf
      personalRepairCostHuf += result.repairCostHuf
    } else {
      const netContributionHuf = result.rentalIncomeHuf - result.condoFeeAndInsuranceHuf - result.repairCostHuf
      if (property.ownerType === 'company') companyPropertyProfitHuf += netContributionHuf
      else holdingPropertyProfitHuf += netContributionHuf
    }
    return result.property
  })

  let personalMortgagePaymentHuf = 0
  let personalPrepaymentHuf = 0
  let companyLoanPaymentHuf = 0
  let holdingLoanPaymentHuf = 0
  const loans: Loan[] = []
  for (const loan of state.loans) {
    const ownerType = loan.ownerType
    const requestedPrepayHuf = Math.max(0, decisions.prepaymentByLoanId?.[loan.id] ?? 0)
    const appliedPrepayHuf = Math.min(requestedPrepayHuf, loan.principalRemainingHuf)
    const afterPrepay = appliedPrepayHuf > 0 ? prepayLoan(loan, appliedPrepayHuf) : loan
    if (afterPrepay.principalRemainingHuf <= 0.01) {
      if (ownerType === 'personal') personalPrepaymentHuf += appliedPrepayHuf
      else if (ownerType === 'company') companyLoanPaymentHuf += appliedPrepayHuf
      else holdingLoanPaymentHuf += appliedPrepayHuf
      continue // fully paid off via prepayment this month - loan is gone, no regular payment
    }
    const result = advanceLoanMonth(afterPrepay)
    const paymentHuf = result.interestPaidHuf + result.principalPaidHuf
    if (ownerType === 'personal') {
      personalMortgagePaymentHuf += paymentHuf
      personalPrepaymentHuf += appliedPrepayHuf
    } else if (ownerType === 'company') {
      companyLoanPaymentHuf += paymentHuf + appliedPrepayHuf
    } else {
      holdingLoanPaymentHuf += paymentHuf + appliedPrepayHuf
    }
    if (result.loan) loans.push(result.loan)
  }

  // --- Investments (ETF/TBSZ) --- (computed before the Company block so
  // the company's own ETF treasury below can reuse this month's already-
  // rolled market return instead of advancing the shared stock index twice)
  const etfContributionHuf = Math.max(0, decisions.etfContributionHuf ?? 0)
  const tbszContributionHuf = state.finances.tbszOpenedDate ? Math.max(0, decisions.tbszContributionHuf ?? 0) : 0
  const investmentResult = advanceInvestments(
    {
      etfBalanceHuf: state.finances.etfBalanceHuf,
      etfCostBasisHuf: state.finances.etfCostBasisHuf,
      tbszBalanceHuf: state.finances.tbszBalanceHuf,
      tbszCostBasisHuf: state.finances.tbszCostBasisHuf,
      tbszOpenedDate: state.finances.tbszOpenedDate,
    },
    state.stockIndexValue,
    etfContributionHuf,
    tbszContributionHuf,
    rng,
  )

  // --- Company (Kft.) ---
  let company = state.company
  let companyProfitHuf: number | undefined
  let companyEvents: string[] | undefined
  let dividendNetHuf: number | undefined
  let dividendSzochoPaidThisYearHuf = state.dividendSzochoPaidThisYearHuf
  let transferToHoldingHuf = 0
  let companyOwnerHoursRequired = 0
  if (company) {
    const withRates = applyHourlyRateDecisions(company, decisions.company)
    const companyResult = advanceCompanyMonth(
      withRates,
      state.date.month - 1,
      rng,
      companyPropertyProfitHuf,
      decisions.company?.marketingBudgetHufByDepartment,
    )
    company = { ...companyResult.company, companyCashHuf: companyResult.company.companyCashHuf - companyLoanPaymentHuf }
    companyProfitHuf = companyResult.tax.netProfitHuf
    companyEvents = companyResult.events.length > 0 ? companyResult.events : undefined
    companyOwnerHoursRequired = companyResult.totalOwnerHoursRequired

    if (state.holding) {
      transferToHoldingHuf = Math.max(0, Math.min(decisions.company?.transferToHoldingHuf ?? 0, company.companyCashHuf))
      company = { ...company, companyCashHuf: company.companyCashHuf - transferToHoldingHuf }
    }

    const requestedWithdrawalHuf = Math.max(0, decisions.company?.dividendWithdrawalHuf ?? 0)
    const withdrawalHuf = Math.min(requestedWithdrawalHuf, company.companyCashHuf)
    if (withdrawalHuf > 0) {
      const dividend = calculateDividendTax(withdrawalHuf, dividendSzochoPaidThisYearHuf)
      company = { ...company, companyCashHuf: company.companyCashHuf - withdrawalHuf }
      dividendNetHuf = dividend.netHuf
      dividendSzochoPaidThisYearHuf = dividend.szochoPaidThisYearAfterHuf
    }

    // Céges befektetés: állampapír (adómentesen kamatozik, mint a
    // személyeseké) + ETF (ugyanazt a havi hozamot követi, mint a
    // személyes ETF, csak kivételkor adózik társasági adókulccsal).
    const companyEtfContributionHuf = Math.max(
      0,
      Math.min(decisions.company?.etfContributionHuf ?? 0, company.companyCashHuf),
    )
    const cashAfterCompanyEtfHuf = company.companyCashHuf - companyEtfContributionHuf
    const companyBondContributionHuf = Math.max(
      0,
      Math.min(decisions.company?.bondContributionHuf ?? 0, cashAfterCompanyEtfHuf),
    )
    const companyBondInterestHuf = company.bondsHuf * (GOVERNMENT_BOND_ANNUAL_RATE / 12)
    company = {
      ...company,
      companyCashHuf: cashAfterCompanyEtfHuf - companyBondContributionHuf,
      etfBalanceHuf: Math.max(0, company.etfBalanceHuf * (1 + investmentResult.monthlyReturn)) + companyEtfContributionHuf,
      etfCostBasisHuf: company.etfCostBasisHuf + companyEtfContributionHuf,
      bondsHuf: company.bondsHuf + companyBondInterestHuf + companyBondContributionHuf,
    }
  }

  // --- Holding ---
  let holding = state.holding
  let holdingProfitHuf: number | undefined
  let holdingDividendNetHuf: number | undefined
  if (holding) {
    const tax = calculateCorporateTax(holdingPropertyProfitHuf, holding.taxRegime)
    holdingProfitHuf = tax.netProfitHuf
    holding = {
      ...holding,
      cashHuf: holding.cashHuf + tax.netProfitHuf - holdingLoanPaymentHuf + transferToHoldingHuf,
    }

    const requestedWithdrawalHuf = Math.max(0, decisions.holding?.dividendWithdrawalHuf ?? 0)
    const withdrawalHuf = Math.min(requestedWithdrawalHuf, holding.cashHuf)
    if (withdrawalHuf > 0) {
      const dividend = calculateDividendTax(withdrawalHuf, dividendSzochoPaidThisYearHuf)
      holding = { ...holding, cashHuf: holding.cashHuf - withdrawalHuf }
      holdingDividendNetHuf = dividend.netHuf
      dividendSzochoPaidThisYearHuf = dividend.szochoPaidThisYearAfterHuf
    }
  }

  // --- Időkeret/energia/kapcsolatok ---
  const totalCommittedHours = computeMonthlyCommittedHours({
    isStudying: state.monthsUntilGraduation > 0,
    careerWeeklyHours: career.weeklyHours,
    tradeAllocatedHoursPerMonth: trade?.stage === 'vallalkozo' ? trade.allocatedHoursPerMonth : 0,
    companyOwnerHoursRequired,
    saasStage: saas?.stage,
  })
  const wellbeing = advanceWellbeing(state.player.energy, state.player.relationship, totalCommittedHours)

  const relationshipResult = advancePartnerRelationshipForMonth(state.relationship, state.player.relationship, rng)
  const relationship = relationshipResult.next
  const childrenMonthlyCostHuf = (relationship?.childrenCount ?? 0) * CHILD_MONTHLY_COST_HUF

  const activeIncomeThisMonthHuf = career.netMonthlyIncomeHuf + tradeResult.tradeIncomeHuf + saasResult.netIncomeHuf
  const eventsResult = evaluateMonthlyEvents(
    {
      age: state.age,
      energy: wellbeing.energy,
      activeIncomeThisMonthHuf,
      isSoleTrader: trade?.stage === 'vallalkozo',
      soleTraderReputationScore: trade?.stage === 'vallalkozo' ? trade.reputationScore : 0,
      personalPropertyCount: properties.filter((p) => p.ownerType === 'personal').length,
    },
    rng,
  )
  const energy = Math.max(0, Math.min(100, wellbeing.energy + eventsResult.energyDelta))

  const lifeEvents = [...eventsResult.log]
  if (relationshipResult.event) lifeEvents.push(relationshipResult.event)

  const rentalIncomeNetOfTaxHuf = personalRentalIncomeHuf - personalSzjaOnRentHuf
  const propertyCostsAndDebtServiceHuf =
    personalCondoFeeHuf + personalRepairCostHuf + personalMortgagePaymentHuf + personalPrepaymentHuf

  const activeIncomeHuf = activeIncomeThisMonthHuf
  // Reported separately for the life summary (passive vs. active income);
  // bond interest is intentionally excluded from the actual month's cash
  // flow here since it already compounds straight into governmentBonds
  // below - counting it again in incomeHuf would double it.
  const passiveIncomeHuf = bondInterestHuf + (dividendNetHuf ?? 0) + (holdingDividendNetHuf ?? 0) + rentalIncomeNetOfTaxHuf
  const incomeHuf =
    activeIncomeHuf +
    (dividendNetHuf ?? 0) +
    (holdingDividendNetHuf ?? 0) +
    rentalIncomeNetOfTaxHuf +
    eventsResult.cashDeltaHuf
  const livingCostHuf = state.livingCostHuf
  const investmentContributionsHuf = etfContributionHuf + tbszContributionHuf
  const otherLifeCostsHuf = childrenMonthlyCostHuf + relationshipResult.breakupCostHuf
  const salarySurplusHuf =
    incomeHuf -
    livingCostHuf -
    propertyCostsAndDebtServiceHuf -
    investmentContributionsHuf -
    otherLifeCostsHuf

  let cash = state.finances.cash
  let governmentBonds = governmentBondsAfterInterest
  if (salarySurplusHuf >= 0) {
    cash += salarySurplusHuf * (1 - decisions.bondAllocationRatio)
    governmentBonds += salarySurplusHuf * decisions.bondAllocationRatio
  } else {
    // Simplification kept for Phase 1: a deficit is drawn straight from
    // cash (which can go negative as a visible warning sign); auto-selling
    // bonds to cover a shortfall is deferred to a later pass.
    cash += salarySurplusHuf
  }

  const { date, age, livingCostHuf: nextLivingCostHuf } = advanceDate(
    state.date,
    state.age,
    livingCostHuf,
    state.macroRates.inflationRate,
  )
  const macroRates = date.month === 1 ? advanceMacroRatesAnnually(state.macroRates, rng) : state.macroRates
  if (date.month === 1) {
    dividendSzochoPaidThisYearHuf = 0
  }

  const finances = {
    ...state.finances,
    cash,
    governmentBonds,
    etfBalanceHuf: investmentResult.accounts.etfBalanceHuf,
    etfCostBasisHuf: investmentResult.accounts.etfCostBasisHuf,
    tbszBalanceHuf: investmentResult.accounts.tbszBalanceHuf,
    tbszCostBasisHuf: investmentResult.accounts.tbszCostBasisHuf,
  }

  const companyDepartmentAutonomyScores = company ? Object.values(company.departments).map((d) => d!.autonomyScore) : []
  const companyAutonomyAvg = companyDepartmentAutonomyScores.length
    ? companyDepartmentAutonomyScores.reduce((sum, v) => sum + v, 0) / companyDepartmentAutonomyScores.length
    : undefined

  const report: MonthlyReport = {
    date,
    age,
    incomeHuf,
    bondInterestHuf,
    livingCostHuf,
    netCashFlowHuf: salarySurplusHuf,
    netWorthHuf: netWorth({ ...state, finances, company, holding, properties, loans, realEstateMarket }),
    tradeIncomeHuf: tradeResult.tradeIncomeHuf || undefined,
    tradeEvent: tradeResult.tradeEvent,
    companyProfitHuf,
    dividendNetHuf,
    companyEvents,
    rentalIncomeHuf: personalRentalIncomeHuf || undefined,
    mortgagePaymentHuf: personalMortgagePaymentHuf || undefined,
    propertyEvents: propertyEvents.length > 0 ? propertyEvents : undefined,
    stockMarketReturn: investmentResult.monthlyReturn,
    stockMarketCrash: investmentResult.wasCrash || undefined,
    holdingProfitHuf,
    holdingDividendNetHuf,
    careerEvent,
    saasEvent: saasResult.event,
    saasMrrHuf: saasResult.mrrHuf || undefined,
    saasNetIncomeHuf: saas ? saasResult.netIncomeHuf : undefined,
    energy,
    relationshipScore: wellbeing.relationship,
    overageHours: wellbeing.overageHours || undefined,
    relationshipEvent: relationshipResult.event,
    lifeEvents: lifeEvents.length > 0 ? lifeEvents : undefined,
    pensionStarted: pensionStarted || undefined,
    activeIncomeHuf,
    passiveIncomeHuf,
    companyAutonomyAvg,
  }

  return {
    ...state,
    rngState: rng.getState(),
    date,
    age,
    player: { energy, relationship: wellbeing.relationship },
    career,
    trade,
    company,
    holding,
    corporateCareer,
    saas,
    relationship,
    totalCareerIncomeHuf,
    careerEmployedMonths,
    isRetired,
    pensionHuf,
    monthsUntilGraduation,
    dividendSzochoPaidThisYearHuf,
    properties,
    loans,
    realEstateMarket,
    stockIndexValue: investmentResult.stockIndexValue,
    macroRates,
    finances,
    livingCostHuf: nextLivingCostHuf,
    gameOver: age > MAX_AGE,
    history: [...state.history, report],
  }
}

function advanceDate(
  date: GameState['date'],
  age: number,
  livingCostHuf: number,
  inflationRate: number,
): { date: GameState['date']; age: number; livingCostHuf: number } {
  if (date.month === 12) {
    return {
      date: { year: date.year + 1, month: 1 },
      age: age + 1,
      // Rents/costs drift with the current (time-varying) inflation rate
      // at each year boundary. ASSUMPTION: applied once a year rather
      // than monthly-compounded, to keep the number movements legible in
      // the monthly report.
      livingCostHuf: livingCostHuf * (1 + inflationRate),
    }
  }
  return { date: { year: date.year, month: date.month + 1 }, age, livingCostHuf }
}
