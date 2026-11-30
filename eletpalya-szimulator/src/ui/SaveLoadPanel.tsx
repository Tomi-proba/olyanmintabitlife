import { useRef, useState } from 'react'
import type { GameState } from '../engine/state'
import {
  exportStateToJson,
  importStateFromJson,
  listSlotSummaries,
  loadFromSlot,
  saveToSlot,
} from '../state/persistence'
import { formatDate } from './formatters'

type Props = {
  state: GameState
  onLoad: (state: GameState) => void
}

export function SaveLoadPanel({ state, onLoad }: Props) {
  const [summaries, setSummaries] = useState(() => listSlotSummaries())
  const fileInputRef = useRef<HTMLInputElement>(null)

  function refresh() {
    setSummaries(listSlotSummaries())
  }

  function handleSave(slot: number) {
    saveToSlot(slot, state)
    refresh()
  }

  function handleLoad(slot: number) {
    const loaded = loadFromSlot(slot)
    if (loaded) onLoad(loaded)
  }

  function handleExport() {
    const json = exportStateToJson(state)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `eletpalya-${state.date.year}-${String(state.date.month).padStart(2, '0')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleImportClick() {
    fileInputRef.current?.click()
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    const text = await file.text()
    try {
      onLoad(importStateFromJson(text))
    } catch {
      alert('A fájl nem egy érvényes mentés.')
    }
    event.target.value = ''
  }

  return (
    <div className="save-load-panel">
      <h3>Mentés / betöltés</h3>
      <div className="save-slots">
        {summaries.map((summary, slot) => (
          <div key={slot} className="save-slot">
            <span>
              {summary ? `${formatDate(summary.date)} (${summary.age} éves)` : 'Üres hely'}
            </span>
            <button onClick={() => handleSave(slot)}>Mentés ide</button>
            <button onClick={() => handleLoad(slot)} disabled={!summary}>
              Betöltés
            </button>
          </div>
        ))}
      </div>
      <div className="import-export">
        <button onClick={handleExport}>Export JSON</button>
        <button onClick={handleImportClick}>Import JSON</button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          style={{ display: 'none' }}
          onChange={handleImportFile}
        />
      </div>
    </div>
  )
}
