import React, { useRef } from 'react'
import type { Component, Pin } from '../../engine/types'
import { PinDot } from './PinDot'

interface Props {
  component: Component
  highlightedPins: string[]
  pinSignals: Record<string, 0 | 1>
  highlighted: boolean
  pendingPinId: string | null
  onMove: (id: string, pos: { x: number; y: number }) => void
  onPinClick: (pin: Pin) => void
  onButtonPress?: (id: string, pressed: boolean) => void
  onRemove?: (id: string) => void
}

const SIZES: Record<string, { w: number; h: number }> = {
  MCU:      { w: 90, h: 120 },
  LED:      { w: 36, h: 56 },
  BUTTON:   { w: 52, h: 52 },
  RESISTOR: { w: 64, h: 24 },
  VCC:      { w: 44, h: 56 },
  GND:      { w: 44, h: 44 },
}

function getComponentColor(comp: Component): string {
  if (comp.type === 'MCU') return '#1e3a5f'
  if (comp.type === 'VCC') return '#7f1d1d'
  if (comp.type === 'GND') return '#1a2e05'
  if (comp.type === 'LED') {
    const s = comp.state as { kind: 'LED'; on: boolean }
    return s.on ? '#fef08a' : '#374151'
  }
  if (comp.type === 'BUTTON') {
    const s = comp.state as { kind: 'BUTTON'; pressed: boolean }
    return s.pressed ? '#1d4ed8' : '#374151'
  }
  return '#374151'
}

function VCCSymbol({ w, h }: { w: number; h: number }) {
  const cx = w / 2
  return (
    <>
      {/* Battery body */}
      <rect x={cx - 14} y={8} width={28} height={20} rx={3} fill="#991b1b" />
      <rect x={cx - 10} y={30} width={20} height={3} rx={1} fill="#fca5a5" />
      {/* + symbol */}
      <text x={cx} y={24} textAnchor="middle" dominantBaseline="middle" fill="white" fontSize={14} fontWeight="bold">+</text>
      {/* wire down */}
      <line x1={cx} y1={33} x2={cx} y2={h - 8} stroke="#fca5a5" strokeWidth={2} />
      <circle cx={cx} cy={h - 8} r={3} fill="#fca5a5" />
      {/* label */}
      <text x={cx} y={h - 2} textAnchor="middle" fontSize={8} fill="#fca5a5">VCC</text>
    </>
  )
}

function GNDSymbol({ w, h }: { w: number; h: number }) {
  const cx = w / 2
  return (
    <>
      {/* wire down from top */}
      <line x1={cx} y1={0} x2={cx} y2={h - 22} stroke="#86efac" strokeWidth={2} />
      <circle cx={cx} cy={0} r={3} fill="#86efac" />
      {/* three horizontal bars */}
      <line x1={cx - 12} y1={h - 22} x2={cx + 12} y2={h - 22} stroke="#86efac" strokeWidth={2.5} />
      <line x1={cx - 8}  y1={h - 16} x2={cx + 8}  y2={h - 16} stroke="#86efac" strokeWidth={2} />
      <line x1={cx - 4}  y1={h - 10} x2={cx + 4}  y2={h - 10} stroke="#86efac" strokeWidth={1.5} />
      {/* label */}
      <text x={cx} y={h - 2} textAnchor="middle" fontSize={8} fill="#86efac">GND</text>
    </>
  )
}

function LEDSymbol({ w, h, on }: { w: number; h: number; on: boolean }) {
  const cx = w / 2
  const midY = h / 2
  const color = on ? '#fbbf24' : '#6b7280'
  return (
    <>
      {/* triangle (diode body) */}
      <polygon
        points={`${cx},${midY - 10} ${cx - 10},${midY + 8} ${cx + 10},${midY + 8}`}
        fill={on ? '#fef08a' : '#374151'} stroke={color} strokeWidth={1.5}
      />
      {/* bar */}
      <line x1={cx - 10} y1={midY + 8} x2={cx + 10} y2={midY + 8} stroke={color} strokeWidth={2} />
      {/* leads */}
      <line x1={cx} y1={0}   x2={cx} y2={midY - 10} stroke={color} strokeWidth={1.5} />
      <line x1={cx} y1={midY + 8} x2={cx} y2={h}   stroke={color} strokeWidth={1.5} />
      {/* light rays when on */}
      {on && <>
        <line x1={cx + 8} y1={midY - 10} x2={cx + 16} y2={midY - 18} stroke="#fde047" strokeWidth={1.5} />
        <line x1={cx + 12} y1={midY - 2}  x2={cx + 20} y2={midY - 6}  stroke="#fde047" strokeWidth={1.5} />
      </>}
    </>
  )
}

function ButtonSymbol({ w, h, pressed }: { w: number; h: number; pressed: boolean }) {
  const cx = w / 2
  const cy = h / 2
  const color = pressed ? '#60a5fa' : '#9ca3af'
  return (
    <>
      {/* outer circle */}
      <circle cx={cx} cy={cy} r={18} fill={pressed ? '#1e3a8a' : '#374151'} stroke={color} strokeWidth={2} />
      {/* inner circle */}
      <circle cx={cx} cy={cy} r={10} fill={pressed ? '#3b82f6' : '#4b5563'} />
      {/* leads left/right */}
      <line x1={0} y1={cy} x2={cx - 18} y2={cy} stroke={color} strokeWidth={1.5} />
      <line x1={cx + 18} y1={cy} x2={w} y2={cy} stroke={color} strokeWidth={1.5} />
      {/* gap line when not pressed */}
      {!pressed && <line x1={cx - 12} y1={cy - 8} x2={cx + 12} y2={cy - 8} stroke={color} strokeWidth={1.5} strokeDasharray="2,2" />}
    </>
  )
}

function ResistorSymbol({ w, h }: { w: number; h: number }) {
  const cy = h / 2
  const zigPoints = Array.from({ length: 9 }, (_, i) => {
    const x = 16 + i * ((w - 32) / 8)
    const y = cy + (i % 2 === 0 ? -6 : 6)
    return `${x},${y}`
  }).join(' ')
  return (
    <>
      <line x1={0} y1={cy} x2={16} y2={cy} stroke="#d97706" strokeWidth={1.5} />
      <polyline points={zigPoints} fill="none" stroke="#d97706" strokeWidth={2} />
      <line x1={w - 16} y1={cy} x2={w} y2={cy} stroke="#d97706" strokeWidth={1.5} />
    </>
  )
}

export function ComponentNode({
  component, highlightedPins, pinSignals, highlighted,
  pendingPinId, onMove, onPinClick, onButtonPress, onRemove
}: Props) {
  const { x, y } = component.position
  const size = SIZES[component.type] ?? { w: 60, h: 40 }
  const dragRef = useRef<{ mx: number; my: number; cx: number; cy: number } | null>(null)
  const didDrag = useRef(false)

  function handleMouseDown(e: React.MouseEvent<SVGGElement>) {
    const el = e.target as Element
    if (el.tagName === 'circle') return
    e.preventDefault()
    e.stopPropagation()
    didDrag.current = false
    dragRef.current = { mx: e.clientX, my: e.clientY, cx: x, cy: y }

    function onMouseMove(ev: MouseEvent) {
      if (!dragRef.current) return
      const dx = ev.clientX - dragRef.current.mx
      const dy = ev.clientY - dragRef.current.my
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) didDrag.current = true
      onMove(component.id, {
        x: dragRef.current.cx + dx,
        y: dragRef.current.cy + dy,
      })
    }
    function onMouseUp() {
      dragRef.current = null
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  function handleContextMenu(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    onRemove?.(component.id)
  }

  const fill = getComponentColor(component)
  const stroke = highlighted ? '#fbbf24' : '#374151'
  const strokeW = highlighted ? 2.5 : 1

  const isLEDOn = component.type === 'LED' && (component.state as { kind: 'LED'; on: boolean }).on
  const isButtonPressed = component.type === 'BUTTON' && (component.state as { kind: 'BUTTON'; pressed: boolean }).pressed

  return (
    <g
      transform={`translate(${x},${y})`}
      onMouseDown={handleMouseDown}
      onContextMenu={handleContextMenu}
      style={{ cursor: 'move' }}
    >
      {/* LED glow effect */}
      {isLEDOn && (
        <ellipse cx={size.w / 2} cy={size.h / 2} rx={size.w * 0.9} ry={size.h * 0.9}
          fill="#fef08a" opacity={0.18} filter="url(#ledGlow)" />
      )}

      {/* Component body — custom symbol or rect for MCU */}
      {component.type === 'LED' ? (
        <LEDSymbol w={size.w} h={size.h} on={isLEDOn} />
      ) : component.type === 'BUTTON' ? (
        <ButtonSymbol w={size.w} h={size.h} pressed={isButtonPressed} />
      ) : component.type === 'RESISTOR' ? (
        <ResistorSymbol w={size.w} h={size.h} />
      ) : component.type === 'VCC' ? (
        <>
          <rect width={size.w} height={size.h} rx={6} fill={fill} stroke={highlighted ? '#fbbf24' : '#991b1b'} strokeWidth={strokeW} />
          <VCCSymbol w={size.w} h={size.h} />
        </>
      ) : component.type === 'GND' ? (
        <>
          <rect width={size.w} height={size.h} rx={6} fill={fill} stroke={highlighted ? '#fbbf24' : '#166534'} strokeWidth={strokeW} />
          <GNDSymbol w={size.w} h={size.h} />
        </>
      ) : (
        <>
          <rect width={size.w} height={size.h} rx={5} fill={fill} stroke={stroke} strokeWidth={strokeW} />
          <text x={size.w / 2} y={size.h / 2} textAnchor="middle" dominantBaseline="middle"
            fill="white" fontSize={11} style={{ pointerEvents: 'none', userSelect: 'none' }}>
            {component.label}
          </text>
        </>
      )}

      {/* Button press overlay */}
      {component.type === 'BUTTON' && onButtonPress && (
        <rect width={size.w} height={size.h} rx={5} fill="transparent"
          style={{ cursor: 'pointer' }}
          onMouseDown={(e) => { e.stopPropagation(); onButtonPress(component.id, true) }}
          onMouseUp={() => onButtonPress(component.id, false)}
          onMouseLeave={() => onButtonPress(component.id, false)} />
      )}

      {/* Pins */}
      {component.pins.map(pin => (
        <PinDot
          key={pin.id}
          pin={pin}
          relX={pin.position.x - x}
          relY={pin.position.y - y}
          highlighted={highlightedPins.includes(pin.id)}
          signal={pinSignals[pin.id] ?? 0}
          isPending={pendingPinId === pin.id}
          onPinClick={onPinClick}
        />
      ))}

      {/* Delete hint (shown on hover via opacity trick with title) */}
      <title>{component.label} — 우클릭으로 삭제</title>
    </g>
  )
}
