import { useState } from 'react'
import { AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION, MIN_FOUNDING_CAPITAL_HUF, PROCESS_INVESTMENT_COST_HUF } from '../config/company'
import { TRADES, type TradeType } from '../config/trades'
import {
  foundHoldingAction,
  hireEmployeeAction,
  hireForemanAction,
  investInProcessesAction,
} from '../engine/actions'
import type { GameState } from '../engine/state'
import { CompanyPropertyBuyForm } from './CompanyPropertyBuyForm'
import { formatHuf } from './formatters'

export type CompanyDecisions = {
  hourlyRateHufByDepartment: Partial<Record<TradeType, number>>
  dividendWithdrawalHuf: number
  transferToHoldingHuf: number
}

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
  decisions: CompanyDecisions
  onDecisionsChange: (decisions: CompanyDecisions) => void
}

export function CompanyPanel({ state, onStateChange, decisions, onDecisionsChange }: Props) {
  const company = state.company
  const [newDeptTrade, setNewDeptTrade] = useState<TradeType>('villanyszerelo')
  if (!company) return null

  const departmentEntries = Object.entries(company.departments) as [TradeType, NonNullable<typeof company.departments[TradeType]>][]
  const availableTrades = (Object.keys(TRADES) as TradeType[]).filter((t) => !company.departments[t])
  const lastReport = state.history[state.history.length - 1]

  return (
    <div className="company-panel">
      <h3>Vállalkozás — {company.taxRegime === 'tao' ? 'TAO (9%)' : 'KIVA (10%)'}</h3>
      <p>Céges számla: {formatHuf(company.companyCashHuf)}</p>

      {departmentEntries.map(([trade, dept]) => {
        const def = TRADES[trade]
        const rate = decisions.hourlyRateHufByDepartment[trade] ?? dept.hourlyRateHuf
        const underAutonomy = dept.autonomyScore < AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION
        return (
          <div key={trade} className="department-card">
            <h4>{def.label}</h4>
            <p>
              Alkalmazottak: {dept.employees.length} &middot; Hírnév: {Math.round(dept.reputationScore)}/100
              &middot; Autonómia: {Math.round(dept.autonomyScore)}/100
              {dept.hasForeman ? ' (művezetővel)' : ''}
            </p>
            {departmentEntries.length > 1 && underAutonomy && (
              <p className="warning-text">
                Alacsony autonómia — amíg nem éri el {AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION}-et, minden
                részleg rosszabbul teljesít.
              </p>
            )}
            {dept.recruitingMonthsRemaining > 0 && <p>Toborzás alatt: {dept.recruitingMonthsRemaining} hónap</p>}
            <label>
              Óradíj
              <input
                type="number"
                min={0}
                step={100}
                value={rate}
                onChange={(e) =>
                  onDecisionsChange({
                    ...decisions,
                    hourlyRateHufByDepartment: {
                      ...decisions.hourlyRateHufByDepartment,
                      [trade]: Number(e.target.value) || 0,
                    },
                  })
                }
              />
            </label>
            <div className="department-actions">
              <button onClick={() => onStateChange(hireEmployeeAction(state, trade))}>
                Alkalmazott felvétele
              </button>
              <button disabled={dept.hasForeman} onClick={() => onStateChange(hireForemanAction(state, trade))}>
                Művezető felvétele
              </button>
              <button onClick={() => onStateChange(investInProcessesAction(state, trade))}>
                Folyamat/szoftver befektetés ({formatHuf(PROCESS_INVESTMENT_COST_HUF)})
              </button>
            </div>
          </div>
        )
      })}

      {availableTrades.length > 0 && (
        <div className="new-department">
          <label>
            Új részleg szakmája
            <select value={newDeptTrade} onChange={(e) => setNewDeptTrade(e.target.value as TradeType)}>
              {availableTrades.map((t) => (
                <option key={t} value={t}>
                  {TRADES[t].label}
                </option>
              ))}
            </select>
          </label>
          <button onClick={() => onStateChange(hireEmployeeAction(state, newDeptTrade))}>
            Részleg nyitása (első alkalmazott felvétele)
          </button>
        </div>
      )}

      <label>
        Osztalék felvétele személyes számlára (Ft/hó)
        <input
          type="number"
          min={0}
          step={10_000}
          value={decisions.dividendWithdrawalHuf}
          onChange={(e) => onDecisionsChange({ ...decisions, dividendWithdrawalHuf: Number(e.target.value) || 0 })}
        />
      </label>
      {lastReport?.companyProfitHuf !== undefined && (
        <p>Előző havi adózott cégnyereség: {formatHuf(lastReport.companyProfitHuf)}</p>
      )}
      {lastReport?.dividendNetHuf !== undefined && (
        <p>Előző havi nettó osztalék (SZJA+szocho után): {formatHuf(lastReport.dividendNetHuf)}</p>
      )}

      <CompanyPropertyBuyForm state={state} owner="company" onStateChange={onStateChange} />

      <div className="holding-transfer">
        <h4>Holding</h4>
        {state.holding ? (
          <label>
            Átutalás a holdingba (adómentes, Ft/hó)
            <input
              type="number"
              min={0}
              step={100_000}
              value={decisions.transferToHoldingHuf}
              onChange={(e) =>
                onDecisionsChange({ ...decisions, transferToHoldingHuf: Number(e.target.value) || 0 })
              }
            />
          </label>
        ) : (
          <>
            <p>
              A holding Kft. adómentesen fogadhatja a működő céged osztalékát, és abból vásárolhat
              ingatlant - a személyi SZJA+szocho csak akkor merül fel, ha a holdingból magánszemélyként
              veszel ki pénzt.
            </p>
            <button
              disabled={state.finances.cash < MIN_FOUNDING_CAPITAL_HUF}
              onClick={() => onStateChange(foundHoldingAction(state, 'tao'))}
            >
              Holding alapítása ({formatHuf(MIN_FOUNDING_CAPITAL_HUF)} törzstőke)
            </button>
          </>
        )}
      </div>
    </div>
  )
}
