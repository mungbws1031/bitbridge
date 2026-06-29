import React from 'react'

interface Props {
  from: { x: number; y: number }
  to: { x: number; y: number }
  signal: 0 | 1
  voltage?: number
  highlighted: boolean
  onDoubleClick?: () => void
}

export function WirePath({ from, to, signal, voltage, highlighted, onDoubleClick }: Props) {
  const mx = (from.x + to.x) / 2

  // 직각 라우팅 (좀 더 PCB스럽게)
  const d = `M ${from.x} ${from.y} C ${mx} ${from.y}, ${mx} ${to.y}, ${to.x} ${to.y}`

  // 전압 기반 색상
  let color = '#4b5563' // LOW / unknown
  if (highlighted) {
    color = '#fbbf24'
  } else if (voltage !== undefined && voltage > 0.1) {
    // 전압에 따라 색상 그라데이션: 0V=회색 → 2.5V=노랑 → 5V=녹색
    const ratio = Math.min(voltage / 5, 1)
    if (ratio > 0.5) {
      color = '#4ade80' // HIGH (5V 근방)
    } else if (ratio > 0.1) {
      color = '#fde68a' // MID
    }
  } else if (signal === 1) {
    color = '#4ade80'
  }

  const strokeW = highlighted ? 3 : 2

  return (
    <>
      {/* 넓은 히트 영역 */}
      <path d={d} stroke="transparent" strokeWidth={12} fill="none"
        style={{ cursor: 'pointer' }} onDoubleClick={onDoubleClick} />
      {/* 실제 와이어 */}
      <path d={d} stroke={color} strokeWidth={strokeW} fill="none"
        style={{ pointerEvents: 'none', transition: 'stroke 0.15s ease' }} />
      {/* 전압 표시 (중간 지점) */}
      {voltage !== undefined && voltage > 0.1 && !highlighted && (
        <text
          x={(from.x + to.x) / 2}
          y={(from.y + to.y) / 2 - 6}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize={8}
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {voltage.toFixed(1)}V
        </text>
      )}
    </>
  )
}
