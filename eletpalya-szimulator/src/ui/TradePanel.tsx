import { useState } from 'react'
import {
  bidForContractAction,
  foundCompanyAction,
  soleTraderMarketingAction,
  startSoleTraderAction,
  startTradeTrainingAction,
  quitTradeAction,
} from '../engine/actions'
import type { GameState } from '../engine/state'
import { canBecomeSoleTrader, skillLevelFromXp, type TrainingFormat } from '../engine/trade'
import { BIG_ORDER_REPUTATION_THRESHOLD } from '../config/events'
import { MIN_FOUNDING_CAPITAL_HUF } from '../config/company'
import { TRADES, type TradeType } from '../config/trades'
import { formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
  tradeDecisions: { hourlyRateHuf: number; allocatedHoursPerMonth: number }
  onTradeDecisionsChange: (decisions: { hourlyRateHuf: number; allocatedHoursPerMonth: number }) => void
}

export function TradePanel({ state, onStateChange, tradeDecisions, onTradeDecisionsChange }: Props) {
  const [marketingAmountHuf, setMarketingAmountHuf] = useState(100_000)
  const [selectedTrade, setSelectedTrade] = useState<TradeType>('villanyszerelo')
  const [selectedFormat, setSelectedFormat] = useState<TrainingFormat>('teljes_ido')
  const trade = state.trade

  if (!trade) {
    return (
      <div className="trade-panel">
        <h3>Szerelő szakma</h3>
        <p>
          Felnőttképzésben elsajátíthatsz egy kereskedelmi szakmát, és utána akár saját
          vállalkozást is építhetsz belőle.
        </p>
        <div className="trade-picker">
          {(Object.keys(TRADES) as TradeType[]).map((key) => {
            const def = TRADES[key]
            return (
              <label key={key} className={`trade-option ${selectedTrade === key ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="trade"
                  checked={selectedTrade === key}
                  onChange={() => setSelectedTrade(key)}
                />
                <div>
                  <strong>{def.label}</strong>
                  <div className="trade-option-meta">
                    {def.isTrainingFree ? 'Ingyenes képzés' : `Tanfolyami díj: ${formatHuf(def.tuitionFeeHuf ?? 0)}`}
                  </div>
                </div>
              </label>
            )
          })}
        </div>
        <label className="format-picker">
          Képzés formája
          <select value={selectedFormat} onChange={(e) => setSelectedFormat(e.target.value as TrainingFormat)}>
            <option value="teljes_ido">
              Teljes idő ({TRADES[selectedTrade].trainingMonthsFullTime} hónap)
            </option>
            <option value="esti_hetvegi">
              Esti/hétvégi ({TRADES[selectedTrade].trainingMonthsEveningWeekend} hónap)
            </option>
          </select>
        </label>
        <button onClick={() => onStateChange(startTradeTrainingAction(state, selectedTrade, selectedFormat))}>
          Képzés indítása
        </button>
      </div>
    )
  }

  if (trade.stage === 'kepzes') {
    const def = TRADES[trade.trade]
    return (
      <div className="trade-panel">
        <h3>Képzés — {def.label}</h3>
        <p>
          Forma: {trade.format === 'teljes_ido' ? 'teljes idejű' : 'esti/hétvégi'} &middot; Hátralévő
          idő: {trade.monthsRemaining} hónap
        </p>
      </div>
    )
  }

  if (trade.stage === 'segéd' || trade.stage === 'alkalmazott') {
    const def = TRADES[trade.trade]
    const skillLevel = skillLevelFromXp(trade.xp)
    const eligible = canBecomeSoleTrader(trade)
    return (
      <div className="trade-panel">
        <h3>
          {trade.stage === 'alkalmazott' ? 'Alkalmazott szerelő' : 'Segéd'} — {def.label}
        </h3>
        <p>
          Szakmai szint: {skillLevel}/5 &middot; {trade.monthsInStage}. hónap ebben a pozícióban
        </p>
        {trade.stage === 'segéd' && <p>A tapasztalat növekedésével automatikusan előléptetnek.</p>}
        {trade.stage === 'alkalmazott' && !eligible && (
          <p>
            Még {Math.max(0, 6 - trade.monthsInStage)} hónap alkalmazotti tapasztalat kell a saját
            vállalkozás indításához.
          </p>
        )}
        {trade.stage === 'alkalmazott' && eligible && (
          <div className="trade-actions">
            <button onClick={() => onStateChange(startSoleTraderAction(state, false))}>
              Vállalkozás indítása (mellékállásban)
            </button>
            <button onClick={() => onStateChange(startSoleTraderAction(state, true))}>
              Vállalkozás indítása (főállásban)
            </button>
          </div>
        )}
      </div>
    )
  }

  if (trade.stage === 'vallalkozo') {
    const def = TRADES[trade.trade]
    const skillLevel = skillLevelFromXp(trade.xp)
    const lastReport = state.history[state.history.length - 1]
    return (
      <div className="trade-panel">
        <h3>
          Egyéni vállalkozó — {def.label} ({trade.isFullTime ? 'főállásban' : 'mellékállásban'})
        </h3>
        <p>
          Szakmai szint: {skillLevel}/5 &middot; Hírnév: {Math.round(trade.reputationScore)}/100 &middot;
          Piaci óradíj: {formatHuf(def.marketHourlyRateHuf)}
        </p>
        <label>
          Saját óradíj
          <input
            type="number"
            min={0}
            step={100}
            value={tradeDecisions.hourlyRateHuf}
            onChange={(e) =>
              onTradeDecisionsChange({ ...tradeDecisions, hourlyRateHuf: Number(e.target.value) || 0 })
            }
          />
        </label>
        <label>
          Vállalt óraszám/hó
          <input
            type="number"
            min={0}
            max={300}
            value={tradeDecisions.allocatedHoursPerMonth}
            onChange={(e) =>
              onTradeDecisionsChange({ ...tradeDecisions, allocatedHoursPerMonth: Number(e.target.value) || 0 })
            }
          />
        </label>
        {lastReport?.tradeIncomeHuf !== undefined && (
          <p>Legutóbbi havi vállalkozói nettó eredmény: {formatHuf(lastReport.tradeIncomeHuf)}</p>
        )}
        {trade.isFullTime && (
          <div className="trade-actions">
            <button
              disabled={state.finances.cash < MIN_FOUNDING_CAPITAL_HUF}
              onClick={() => onStateChange(foundCompanyAction(state, 'tao'))}
            >
              Kft. alapítása — TAO ({formatHuf(MIN_FOUNDING_CAPITAL_HUF)} törzstőke)
            </button>
            <button
              disabled={state.finances.cash < MIN_FOUNDING_CAPITAL_HUF}
              onClick={() => onStateChange(foundCompanyAction(state, 'kiva'))}
            >
              Kft. alapítása — KIVA
            </button>
          </div>
        )}
        <div className="trade-actions">
          <button
            disabled={trade.reputationScore < BIG_ORDER_REPUTATION_THRESHOLD}
            onClick={() => onStateChange(bidForContractAction(state))}
          >
            Ajánlatadás nagy munkára (hírnév {BIG_ORDER_REPUTATION_THRESHOLD}+ kell)
          </button>
        </div>
        <div className="trade-actions">
          <label>
            Márkaépítés/marketing (Ft, egyszeri)
            <input
              type="number"
              min={0}
              step={10_000}
              value={marketingAmountHuf}
              onChange={(e) => setMarketingAmountHuf(Number(e.target.value) || 0)}
            />
          </label>
          <button onClick={() => onStateChange(soleTraderMarketingAction(state, marketingAmountHuf))}>
            Márkaépítés indítása
          </button>
        </div>
        <button className="danger" onClick={() => onStateChange(quitTradeAction(state))}>
          Vállalkozás megszüntetése
        </button>
      </div>
    )
  }

  return null
}
