import React, { useState } from 'react'
import { SimCanvas } from '../canvas/SimCanvas'
import { FirmwareEditor } from '../panels/FirmwareEditor'
import { RegisterInspector } from '../panels/RegisterInspector'
import { NetlistPanel } from '../panels/NetlistPanel'
import { TimeControls } from '../panels/TimeControls'
import { ErrorPanel } from '../panels/ErrorPanel'
import { CircuitGuide } from '../panels/CircuitGuide'
import { CircuitAnalytics } from '../panels/CircuitAnalytics'
import { useSimStore } from '../../store/simulationStore'
import { blinkExample } from '../../examples/blink'
import { buttonLEDExample } from '../../examples/buttonLED'
import { emptyExample } from '../../examples/empty'

const FIRMWARE_EXAMPLES = [blinkExample, buttonLEDExample, emptyExample]
type RightTab = 'registers' | 'netlist'
type CircuitTab = 'guide' | 'analytics'

export function AppLayout() {
  const { mode, setMode, setFirmwareSource, reset, analysisResult } = useSimStore()
  const [rightTab, setRightTab] = useState<RightTab>('registers')
  const [circuitTab, setCircuitTab] = useState<CircuitTab>('analytics')

  function loadExample(ex: typeof blinkExample) {
    reset()
    setFirmwareSource(ex.firmwareSource)
  }

  const isCircuit = mode === 'circuit'
  const noiseCount = analysisResult?.noises.length ?? 0

  return (
    <div className="h-screen flex flex-col bg-gray-950 text-white overflow-hidden select-none">
      {/* Header */}
      <header className="flex items-center gap-3 px-4 py-2 bg-gray-900 border-b border-gray-700 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-indigo-400 tracking-tight">⚡ 회로 탐험대</span>
          <span className="text-xs text-gray-700 hidden md:inline">Circuit Lab</span>
        </div>

        {/* Mode switcher */}
        <div className="flex items-center rounded-lg border border-gray-700 overflow-hidden text-xs ml-2">
          <button
            onClick={() => { reset(); setMode('circuit') }}
            className={`px-3 py-1.5 transition-colors ${
              isCircuit ? 'bg-emerald-800 text-emerald-100 font-semibold' : 'text-gray-400 hover:text-gray-200'
            }`}>
            🔋 회로 탐험
          </button>
          <button
            onClick={() => { reset(); setMode('firmware') }}
            className={`px-3 py-1.5 transition-colors ${
              !isCircuit ? 'bg-indigo-800 text-indigo-100 font-semibold' : 'text-gray-400 hover:text-gray-200'
            }`}>
            🖥 펌웨어 모드
          </button>
        </div>

        {/* 노이즈 카운터 */}
        {isCircuit && noiseCount > 0 && (
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
            analysisResult?.noises.some(n => n.severity === 'error')
              ? 'bg-red-950/80 border-red-700 text-red-300 animate-pulse'
              : 'bg-yellow-950/80 border-yellow-700 text-yellow-300'
          }`}>
            {analysisResult?.noises.some(n => n.severity === 'error') ? '😱' : '😬'}
            노이즈 {noiseCount}건
          </div>
        )}

        {/* Firmware examples */}
        {!isCircuit && (
          <>
            <div className="h-4 border-l border-gray-700 mx-1" />
            <div className="flex items-center gap-1">
              <span className="text-xs text-gray-600 mr-1">예제:</span>
              {FIRMWARE_EXAMPLES.map((ex, i) => (
                <button key={i} onClick={() => loadExample(ex)}
                  className="px-2.5 py-1 text-xs bg-indigo-900/60 hover:bg-indigo-800 text-indigo-300 rounded border border-indigo-800 transition-colors">
                  {ex.name}
                </button>
              ))}
            </div>
          </>
        )}

        {/* 옴의 법칙 힌트 */}
        {isCircuit && (
          <span className="ml-auto text-xs text-gray-700 hidden lg:block">
            Ohm: V = IR · LED R = (Vcc − Vf) / I
          </span>
        )}
      </header>

      {/* Time controls (firmware mode only) */}
      {!isCircuit && <TimeControls />}

      {/* Main content */}
      <div className="flex flex-1 min-h-0">
        {/* Canvas */}
        <div className="flex-1 min-w-0 border-r border-gray-700 overflow-hidden">
          <SimCanvas />
        </div>

        {/* Right sidebar */}
        <div className={`flex flex-col border-l border-gray-700 min-h-0 ${isCircuit ? 'w-80' : 'w-96'}`}>
          {isCircuit ? (
            <>
              {/* Circuit mode tabs */}
              <div className="flex border-b border-gray-700 bg-gray-800 shrink-0">
                {(['analytics', 'guide'] as CircuitTab[]).map(tab => (
                  <button key={tab} onClick={() => setCircuitTab(tab)}
                    className={`flex-1 px-3 py-2 text-xs transition-colors ${
                      circuitTab === tab
                        ? 'text-white border-b-2 border-emerald-500 bg-gray-900'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}>
                    {tab === 'analytics'
                      ? `⚙ 회로 해석${noiseCount > 0 ? ` (${noiseCount}⚠)` : ''}`
                      : '📖 사용 가이드'}
                  </button>
                ))}
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                {circuitTab === 'analytics' ? <CircuitAnalytics /> : <CircuitGuide />}
              </div>
            </>
          ) : (
            /* Firmware mode */
            <>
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
              <div className="h-48 border-b border-gray-700 shrink-0 overflow-hidden">
                {rightTab === 'registers' ? <RegisterInspector /> : <NetlistPanel />}
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <FirmwareEditor />
              </div>
              <ErrorPanel />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
