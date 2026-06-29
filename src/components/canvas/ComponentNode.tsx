import React, { useRef } from 'react'
import type { Component, Pin, CircuitAnalysisResult } from '../../engine/types'
import { PinDot } from './PinDot'

interface Props {
  component: Component
  highlightedPins: string[]
  pinSignals: Record<string, 0 | 1>
  pinVoltages: Record<string, number>
  highlighted: boolean
  selected: boolean
  pendingPinId: string | null
  analysisResult: CircuitAnalysisResult | null
  onMove: (id: string, pos: { x: number; y: number }) => void
  onPinClick: (pin: Pin) => void
  onButtonPress?: (id: string, pressed: boolean) => void
  onRemove?: (id: string) => void
  onSelect?: (id: string) => void
}

const SIZES: Record<string, { w: number; h: number }> = {
  MCU:       { w: 90, h: 120 },
  LED:       { w: 36, h: 60 },
  DIODE:     { w: 36, h: 52 },
  BUTTON:    { w: 52, h: 52 },
  RESISTOR:  { w: 64, h: 24 },
  CAPACITOR: { w: 40, h: 60 },
  NPN:       { w: 44, h: 60 },
  BUZZER:    { w: 44, h: 52 },
  VOLTMETER: { w: 48, h: 44 },
  VCC:       { w: 40, h: 56 },
  GND:       { w: 40, h: 44 },
}

// ── SVG 심볼 컴포넌트 ────────────────────────────────────────────

function VCCSymbol({ w, h, voltage }: { w: number; h: number; voltage?: number }) {
  const cx = w / 2
  return (
    <>
      <rect x={cx - 13} y={6} width={26} height={20} rx={3} fill="#991b1b" />
      <text x={cx} y={20} textAnchor="middle" dominantBaseline="middle" fill="white" fontSize={13} fontWeight="bold">+</text>
      <line x1={cx} y1={26} x2={cx} y2={h - 6} stroke="#fca5a5" strokeWidth={2} />
      <circle cx={cx} cy={h - 6} r={3.5} fill="#fca5a5" />
      <text x={cx} y={h + 6} textAnchor="middle" fontSize={8} fill="#fca5a5">
        {voltage ?? 5}V
      </text>
    </>
  )
}

function GNDSymbol({ w, h }: { w: number; h: number }) {
  const cx = w / 2
  return (
    <>
      <circle cx={cx} cy={0} r={3.5} fill="#86efac" />
      <line x1={cx} y1={0} x2={cx} y2={h - 20} stroke="#86efac" strokeWidth={2} />
      <line x1={cx - 13} y1={h - 20} x2={cx + 13} y2={h - 20} stroke="#86efac" strokeWidth={2.5} />
      <line x1={cx - 9}  y1={h - 14} x2={cx + 9}  y2={h - 14} stroke="#86efac" strokeWidth={2} />
      <line x1={cx - 5}  y1={h - 8}  x2={cx + 5}  y2={h - 8}  stroke="#86efac" strokeWidth={1.5} />
    </>
  )
}

function LEDSymbol({ w, h, on }: { w: number; h: number; on: boolean }) {
  const cx = w / 2
  const midY = h / 2 + 2
  const color = on ? '#fbbf24' : '#6b7280'
  return (
    <>
      <line x1={cx} y1={0} x2={cx} y2={midY - 12} stroke={color} strokeWidth={1.5} />
      <polygon points={`${cx},${midY - 12} ${cx - 11},${midY + 6} ${cx + 11},${midY + 6}`}
        fill={on ? '#fef08a' : '#374151'} stroke={color} strokeWidth={1.5} />
      <line x1={cx - 11} y1={midY + 6} x2={cx + 11} y2={midY + 6} stroke={color} strokeWidth={2.5} />
      <line x1={cx} y1={midY + 6} x2={cx} y2={h} stroke={color} strokeWidth={1.5} />
      {on && <>
        <line x1={cx + 9}  y1={midY - 10} x2={cx + 17} y2={midY - 18} stroke="#fde047" strokeWidth={1.5} strokeLinecap="round" />
        <line x1={cx + 13} y1={midY}      x2={cx + 22} y2={midY - 5}  stroke="#fde047" strokeWidth={1.5} strokeLinecap="round" />
      </>}
    </>
  )
}

function DiodeSymbol({ w, h }: { w: number; h: number }) {
  const cx = w / 2
  const midY = h / 2
  return (
    <>
      <line x1={cx} y1={0} x2={cx} y2={midY - 10} stroke="#a78bfa" strokeWidth={1.5} />
      <polygon points={`${cx},${midY - 10} ${cx - 10},${midY + 6} ${cx + 10},${midY + 6}`}
        fill="#312e81" stroke="#a78bfa" strokeWidth={1.5} />
      <line x1={cx - 10} y1={midY + 6} x2={cx + 10} y2={midY + 6} stroke="#a78bfa" strokeWidth={2.5} />
      <line x1={cx} y1={midY + 6} x2={cx} y2={h} stroke="#a78bfa" strokeWidth={1.5} />
    </>
  )
}

function ButtonSymbol({ w, h, pressed }: { w: number; h: number; pressed: boolean }) {
  const cx = w / 2, cy = h / 2
  const color = pressed ? '#60a5fa' : '#9ca3af'
  return (
    <>
      <line x1={0} y1={cy} x2={cx - 18} y2={cy} stroke={color} strokeWidth={1.5} />
      <line x1={cx + 18} y1={cy} x2={w} y2={cy} stroke={color} strokeWidth={1.5} />
      <circle cx={cx} cy={cy} r={18} fill={pressed ? '#1e3a8a' : '#374151'} stroke={color} strokeWidth={1.5} />
      <circle cx={cx} cy={cy} r={10} fill={pressed ? '#3b82f6' : '#4b5563'} />
      {!pressed && (
        <line x1={cx - 10} y1={cy - 9} x2={cx + 10} y2={cy - 9}
          stroke={color} strokeWidth={1.5} strokeDasharray="3,2" />
      )}
    </>
  )
}

function ResistorSymbol({ w, h, value }: { w: number; h: number; value?: number }) {
  const cy = h / 2
  const pts = Array.from({ length: 9 }, (_, i) => {
    const x = 14 + i * ((w - 28) / 8)
    const y = cy + (i % 2 === 0 ? -6 : 6)
    return `${x},${y}`
  }).join(' ')
  return (
    <>
      <line x1={0} y1={cy} x2={14} y2={cy} stroke="#d97706" strokeWidth={1.5} />
      <polyline points={pts} fill="none" stroke="#d97706" strokeWidth={2} strokeLinejoin="round" />
      <line x1={w - 14} y1={cy} x2={w} y2={cy} stroke="#d97706" strokeWidth={1.5} />
      {value !== undefined && (
        <text x={w / 2} y={cy + 16} textAnchor="middle" fontSize={8} fill="#d97706">
          {fmtResistor(value)}
        </text>
      )}
    </>
  )
}

function CapacitorSymbol({ w, h, value }: { w: number; h: number; value?: number }) {
  const cx = w / 2, midY = h / 2
  return (
    <>
      <line x1={cx} y1={0} x2={cx} y2={midY - 8} stroke="#38bdf8" strokeWidth={1.5} />
      <line x1={cx - 14} y1={midY - 8} x2={cx + 14} y2={midY - 8} stroke="#38bdf8" strokeWidth={3} strokeLinecap="round" />
      <line x1={cx - 14} y1={midY + 1} x2={cx + 14} y2={midY + 1} stroke="#38bdf8" strokeWidth={3} strokeLinecap="round" />
      <line x1={cx} y1={midY + 1} x2={cx} y2={h} stroke="#38bdf8" strokeWidth={1.5} />
      {/* + marker */}
      <text x={cx - 18} y={midY - 4} fontSize={10} fill="#38bdf8">+</text>
    </>
  )
}

function NPNSymbol({ w, h }: { w: number; h: number }) {
  const bx = 0, by = h / 2
  const cx2 = w - 4
  return (
    <>
      {/* Base lead */}
      <line x1={0} y1={by} x2={18} y2={by} stroke="#a3e635" strokeWidth={1.5} />
      {/* Vertical line */}
      <line x1={18} y1={by - 16} x2={18} y2={by + 16} stroke="#a3e635" strokeWidth={2.5} />
      {/* Collector */}
      <line x1={18} y1={by - 14} x2={cx2} y2={4}  stroke="#a3e635" strokeWidth={1.5} />
      {/* Emitter with arrow */}
      <line x1={18} y1={by + 14} x2={cx2} y2={h - 4} stroke="#a3e635" strokeWidth={1.5} />
      {/* Arrow head on emitter */}
      <polygon
        points={`${cx2 - 10},${h - 8} ${cx2 - 4},${h - 16} ${cx2},${h - 4}`}
        fill="#a3e635" />
      {/* Labels */}
      <text x={cx2 + 2} y={6}    fontSize={8} fill="#a3e635">C</text>
      <text x={2}       y={by - 2} fontSize={8} fill="#a3e635">B</text>
      <text x={cx2 + 2} y={h}    fontSize={8} fill="#a3e635">E</text>
    </>
  )
}

function BuzzerSymbol({ w, h, on }: { w: number; h: number; on: boolean }) {
  const cx = w / 2, cy = h / 2
  const color = on ? '#f472b6' : '#6b7280'
  return (
    <>
      <line x1={cx} y1={0} x2={cx} y2={cy - 14} stroke={color} strokeWidth={1.5} />
      <line x1={cx} y1={cy + 14} x2={cx} y2={h} stroke={color} strokeWidth={1.5} />
      {/* speaker body */}
      <rect x={cx - 8} y={cy - 10} width={16} height={20} rx={2}
        fill={on ? '#831843' : '#374151'} stroke={color} strokeWidth={1.5} />
      {/* sound waves */}
      {on && <>
        <path d={`M ${cx + 12},${cy - 8} Q ${cx + 20},${cy} ${cx + 12},${cy + 8}`}
          fill="none" stroke="#f9a8d4" strokeWidth={1.5} />
        <path d={`M ${cx + 16},${cy - 14} Q ${cx + 28},${cy} ${cx + 16},${cy + 14}`}
          fill="none" stroke="#f9a8d4" strokeWidth={1} opacity={0.6} />
      </>}
    </>
  )
}

function VoltmeterSymbol({ w, h, voltage }: { w: number; h: number; voltage: number }) {
  const cx = w / 2, cy = h / 2
  return (
    <>
      <line x1={0} y1={cy} x2={8} y2={cy} stroke="#818cf8" strokeWidth={1.5} />
      <line x1={w - 8} y1={cy} x2={w} y2={cy} stroke="#818cf8" strokeWidth={1.5} />
      <circle cx={cx} cy={cy} r={16}
        fill="#1e1b4b" stroke="#818cf8" strokeWidth={1.5} />
      <text x={cx} y={cy + 4} textAnchor="middle" fontSize={9} fontWeight="bold" fill="#818cf8">V</text>
      {voltage !== 0 && (
        <text x={cx} y={cy + 22} textAnchor="middle" fontSize={8} fill="#c7d2fe">
          {voltage.toFixed(2)}V
        </text>
      )}
      <text x={0} y={cy - 8} fontSize={9} fill="#818cf8">+</text>
      <text x={w - 10} y={cy - 8} fontSize={9} fill="#818cf8">−</text>
    </>
  )
}

function fmtResistor(r: number): string {
  if (r >= 1e6) return `${(r / 1e6).toFixed(1)}MΩ`
  if (r >= 1000) return `${(r / 1000).toFixed(1)}kΩ`
  return `${r}Ω`
}

// ── 메인 컴포넌트 ──────────────────────────────────────────────

export function ComponentNode({
  component, highlightedPins, pinSignals, pinVoltages,
  highlighted, selected, pendingPinId,
  analysisResult, onMove, onPinClick, onButtonPress, onRemove, onSelect,
}: Props) {
  const { x, y } = component.position
  const size = SIZES[component.type] ?? { w: 60, h: 40 }
  const dragRef = useRef<{ mx: number; my: number; cx: number; cy: number } | null>(null)
  const didDrag = useRef(false)

  const isLEDOn = component.type === 'LED' && (component.state as { kind: 'LED'; on: boolean }).on
  const isBuzzerOn = component.type === 'BUZZER' && (component.state as { kind: 'BUZZER'; on: boolean }).on
  const isButtonPressed = component.type === 'BUTTON' && (component.state as { kind: 'BUTTON'; pressed: boolean }).pressed

  const noise = analysisResult?.noises.find(n => n.affectedIds.includes(component.id))
  const strokeColor =
    selected    ? '#818cf8' :
    highlighted ? '#fbbf24' :
    noise?.severity === 'error' ? '#ef4444' :
    noise?.severity === 'warn'  ? '#f59e0b' :
    '#374151'
  const strokeW = selected || highlighted || noise ? 2.5 : 1

  function handleMouseDown(e: React.MouseEvent<SVGGElement>) {
    const el = e.target as Element
    if (el.tagName === 'circle') return
    e.preventDefault(); e.stopPropagation()
    didDrag.current = false
    dragRef.current = { mx: e.clientX, my: e.clientY, cx: x, cy: y }

    function onMouseMove(ev: MouseEvent) {
      if (!dragRef.current) return
      const dx = ev.clientX - dragRef.current.mx
      const dy = ev.clientY - dragRef.current.my
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) didDrag.current = true
      onMove(component.id, { x: dragRef.current.cx + dx, y: dragRef.current.cy + dy })
    }
    function onMouseUp() {
      if (!didDrag.current) onSelect?.(component.id)
      dragRef.current = null
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  function handleContextMenu(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation()
    onRemove?.(component.id)
  }

  // 전류/전력 표시 (측정 가능 부품)
  const I_mA = (analysisResult?.componentCurrents.get(component.id) ?? 0) * 1000
  const P_mW = (analysisResult?.componentPowers.get(component.id) ?? 0) * 1000
  const showMeasure = I_mA > 0.01 && ['LED','RESISTOR','DIODE','BUZZER'].includes(component.type)

  return (
    <g transform={`translate(${x},${y})`} onMouseDown={handleMouseDown}
      onContextMenu={handleContextMenu} style={{ cursor: 'move' }}>

      {/* LED/Buzzer glow */}
      {(isLEDOn || isBuzzerOn) && (
        <ellipse cx={size.w / 2} cy={size.h / 2}
          rx={size.w * 1.1} ry={size.h * 0.9}
          fill={isBuzzerOn ? '#f9a8d4' : '#fef08a'} opacity={0.15}
          filter="url(#ledGlow)" />
      )}

      {/* 선택 표시 */}
      {selected && (
        <rect x={-5} y={-5} width={size.w + 10} height={size.h + 10} rx={8}
          fill="none" stroke="#818cf8" strokeWidth={1.5} strokeDasharray="4,3" opacity={0.8} />
      )}

      {/* 본체 */}
      {renderBody(component, size, isLEDOn, isBuzzerOn, isButtonPressed, strokeColor, strokeW)}

      {/* 버튼 오버레이 */}
      {component.type === 'BUTTON' && onButtonPress && (
        <rect width={size.w} height={size.h} rx={24} fill="transparent"
          style={{ cursor: 'pointer' }}
          onMouseDown={e => { e.stopPropagation(); onButtonPress(component.id, true) }}
          onMouseUp={() => onButtonPress(component.id, false)}
          onMouseLeave={() => onButtonPress(component.id, false)} />
      )}

      {/* 핀 */}
      {component.pins.map(pin => (
        <PinDot key={pin.id} pin={pin}
          relX={pin.position.x - x} relY={pin.position.y - y}
          highlighted={highlightedPins.includes(pin.id)}
          signal={pinSignals[pin.id] ?? 0}
          voltage={pinVoltages[pin.id]}
          isPending={pendingPinId === pin.id}
          onPinClick={onPinClick} />
      ))}

      {/* 전류/전력 표시 */}
      {showMeasure && (
        <text x={size.w / 2} y={size.h + 14} textAnchor="middle" fontSize={8}
          fill={I_mA > 30 ? '#ef4444' : '#94a3b8'}
          style={{ userSelect: 'none', pointerEvents: 'none' }}>
          {I_mA.toFixed(1)}mA · {P_mW.toFixed(0)}mW
        </text>
      )}

      <title>{component.label} — 클릭: 편집, 우클릭: 삭제</title>
    </g>
  )
}

function renderBody(
  comp: Component,
  size: { w: number; h: number },
  isLEDOn: boolean,
  isBuzzerOn: boolean,
  isButtonPressed: boolean,
  strokeColor: string,
  strokeW: number,
): React.ReactNode {
  switch (comp.type) {
    case 'LED':
      return <LEDSymbol w={size.w} h={size.h} on={isLEDOn} />
    case 'DIODE':
      return <DiodeSymbol w={size.w} h={size.h} />
    case 'BUTTON':
      return <ButtonSymbol w={size.w} h={size.h} pressed={isButtonPressed} />
    case 'RESISTOR':
      return <ResistorSymbol w={size.w} h={size.h} value={comp.value} />
    case 'CAPACITOR':
      return <CapacitorSymbol w={size.w} h={size.h} value={comp.value} />
    case 'NPN':
      return (
        <>
          <rect width={size.w} height={size.h} rx={5} fill="#1a2e05" stroke={strokeColor} strokeWidth={strokeW} />
          <NPNSymbol w={size.w} h={size.h} />
        </>
      )
    case 'BUZZER':
      return <BuzzerSymbol w={size.w} h={size.h} on={isBuzzerOn} />
    case 'VOLTMETER': {
      const st = comp.state as { kind: 'VOLTMETER'; voltage: number }
      return <VoltmeterSymbol w={size.w} h={size.h} voltage={st.voltage} />
    }
    case 'VCC':
      return (
        <>
          <rect width={size.w} height={size.h} rx={6} fill="#7f1d1d" stroke={strokeColor} strokeWidth={strokeW} />
          <VCCSymbol w={size.w} h={size.h} voltage={comp.value} />
        </>
      )
    case 'GND':
      return (
        <>
          <rect width={size.w} height={size.h} rx={6} fill="#1a2e05" stroke={strokeColor} strokeWidth={strokeW} />
          <GNDSymbol w={size.w} h={size.h} />
        </>
      )
    case 'MCU':
      return (
        <>
          <rect width={size.w} height={size.h} rx={5} fill="#1e3a5f" stroke={strokeColor} strokeWidth={strokeW} />
          <text x={size.w / 2} y={size.h / 2} textAnchor="middle" dominantBaseline="middle"
            fill="white" fontSize={11} style={{ pointerEvents: 'none', userSelect: 'none' }}>
            MCU
          </text>
        </>
      )
    default:
      return (
        <>
          <rect width={size.w} height={size.h} rx={5} fill="#374151" stroke={strokeColor} strokeWidth={strokeW} />
          <text x={size.w / 2} y={size.h / 2} textAnchor="middle" dominantBaseline="middle"
            fill="white" fontSize={10} style={{ pointerEvents: 'none', userSelect: 'none' }}>
            {comp.label}
          </text>
        </>
      )
  }
}
