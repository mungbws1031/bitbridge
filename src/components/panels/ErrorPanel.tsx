import React from 'react'
import { useSimStore } from '../../store/simulationStore'

export function ErrorPanel() {
  const { warnings } = useSimStore()
  if (warnings.length === 0) return null

  return (
    <div className="bg-red-950/60 border-t border-red-800 px-3 py-2 max-h-20 overflow-auto shrink-0">
      {warnings.map(w => (
        <div key={w.id} className="text-xs text-red-300 flex gap-2">
          <span className="text-red-500 shrink-0">⚠</span>
          <span>{w.message}</span>
        </div>
      ))}
    </div>
  )
}
