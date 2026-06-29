import React, { useState, useCallback, useRef } from 'react'
import { useSimStore } from '../../store/simulationStore'
import { ComponentNode } from './ComponentNode'
import { WirePath } from './WirePath'
import type { Pin, Component } from '../../engine/types'
import { getPinNet } from '../../engine/netlist'

const PALETTE_ITEMS: Array<{ type: Component['type']; label: string; color: string }> = [
  { type: 'MCU', label: '+ MCU', color: '#1e3a5f' },
  { type: 'LED', label: '+ LED', color: '#374151' },
  { type: 'BUTTON', label: '+ Button', color: '#4b5563' },
  { type: 'RESISTOR', label: '+ R', color: '#374151' },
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
        { id: `${id}_anode`, componentId: id, name: 'anode', role: 'anode', position: { x: pos.x + 18, y: pos.y } },
        { id: `${id}_cathode`, componentId: id, name: 'cathode', role: 'cathode', position: { x: pos.x + 18, y: pos.y + 56 } },
      ],
      state: { kind: 'LED', on: false, brightness: 0 },
    }
    case 'BUTTON': return {
      id, type, label: 'BTN', position: pos,
      pins: [
        { id: `${id}_A`, componentId: id, name: 'A', role: 'in', position: { x: pos.x, y: pos.y + 24 } },
        { id: `${id}_B`, componentId: id, name: 'B', role: 'out', position: { x: pos.x + 48, y: pos.y + 24 } },
      ],
      state: { kind: 'BUTTON', pressed: false },
    }
    case 'RESISTOR': return {
      id, type, label: 'R', position: pos,
      pins: [
        { id: `${id}_A`, componentId: id, name: 'A', role: 'in', position: { x: pos.x, y: pos.y + 12 } },
        { id: `${id}_B`, componentId: id, name: 'B', role: 'out', position: { x: pos.x + 64, y: pos.y + 12 } },
      ],
      state: { kind: 'PASSIVE' },
    }
    default: return { id, type, label: type, position: pos, pins: [], state: { kind: 'PASSIVE' } }
  }
}

export function SimCanvas() {
  const {
    components, connections, netlist,
    highlightedPins, highlightedComponentIds,
    addComponent, updateComponentPosition, addConnection, removeConnection, pressButton,
  } = useSimStore()

  const [pendingPin, setPendingPin] = useState<Pin | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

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
    if (pendingPin.id !== pin.id) {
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

  // All pins flat
  const allPins = components.flatMap(c => c.pins)

  return (
    <div className="flex flex-col h-full">
      {/* Palette toolbar */}
      <div className="flex items-center gap-2 px-3 py-2 bg-gray-800 border-b border-gray-700 shrink-0">
        <span className="text-xs text-gray-500 mr-1">부품:</span>
        {PALETTE_ITEMS.map(p => (
          <button key={p.type} onClick={() => handlePaletteAdd(p.type)}
            className="px-2.5 py-1 text-xs text-gray-200 bg-gray-700 hover:bg-gray-600 rounded border border-gray-600 transition-colors">
            {p.label}
          </button>
        ))}
        {pendingPin && (
          <span className="ml-3 text-xs text-purple-300 animate-pulse">
            ✦ [{pendingPin.name}] 선택 — 연결할 핀 클릭 (캔버스 클릭으로 취소)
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
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />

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
          />
        ))}
      </svg>
    </div>
  )
}
