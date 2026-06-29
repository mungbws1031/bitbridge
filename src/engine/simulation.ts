import type { Component, Connection, Netlist, SimWarning, RegisterName } from './types'
import type { VirtualMCU } from './virtualMCU'
import type { FirmwareRuntime } from './interpreter'
import { writeRegister, getPinSignal, clearHighlights } from './virtualMCU'
import { buildNetlist, getPinNet, propagateSignal } from './netlist'
import { stepFirmware } from './interpreter'
import type { PinName } from './virtualMCU'
import { PIN_NAMES } from './virtualMCU'

export interface SimulationContext {
  mcu: VirtualMCU
  components: Component[]
  connections: Connection[]
  netlist: Netlist
  firmware: FirmwareRuntime
  warnings: SimWarning[]
}

export interface TickResult extends SimulationContext {
  changedRegisters: RegisterName[]
  changedPins: string[]
  changedComponentIds: string[]
}

export function createSimulation(ctx: SimulationContext): SimulationContext {
  return ctx
}

export function tick(ctx: SimulationContext): TickResult {
  let mcu = clearHighlights(ctx.mcu)
  let components = ctx.components
  let netlist = ctx.netlist
  const changedRegisters: RegisterName[] = []
  const changedPins: string[] = []
  const changedComponentIds: string[] = []

  // 1) 펌웨어 step — register writes 캡처
  const firmware = ctx.firmware
  firmware.onRegisterWrite = (reg, value) => {
    mcu = writeRegister(mcu, reg, value)
    changedRegisters.push(reg)
  }
  firmware.onRegisterRead = (reg) => mcu.registers[reg]?.value ?? 0

  stepFirmware(firmware)

  // 2) 레지스터 변경 → 핀 신호 계산 → net 전파 → 부품 갱신
  for (const pinName of PIN_NAMES) {
    const signal = getPinSignal(mcu, pinName as PinName)
    const pinId = mcu.pinMap[pinName]
    if (!pinId) continue

    const net = getPinNet(netlist, pinId)
    if (!net) continue

    if (net.signal !== signal) {
      netlist = propagateSignal(netlist, net.id, signal)
      changedPins.push(pinId)

      // 3) 연결된 부품 state 갱신
      for (const peerId of net.pinIds) {
        if (peerId === pinId) continue
        const compId = peerId.split('_')[0]
        const comp = components.find(c => c.id === compId)
        if (!comp) continue

        if (comp.type === 'LED' && (peerId.endsWith('_anode') || peerId.includes('anode'))) {
          const updatedState = { kind: 'LED' as const, on: signal === 1, brightness: signal === 1 ? 1 : 0 }
          components = components.map(c => c.id === comp.id ? { ...c, state: updatedState } : c)
          if (!changedComponentIds.includes(comp.id)) changedComponentIds.push(comp.id)
        }
      }
    }
  }

  return {
    mcu,
    components,
    connections: ctx.connections,
    netlist,
    firmware,
    warnings: ctx.warnings,
    changedRegisters,
    changedPins,
    changedComponentIds,
  }
}
