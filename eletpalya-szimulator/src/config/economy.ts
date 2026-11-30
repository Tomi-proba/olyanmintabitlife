// All economic/tax parameters live here so they can be updated year to year
// without touching engine logic. Each constant is commented with its source
// or, where the spec did not pin down an exact 2026 figure, is marked
// ASSUMPTION with the reasoning behind the estimate - search-and-replace
// "ASSUMPTION" to find everything worth revisiting first.

export const SIMULATION_START_YEAR = 2026
export const SIMULATION_START_AGE = 21
export const RETIREMENT_AGE = 65 // Hungarian statutory retirement age
export const MAX_AGE = 80 // simulation horizon from the spec

// Monthly hours available for work/study/business before energy/stress
// penalties kick in (full phases 2+). ~40h/week * 52/12 minus basic life
// admin. ASSUMPTION: round number requested by the spec ("~240 óra").
export const MONTHLY_TIME_BUDGET_HOURS = 240

// --- Macro ---
// ASSUMPTION: mid-range long-run forecast consistent with the MNB's medium-
// term target band; the spec asks for ~4%/year as a starting default.
export const ANNUAL_INFLATION_RATE = 0.04

// --- Starting situation (Phase 1) ---
// Budapest District XIII sublet including utilities, as given in the spec.
export const STARTING_RENT_HUF = 260_000

// --- Investments ---
// 6% per the spec's own figure for Hungarian government bonds (MÁP+-style
// retail bond yield level); held as a flat annual rate for Phase 1, interest
// credited monthly as annualRate/12 (simple, not compounding within a year -
// good enough at this fidelity level and easy to replace with a real yield
// curve later).
export const GOVERNMENT_BOND_ANNUAL_RATE = 0.06

// --- Personal taxation (used from Phase 2 onward, defined here already so
// every module reads from the same place) ---
export const PERSONAL_INCOME_TAX_RATE = 0.15 // SZJA
export const SOCIAL_SECURITY_CONTRIBUTION_RATE = 0.185 // TB-járulék (employee)
export const SOCIAL_CONTRIBUTION_TAX_RATE = 0.13 // szocho (paid on e.g. dividends)
export const YOUNG_WORKER_SZJA_EXEMPTION_AGE_LIMIT = 25
// ASSUMPTION: the under-25 SZJA exemption is capped at the average gross
// wage; using a round figure pending an authoritative 2026 published value.
export const YOUNG_WORKER_SZJA_EXEMPTION_MONTHLY_CAP_HUF = 650_000

export const FLAT_RATE_TAX_COST_RATIO_DEFAULT = 0.45 // átalányadó (ÁTB) general cost ratio, 2026
export const CORPORATE_TAX_RATE = 0.09 // TAO
export const KIVA_RATE = 0.1 // kisvállalati adó alternative

// ASSUMPTION: 2026 minimum wage, extrapolated from the 2025 figure
// (266,800 Ft net-equivalent bracket math aside, 290,800 Ft gross) with a
// ~7% nominal rise in line with recent wage-agreement trends. Revisit once
// the actual government decree for 2026 is published.
export const MINIMUM_WAGE_GROSS_MONTHLY_HUF = 311_000

// --- Real estate (used from Phase 4 onward) ---
export const PROPERTY_TRANSFER_TAX_RATE = 0.04 // vagyonszerzési illeték
export const LEGAL_FEE_RATE_RANGE: [number, number] = [0.005, 0.01]
export const RENTAL_INCOME_TAX_RATE = 0.15 // SZJA on rental income
export const RENTAL_COST_RATIO_DEFAULT = 0.1 // 10% költséghányad option
export const CAPITAL_GAINS_EXEMPT_AFTER_YEARS = 5

// --- Mortgages (Phase 4) ---
// JTM = jövedelemarányos törlesztőrészlet-mutató (payment-to-income cap).
export const JTM_LIMIT_BELOW_NET_INCOME_THRESHOLD = 0.5 // net income < 800k/month
export const JTM_LIMIT_ABOVE_NET_INCOME_THRESHOLD = 0.6 // net income >= 800k/month
export const JTM_NET_INCOME_THRESHOLD_HUF = 800_000
export const MAX_LOAN_TO_VALUE_RATIO = 0.8 // HFM
// ASSUMPTION: representative fixed-rate mortgage APR for a long (10y+) fix
// in the 2026 environment, per the spec's own "~6%" figure; treated as a
// single scalar for now and intended to vary over time in a later pass.
export const MORTGAGE_ANNUAL_RATE = 0.06
export const OTTHON_START_ANNUAL_RATE = 0.03 // subsidized first-home scheme

// --- Corporate loans (Phase 5) ---
export const DSCR_MINIMUM_RATIO = 1.3 // rental income must cover >=130% of debt service
export const SZECHENYI_MAX_PLUS_RATE = 0.03
export const SZECHENYI_MAX_PLUS_MAX_HUF = 100_000_000
export const SZECHENYI_MAX_PLUS_MAX_YEARS = 10
export const SZECHENYI_MAX_PLUS_ARRANGEMENT_FEE_RATE = 0.02
export const SZECHENYI_MAX_PLUS_ARRANGEMENT_FEE_CAP_HUF = 2_000_000
