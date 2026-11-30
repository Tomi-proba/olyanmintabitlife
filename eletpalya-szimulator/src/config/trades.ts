// Trade-specific parameters (szerelő szakmák). Kept separate from
// economy.ts because these are per-profession lookup tables rather than
// single macro constants, but the same rule applies: every number here is
// sourced from the spec or marked ASSUMPTION with the reasoning, and
// nothing trade-related is hardcoded anywhere else in the engine.

export type TradeType = 'villanyszerelo' | 'viz_gaz_futes' | 'klima'

export type TradeDefinition = {
  label: string
  // "kb. 1-2 év" per the spec; full-time vs. esti/hétvégi (evening/weekend)
  // training format. ASSUMPTION: concrete month counts within that range.
  trainingMonthsFullTime: number
  trainingMonthsEveningWeekend: number
  isTrainingFree: boolean // "az első két szakma ingyenes" (villany, víz-gáz-fűtés)
  // Only set when isTrainingFree is false. ASSUMPTION: tanfolyami díj
  // nagyságrendje egy OKJ-s/felnőttképzési klíma-szerelő kurzusra.
  tuitionFeeHuf?: number
  extraLicense?: {
    label: string
    costHuf: number
    monthsToObtain: number
  }
  // Monthly demand multiplier, index 0 = January .. 11 = December.
  // Villany: egyenletesebb. Víz-gáz-fűtés: téli csúcs (fűtés/kazán).
  // Klíma: nyári csúcs. ASSUMPTION: concrete curve shape, the direction
  // (which season peaks) is from the spec.
  seasonalityByMonth: number[]
  // ASSUMPTION: 2026 nettó bérsávok becslése segéd/alkalmazott szintre,
  // budapesti/országos átlag szerelői bérek alapján.
  apprenticeNetWageHuf: number
  qualifiedEmployeeNetWageHuf: number
  // Piaci irányár kezdő vállalkozói óradíjra; a játékos ehhez képest árazza
  // magát túl/alulárazottan.
  marketHourlyRateHuf: number
  // Anyag/szerszám/üzemanyag jellegű költség óránként, a vállalkozói
  // árrés-számításhoz.
  materialAndToolCostPerHourHuf: number
}

export const TRADES: Record<TradeType, TradeDefinition> = {
  villanyszerelo: {
    label: 'Villanyszerelő',
    trainingMonthsFullTime: 12,
    trainingMonthsEveningWeekend: 18,
    isTrainingFree: true,
    extraLicense: {
      label: 'Áramszolgáltatói regisztráció (mérőhely-szerelés)',
      costHuf: 50_000,
      monthsToObtain: 2,
    },
    seasonalityByMonth: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    apprenticeNetWageHuf: 280_000,
    qualifiedEmployeeNetWageHuf: 420_000,
    marketHourlyRateHuf: 6_500,
    materialAndToolCostPerHourHuf: 1_200,
  },
  viz_gaz_futes: {
    label: 'Víz-gáz-fűtésszerelő',
    trainingMonthsFullTime: 12,
    trainingMonthsEveningWeekend: 18,
    isTrainingFree: true,
    extraLicense: {
      label: 'Gázszolgáltatói regisztráció',
      costHuf: 60_000,
      monthsToObtain: 2,
    },
    seasonalityByMonth: [1.4, 1.3, 1.1, 0.9, 0.8, 0.7, 0.7, 0.7, 0.8, 1.0, 1.2, 1.4],
    apprenticeNetWageHuf: 290_000,
    qualifiedEmployeeNetWageHuf: 440_000,
    marketHourlyRateHuf: 7_000,
    materialAndToolCostPerHourHuf: 1_800,
  },
  klima: {
    label: 'Klíma/hőszivattyú-szerelő',
    trainingMonthsFullTime: 10,
    trainingMonthsEveningWeekend: 15,
    isTrainingFree: false,
    tuitionFeeHuf: 450_000,
    extraLicense: {
      label: 'F-gáz képesítés',
      costHuf: 120_000,
      monthsToObtain: 1,
    },
    seasonalityByMonth: [0.6, 0.6, 0.7, 0.9, 1.3, 1.6, 1.7, 1.6, 1.1, 0.8, 0.6, 0.6],
    apprenticeNetWageHuf: 270_000,
    qualifiedEmployeeNetWageHuf: 410_000,
    marketHourlyRateHuf: 7_500,
    materialAndToolCostPerHourHuf: 1_500,
  },
}

// Months as a qualified employee (xp-gated, see engine/trade.ts) before the
// player can register as a sole trader. ASSUMPTION: a round number
// consistent with "nem rögtön induláskor" career realism.
export const MONTHS_AS_EMPLOYEE_BEFORE_SOLE_TRADER_ELIGIBLE = 6

// Skill levels 1..5. xpForLevel(n) = n^2 * XP_LEVEL_SCALE.
export const XP_LEVEL_SCALE = 200
export const MAX_SKILL_LEVEL = 5

// Solo capacity: a beginner physically cannot sell as many billable hours
// as a veteran (quoting, routing, speed). ASSUMPTION curve.
export const SOLO_BASE_CAPACITY_HOURS = 60
export const SOLO_CAPACITY_HOURS_PER_SKILL_LEVEL = 30

// Baseline monthly demand for a sole trader at market pricing, before
// seasonality/reputation/price adjustments. ASSUMPTION.
export const SOLO_BASE_DEMAND_HOURS = 100

// Monthly fixed business costs for a one-person sole-trader shop: tool
// depreciation, van running cost, professional liability insurance,
// bookkeeping (könyvelő). ASSUMPTION, scales a little by trade (gas/water
// work needs heavier gear).
export const SOLO_FIXED_COSTS_HUF: Record<TradeType, number> = {
  villanyszerelo: 85_000,
  viz_gaz_futes: 110_000,
  klima: 95_000,
}
