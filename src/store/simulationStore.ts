// src/store/simulationStore.ts
import { create } from 'zustand'
import type { Component, Connection, Netlist, SimWarning, SimSpeed, SimStatus, RegisterName } from '../engine/types'
import type { VirtualMCU } from '../engine/virtualMCU'
import type { FirmwareRuntime } from '../engine/interpreter'
import { createVirtualMCU, setInputPin } from '../engine/virtualMCU'
import { buildNetlist } from '../engine/netlist'
import { compileFirmware } from '../engine/interpreter'
import { createSimulation, tick } from '../engine/simulation'
import type { PinName } from '../engine/virtualMCU'

const TICK_INTERVALS: Record<SimSpeed, number> = {
  step: 0,
  slow: 200,
  normal: 16,
}

interface SimStore {
  components: Component[]
  connections: Connection[]
  netlist: Netlist
  mcu: VirtualMCU
  firmware: FirmwareRuntime
  firmwareSource: string
  speed: SimSpeed
  status: SimStatus
  tickCount: number
  warnings: SimWarning[]
  highlightedRegisters: RegisterName[]
  highlightedPins: string[]
  highlightedComponentIds: string[]

  addComponent: (comp: Component) => void
  updateComponentPosition: (id: string, pos: { x: number; y: number }) => void
  addConnection: (conn: Connection) => void
  removeConnection: (id: string) => void
  setFirmwareSource: (source: string) => void

  run: () => void
  pause: () => void
  reset: () => void
  step: () => void
  setSpeed: (speed: SimSpeed) => void
  pressButton: (componentId: string, pressed: boolean) => void

  _intervalId: ReturnType<typeof setInterval> | null
  _doTick: () => void
}

export const useSimStore = create<SimStore>((set, get) => ({
  components: [],
  connections: [],
  netlist: new Map(),
  mcu: createVirtualMCU('mcu0'),
  firmware: compileFirmware(''),
  firmwareSource: '',
  speed: 'normal',
  status: 'idle',
  tickCount: 0,
  warnings: [],
  highlightedRegisters: [],
  highlightedPins: [],
  highlightedComponentIds: [],
  _intervalId: null,

  addComponent: (comp) => set(s => ({ components: [...s.components, comp] })),

  updateComponentPosition: (id, pos) =>
    set(s => ({
      components: s.components.map(c => c.id === id ? { ...c, position: pos } : c),
    })),

  addConnection: (conn) => set(s => {
    const connections = [...s.connections, conn]
    return { connections, netlist: buildNetlist(connections) }
  }),

  removeConnection: (id) => set(s => {
    const connections = s.connections.filter(c => c.id !== id)
    return { connections, netlist: buildNetlist(connections) }
  }),

  setFirmwareSource: (source) => set({ firmwareSource: source }),

  run: () => {
    const s = get()
    if (s.status === 'running') return
    if (s._intervalId) clearInterval(s._intervalId)

    const firmware = compileFirmware(s.firmwareSource)
    const mcu = createVirtualMCU('mcu0')
    const netlist = buildNetlist(s.connections)
    const ctx = createSimulation({ mcu, components: s.components, connections: s.connections, netlist, firmware, warnings: [] })

    set({ status: 'running', mcu: ctx.mcu, firmware: ctx.firmware, netlist: ctx.netlist, tickCount: 0 })

    if (s.speed !== 'step') {
      const intervalId = setInterval(() => get()._doTick(), TICK_INTERVALS[s.speed])
      set({ _intervalId: intervalId })
    }
  },

  pause: () => {
    const { _intervalId } = get()
    if (_intervalId) clearInterval(_intervalId)
    set({ status: 'paused', _intervalId: null })
  },

  reset: () => {
    const { _intervalId } = get()
    if (_intervalId) clearInterval(_intervalId)
    set(s => ({
      mcu: createVirtualMCU('mcu0'),
      firmware: compileFirmware(''),
      status: 'idle',
      tickCount: 0,
      warnings: [],
      highlightedRegisters: [],
      highlightedPins: [],
      highlightedComponentIds: [],
      _intervalId: null,
      components: s.components.map(c =>
        c.type === 'LED' ? { ...c, state: { kind: 'LED' as const, on: false, brightness: 0 } } :
        c.type === 'BUTTON' ? { ...c, state: { kind: 'BUTTON' as const, pressed: false } } : c
      ),
    }))
  },

  step: () => {
    const s = get()
    if (s.status === 'idle') {
      const firmware = compileFirmware(s.firmwareSource)
      const mcu = createVirtualMCU('mcu0')
      const netlist = buildNetlist(s.connections)
      createSimulation({ mcu, components: s.components, connections: s.connections, netlist, firmware, warnings: [] })
      set({ status: 'paused', mcu, firmware, netlist })
    }
    get()._doTick()
  },

  setSpeed: (speed) => {
    const s = get()
    if (s._intervalId) clearInterval(s._intervalId)
    set({ speed, _intervalId: null })
    if (s.status === 'running' && speed !== 'step') {
      const intervalId = setInterval(() => get()._doTick(), TICK_INTERVALS[speed])
      set({ _intervalId: intervalId })
    }
  },

  pressButton: (componentId, pressed) => set(s => {
    const comp = s.components.find(c => c.id === componentId)
    if (!comp || comp.type !== 'BUTTON') return s

    const buttonPin = comp.pins[0]
    if (!buttonPin) return s

    const net = Array.from(s.netlist.values()).find(n => n.pinIds.includes(buttonPin.id))
    const mcuPinId = net?.pinIds.find(p => p.startsWith('mcu0_PA'))

    let mcu = s.mcu
    if (mcuPinId) {
      const pinName = mcuPinId.replace('mcu0_', '') as PinName
      mcu = setInputPin(s.mcu, pinName, pressed ? 1 : 0)
    }

    const components = s.components.map(c =>
      c.id === componentId ? { ...c, state: { kind: 'BUTTON' as const, pressed } } : c
    )
    return { mcu, components }
  }),

  _doTick: () => {
    const s = get()
    if (s.status !== 'running' && s.status !== 'paused') return
    if (s.firmware.done) {
      const { _intervalId } = get()
      if (_intervalId) clearInterval(_intervalId)
      set({ status: 'idle', _intervalId: null })
      return
    }

    const result = tick({
      mcu: s.mcu,
      components: s.components,
      connections: s.connections,
      netlist: s.netlist,
      firmware: s.firmware,
      warnings: s.warnings,
    })

    set({
      mcu: result.mcu,
      components: result.components,
      netlist: result.netlist,
      warnings: result.warnings,
      tickCount: s.tickCount + 1,
      highlightedRegisters: result.changedRegisters,
      highlightedPins: result.changedPins,
      highlightedComponentIds: result.changedComponentIds,
    })
  },
}))
