import { useState, useCallback, useRef, useEffect } from 'react'
import { useSimStore } from '../../store/simulationStore'
import { ComponentNode } from './ComponentNode'
import { WirePath } from './WirePath'
import { NoiseIndicators } from './NoiseIndicator'
import type { Pin, Component } from '../../engine/types'
import { getPinNet } from '../../engine/netlist'

interface PaletteItem {
  type: Component['type']
  label: string
  emoji: string
  desc: string
  group: 'power' | 'passive' | 'active' | 'measure'
}

const CIRCUIT_PALETTE: PaletteItem[] = [
  // 전원
  { type: 'VCC',      label: '전지(+)',  emoji: '🔋', desc: '전압 공급 (기본 5V)',         group: 'power'   },
  { type: 'GND',      label: '접지(-)',  emoji: '⏚',  desc: '기준 전압 (0V)',              group: 'power'   },
  // 수동 소자
  { type: 'RESISTOR', label: '저항',     emoji: '🟫', desc: '전류 제한 (기본 1kΩ)',        group: 'passive' },
  { type: 'CAPACITOR',label: '콘덴서',   emoji: '⚡', desc: '전하 저장 (기본 100µF)',      group: 'passive' },
  // 능동/반도체
  { type: 'LED',      label: 'LED',     emoji: '💡', desc: '발광 다이오드 (Vf=2V)',       group: 'active'  },
  { type: 'DIODE',    label: '다이오드', emoji: '🔺', desc: '단방향 전류 (Vf=0.7V)',      group: 'active'  },
  { type: 'NPN',      label: 'NPN',     emoji: '📡', desc: 'NPN BJT 트랜지스터 (hFE=100)', group: 'active' },
  { type: 'BUZZER',   label: '부저',     emoji: '🔊', desc: '소리 출력 (Vf=1.8V)',        group: 'active'  },
  // 측정
  { type: 'VOLTMETER',label: '전압계',   emoji: '📏', desc: '전압 측정 (내부저항 1MΩ)',   group: 'measure' },
]

const FIRMWARE_PALETTE: PaletteItem[] = [
  { type: 'MCU',      label: 'MCU',     emoji: '🖥', desc: '마이크로컨트롤러',             group: 'active'  },
  { type: 'LED',      label: 'LED',     emoji: '💡', desc: '발광 다이오드',               group: 'active'  },
  { type: 'BUTTON',   label: '버튼',     emoji: '🔘', desc: '디지털 입력',                group: 'passive' },
  { type: 'RESISTOR', label: '저항',     emoji: '🟫', desc: '저항',                       group: 'passive' },
]

const GROUP_LABELS: Record<string, string> = {
  power: '전원', passive: '수동소자', active: '반도체', measure: '측정',
}

let compCounter = 0

function makeComponent(type: Component['type'], id: string, pos: { x: number; y: number }): Component {
  const gpioPins = ['PA0','PA1','PA2','PA3','PA4','PA5','PA6','PA7'].map((name, i) => ({
    id: `${id}_${name}`, componentId: id, name, role: 'gpio' as const,
    position: { x: pos.x + 90, y: pos.y + 8 + i * 14 },
  }))

  switch (type) {
    case 'MCU': return {
      id, type, label: 'MCU', position: pos, pins: gpioPins,
      state: { kind: 'MCU', active: false },
    }
    case 'LED': return {
      id, type, label: 'LED', position: pos,
      pins: [
        { id: `${id}_anode`,   componentId: id, name: 'anode',   role: 'anode',   position: { x: pos.x + 18, y: pos.y } },
        { id: `${id}_cathode`, componentId: id, name: 'cathode', role: 'cathode', position: { x: pos.x + 18, y: pos.y + 56 } },
      ],
      state: { kind: 'LED', on: false, brightness: 0 },
    }
    case 'DIODE': return {
      id, type, label: '다이오드', position: pos,
      pins: [
        { id: `${id}_anode`,   componentId: id, name: 'anode',   role: 'anode',   position: { x: pos.x + 18, y: pos.y } },
        { id: `${id}_cathode`, componentId: id, name: 'cathode', role: 'cathode', position: { x: pos.x + 18, y: pos.y + 48 } },
      ],
      state: { kind: 'PASSIVE' },
    }
    case 'BUTTON': return {
      id, type, label: 'BTN', position: pos,
      pins: [
        { id: `${id}_A`, componentId: id, name: 'A', role: 'in',  position: { x: pos.x,      y: pos.y + 24 } },
        { id: `${id}_B`, componentId: id, name: 'B', role: 'out', position: { x: pos.x + 52, y: pos.y + 24 } },
      ],
      state: { kind: 'BUTTON', pressed: false },
    }
    case 'RESISTOR': return {
      id, type, label: 'R', position: pos,
      pins: [
        { id: `${id}_A`, componentId: id, name: 'A', role: 'in',  position: { x: pos.x,      y: pos.y + 12 } },
        { id: `${id}_B`, componentId: id, name: 'B', role: 'out', position: { x: pos.x + 64, y: pos.y + 12 } },
      ],
      state: { kind: 'PASSIVE' },
      value: 1000,
      unit: 'Ω',
    }
    case 'CAPACITOR': return {
      id, type, label: 'C', position: pos,
      pins: [
        { id: `${id}_A`, componentId: id, name: '+', role: 'in',  position: { x: pos.x + 20, y: pos.y } },
        { id: `${id}_B`, componentId: id, name: '-', role: 'out', position: { x: pos.x + 20, y: pos.y + 56 } },
      ],
      state: { kind: 'PASSIVE' },
      value: 0.0001,
      unit: 'µF',
    }
    case 'NPN': return {
      id, type, label: 'NPN', position: pos,
      pins: [
        { id: `${id}_base`,     componentId: id, name: 'B', role: 'base',      position: { x: pos.x,      y: pos.y + 28 } },
        { id: `${id}_collector`,componentId: id, name: 'C', role: 'collector', position: { x: pos.x + 44, y: pos.y } },
        { id: `${id}_emitter`,  componentId: id, name: 'E', role: 'emitter',   position: { x: pos.x + 44, y: pos.y + 56 } },
      ],
      state: { kind: 'PASSIVE' },
    }
    case 'BUZZER': return {
      id, type, label: '부저', position: pos,
      pins: [
        { id: `${id}_p`, componentId: id, name: '+', role: 'anode',   position: { x: pos.x + 22, y: pos.y } },
        { id: `${id}_n`, componentId: id, name: '-', role: 'cathode', position: { x: pos.x + 22, y: pos.y + 48 } },
      ],
      state: { kind: 'BUZZER', on: false },
    }
    case 'VOLTMETER': return {
      id, type, label: 'V', position: pos,
      pins: [
        { id: `${id}_p`, componentId: id, name: '+', role: 'measure', position: { x: pos.x,      y: pos.y + 22 } },
        { id: `${id}_n`, componentId: id, name: '-', role: 'measure', position: { x: pos.x + 48, y: pos.y + 22 } },
      ],
      state: { kind: 'VOLTMETER', voltage: 0 },
    }
    case 'VCC': return {
      id, type, label: '전지(+)', position: pos,
      pins: [{ id: `${id}_out`, componentId: id, name: 'out', role: 'power', position: { x: pos.x + 20, y: pos.y + 52 } }],
      state: { kind: 'PASSIVE' },
      value: 5,
      unit: 'V',
    }
    case 'GND': return {
      id, type, label: '접지(-)', position: pos,
      pins: [{ id: `${id}_in`, componentId: id, name: 'in', role: 'gnd', position: { x: pos.x + 20, y: pos.y } }],
      state: { kind: 'PASSIVE' },
    }
    default: return { id, type, label: type, position: pos, pins: [], state: { kind: 'PASSIVE' } }
  }
}

export function SimCanvas() {
  const {
    mode, components, connections, netlist,
    highlightedPins, highlightedComponentIds,
    analysisResult, selectedComponentId,
    addComponent, updateComponentPosition, addConnection, removeConnection,
    removeComponent, pressButton, selectComponent,
  } = useSimStore()

  const [pendingPin, setPendingPin] = useState<Pin | null>(null)
  const [placingType, setPlacingType] = useState<Component['type'] | null>(null)
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  // ── 뷰포트 (zoom / pan) ──────────────────────────────────────────────────
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const panStart = useRef<{ mx: number; my: number; px: number; py: number } | null>(null)
  const isPanning = useRef(false)

  // 스크롤 줌 (마우스 포인터 중심)
  const handleWheel = useCallback((e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault()
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const delta = e.deltaY > 0 ? 0.85 : 1.18
    setZoom(z => {
      const next = Math.min(Math.max(z * delta, 0.2), 5)
      // 마우스 포인터 위치 고정
      setPan(p => ({
        x: mx - (mx - p.x) * (next / z),
        y: my - (my - p.y) * (next / z),
      }))
      return next
    })
  }, [])

  // 중간 버튼 또는 Space+드래그 팬
  const handleMouseDown = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const isMiddle = e.button === 1
    const isSpacePan = e.button === 0 && !placingType && !pendingPin && e.altKey
    if (isMiddle || isSpacePan) {
      e.preventDefault()
      isPanning.current = true
      panStart.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y }
    }
  }, [pan, placingType, pendingPin])

  const handleMouseMovePan = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (isPanning.current && panStart.current) {
      setPan({
        x: panStart.current.px + (e.clientX - panStart.current.mx),
        y: panStart.current.py + (e.clientY - panStart.current.my),
      })
    }
  }, [])

  const handleMouseUp = useCallback(() => {
    isPanning.current = false
    panStart.current = null
  }, [])

  const palette = mode === 'circuit' ? CIRCUIT_PALETTE : FIRMWARE_PALETTE

  // 그룹별 팔레트 렌더
  const groups = mode === 'circuit'
    ? ['power', 'passive', 'active', 'measure'] as const
    : ['active', 'passive'] as const

  // SVG 좌표 변환 (zoom/pan 반영)
  const svgPoint = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const rect = svg.getBoundingClientRect()
    const rawX = (e.clientX - rect.left - pan.x) / zoom
    const rawY = (e.clientY - rect.top  - pan.y) / zoom
    return { x: Math.round(rawX / 10) * 10, y: Math.round(rawY / 10) * 10 }
  }, [zoom, pan])

  // 팔레트 클릭 → 배치 모드 진입
  const handlePaletteSelect = useCallback((type: Component['type']) => {
    setPlacingType(prev => prev === type ? null : type)
    setPendingPin(null)
    selectComponent(null)
  }, [selectComponent])

  const handlePinClick = useCallback((pin: Pin) => {
    if (placingType) return  // 배치 모드 중엔 핀 클릭 무시
    if (!pendingPin) {
      setPendingPin(pin)
      return
    }
    if (pendingPin.id !== pin.id && pendingPin.componentId !== pin.componentId) {
      addConnection({ id: `conn_${Date.now()}`, fromPinId: pendingPin.id, toPinId: pin.id })
    }
    setPendingPin(null)
  }, [pendingPin, addConnection, placingType])

  const handleCanvasClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (placingType) {
      const pos = svgPoint(e)
      const id = `${placingType.toLowerCase()}${compCounter++}`
      addComponent(makeComponent(placingType, id, { x: pos.x - 22, y: pos.y - 28 }))
      // Shift 누른 채 클릭하면 배치 모드 유지, 아니면 종료
      if (!e.shiftKey) setPlacingType(null)
      return
    }
    setPendingPin(null)
    selectComponent(null)
  }, [placingType, svgPoint, addComponent, selectComponent])

  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    handleMouseMovePan(e)
    if (placingType) setGhostPos(svgPoint(e))
    else if (!isPanning.current) setGhostPos(null)
  }, [placingType, svgPoint, handleMouseMovePan])

  // Escape로 배치 모드 취소
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setPlacingType(null); setPendingPin(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // 핀 신호 맵
  const pinSignals: Record<string, 0 | 1> = {}
  const pinVoltages: Record<string, number> = {}
  for (const net of netlist.values()) {
    for (const pinId of net.pinIds) {
      pinSignals[pinId] = net.signal
      pinVoltages[pinId] = net.voltage ?? (net.signal === 1 ? 5 : 0)
    }
  }

  const allPins = components.flatMap(c => c.pins)
  const noises = analysisResult?.noises ?? []

  return (
    <div className="flex flex-col h-full">
      {/* Palette toolbar */}
      <div className="flex items-center gap-3 px-3 py-1.5 bg-gray-800 border-b border-gray-700 shrink-0 flex-wrap">
        {groups.map(grp => {
          const items = palette.filter(p => p.group === grp)
          if (items.length === 0) return null
          return (
            <div key={grp} className="flex items-center gap-1">
              <span className="text-gray-600 text-xs mr-1">{GROUP_LABELS[grp]}:</span>
              {items.map(p => (
                <button key={p.type}
                  onClick={() => handlePaletteSelect(p.type)}
                  title={p.desc}
                  className={`flex items-center gap-1 px-2 py-1 text-xs rounded-lg border transition-all hover:scale-105 ${
                    placingType === p.type
                      ? 'bg-indigo-600 border-indigo-400 text-white ring-2 ring-indigo-400'
                      : 'text-gray-200 bg-gray-700 hover:bg-gray-600 border-gray-600'
                  }`}>
                  <span>{p.emoji}</span>
                  <span className="hidden sm:inline">{p.label}</span>
                </button>
              ))}
            </div>
          )
        })}
        <div className="ml-auto flex items-center gap-1.5">
          {placingType && (
            <span className="text-xs text-indigo-300 animate-pulse bg-indigo-900/40 px-2 py-1 rounded-lg border border-indigo-700">
              📍 클릭 배치 · Shift: 연속 · ESC: 취소
            </span>
          )}
          {pendingPin && !placingType && (
            <span className="text-xs text-purple-300 animate-pulse bg-purple-900/30 px-2 py-1 rounded-lg border border-purple-700">
              ✦ [{pendingPin.name}] — 연결할 핀 클릭
            </span>
          )}
          {/* 줌 컨트롤 */}
          <div className="flex items-center gap-0.5 ml-2 bg-gray-700/60 rounded-lg border border-gray-600 px-1 py-0.5">
            <button onClick={() => { setZoom(z => Math.min(z * 1.25, 5)) }}
              title="확대" className="w-6 h-6 text-gray-300 hover:text-white hover:bg-gray-600 rounded text-sm font-bold transition-colors">+</button>
            <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}
              title="원래 크기로"
              className="px-1.5 h-6 text-gray-400 hover:text-white hover:bg-gray-600 rounded text-xs transition-colors font-mono">
              {Math.round(zoom * 100)}%
            </button>
            <button onClick={() => { setZoom(z => Math.max(z * 0.8, 0.2)) }}
              title="축소" className="w-6 h-6 text-gray-300 hover:text-white hover:bg-gray-600 rounded text-sm font-bold transition-colors">−</button>
          </div>
        </div>
      </div>

      {/* SVG Canvas */}
      <svg
        ref={svgRef}
        className="flex-1 w-full h-full"
        style={{ background: '#0f172a', cursor: isPanning.current ? 'grabbing' : placingType ? 'crosshair' : 'default' }}
        onClick={handleCanvasClick}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        tabIndex={0}
      >
        <defs>
          <pattern id="grid" x="0" y="0" width={20 * zoom} height={20 * zoom} patternUnits="userSpaceOnUse"
            patternTransform={`translate(${pan.x % (20 * zoom)},${pan.y % (20 * zoom)})`}>
            <circle cx={10 * zoom} cy={10 * zoom} r={Math.max(0.4, 0.5 * zoom)} fill="#1e293b" />
          </pattern>
          <filter id="ledGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="warnGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />

        {/* 빈 상태 힌트 (transform 밖 — 항상 화면 중앙) */}
        {mode === 'circuit' && components.length === 0 && !placingType && (
          <>
            <text x="50%" y="42%" textAnchor="middle" fill="#1e3a5f" fontSize={18} fontFamily="sans-serif">
              위 팔레트에서 소자를 선택한 후
            </text>
            <text x="50%" y="50%" textAnchor="middle" fill="#1e3a5f" fontSize={18} fontFamily="sans-serif">
              여기를 클릭해서 올려놓으세요!
            </text>
            <text x="50%" y="58%" textAnchor="middle" fill="#172554" fontSize={13} fontFamily="sans-serif">
              🔋 전지 → 💡 LED → ⏚ 접지 순서로 연결하면 불이 켜져요
            </text>
          </>
        )}

        {/* zoom/pan transform 그룹 */}
        <g transform={`translate(${pan.x},${pan.y}) scale(${zoom})`}>

          {/* 와이어 */}
          {connections.map(conn => {
            const fromPin = allPins.find(p => p.id === conn.fromPinId)
            const toPin   = allPins.find(p => p.id === conn.toPinId)
            if (!fromPin || !toPin) return null
            const net = getPinNet(netlist, conn.fromPinId)
            const voltage = net?.voltage ?? 0
            const highlighted = highlightedPins.includes(conn.fromPinId) || highlightedPins.includes(conn.toPinId)
            return (
              <WirePath key={conn.id}
                from={fromPin.position} to={toPin.position}
                signal={net?.signal ?? 0}
                voltage={voltage}
                highlighted={highlighted}
                onDoubleClick={() => removeConnection(conn.id)} />
            )
          })}

          {/* 부품 */}
          {components.map(comp => (
            <ComponentNode key={comp.id}
              component={comp}
              highlightedPins={highlightedPins}
              pinSignals={pinSignals}
              pinVoltages={pinVoltages}
              highlighted={highlightedComponentIds.includes(comp.id)}
              selected={comp.id === selectedComponentId}
              pendingPinId={pendingPin?.id ?? null}
              analysisResult={analysisResult}
              onMove={updateComponentPosition}
              onPinClick={handlePinClick}
              onButtonPress={comp.type === 'BUTTON' ? pressButton : undefined}
              onRemove={removeComponent}
              onSelect={selectComponent}
            />
          ))}

          {/* 배치 고스트 */}
          {placingType && ghostPos && (() => {
            const item = palette.find(p => p.type === placingType)
            return (
              <g style={{ pointerEvents: 'none', opacity: 0.55 }}>
                <rect
                  x={ghostPos.x - 28} y={ghostPos.y - 32}
                  width={60} height={60} rx={8}
                  fill="#312e81" stroke="#818cf8" strokeWidth={1.5} strokeDasharray="5,3"
                />
                <text x={ghostPos.x} y={ghostPos.y - 6} textAnchor="middle" fontSize={22} dominantBaseline="middle">
                  {item?.emoji ?? '?'}
                </text>
                <text x={ghostPos.x} y={ghostPos.y + 18} textAnchor="middle" fontSize={9} fill="#a5b4fc">
                  {item?.label}
                </text>
              </g>
            )
          })()}

          {/* 노이즈 인디케이터 */}
          {mode === 'circuit' && <NoiseIndicators noises={noises} />}

        </g>{/* end transform group */}
      </svg>
    </div>
  )
}
