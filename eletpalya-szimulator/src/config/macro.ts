// Időben változó makrokörnyezet: az infláció és az új lakáshitelek
// irányadó kamata nem fix, hanem évente kicsit elmozdul, egy hosszú távú
// átlag körül (mean-reverting random walk). A már felvett hitelek a saját
// (a felvételkori) kamatukat tartják - ez csak az ÚJ hitelekre/a
// megélhetési költség inflálására hat.

// ASSUMPTION: hosszú távú átlag és az évenkénti elmozdulás nagyságrendje.
export const INFLATION_LONG_RUN_AVERAGE = 0.04
export const INFLATION_MEAN_REVERSION_SPEED = 0.3 // 0-1, mekkora része zárja be a rést évente
export const INFLATION_ANNUAL_NOISE_STD_DEV = 0.012
export const INFLATION_MIN = 0.0
export const INFLATION_MAX = 0.15

export const MORTGAGE_RATE_LONG_RUN_AVERAGE = 0.06
export const MORTGAGE_RATE_MEAN_REVERSION_SPEED = 0.25
export const MORTGAGE_RATE_ANNUAL_NOISE_STD_DEV = 0.008
export const MORTGAGE_RATE_MIN = 0.02
export const MORTGAGE_RATE_MAX = 0.14
