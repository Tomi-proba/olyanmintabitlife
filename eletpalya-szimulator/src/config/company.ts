import type { TradeType } from './trades'

// Kft.-specific parameters. Same convention as economy.ts/trades.ts: every
// number is either from the spec or marked ASSUMPTION.

export const MIN_FOUNDING_CAPITAL_HUF = 3_000_000 // törzstőke minimum, per spec
// ASSUMPTION: havi könyvelési díj egy kisebb kft-nek.
export const ACCOUNTANT_MONTHLY_FEE_HUF = 65_000

// "Nélkülem is működik" mutató (autonomy), 0-100 per department.
export const MAX_AUTONOMY_SCORE = 100
// A new department started while an existing one is under this autonomy
// level makes BOTH perform worse that month (spec: "különben mindkettő
// rosszabbul teljesít") rather than being blocked outright.
export const AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION = 70
// ASSUMPTION: organic autonomy drift per month just from the department
// existing and running routinely (small - most of the climb should come
// from deliberate investment, not just time passing).
export const AUTONOMY_ORGANIC_DRIFT_PER_MONTH = 0.3

// ASSUMPTION: a dedicated supervisor/manager - a flat, one-off step up in
// how little the owner needs to personally oversee this department.
export const FOREMAN_NET_WAGE_HUF = 550_000
export const FOREMAN_AUTONOMY_BONUS = 25

// ASSUMPTION: "folyamatok/szoftver" - process and software investment
// (scheduling/CRM/inventory tooling), a one-off cost with a lasting
// autonomy bump, separate from (and stackable with) hiring a foreman.
export const PROCESS_INVESTMENT_COST_HUF = 1_500_000
export const PROCESS_INVESTMENT_AUTONOMY_BONUS = 20

// Owner oversight hours/month a department demands at zero autonomy,
// falling to ~0 as autonomy approaches 100. ASSUMPTION curve.
export const BASE_OWNER_HOURS_PER_DEPARTMENT = 60

// Employees
// ASSUMPTION: base chance any single employee quits in a given month,
// modulated by their reliability stat.
export const EMPLOYEE_MONTHLY_QUIT_CHANCE_BASE = 0.03
// ASSUMPTION: wage premium per skill level above the baseline qualified
// wage, rewarding keeping/growing experienced staff.
export const EMPLOYEE_WAGE_SENIORITY_PREMIUM_PER_SKILL_LEVEL = 0.08
// "Hiányszakma" (skilled-trade shortage) - recruiting takes longer for
// trades that are harder to staff. ASSUMPTION months to fill one opening.
export const RECRUITING_BASE_MONTHS: Record<TradeType, number> = {
  villanyszerelo: 1,
  viz_gaz_futes: 1,
  klima: 2,
}

export const DIVIDEND_SZOCHO_RATE = 0.13
// ASSUMPTION: 2026-re becsült szochó-plafon (a fizetendő szochó éves
// felső korlátja); itt havi, 1/12-ed arányosan alkalmazva.
export const DIVIDEND_SZOCHO_ANNUAL_CAP_HUF = 2_300_000

// Céges (nem Széchenyi) ingatlanhitel - nincs JTM, DSCR-korlátos (lásd
// economy.ts DSCR_MINIMUM_RATIO), legalább 20-30% önerővel.
// ASSUMPTION: egy piaci, nem támogatott céges jelzáloghitel kamata a
// mindenkori lakáshitel-irányadó kamat + felár, a futamidő a személyi
// hitelnél jellemzően rövidebb.
export const COMPANY_LOAN_RATE_SPREAD_OVER_MORTGAGE = 0.015
export const COMPANY_LOAN_ANNUAL_RATE = 0.06 + COMPANY_LOAN_RATE_SPREAD_OVER_MORTGAGE // fallback a statikus konstanshoz, ha nincs élő makróráta
export const COMPANY_LOAN_TERM_YEARS = 15
// ASSUMPTION: a "20-30%+ önerő" sáv középértéke, önerő-oldalról korlátozva
// a hitelösszeget a DSCR-korláton felül is.
export const COMPANY_PROPERTY_MIN_EQUITY_RATIO = 0.25

// ASSUMPTION: fedezetlen, általános forgóeszközhitel (nem ingatlanhoz
// kötött) - egy terméknyi felső korlát és futamidő; a kamat a mindenkori
// céges hitelkamatot követi (ugyanaz, mint a céges ingatlanhitelnél).
export const GENERAL_COMPANY_LOAN_MAX_HUF = 20_000_000
export const GENERAL_COMPANY_LOAN_TERM_YEARS = 5

// ASSUMPTION: marketing/hírnév-befektetés - pénzért vásárolt hírnévnövekedés
// egy részlegnek, havi felső korláttal (csökkenő hozadék), az organikus
// hírnév-drift (lásd advanceDepartment) mellett.
export const MARKETING_HUF_PER_REPUTATION_POINT = 20_000
export const MAX_MONTHLY_MARKETING_REPUTATION_BOOST = 8
