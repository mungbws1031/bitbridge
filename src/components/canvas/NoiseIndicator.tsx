import React, { useState } from 'react'
import type { NoiseEvent } from '../../engine/types'

interface Props {
  noises: NoiseEvent[]
}

export function NoiseIndicators({ noises }: Props) {
  return (
    <>
      {noises.map(noise => (
        <NoiseIndicatorItem key={noise.id} noise={noise} />
      ))}
    </>
  )
}

function NoiseIndicatorItem({ noise }: { noise: NoiseEvent }) {
  const [hovered, setHovered] = useState(false)
  const { x, y } = noise.position
  const isError = noise.severity === 'error'
  const color = isError ? '#ef4444' : '#f59e0b'
  const bgColor = isError ? '#7f1d1d' : '#78350f'
  const borderColor = isError ? '#dc2626' : '#d97706'

  // 말풍선 너비 (텍스트 길이에 따라)
  const bubbleW = Math.min(Math.max(noise.message.length * 9 + 20, 80), 200)
  const bubbleH = 28

  // 말풍선 꼬리 방향: 아래에서 위로 pointing
  const tailPath = `M ${bubbleW / 2 - 8} ${bubbleH} L ${bubbleW / 2} ${bubbleH + 10} L ${bubbleW / 2 + 8} ${bubbleH} Z`

  return (
    <g
      transform={`translate(${x - bubbleW / 2 - 20}, ${y - bubbleH - 30})`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ cursor: 'help', pointerEvents: 'all' }}
    >
      {/* 😱 얼굴 */}
      <g transform={`translate(0, ${bubbleH / 2 - 10})`}>
        <circle cx={10} cy={10} r={11}
          fill={bgColor} stroke={borderColor} strokeWidth={1.5}
          className={isError ? 'animate-pulse' : ''} />
        <text x={10} y={14} textAnchor="middle" fontSize={12} style={{ userSelect: 'none' }}>
          {isError ? '😱' : '😬'}
        </text>
      </g>

      {/* 말풍선 */}
      <g transform={`translate(24, 0)`}>
        <rect x={0} y={0} width={bubbleW} height={bubbleH} rx={8}
          fill={bgColor} stroke={borderColor} strokeWidth={1.5}
          opacity={0.97} />
        {/* 꼬리 */}
        <path d={tailPath} fill={bgColor} stroke={borderColor} strokeWidth={1} />

        {/* 메시지 */}
        <text x={bubbleW / 2} y={18} textAnchor="middle"
          fill={color} fontSize={11} fontWeight="bold"
          style={{ userSelect: 'none', fontFamily: 'monospace' }}>
          {noise.message}
        </text>
      </g>

      {/* 호버 시 상세 설명 */}
      {hovered && (
        <g transform={`translate(0, ${-80})`}>
          <rect x={0} y={0} width={220} height={64} rx={8}
            fill="#0f172a" stroke={borderColor} strokeWidth={1.5} opacity={0.98} />
          <foreignObject x={8} y={6} width={204} height={52}>
            <div
              // @ts-ignore
              xmlns="http://www.w3.org/1999/xhtml"
              style={{
                fontSize: 10,
                color: '#e2e8f0',
                lineHeight: 1.4,
                fontFamily: 'sans-serif',
                wordBreak: 'keep-all',
              }}>
              {noise.detail}
            </div>
          </foreignObject>
        </g>
      )}
    </g>
  )
}
