import React from 'react'
import type { Pin } from '../../engine/types'

interface Props {
  pin: Pin
  relX: number
  relY: number
  highlighted: boolean
  signal: 0 | 1
  voltage?: number
  isPending: boolean
  onPinClick: (pin: Pin) => void
}

export function PinDot({ pin, relX, relY, highlighted, signal, voltage, isPending, onPinClick }: Props) {
  const color = isPending
    ? '#a78bfa'
    : highlighted
    ? '#fbbf24'
    : signal === 1
    ? '#4ade80'
    : '#6b7280'

  const voltageLabel = voltage !== undefined && voltage > 0.05
    ? `${voltage.toFixed(2)}V`
    : signal === 1 ? 'HIGH' : 'LOW'

  return (
    <g onClick={(e) => { e.stopPropagation(); onPinClick(pin) }} style={{ cursor: 'crosshair' }}>
      {/* 히트 영역 */}
      <circle cx={relX} cy={relY} r={8} fill="transparent" />
      {/* 핀 점 */}
      <circle cx={relX} cy={relY} r={4.5} fill={color} stroke="#111827" strokeWidth={1} />
      {isPending && (
        <circle cx={relX} cy={relY} r={7} fill="none" stroke="#a78bfa" strokeWidth={1.5}
          strokeDasharray="3,2" className="animate-spin" style={{ transformOrigin: `${relX}px ${relY}px` }} />
      )}
      <title>{pin.name}: {voltageLabel}</title>
    </g>
  )
}
