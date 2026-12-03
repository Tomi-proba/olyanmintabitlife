import {
  GOVERNMENT_BOND_ANNUAL_RATE,
  SIMULATION_START_AGE,
  SIMULATION_START_YEAR,
  STARTING_RENT_HUF,
} from '../config/economy'
import { FITNESS_INITIAL } from '../config/health'
import type { HousingMode } from '../config/housing'
import { STOCK_INDEX_INITIAL } from '../config/investments'
import { INFLATION_LONG_RUN_AVERAGE, MORTGAGE_RATE_LONG_RUN_AVERAGE } from '../config/macro'
import type { DistrictId } from '../config/realEstate'
import type { SideGigType } from '../config/sidegigs'
import { MAX_SKILL_LEVEL } from '../config/skills'
import type { CorporateCareerState } from './career'
import type { CompanyState, HoldingState } from './company'
import type { MacroRates } from './macro'
import type { Loan } from './mortgage'
import { currentPropertyValue, initialMarketState, type MarketState, type Property } from './property'
import type { PartnerRelationshipState } from './relationships'
import { createRng } from './rng'
import type { SaasState } from './saas'
import type { TradeState } from './trade'

export type GameDate = {
  year: number
  month: number // 1-12
}

export type PlayerStats = {
  energy: number // 0-100, burnout risk below ~20
  relationship: number // 0-100, friends/family closeness
}

export type Finances = {
  cash: number
  governmentBonds: number
  etfBalanceHuf: number
  etfCostBasisHuf: number
  tbszBalanceHuf: number
  tbszCostBasisHuf: number
  tbszOpenedDate?: GameDate
}

// Phase 1 only has the "gyakornok" career stage; later phases extend this
// with a discriminated union (career/trade/company/saas tracks).
export type CareerState = {
  label: string
  netMonthlyIncomeHuf: number
  weeklyHours: number
}

export type MonthlyReport = {
  date: GameDate
  age: number
  incomeHuf: number
  bondInterestHuf: number
  livingCostHuf: number
  netCashFlowHuf: number
  netWorthHuf: number
  tradeIncomeHuf?: number
  tradeEvent?: string // short human-readable note, e.g. a promotion or a mistake
  companyProfitHuf?: number
  dividendNetHuf?: number
  companyEvents?: string[]
  rentalIncomeHuf?: number
  mortgagePaymentHuf?: number
  propertyEvents?: string[]
  stockMarketReturn?: number
  stockMarketCrash?: boolean
  holdingProfitHuf?: number
  holdingDividendNetHuf?: number
  careerEvent?: string
  saasEvent?: string
  saasMrrHuf?: number
  saasNetIncomeHuf?: number
  energy?: number
  relationshipScore?: number
  overageHours?: number
  relationshipEvent?: string
  pensionStarted?: boolean
  activeIncomeHuf?: number
  passiveIncomeHuf?: number
  companyAutonomyAvg?: number
}

// --- Élő eseményrendszer (lásd engine/eventEngine.ts és src/content/events) ---

export type FeedEntry = {
  date: GameDate
  text: string
}

export type PendingEventChoice = {
  id: string
  label: string
}

// Egy adott hónapra legenerált, de még el nem döntött esemény - a szöveg a
// generáláskor "befagy", hogy a játékos döntéséig ne változzon a megjelenő
// szöveg, még ha közben más mezők a state-ben változnának is.
export type PendingEventInstance = {
  instanceId: string
  eventId: string
  text: string
  choices: PendingEventChoice[]
}

// Egy korábbi döntés által beütemezett, későbbi hónapban kiváltandó
// folytatás (eseménylánc) - amikor a dueDate eléri az aktuális dátumot,
// egy új PendingEventInstance-t generál ugyanabból az eventId-ból.
export type ScheduledEffect = {
  instanceId: string
  eventId: string
  dueDate: GameDate
}

// --- Lakhatás, készségek, életmód, egészség, mellékállás (3. fázis) ---

export type HousingState = {
  mode: HousingMode
}

export type Skills = {
  drivingLicense: boolean
  languageLevel: number // 0-5
  salesLevel: number // 0-5
  managementLevel: number // 0-5
  programmingLevel: number // 0-5
}

export type LifestyleState = {
  hasCar: boolean
  carFinancing?: 'loan' | 'lease'
  gymMembership: boolean
}

export type HealthState = {
  fitnessLevel: number // 0-100
}

export type SideGigState = {
  type: SideGigType
  hoursPerWeek: number
}

export type GameState = {
  seed: number
  rngState: number
  date: GameDate
  age: number
  player: PlayerStats
  finances: Finances
  career: CareerState
  livingCostHuf: number
  // A rent-alapú lakhatási módok (nem a saját lakás) inflációval együtt
  // mozgó, "egyedül albérletben" referenciaértéke - a tényleges
  // livingCostHuf ennek egy hányada, lásd config/housing.ts.
  baseRentHuf: number
  housing: HousingState
  skills: Skills
  lifestyle: LifestyleState
  health: HealthState
  sideGig?: SideGigState
  casinoPlaysCount: number
  // Havi szülői támogatás - csak addig jár, amíg monthsUntilGraduation > 0
  // (tanulóként), utána automatikusan megszűnik. A start képernyőn
  // állítható be, utána fix összeg (nincs inflációval indexálva).
  parentalSupportHuf: number
  trade?: TradeState
  company?: CompanyState
  holding?: HoldingState
  corporateCareer?: CorporateCareerState
  saas?: SaasState
  monthsUntilGraduation: number
  dividendSzochoPaidThisYearHuf: number
  properties: Property[]
  loans: Loan[]
  realEstateMarket: Record<DistrictId, MarketState>
  stockIndexValue: number
  macroRates: MacroRates
  hasUsedOtthonStart: boolean
  relationship?: PartnerRelationshipState
  totalCareerIncomeHuf: number
  careerEmployedMonths: number
  isRetired: boolean
  pensionHuf?: number
  history: MonthlyReport[]
  gameOver: boolean
  // Élő eseményrendszer állapota.
  pendingEvents: PendingEventInstance[]
  scheduledEffects: ScheduledEffect[]
  // Könnyűsúlyú "emlékezet" - esemény-választások által beállított címkék,
  // amiket más események feltételként nézhetnek (pl. 'segitettel_befeknek').
  eventFlags: string[]
  // eventId -> mikor futott le legutóbb, hogy a cooldownMonths-ot be lehessen
  // tartani.
  eventCooldowns: Record<string, GameDate>
  feed: FeedEntry[]
}

export type Decisions = {
  // Fraction (0..1) of each month's positive leftover cash moved into
  // government bonds instead of staying as cash.
  bondAllocationRatio: number
  // Only read while state.trade is a sole trader (stage: 'vallalkozo');
  // ignored otherwise.
  trade?: {
    hourlyRateHuf: number
    allocatedHoursPerMonth: number
  }
  // Only read while state.company exists.
  company?: {
    hourlyRateHufByDepartment: Partial<Record<string, number>>
    dividendWithdrawalHuf: number
    // Tax-free transfer of company cash into the holding (if one exists).
    transferToHoldingHuf?: number
    // Monthly céges befektetés: a cég saját számlájáról, osztalék nélkül.
    etfContributionHuf?: number
    bondContributionHuf?: number
    // Keyed by trade; marketing/hírnév-befektetés departmentenként.
    marketingBudgetHufByDepartment?: Partial<Record<string, number>>
  }
  // Only read while state.holding exists.
  holding?: {
    dividendWithdrawalHuf: number
  }
  // Keyed by property id; only properties that are rented out read this.
  rentAskingByPropertyId?: Partial<Record<string, number>>
  // Keyed by loan id; extra one-off principal repayment this month.
  prepaymentByLoanId?: Partial<Record<string, number>>
  etfContributionHuf?: number
  tbszContributionHuf?: number
  // Only read while state.saas is in the 'elindult' (launched) stage.
  saasMarketingBudgetHuf?: number
}

export type NewGameInputs = {
  netMonthlyIncomeHuf: number
  weeklyHours: number
  startingSavingsHuf: number
  // Hány hónap van hátra a BGE végzésig; 0 = már végzett. Opcionális,
  // ASSUMPTION alapértékkel (24 hónap) azoknak a hívóknak, akik nem adnak
  // meg sajátot (pl. tesztek) - a start képernyő mindig explicit kéri.
  monthsUntilGraduation?: number
  seed?: number
  // Már meglévő készségek/javak a játék kezdetén - a start képernyőn
  // bejelölhető, hogy ne kelljen a nulláról "megvenni" azt, ami a
  // valóságban már megvan (pl. jogosítvány). Mind opcionális, alapértékük
  // a korábbi, "mindenki nullából indul" viselkedést adja vissza.
  hasDrivingLicense?: boolean
  hasCar?: boolean
  hasGymMembership?: boolean
  languageLevel?: number
  salesLevel?: number
  managementLevel?: number
  programmingLevel?: number
  // Havi szülői támogatás (Ft) - csak a tanulmányok alatt jár, lásd
  // GameState.parentalSupportHuf.
  parentalSupportHuf?: number
}

function clampSkillLevel(level: number | undefined): number {
  return Math.max(0, Math.min(MAX_SKILL_LEVEL, Math.round(level ?? 0)))
}

export function initialState(inputs: NewGameInputs): GameState {
  const seed = inputs.seed ?? Date.now() >>> 0
  return {
    seed,
    rngState: createRng(seed).getState(),
    date: { year: SIMULATION_START_YEAR, month: 1 },
    age: SIMULATION_START_AGE,
    player: { energy: 80, relationship: 70 },
    finances: {
      cash: inputs.startingSavingsHuf,
      governmentBonds: 0,
      etfBalanceHuf: 0,
      etfCostBasisHuf: 0,
      tbszBalanceHuf: 0,
      tbszCostBasisHuf: 0,
    },
    career: {
      label: 'Gyakornok',
      netMonthlyIncomeHuf: inputs.netMonthlyIncomeHuf,
      weeklyHours: inputs.weeklyHours,
    },
    livingCostHuf: STARTING_RENT_HUF,
    baseRentHuf: STARTING_RENT_HUF,
    housing: { mode: 'alberlet_egyedul' },
    skills: {
      drivingLicense: inputs.hasDrivingLicense ?? false,
      languageLevel: clampSkillLevel(inputs.languageLevel),
      salesLevel: clampSkillLevel(inputs.salesLevel),
      managementLevel: clampSkillLevel(inputs.managementLevel),
      programmingLevel: clampSkillLevel(inputs.programmingLevel),
    },
    lifestyle: { hasCar: inputs.hasCar ?? false, gymMembership: inputs.hasGymMembership ?? false },
    health: { fitnessLevel: FITNESS_INITIAL },
    casinoPlaysCount: 0,
    parentalSupportHuf: Math.max(0, inputs.parentalSupportHuf ?? 0),
    monthsUntilGraduation: Math.max(0, inputs.monthsUntilGraduation ?? 24),
    dividendSzochoPaidThisYearHuf: 0,
    properties: [],
    loans: [],
    realEstateMarket: initialMarketState(),
    stockIndexValue: STOCK_INDEX_INITIAL,
    macroRates: {
      inflationRate: INFLATION_LONG_RUN_AVERAGE,
      mortgageBaseRate: MORTGAGE_RATE_LONG_RUN_AVERAGE,
    },
    hasUsedOtthonStart: false,
    totalCareerIncomeHuf: 0,
    careerEmployedMonths: 0,
    isRetired: false,
    history: [],
    gameOver: false,
    pendingEvents: [],
    scheduledEffects: [],
    eventFlags: [],
    eventCooldowns: {},
    feed: [],
  }
}

export function netWorth(state: GameState): number {
  const propertyValueHuf = state.properties.reduce(
    (sum, p) => sum + currentPropertyValue(p, state.realEstateMarket),
    0,
  )
  const loanBalanceHuf = state.loans.reduce((sum, l) => sum + l.principalRemainingHuf, 0)
  return (
    state.finances.cash +
    state.finances.governmentBonds +
    state.finances.etfBalanceHuf +
    state.finances.tbszBalanceHuf +
    (state.company?.companyCashHuf ?? 0) +
    (state.holding?.cashHuf ?? 0) +
    propertyValueHuf -
    loanBalanceHuf
  )
}

export const defaultDecisions: Decisions = {
  bondAllocationRatio: 0.5,
}

// Re-exported for modules/tests that only need the bond rate alongside
// state helpers.
export const GOVERNMENT_BOND_RATE = GOVERNMENT_BOND_ANNUAL_RATE
