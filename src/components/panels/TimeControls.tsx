import React from 'react'
import { useSimStore } from '../../store/simulationStore'

export function TimeControls() {
  const { status, speed, tickCount, run, pause, reset, step, setSpeed } = useSimStore()
  const isRunning = status === 'running'

  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-gray-800 border-b border-gray-700 shrink-0">
      <button onClick={isRunning ? pause : run}
        className={`px-3 py-1 text-xs font-mono rounded transition-colors ${
          isRunning
            ? 'bg-yellow-700 hover:bg-yellow-600 text-yellow-100'
            : 'bg-green-800 hover:bg-green-700 text-green-100'
        }`}>
        {isRunning ? '⏸ Pause' : '▶ Run'}
      </button>
      <button onClick={step} disabled={isRunning}
        className="px-3 py-1 text-xs font-mono rounded bg-blue-800 hover:bg-blue-700 disabled:opacity-40 text-blue-100 transition-colors">
        ⏭ Step
      </button>
      <button onClick={reset}
        className="px-3 py-1 text-xs font-mono rounded bg-gray-700 hover:bg-gray-600 text-gray-200 transition-colors">
        ↺ Reset
      </button>

      <div className="flex gap-1 ml-2 border-l border-gray-600 pl-2">
        {(['step', 'slow', 'normal'] as const).map(s => (
          <button key={s} onClick={() => setSpeed(s)}
            className={`px-2 py-0.5 text-xs rounded transition-colors ${
              speed === s
                ? 'bg-indigo-700 text-indigo-100'
                : 'bg-gray-700 text-gray-400 hover:bg-gray-600 hover:text-gray-200'
            }`}>
            {s === 'step' ? 'Manual' : s === 'slow' ? 'Slow' : 'Normal'}
          </button>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-3">
        {isRunning && <span className="text-xs text-green-400 animate-pulse font-mono">● running</span>}
        <span className="text-xs text-gray-600 font-mono">tick #{tickCount}</span>
      </div>
    </div>
  )
}
