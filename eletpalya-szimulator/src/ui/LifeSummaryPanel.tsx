import { buildLifeSummary } from '../engine/lifeSummary'
import type { GameState } from '../engine/state'
import { formatDate, formatHuf } from './formatters'

type Props = {
  state: GameState
}

export function LifeSummaryPanel({ state }: Props) {
  const summary = buildLifeSummary(state.history, state.feed)

  return (
    <div className="life-summary-panel">
      <h2>Életösszefoglaló</h2>
      <ul>
        <li>Végső életkor: {summary.finalAge} év</li>
        <li>Végső nettó vagyon: {formatHuf(summary.finalNetWorthHuf)}</li>
        <li>
          Csúcs nettó vagyon: {formatHuf(summary.peakNetWorthHuf)}
          {summary.peakNetWorthDate && <> ({formatDate(summary.peakNetWorthDate)})</>}
        </li>
        <li>
          Passzív jövedelem először aktívnál magasabb:{' '}
          {summary.passiveOvertakesActiveDate ? formatDate(summary.passiveOvertakesActiveDate) : 'nem történt meg'}
        </li>
        <li>
          Cég önjáróvá válása:{' '}
          {summary.companyAutonomousDate ? formatDate(summary.companyAutonomousDate) : 'nem történt meg'}
        </li>
        <li>Életesemények száma: {summary.totalLifeEventCount}</li>
      </ul>
    </div>
  )
}
