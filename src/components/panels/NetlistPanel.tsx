import React from 'react'
import { useSimStore } from '../../store/simulationStore'

export function NetlistPanel() {
  const { netlist, connections } = useSimStore()

  return (
    <div className="flex flex-col h-full bg-gray-900 p-2 overflow-auto">
      <div className="text-xs text-gray-500 mb-2 font-mono">
        {netlist.size} nets, {connections.length} connections
      </div>
      {[...netlist.values()].map(net => (
        <div key={net.id} className="mb-2">
          <div className={`text-xs font-mono font-bold ${net.signal ? 'text-green-400' : 'text-gray-400'}`}>
            {net.id} [{net.signal ? 'HIGH' : 'LOW'}]
          </div>
          {net.pinIds.map(pid => (
            <div key={pid} className="text-xs text-gray-500 ml-2 font-mono">{pid}</div>
          ))}
        </div>
      ))}
      {netlist.size === 0 && (
        <div className="text-xs text-gray-600">핀을 연결하면 넷리스트가 여기에 표시됩니다</div>
      )}
    </div>
  )
}
