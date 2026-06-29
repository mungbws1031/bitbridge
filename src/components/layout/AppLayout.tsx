import React, { useState } from 'react'
import { SimCanvas } from '../canvas/SimCanvas'
import { FirmwareEditor } from '../panels/FirmwareEditor'
import { RegisterInspector } from '../panels/RegisterInspector'
import { NetlistPanel } from '../panels/NetlistPanel'
import { TimeControls } from '../panels/TimeControls'
import { ErrorPanel } from '../panels/ErrorPanel'
import { useSimStore } from '../../store/simulationStore'
import { blinkExample } from '../../examples/blink'
import { buttonLEDExample } from '../../examples/buttonLED'
import { emptyExample } from '../../examples/empty'

const EXAMPLES = [blinkExample, buttonLEDExample, emptyExample]
type RightTab = 'registers' | 'netlist'

export function AppLayout() {
  const { setFirmwareSource, reset } = useSimStore()
  const [rightTab, setRightTab] = useState<RightTab>('registers')

  function loadExample(ex: typeof blinkExample) {
    reset()
    setFirmwareSource(ex.firmwareSource)
  }

  return (
    <div className="h-screen flex flex-col bg-gray-950 text-white overflow-hidden select-none">
      {/* Header */}
      <header className="flex items-center gap-4 px-4 py-2 bg-gray-900 border-b border-gray-700 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-indigo-400 tracking-tight">⊕ BitBridge</span>
          <span className="text-xs text-gray-600">펌웨어 × PCB 시뮬레이터</span>
        </div>
        <div className="h-4 border-l border-gray-700 mx-1" />
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-600 mr-1">예제:</span>
          {EXAMPLES.map((ex, i) => (
            <button key={i} onClick={() => loadExample(ex)}
              className="px-2.5 py-1 text-xs bg-indigo-900/60 hover:bg-indigo-800 text-indigo-300 rounded border border-indigo-800 transition-colors">
              {ex.name}
            </button>
          ))}
        </div>
      </header>

      {/* Time controls bar */}
      <TimeControls />

      {/* Main content */}
      <div className="flex flex-1 min-h-0">
        {/* Canvas (left, flex-1) */}
        <div className="flex-1 min-w-0 border-r border-gray-700 overflow-hidden">
          <SimCanvas />
        </div>

        {/* Right sidebar */}
        <div className="w-96 flex flex-col border-l border-gray-700 min-h-0">
          {/* Tab bar */}
          <div className="flex border-b border-gray-700 bg-gray-800 shrink-0">
            {(['registers', 'netlist'] as RightTab[]).map(tab => (
              <button key={tab} onClick={() => setRightTab(tab)}
                className={`px-4 py-2 text-xs transition-colors ${
                  rightTab === tab
                    ? 'text-white border-b-2 border-indigo-500 bg-gray-900'
                    : 'text-gray-500 hover:text-gray-300'
                }`}>
                {tab === 'registers' ? '레지스터' : '넷리스트'}
              </button>
            ))}
          </div>

          {/* Inspector panel */}
          <div className="h-48 border-b border-gray-700 shrink-0 overflow-hidden">
            {rightTab === 'registers' ? <RegisterInspector /> : <NetlistPanel />}
          </div>

          {/* Firmware editor */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <FirmwareEditor />
          </div>

          {/* Error panel */}
          <ErrorPanel />
        </div>
      </div>
    </div>
  )
}
