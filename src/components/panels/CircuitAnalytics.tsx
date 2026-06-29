import { useState } from 'react'
import { useSimStore } from '../../store/simulationStore'
import type { Component } from '../../engine/types'

function fmt(v: number, digits = 2): string {
  if (Math.abs(v) < 1e-9) return '0'
  if (Math.abs(v) >= 1000)  return (v / 1000).toFixed(digits) + 'k'
  if (Math.abs(v) < 0.001)  return (v * 1e6).toFixed(1) + 'µ'
  if (Math.abs(v) < 1)      return (v * 1000).toFixed(1) + 'm'
  return v.toFixed(digits)
}

function compLabel(comp: Component): string {
  const unit = comp.unit ?? ''
  const val = comp.value !== undefined ? ` ${fmt(comp.value)}${unit}` : ''
  return `${comp.label}${val}`
}

export function CircuitAnalytics() {
  const { components, analysisResult, selectedComponentId, selectComponent, setComponentValue } = useSimStore()
  const noises = analysisResult?.noises ?? []
  const voltages = analysisResult?.nodeVoltages ?? new Map()
  const currents = analysisResult?.componentCurrents ?? new Map()
  const powers   = analysisResult?.componentPowers   ?? new Map()

  const selectedComp = components.find(c => c.id === selectedComponentId)

  const measurableComps = components.filter(c =>
    ['LED','RESISTOR','DIODE','BUZZER','CAPACITOR','VOLTMETER','NPN'].includes(c.type)
  )

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-900 text-xs">

      {/* 노이즈 경고 */}
      {noises.length > 0 && (
        <div className="p-2 border-b border-gray-700">
          <div className="text-xs text-gray-400 mb-1.5 font-semibold uppercase tracking-wider">
            ⚠ 노이즈/오류 ({noises.length})
          </div>
          <div className="space-y-1">
            {noises.map(n => (
              <div key={n.id} className={`flex items-start gap-2 px-2 py-1.5 rounded-lg border ${
                n.severity === 'error'
                  ? 'bg-red-950/60 border-red-800 text-red-300'
                  : 'bg-yellow-950/60 border-yellow-800 text-yellow-300'
              }`}>
                <span>{n.severity === 'error' ? '😱' : '😬'}</span>
                <div>
                  <div className="font-semibold">{n.message}</div>
                  <div className="text-gray-400 leading-tight mt-0.5" style={{ fontSize: 9 }}>{n.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 부품별 전압/전류/전력 */}
      {measurableComps.length > 0 && (
        <div className="p-2 border-b border-gray-700">
          <div className="text-xs text-gray-400 mb-1.5 font-semibold uppercase tracking-wider">
            전압 / 전류 / 전력
          </div>
          <table className="w-full text-right" style={{ fontSize: 10 }}>
            <thead>
              <tr className="text-gray-600">
                <th className="text-left pb-1">부품</th>
                <th className="pb-1">V</th>
                <th className="pb-1">mA</th>
                <th className="pb-1">mW</th>
              </tr>
            </thead>
            <tbody>
              {measurableComps.map(comp => {
                const I = (currents.get(comp.id) ?? 0) * 1000
                const P = (powers.get(comp.id) ?? 0) * 1000
                const noise = noises.find(n => n.affectedIds.includes(comp.id))
                const isSelected = comp.id === selectedComponentId

                // 전압계: 전압 읽기
                let displayV = '—'
                if (comp.type === 'VOLTMETER') {
                  const st = comp.state as { kind: 'VOLTMETER'; voltage: number }
                  displayV = st.voltage.toFixed(2)
                } else if (I > 0.01) {
                  displayV = (P / 1000 / (I / 1000)).toFixed(2)
                }

                return (
                  <tr key={comp.id}
                    onClick={() => selectComponent(isSelected ? null : comp.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-indigo-900/40' : 'hover:bg-gray-800'
                    } ${noise ? (noise.severity === 'error' ? 'text-red-400' : 'text-yellow-400') : 'text-gray-300'}`}>
                    <td className="text-left py-0.5 font-mono">{compLabel(comp)}</td>
                    <td className="py-0.5 font-mono">{displayV}</td>
                    <td className="py-0.5 font-mono">{I > 0.01 ? I.toFixed(1) : '0'}</td>
                    <td className="py-0.5 font-mono">{P > 0.01 ? P.toFixed(1) : '0'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 선택된 부품 편집 */}
      {selectedComp && (
        <div className="p-2 border-b border-gray-700">
          <div className="text-xs text-gray-400 mb-2 font-semibold uppercase tracking-wider">
            편집: {selectedComp.label}
          </div>
          <ComponentEditor comp={selectedComp} onValueChange={setComponentValue} />
        </div>
      )}

      {/* 회로 요약 */}
      <div className="p-2">
        <div className="text-xs text-gray-400 mb-1.5 font-semibold uppercase tracking-wider">회로 요약</div>
        <CircuitSummary components={components} voltages={voltages} />
      </div>
    </div>
  )
}

function ComponentEditor({
  comp, onValueChange,
}: { comp: Component; onValueChange: (id: string, val: number) => void }) {
  const [inputVal, setInputVal] = useState(String(comp.value ?? ''))

  const info = COMP_INFO[comp.type]
  if (!info) return <div className="text-gray-600 text-xs">이 부품은 설정값이 없어요</div>

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label className="text-gray-400 w-20">{info.label}</label>
        <input
          type="number"
          value={inputVal}
          onChange={e => setInputVal(e.target.value)}
          onBlur={() => {
            const v = parseFloat(inputVal)
            if (!isNaN(v) && v > 0) onValueChange(comp.id, v)
          }}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              const v = parseFloat(inputVal)
              if (!isNaN(v) && v > 0) onValueChange(comp.id, v)
            }
          }}
          className="w-24 px-2 py-1 bg-gray-800 border border-gray-600 rounded text-white text-xs focus:border-indigo-500 outline-none"
        />
        <span className="text-gray-500">{comp.unit}</span>
      </div>
      {info.hint && (
        <div className="text-gray-600" style={{ fontSize: 10 }}>{info.hint}</div>
      )}
      {info.presets && (
        <div className="flex flex-wrap gap-1">
          {info.presets.map(p => (
            <button key={p.label}
              onClick={() => { setInputVal(String(p.value)); onValueChange(comp.id, p.value) }}
              className="px-2 py-0.5 bg-gray-700 hover:bg-gray-600 rounded text-gray-300 transition-colors"
              style={{ fontSize: 10 }}>
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const COMP_INFO: Record<string, {
  label: string
  hint?: string
  presets?: { label: string; value: number }[]
}> = {
  RESISTOR: {
    label: '저항값 (Ω)',
    hint: 'R = (Vcc − Vf) / I_LED 로 계산하세요',
    presets: [
      { label: '100Ω', value: 100 },
      { label: '220Ω', value: 220 },
      { label: '470Ω', value: 470 },
      { label: '1kΩ', value: 1000 },
      { label: '10kΩ', value: 10000 },
    ],
  },
  CAPACITOR: {
    label: '용량 (µF)',
    hint: '단위: µF (마이크로패럿). 100µF = 0.0001F',
    presets: [
      { label: '1µF', value: 0.000001 },
      { label: '10µF', value: 0.00001 },
      { label: '100µF', value: 0.0001 },
      { label: '1mF', value: 0.001 },
    ],
  },
  VCC: {
    label: '전압 (V)',
    hint: '전지 전압. 1.5V(AA), 3.3V, 5V, 9V, 12V',
    presets: [
      { label: '1.5V', value: 1.5 },
      { label: '3.3V', value: 3.3 },
      { label: '5V', value: 5 },
      { label: '9V', value: 9 },
      { label: '12V', value: 12 },
    ],
  },
}

function CircuitSummary({
  components, voltages,
}: { components: Component[]; voltages: Map<string, number> }) {
  const vccComps = components.filter(c => c.type === 'VCC')
  const gndComps = components.filter(c => c.type === 'GND')
  const ledCount = components.filter(c => c.type === 'LED').length
  const ledOn    = components.filter(c => c.type === 'LED' && (c.state as { kind: 'LED'; on: boolean }).on).length

  return (
    <div className="space-y-1" style={{ fontSize: 10 }}>
      {vccComps.map(c => (
        <div key={c.id} className="flex justify-between text-gray-400">
          <span>🔋 {c.label}</span>
          <span className="text-red-400 font-mono">{c.value ?? 5}V</span>
        </div>
      ))}
      {gndComps.map(c => (
        <div key={c.id} className="flex justify-between text-gray-400">
          <span>⏚ {c.label}</span>
          <span className="text-green-500 font-mono">0V</span>
        </div>
      ))}
      {ledCount > 0 && (
        <div className="flex justify-between text-gray-400">
          <span>💡 LED</span>
          <span className={ledOn > 0 ? 'text-yellow-300' : 'text-gray-600'}>
            {ledOn}/{ledCount} 켜짐
          </span>
        </div>
      )}
      {voltages.size === 0 && components.length > 0 && (
        <div className="text-gray-700 italic">연결 후 해석 결과가 표시돼요</div>
      )}
    </div>
  )
}
