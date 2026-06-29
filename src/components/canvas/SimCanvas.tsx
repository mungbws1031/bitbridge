import React, { useState, useCallback, useRef } from 'react'
import { useSimStore } from '../../store/simulationStore'
import { ComponentNode } from './ComponentNode'
import { WirePath } from './WirePath'
import type { Pin, Component } from '../../engine/types'
import { getPinNet } from '../../engine/netlist'

interface PaletteItem {
  type: Component['type']
  label: string
  emoji: string
  desc: string
}

const CIRCUIT_PALETTE: PaletteItem[] = [
  { type: 'VCC',     label: '전지(+)',   emoji: '🔋', desc: '전기를 공급해요' },
  { type: 'GND',     label: '접지(-)',   emoji: '⏚',  desc: '전기가 돌아가요' },
  { type: 'LED',     label: 'LED',      emoji: '💡', desc: '빛이 나요' },
  { type: 'BUTTON',  label: '버튼',     emoji: '🔘', desc: '누르면 연결돼요' },
  { type: 'RESISTOR',label: '저항',     emoji: '🟫', desc: '전기를 줄여줘요' },
]

const FIRMWARE_PALETTE: PaletteItem[] = [
  { type: 'MCU',     label: 'MCU',      emoji: '🖥', desc: '두뇌 칩' },
  { type: 'LED',     label: 'LED',      emoji: '💡', desc: '빛이 나요' },
  { type: 'BUTTON',  label: '버튼',     emoji: '🔘', desc: '버튼' },
  { type: 'RESISTOR',label: '저항',     emoji: '🟫', desc: '저항' },
]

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
    case 'BUTTON': return {
      id, type, label: 'BTN', position: pos,
      pins: [
        { id: `${id}_A`, componentId: id, name: 'A', role: 'in',  position: { x: pos.x,      y: pos.y + 24 } },
        { id: `${id}_B`, componentId: id, name: 'B', role: 'out', position: { x: pos.x + 48, y: pos.y + 24 } },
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
    }
    case 'VCC': return {
      id, type, label: '전지(+)', position: pos,
      pins: [
        { id: `${id}_out`, componentId: id, name: 'out', role: 'power', position: { x: pos.x + 20, y: pos.y + 48 } },
      ],
      state: { kind: 'PASSIVE' },
    }
    case 'GND': return {
      id, type, label: '접지(-)', position: pos,
      pins: [
        { id: `${id}_in`, componentId: id, name: 'in', role: 'gnd', position: { x: pos.x + 20, y: pos.y } },
      ],
      state: { kind: 'PASSIVE' },
    }
    default: return { id, type, label: type, position: pos, pins: [], state: { kind: 'PASSIVE' } }
  }
}

export function SimCanvas() {
  const {
    mode, components, connections, netlist,
    highlightedPins, highlightedComponentIds,
    addComponent, updateComponentPosition, addConnection, removeConnection, removeComponent, pressButton,
  } = useSimStore()

  const [pendingPin, setPendingPin] = useState<Pin | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const palette = mode === 'circuit' ? CIRCUIT_PALETTE : FIRMWARE_PALETTE

  const handlePaletteAdd = useCallback((type: Component['type']) => {
    const id = `${type.toLowerCase()}${compCounter++}`
    const pos = { x: 80 + Math.random() * 300, y: 80 + Math.random() * 250 }
    addComponent(makeComponent(type, id, pos))
  }, [addComponent])

  const handlePinClick = useCallback((pin: Pin) => {
    if (!pendingPin) {
      setPendingPin(pin)
      return
    }
    if (pendingPin.id !== pin.id && pendingPin.componentId !== pin.componentId) {
      addConnection({ id: `conn_${Date.now()}`, fromPinId: pendingPin.id, toPinId: pin.id })
    }
    setPendingPin(null)
  }, [pendingPin, addConnection])

  // Build pin signal map from netlist
  const pinSignals: Record<string, 0 | 1> = {}
  for (const net of netlist.values()) {
    for (const pinId of net.pinIds) {
      pinSignals[pinId] = net.signal
    }
  }

  const allPins = components.flatMap(c => c.pins)

  return (
    <div className="flex flex-col h-full">
      {/* Palette toolbar */}
      <div className="flex items-center gap-2 px-3 py-2 bg-gray-800 border-b border-gray-700 shrink-0 flex-wrap">
        <span className="text-xs text-gray-500 mr-1">부품 놓기:</span>
        {palette.map(p => (
          <button key={p.type} onClick={() => handlePaletteAdd(p.type)}
            title={p.desc}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-200 bg-gray-700 hover:bg-gray-600 rounded-lg border border-gray-600 transition-all hover:scale-105 hover:shadow-lg">
            <span className="text-base leading-none">{p.emoji}</span>
            <span>{p.label}</span>
          </button>
        ))}
        {pendingPin && (
          <span className="ml-3 text-xs text-purple-300 animate-pulse bg-purple-900/30 px-3 py-1.5 rounded-lg border border-purple-700">
            ✦ [{pendingPin.name}] 선택됨 — 연결할 핀 클릭 (빈 곳 클릭으로 취소)
          </span>
        )}
        {mode === 'circuit' && components.length === 0 && (
          <span className="ml-auto text-xs text-gray-600 italic">
            👆 위 버튼을 눌러 소자를 추가하세요
          </span>
        )}
      </div>

      {/* SVG Canvas */}
      <svg
        ref={svgRef}
        className="flex-1 w-full h-full"
        style={{ background: '#0f172a' }}
        onClick={() => setPendingPin(null)}
        onKeyDown={(e) => e.key === 'Escape' && setPendingPin(null)}
        tabIndex={0}
      >
        {/* Grid dots */}
        <defs>
          <pattern id="grid" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="10" cy="10" r="0.5" fill="#1e293b" />
          </pattern>
          {/* LED glow filter */}
          <filter id="ledGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />

        {/* Empty state hint */}
        {mode === 'circuit' && components.length === 0 && (
          <text x="50%" y="45%" textAnchor="middle" fill="#1e3a5f" fontSize={20} fontFamily="sans-serif">
            🔋 전지(+)와 ⏚ 접지(-)를 놓고 💡 LED를 연결해 보세요!
          </text>
        )}

        {/* Wires */}
        {connections.map(conn => {
          const fromPin = allPins.find(p => p.id === conn.fromPinId)
          const toPin = allPins.find(p => p.id === conn.toPinId)
          if (!fromPin || !toPin) return null
          const net = getPinNet(netlist, conn.fromPinId)
          const highlighted = highlightedPins.includes(conn.fromPinId) || highlightedPins.includes(conn.toPinId)
          return (
            <WirePath key={conn.id}
              from={fromPin.position} to={toPin.position}
              signal={net?.signal ?? 0}
              highlighted={highlighted}
              onDoubleClick={() => removeConnection(conn.id)} />
          )
        })}

        {/* Components */}
        {components.map(comp => (
          <ComponentNode key={comp.id}
            component={comp}
            highlightedPins={highlightedPins}
            pinSignals={pinSignals}
            highlighted={highlightedComponentIds.includes(comp.id)}
            pendingPinId={pendingPin?.id ?? null}
            onMove={updateComponentPosition}
            onPinClick={handlePinClick}
            onButtonPress={comp.type === 'BUTTON' ? pressButton : undefined}
            onRemove={removeComponent}
          />
        ))}
      </svg>
    </div>
  )
}
