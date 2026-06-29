import React from 'react'
import type { Pin } from '../../engine/types'

interface Props {
  pin: Pin
  relX: number
  relY: number
  highlighted: boolean
  signal: 0 | 1
  isPending: boolean
  onPinClick: (pin: Pin) => void
}

export function PinDot({ pin, relX, relY, highlighted, signal, isPending, onPinClick }: Props) {
  const color = isPending
    ? '#a78bfa'
    : highlighted
    ? '#fbbf24'
    : signal === 1
    ? '#4ade80'
    : '#6b7280'

  return (
    <g onClick={(e) => { e.stopPropagation(); onPinClick(pin) }} style={{ cursor: 'crosshair' }}>
      <circle cx={relX} cy={relY} r={7} fill="transparent" />
      <circle cx={relX} cy={relY} r={4} fill={color} stroke="#111827" strokeWidth={1} />
      <title>{pin.name} ({signal === 1 ? 'HIGH' : 'LOW'})</title>
    </g>
  )
}
