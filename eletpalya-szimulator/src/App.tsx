import { useState } from 'react'
import { initialState, type GameState, type NewGameInputs } from './engine/state'
import { Dashboard } from './ui/Dashboard'
import { StartScreen } from './ui/StartScreen'

export default function App() {
  const [state, setState] = useState<GameState | null>(null)

  function handleStart(inputs: NewGameInputs) {
    setState(initialState(inputs))
  }

  return (
    <div className="app-shell">
      {state ? <Dashboard state={state} onStateChange={setState} /> : <StartScreen onStart={handleStart} />}
    </div>
  )
}
