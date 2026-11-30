// Stock/ETF market + TBSZ parameters.

export const STOCK_INDEX_INITIAL = 1000
// ASSUMPTION: long-run nominal average total return for a diversified
// global equity ETF; a reasonable historical ballpark, not a forecast.
export const STOCK_ANNUAL_DRIFT = 0.07
// ASSUMPTION: ~15-16% annualized volatility (monthly_std * sqrt(12)),
// typical for a broad equity index.
export const STOCK_MONTHLY_VOLATILITY = 0.045
// ASSUMPTION: a crash-sized move roughly once per ~8 years on average.
export const STOCK_CRASH_CHANCE_PER_MONTH = 0.01
export const STOCK_CRASH_SIZE_RANGE: [number, number] = [0.2, 0.45]
// A single month's return is flagged as "a crash happened" for the
// monthly report/event log once it drops at least this much.
export const STOCK_CRASH_REPORT_THRESHOLD = -0.15

// TBSZ (Tartós Befektetési Számla): gains are fully SZJA-exempt once the
// account has been held 5 full years without a withdrawal; withdrawing
// earlier breaks the exemption and the gain is taxed at the normal rate.
// (Real TBSZ also has an intermediate 3-year/10% tier; simplified here to
// the two-state exempt/not-exempt case - see README.)
export const TBSZ_EXEMPT_AFTER_YEARS = 5
