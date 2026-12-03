import { useState } from 'react'
import { MAX_SKILL_LEVEL } from '../config/skills'
import type { NewGameInputs } from '../engine/state'

type Props = {
  onStart: (inputs: NewGameInputs) => void
}

export function StartScreen({ onStart }: Props) {
  const [netIncome, setNetIncome] = useState('250000')
  const [weeklyHours, setWeeklyHours] = useState('20')
  const [savings, setSavings] = useState('0')
  const [monthsUntilGraduation, setMonthsUntilGraduation] = useState('24')
  const [parentalSupport, setParentalSupport] = useState('0')

  const [hasDrivingLicense, setHasDrivingLicense] = useState(false)
  const [hasCar, setHasCar] = useState(false)
  const [hasGymMembership, setHasGymMembership] = useState(false)
  const [languageLevel, setLanguageLevel] = useState(0)
  const [salesLevel, setSalesLevel] = useState(0)
  const [managementLevel, setManagementLevel] = useState(0)
  const [programmingLevel, setProgrammingLevel] = useState(0)

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    onStart({
      netMonthlyIncomeHuf: Number(netIncome) || 0,
      weeklyHours: Number(weeklyHours) || 0,
      startingSavingsHuf: Number(savings) || 0,
      monthsUntilGraduation: Number(monthsUntilGraduation) || 0,
      parentalSupportHuf: Number(parentalSupport) || 0,
      hasDrivingLicense,
      hasCar,
      hasGymMembership,
      languageLevel,
      salesLevel,
      managementLevel,
      programmingLevel,
    })
  }

  return (
    <div className="start-screen">
      <h1>Életpálya-szimulátor</h1>
      <p>
        21 éves vagy, a BGE pénzügy/kontrolling szakos hallgatója, gyakornok az egyetem
        mellett. Albérlet a XIII. kerületben, kb. 260 000 Ft/hó rezsivel. Mielőtt elindulna az
        első hónap, néhány adat a jelenlegi helyzetedről:
      </p>
      <form onSubmit={handleSubmit} className="start-form">
        <label>
          Gyakornoki nettó fizetés (Ft/hó)
          <input
            type="number"
            min={0}
            step={1000}
            value={netIncome}
            onChange={(e) => setNetIncome(e.target.value)}
          />
        </label>
        <label>
          Heti munkaóra (gyakornokként)
          <input
            type="number"
            min={0}
            max={60}
            value={weeklyHours}
            onChange={(e) => setWeeklyHours(e.target.value)}
          />
        </label>
        <label>
          Jelenlegi megtakarítás (Ft)
          <input
            type="number"
            min={0}
            step={1000}
            value={savings}
            onChange={(e) => setSavings(e.target.value)}
          />
        </label>
        <label>
          Hátralévő hónapok a végzésig
          <input
            type="number"
            min={0}
            max={48}
            value={monthsUntilGraduation}
            onChange={(e) => setMonthsUntilGraduation(e.target.value)}
          />
        </label>
        <label>
          Szülői támogatás (Ft/hó, csak a tanulmányok alatt jár)
          <input
            type="number"
            min={0}
            step={5000}
            value={parentalSupport}
            onChange={(e) => setParentalSupport(e.target.value)}
          />
        </label>
        <fieldset className="existing-traits">
          <legend>Mi van meg már most?</legend>
          <p className="hint-text">
            Jelöld be, ha a valóságban már megvan - így a játékban nem kell újra
            "megszerezned" a kezdéskor.
          </p>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={hasDrivingLicense}
              onChange={(e) => setHasDrivingLicense(e.target.checked)}
            />
            Van jogosítványod
          </label>
          <label className="checkbox-row">
            <input type="checkbox" checked={hasCar} onChange={(e) => setHasCar(e.target.checked)} />
            Van autód
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={hasGymMembership}
              onChange={(e) => setHasGymMembership(e.target.checked)}
            />
            Van edzőtermi bérleted
          </label>
          <div className="skill-level-row">
            <span>Nyelvtudás szintje</span>
            <select value={languageLevel} onChange={(e) => setLanguageLevel(Number(e.target.value))}>
              {Array.from({ length: MAX_SKILL_LEVEL + 1 }, (_, level) => (
                <option key={level} value={level}>
                  {level}/{MAX_SKILL_LEVEL}
                </option>
              ))}
            </select>
          </div>
          <div className="skill-level-row">
            <span>Értékesítési tapasztalat szintje</span>
            <select value={salesLevel} onChange={(e) => setSalesLevel(Number(e.target.value))}>
              {Array.from({ length: MAX_SKILL_LEVEL + 1 }, (_, level) => (
                <option key={level} value={level}>
                  {level}/{MAX_SKILL_LEVEL}
                </option>
              ))}
            </select>
          </div>
          <div className="skill-level-row">
            <span>Vezetői tapasztalat szintje</span>
            <select value={managementLevel} onChange={(e) => setManagementLevel(Number(e.target.value))}>
              {Array.from({ length: MAX_SKILL_LEVEL + 1 }, (_, level) => (
                <option key={level} value={level}>
                  {level}/{MAX_SKILL_LEVEL}
                </option>
              ))}
            </select>
          </div>
          <div className="skill-level-row">
            <span>Programozói tudás szintje</span>
            <select value={programmingLevel} onChange={(e) => setProgrammingLevel(Number(e.target.value))}>
              {Array.from({ length: MAX_SKILL_LEVEL + 1 }, (_, level) => (
                <option key={level} value={level}>
                  {level}/{MAX_SKILL_LEVEL}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
        <button type="submit">Életpálya indítása</button>
      </form>
    </div>
  )
}
