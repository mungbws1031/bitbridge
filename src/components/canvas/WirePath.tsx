import React from 'react'

interface Props {
  from: { x: number; y: number }
  to: { x: number; y: number }
  signal: 0 | 1
  highlighted: boolean
  onDoubleClick?: () => void
}

export function WirePath({ from, to, signal, highlighted, onDoubleClick }: Props) {
  const mx = (from.x + to.x) / 2
  const d = `M ${from.x} ${from.y} C ${mx} ${from.y}, ${mx} ${to.y}, ${to.x} ${to.y}`
  const color = highlighted ? '#fbbf24' : signal === 1 ? '#4ade80' : '#4b5563'

  return (
    <>
      {/* Wider invisible hit area */}
      <path d={d} stroke="transparent" strokeWidth={10} fill="none"
        style={{ cursor: 'pointer' }} onDoubleClick={onDoubleClick} />
      <path d={d} stroke={color} strokeWidth={highlighted ? 2.5 : 1.5} fill="none"
        style={{ pointerEvents: 'none' }} />
    </>
  )
}
