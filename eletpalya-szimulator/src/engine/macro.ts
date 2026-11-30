import {
  INFLATION_LONG_RUN_AVERAGE,
  INFLATION_MAX,
  INFLATION_MEAN_REVERSION_SPEED,
  INFLATION_MIN,
  INFLATION_ANNUAL_NOISE_STD_DEV,
  MORTGAGE_RATE_LONG_RUN_AVERAGE,
  MORTGAGE_RATE_MAX,
  MORTGAGE_RATE_MEAN_REVERSION_SPEED,
  MORTGAGE_RATE_MIN,
  MORTGAGE_RATE_ANNUAL_NOISE_STD_DEV,
} from '../config/macro'
import { gaussianNoise, type Rng } from './rng'

export type MacroRates = {
  inflationRate: number
  mortgageBaseRate: number
}

function meanRevert(
  current: number,
  longRunAverage: number,
  reversionSpeed: number,
  noiseStdDev: number,
  min: number,
  max: number,
  rng: Rng,
): number {
  const reverted = current + (longRunAverage - current) * reversionSpeed
  const withNoise = reverted + gaussianNoise(rng) * noiseStdDev
  return Math.max(min, Math.min(max, withNoise))
}

// Called once a year (at the December -> January boundary), not every
// month - the point is a slow-moving macro backdrop, not monthly noise.
export function advanceMacroRatesAnnually(rates: MacroRates, rng: Rng): MacroRates {
  return {
    inflationRate: meanRevert(
      rates.inflationRate,
      INFLATION_LONG_RUN_AVERAGE,
      INFLATION_MEAN_REVERSION_SPEED,
      INFLATION_ANNUAL_NOISE_STD_DEV,
      INFLATION_MIN,
      INFLATION_MAX,
      rng,
    ),
    mortgageBaseRate: meanRevert(
      rates.mortgageBaseRate,
      MORTGAGE_RATE_LONG_RUN_AVERAGE,
      MORTGAGE_RATE_MEAN_REVERSION_SPEED,
      MORTGAGE_RATE_ANNUAL_NOISE_STD_DEV,
      MORTGAGE_RATE_MIN,
      MORTGAGE_RATE_MAX,
      rng,
    ),
  }
}
