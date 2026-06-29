import React from 'react'
import { useSimStore } from '../../store/simulationStore'
import type { RegisterName } from '../../engine/types'

const REGISTER_NAMES: RegisterName[] = ['DDR_A', 'ODR_A', 'IDR_A']
const REGISTER_DESC: Record<RegisterName, string> = {
  DDR_A: '방향 (1=출력, 0=입력)',
  ODR_A: '출력 값',
  IDR_A: '입력 값',
}

export function RegisterInspector() {
  const { mcu, highlightedRegisters } = useSimStore()

  return (
    <div className="flex flex-col h-full bg-gray-900">
      <div className="px-3 py-1.5 bg-gray-800 border-b border-gray-700 shrink-0">
        <span className="text-xs text-gray-400 font-mono">🔍 Registers</span>
      </div>
      <div className="flex-1 overflow-auto p-2">
        <table className="w-full text-xs font-mono">
          <thead>
            <tr className="text-gray-500 border-b border-gray-800">
              <th className="text-left py-1 pr-2">REG</th>
              <th className="text-left py-1 pr-2">HEX</th>
              <th className="text-left py-1 pr-2">BIN (PA7..PA0)</th>
              <th className="text-left py-1 text-gray-600">desc</th>
            </tr>
          </thead>
          <tbody>
            {REGISTER_NAMES.map(name => {
              const entry = mcu.registers[name]
              const hl = highlightedRegisters.includes(name)
              return (
                <tr key={name}
                  className={`border-b border-gray-800/50 transition-colors duration-200 ${
                    hl ? 'bg-amber-900/40 text-amber-200' : 'text-gray-300'
                  }`}>
                  <td className="py-1.5 pr-2 font-bold">{name}</td>
                  <td className="py-1.5 pr-2">
                    {'0x' + entry.value.toString(16).toUpperCase().padStart(2, '0')}
                  </td>
                  <td className="py-1.5 pr-2 tracking-widest">
                    {entry.value.toString(2).padStart(8, '0')}
                  </td>
                  <td className="py-1.5 text-gray-600 text-xs">{REGISTER_DESC[name]}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* Pin state visualization */}
        <div className="mt-3">
          <div className="text-xs text-gray-600 mb-1.5 font-mono">PA pins</div>
          <div className="flex gap-1">
            {[7,6,5,4,3,2,1,0].map(bit => {
              const ddr = mcu.registers.DDR_A.value
              const odr = mcu.registers.ODR_A.value
              const idr = mcu.registers.IDR_A.value
              const isOut = (ddr >> bit) & 1
              const val = isOut ? (odr >> bit) & 1 : (idr >> bit) & 1
              return (
                <div key={bit} className="flex flex-col items-center gap-0.5">
                  <div
                    title={`PA${bit}: ${isOut ? 'OUT' : 'IN'} = ${val}`}
                    className={`w-5 h-5 rounded transition-colors duration-150 border ${
                      isOut && val ? 'bg-green-400 border-green-300' :
                      isOut ? 'bg-gray-700 border-gray-600' :
                      'bg-blue-900/60 border-blue-700'
                    }`}
                  />
                  <span className="text-gray-600 font-mono" style={{ fontSize: 8 }}>{bit}</span>
                </div>
              )
            })}
          </div>
          <div className="text-xs text-gray-700 mt-1">
            <span className="inline-block w-3 h-3 bg-green-400 rounded-sm mr-1 align-middle" />OUT-HI
            <span className="inline-block w-3 h-3 bg-gray-700 rounded-sm mx-1 ml-2 align-middle border border-gray-600" />OUT-LO
            <span className="inline-block w-3 h-3 bg-blue-900/60 rounded-sm mx-1 ml-2 align-middle border border-blue-700" />IN
          </div>
        </div>
      </div>
    </div>
  )
}
