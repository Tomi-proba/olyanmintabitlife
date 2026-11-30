// Real-estate market + mortgage parameters. Same convention as the other
// config files: spec-sourced numbers plain, estimates marked ASSUMPTION.

export type DistrictId = 'xi' | 'xiii' | 'viii_ix' | 'kulso_varos' | 'videk_egyetemvaros'

export type DistrictDefinition = {
  label: string
  // ASSUMPTION: 2026-os induló Ft/m² és bérleti díj szintek, a kerületek
  // relatív árfekvése (XI. és XIII. a drágább belső kerületek, VIII./IX.
  // olcsóbb belváros-közeli, egy külső kerület és egy vidéki
  // egyetemváros jóval olcsóbb) a valós budapesti/vidéki viszonyokat
  // közelíti, nem pontos aktuális piaci adat.
  pricePerSqmHuf: number
  rentPerSqmMonthlyHuf: number
  // Hosszú távú átlagos éves értéknövekedés (reál+infláció együtt).
  baseAppreciationAnnual: number
  // A ciklus amplitúdója (+/- ennyi az éves hozamban a csúcson/mélyponton)
  // és periódusa - ettől "nem mindig nő" az ár, hanem hullámzik.
  cycleAmplitudeAnnual: number
  cyclePeriodYears: number
}

export const DISTRICTS: Record<DistrictId, DistrictDefinition> = {
  xi: {
    label: 'XI. kerület (Újbuda)',
    pricePerSqmHuf: 1_150_000,
    rentPerSqmMonthlyHuf: 4_800,
    baseAppreciationAnnual: 0.05,
    cycleAmplitudeAnnual: 0.06,
    cyclePeriodYears: 8,
  },
  xiii: {
    label: 'XIII. kerület',
    pricePerSqmHuf: 1_050_000,
    rentPerSqmMonthlyHuf: 4_500,
    baseAppreciationAnnual: 0.05,
    cycleAmplitudeAnnual: 0.06,
    cyclePeriodYears: 8,
  },
  viii_ix: {
    label: 'VIII./IX. kerület',
    pricePerSqmHuf: 850_000,
    rentPerSqmMonthlyHuf: 3_900,
    baseAppreciationAnnual: 0.055,
    cycleAmplitudeAnnual: 0.07,
    cyclePeriodYears: 7,
  },
  kulso_varos: {
    label: 'Külső kerület (pl. XVIII.)',
    pricePerSqmHuf: 550_000,
    rentPerSqmMonthlyHuf: 2_600,
    baseAppreciationAnnual: 0.045,
    cycleAmplitudeAnnual: 0.05,
    cyclePeriodYears: 8,
  },
  videk_egyetemvaros: {
    label: 'Vidéki egyetemváros (pl. Debrecen)',
    pricePerSqmHuf: 480_000,
    rentPerSqmMonthlyHuf: 2_200,
    baseAppreciationAnnual: 0.04,
    cycleAmplitudeAnnual: 0.04,
    cyclePeriodYears: 9,
  },
}

// ASSUMPTION: monthly noise (random walk component) on top of the
// drift+cycle, representing month-to-month market data wobble.
export const MARKET_MONTHLY_NOISE_STD_DEV = 0.01

// Purchase-side costs
// ASSUMPTION: egyszerű, alapszintű bútorozás/felújítás költsége m²-enként
// egy befektetési lakásnál.
export const FURNISHING_COST_PER_SQM_HUF = 90_000

// Rental operation
// ASSUMPTION: üresjárat alapesélye jó árazásnál, a piaci bérhez képesti
// túlárazás ezt tovább növeli (lásd property.ts).
export const BASE_VACANCY_CHANCE = 0.06
// ASSUMPTION: közös költség + biztosítás, m²-enként havonta.
export const CONDO_FEE_PER_SQM_MONTHLY_HUF = 350
export const INSURANCE_MONTHLY_HUF = 4_000
// ASSUMPTION: állapotromlás havonta (0-100 skálán) és egy váratlan
// javítási esemény alapesélye/átlagos költsége.
export const CONDITION_DECAY_PER_MONTH = 0.4
export const REPAIR_EVENT_CHANCE_PER_MONTH = 0.03
export const REPAIR_EVENT_COST_RANGE_HUF: [number, number] = [80_000, 600_000]
export const BAD_TENANT_DAMAGE_CHANCE_PER_MONTH = 0.015
export const BAD_TENANT_DAMAGE_COST_RANGE_HUF: [number, number] = [150_000, 900_000]

// Capital gains on sale: Hungarian rule structure (taxable fraction of the
// gain declines with holding time, reaching 0% at 5 years) - this is the
// actual rule shape, not an estimate, applied as-is for 2026.
export const CAPITAL_GAINS_TAXABLE_FRACTION_BY_YEAR: number[] = [1, 1, 0.9, 0.6, 0.3, 0]

// Mortgage
// ASSUMPTION: egységesen egy 20 éves futamidőt modellezünk (10+ éves
// kamatfixálás sávja); a rövidebb futamidőkhöz tartozó eltérő JTM-limit
// nincs külön kezelve (lásd README "Ismert egyszerűsítések").
export const MORTGAGE_TERM_YEARS = 20
export const OTTHON_START_MAX_PROPERTY_VALUE_HUF = 100_000_000 // ASSUMPTION felső korlát

// ASSUMPTION: saját tulajdonú lakásnál a bérleti díj helyett csak a
// rezsi-jellegű havi költség marad (a közös költség/biztosítás ezen felül,
// a property szintjén számolva).
export const OWN_HOME_UTILITIES_MONTHLY_HUF = 70_000
