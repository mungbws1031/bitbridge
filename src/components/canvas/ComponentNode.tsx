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
}

const SIZES: Record<string, { w: number; h: number }> = {
  MCU: { w: 90, h: 124 },
  LED: { w: 36, h: 56 },
  BUTTON: { w: 48, h: 48 },
  RESISTOR: { w: 64, h: 24 },
  VCC: { w: 24, h: 32 },
  GND: { w: 24, h: 32 },
}

function getComponentFill(comp: Component): string {
  if (comp.type === 'MCU') return '#1e3a5f'
  if (comp.type === 'LED') {
    const s = comp.state as { kind: 'LED'; on: boolean }
    return s.on ? '#fef08a' : '#374151'
  }
  if (comp.type === 'BUTTON') {
    const s = comp.state as { kind: 'BUTTON'; pressed: boolean }
    return s.pressed ? '#2563eb' : '#4b5563'
  }
  return '#374151'
}

export function ComponentNode({ component, highlightedPins, pinSignals, highlighted, pendingPinId, onMove, onPinClick, onButtonPress }: Props) {
  const { x, y } = component.position
  const size = SIZES[component.type] ?? { w: 60, h: 40 }
  const dragRef = useRef<{ mx: number; my: number; cx: number; cy: number } | null>(null)

  function handleMouseDown(e: React.MouseEvent<SVGGElement>) {
    const el = e.target as Element
    if (el.tagName === 'circle') return
    e.preventDefault()
    e.stopPropagation()
    dragRef.current = { mx: e.clientX, my: e.clientY, cx: x, cy: y }

    function onMouseMove(ev: MouseEvent) {
      if (!dragRef.current) return
      onMove(component.id, {
        x: dragRef.current.cx + ev.clientX - dragRef.current.mx,
        y: dragRef.current.cy + ev.clientY - dragRef.current.my,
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

  const fill = getComponentFill(component)
  const stroke = highlighted ? '#fbbf24' : '#374151'
  const isLEDOn = component.type === 'LED' && (component.state as { kind: 'LED'; on: boolean }).on

  return (
    <g transform={`translate(${x},${y})`} onMouseDown={handleMouseDown} style={{ cursor: 'move' }}>
      {/* LED glow */}
      {isLEDOn && (
        <rect x={-10} y={-10} width={size.w + 20} height={size.h + 20} rx={14}
          fill="#fef08a" opacity={0.12} />
      )}
      <rect width={size.w} height={size.h} rx={5} fill={fill} stroke={stroke} strokeWidth={highlighted ? 2 : 1} />
      <text x={size.w / 2} y={size.h / 2} textAnchor="middle" dominantBaseline="middle"
        fill={isLEDOn ? '#1f2937' : 'white'} fontSize={11}
        style={{ pointerEvents: 'none', userSelect: 'none' }}>
        {component.label}
      </text>

      {/* Button press overlay */}
      {component.type === 'BUTTON' && onButtonPress && (
        <rect width={size.w} height={size.h} rx={5} fill="transparent" style={{ cursor: 'pointer' }}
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
    </g>
  )
}
