import { useState } from 'react'
import {
  AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION,
  GENERAL_COMPANY_LOAN_MAX_HUF,
  MIN_FOUNDING_CAPITAL_HUF,
  PROCESS_INVESTMENT_COST_HUF,
} from '../config/company'
import { TRADES, type TradeType } from '../config/trades'
import {
  fireEmployeeAction,
  foundHoldingAction,
  hireEmployeeAction,
  hireForemanAction,
  investInProcessesAction,
  prepayCompanyLoanAction,
  takeCompanyLoanAction,
  withdrawCompanyBondsAction,
  withdrawCompanyEtfAction,
} from '../engine/actions'
import type { GameState } from '../engine/state'
import { CompanyPropertyBuyForm } from './CompanyPropertyBuyForm'
import { formatHuf } from './formatters'

export type CompanyDecisions = {
  hourlyRateHufByDepartment: Partial<Record<TradeType, number>>
  dividendWithdrawalHuf: number
  transferToHoldingHuf: number
  marketingBudgetHufByDepartment: Partial<Record<TradeType, number>>
  etfContributionHuf: number
  bondContributionHuf: number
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
  const [newLoanAmountHuf, setNewLoanAmountHuf] = useState(5_000_000)
  const [prepayAmountByLoanId, setPrepayAmountByLoanId] = useState<Record<string, number>>({})
  const [withdrawEtfAmountHuf, setWithdrawEtfAmountHuf] = useState(0)
  const [withdrawBondsAmountHuf, setWithdrawBondsAmountHuf] = useState(0)
  if (!company) return null

  const departmentEntries = Object.entries(company.departments) as [TradeType, NonNullable<typeof company.departments[TradeType]>][]
  const availableTrades = (Object.keys(TRADES) as TradeType[]).filter((t) => !company.departments[t])
  const lastReport = state.history[state.history.length - 1]
  const companyLoans = state.loans.filter((l) => l.ownerType === 'company')

  return (
    <div className="company-panel">
      <h3>Vállalkozás — {company.taxRegime === 'tao' ? 'TAO (9%)' : 'KIVA (10%)'}</h3>
      <p>Céges számla: {formatHuf(company.companyCashHuf)}</p>

      {departmentEntries.map(([trade, dept]) => {
        const def = TRADES[trade]
        const rate = decisions.hourlyRateHufByDepartment[trade] ?? dept.hourlyRateHuf
        const marketingBudgetHuf = decisions.marketingBudgetHufByDepartment[trade] ?? 0
        const underAutonomy = dept.autonomyScore < AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION
        return (
          <div key={trade} className="department-card">
            <h4>{def.label}</h4>
            <p>
              Alkalmazottak: {dept.employees.length} &middot; Hírnév: {Math.round(dept.reputationScore)}/100
              &middot; Autonómia: {Math.round(dept.autonomyScore)}/100
              {dept.hasForeman ? ' (művezetővel)' : ''}
            </p>
            {dept.employees.length > 0 && (
              <ul className="employee-list">
                {dept.employees.map((employee) => (
                  <li key={employee.id}>
                    {TRADES[trade].label} dolgozó — szint {employee.skillLevel}/5, megbízhatóság{' '}
                    {Math.round(employee.reliability)}/100, {formatHuf(employee.netWageHuf)}/hó
                    <button onClick={() => onStateChange(fireEmployeeAction(state, trade, employee.id))}>
                      Elbocsátás
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
            <label>
              Marketing/hírnév-befektetés (Ft/hó)
              <input
                type="number"
                min={0}
                step={10_000}
                value={marketingBudgetHuf}
                onChange={(e) =>
                  onDecisionsChange({
                    ...decisions,
                    marketingBudgetHufByDepartment: {
                      ...decisions.marketingBudgetHufByDepartment,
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

      <div className="company-loans">
        <h4>Céges hitelek</h4>
        {companyLoans.length > 0 && (
          <ul>
            {companyLoans.map((loan) => (
              <li key={loan.id} className="loan-info">
                <p>
                  {loan.propertyId ? 'Céges ingatlanhitel' : 'Általános forgóeszközhitel'} —{' '}
                  {formatHuf(loan.principalRemainingHuf)} hátralék &middot; {formatHuf(loan.monthlyPaymentHuf)}/hó
                  ({(loan.annualRate * 100).toFixed(1)}%)
                </p>
                <div className="prepay-row">
                  <label>
                    Előtörlesztés összege (Ft)
                    <input
                      type="number"
                      min={0}
                      step={100_000}
                      value={prepayAmountByLoanId[loan.id] ?? 0}
                      onChange={(e) =>
                        setPrepayAmountByLoanId({ ...prepayAmountByLoanId, [loan.id]: Number(e.target.value) || 0 })
                      }
                    />
                  </label>
                  <button
                    onClick={() => {
                      const amount = prepayAmountByLoanId[loan.id] ?? 0
                      if (amount > 0) {
                        onStateChange(prepayCompanyLoanAction(state, loan.id, amount))
                        setPrepayAmountByLoanId({ ...prepayAmountByLoanId, [loan.id]: 0 })
                      }
                    }}
                  >
                    Előtörlesztés most
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="new-loan">
          <label>
            Felvett összeg (Ft, max. {formatHuf(GENERAL_COMPANY_LOAN_MAX_HUF)})
            <input
              type="number"
              min={0}
              max={GENERAL_COMPANY_LOAN_MAX_HUF}
              step={500_000}
              value={newLoanAmountHuf}
              onChange={(e) => setNewLoanAmountHuf(Number(e.target.value) || 0)}
            />
          </label>
          <button onClick={() => onStateChange(takeCompanyLoanAction(state, newLoanAmountHuf))}>
            Általános forgóeszközhitel felvétele
          </button>
        </div>
      </div>

      <div className="company-investments">
        <h4>Céges befektetés</h4>
        <p>
          Állampapír: {formatHuf(company.bondsHuf)} &middot; ETF: {formatHuf(company.etfBalanceHuf)}
        </p>
        <label>
          Havi állampapír-hozzájárulás (Ft, céges számláról)
          <input
            type="number"
            min={0}
            step={100_000}
            value={decisions.bondContributionHuf}
            onChange={(e) => onDecisionsChange({ ...decisions, bondContributionHuf: Number(e.target.value) || 0 })}
          />
        </label>
        <label>
          Havi ETF-hozzájárulás (Ft, céges számláról)
          <input
            type="number"
            min={0}
            step={100_000}
            value={decisions.etfContributionHuf}
            onChange={(e) => onDecisionsChange({ ...decisions, etfContributionHuf: Number(e.target.value) || 0 })}
          />
        </label>
        <div className="withdraw-row">
          <label>
            Állampapír kivétele a céges számlára (Ft)
            <input
              type="number"
              min={0}
              step={100_000}
              value={withdrawBondsAmountHuf}
              onChange={(e) => setWithdrawBondsAmountHuf(Number(e.target.value) || 0)}
            />
          </label>
          <button
            onClick={() => {
              if (withdrawBondsAmountHuf > 0) {
                onStateChange(withdrawCompanyBondsAction(state, withdrawBondsAmountHuf))
                setWithdrawBondsAmountHuf(0)
              }
            }}
          >
            Kivétel
          </button>
        </div>
        <div className="withdraw-row">
          <label>
            ETF kivétele a céges számlára (Ft, a nyereségrész társasági adót fizet)
            <input
              type="number"
              min={0}
              step={100_000}
              value={withdrawEtfAmountHuf}
              onChange={(e) => setWithdrawEtfAmountHuf(Number(e.target.value) || 0)}
            />
          </label>
          <button
            onClick={() => {
              if (withdrawEtfAmountHuf > 0) {
                onStateChange(withdrawCompanyEtfAction(state, withdrawEtfAmountHuf))
                setWithdrawEtfAmountHuf(0)
              }
            }}
          >
            Kivétel
          </button>
        </div>
      </div>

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
