import { AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION } from '../config/company'
import type { GameDate, MonthlyReport } from './state'

export type LifeSummary = {
  finalAge: number
  finalNetWorthHuf: number
  peakNetWorthHuf: number
  peakNetWorthDate?: GameDate
  passiveOvertakesActiveDate?: GameDate
  companyAutonomousDate?: GameDate
  totalLifeEventCount: number
}

// Scans the full monthly history after a game ends (or at any point during
// it) to surface a handful of milestone dates for the end-of-game summary
// screen. Pure and read-only: it never mutates GameState.history.
export function buildLifeSummary(history: MonthlyReport[]): LifeSummary {
  if (history.length === 0) {
    return { finalAge: 0, finalNetWorthHuf: 0, peakNetWorthHuf: 0, totalLifeEventCount: 0 }
  }

  let peakNetWorthHuf = -Infinity
  let peakNetWorthDate: GameDate | undefined
  let passiveOvertakesActiveDate: GameDate | undefined
  let companyAutonomousDate: GameDate | undefined
  let totalLifeEventCount = 0

  for (const report of history) {
    if (report.netWorthHuf > peakNetWorthHuf) {
      peakNetWorthHuf = report.netWorthHuf
      peakNetWorthDate = report.date
    }
    if (
      !passiveOvertakesActiveDate &&
      report.passiveIncomeHuf !== undefined &&
      report.activeIncomeHuf !== undefined &&
      report.passiveIncomeHuf > report.activeIncomeHuf
    ) {
      passiveOvertakesActiveDate = report.date
    }
    if (
      !companyAutonomousDate &&
      report.companyAutonomyAvg !== undefined &&
      report.companyAutonomyAvg >= AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION
    ) {
      companyAutonomousDate = report.date
    }
    totalLifeEventCount += report.lifeEvents?.length ?? 0
  }

  const last = history[history.length - 1]
  return {
    finalAge: last.age,
    finalNetWorthHuf: last.netWorthHuf,
    peakNetWorthHuf,
    peakNetWorthDate,
    passiveOvertakesActiveDate,
    companyAutonomousDate,
    totalLifeEventCount,
  }
}
