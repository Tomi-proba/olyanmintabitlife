import { useState } from 'react'
import type { NewGameInputs } from '../engine/state'

type Props = {
  onStart: (inputs: NewGameInputs) => void
}

export function StartScreen({ onStart }: Props) {
  const [netIncome, setNetIncome] = useState('250000')
  const [weeklyHours, setWeeklyHours] = useState('20')
  const [savings, setSavings] = useState('0')
  const [monthsUntilGraduation, setMonthsUntilGraduation] = useState('24')

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    onStart({
      netMonthlyIncomeHuf: Number(netIncome) || 0,
      weeklyHours: Number(weeklyHours) || 0,
      startingSavingsHuf: Number(savings) || 0,
      monthsUntilGraduation: Number(monthsUntilGraduation) || 0,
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
        <button type="submit">Életpálya indítása</button>
      </form>
    </div>
  )
}
