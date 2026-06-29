import { describe, it, expect } from 'vitest'
import { tick, createSimulation } from '../../src/engine/simulation'
import { createVirtualMCU } from '../../src/engine/virtualMCU'
import { buildNetlist } from '../../src/engine/netlist'
import { compileFirmware } from '../../src/engine/interpreter'
import type { Component, Connection } from '../../src/engine/types'

function makeLED(id = 'led0'): Component {
  return {
    id,
    type: 'LED',
    label: 'LED',
    position: { x: 200, y: 100 },
    pins: [
      { id: `${id}_anode`, componentId: id, name: 'anode', role: 'anode', position: { x: 200, y: 100 } },
      { id: `${id}_cathode`, componentId: id, name: 'cathode', role: 'cathode', position: { x: 200, y: 130 } },
    ],
    state: { kind: 'LED', on: false, brightness: 0 },
  }
}

function runTicks(ctx: ReturnType<typeof createSimulation>, n: number) {
  let result = ctx
  for (let i = 0; i < n; i++) {
    result = tick(result)
  }
  return result
}

describe('simulation tick', () => {
  it('DDR_A=0xFF, ODR_A=0x01 실행 후 PA0에 연결된 LED가 켜진다', () => {
    const mcu = createVirtualMCU('mcu0')
    const led = makeLED()
    const connections: Connection[] = [
      { id: 'c1', fromPinId: 'mcu0_PA0', toPinId: 'led0_anode' },
    ]
    const netlist = buildNetlist(connections)
    const firmware = compileFirmware('DDR_A = 0xFF;\nODR_A = 0x01;')
    firmware.onRegisterWrite = () => {}
    firmware.onRegisterRead = () => 0

    const ctx = createSimulation({ mcu, components: [led], connections, netlist, firmware, warnings: [] })
    const result = runTicks(ctx, 3)

    const updatedLED = result.components.find(c => c.id === 'led0')!
    expect((updatedLED.state as { kind: 'LED'; on: boolean }).on).toBe(true)
  })

  it('ODR_A=0x00이면 LED가 꺼진다', () => {
    const mcu = createVirtualMCU('mcu0')
    const led = makeLED()
    const connections: Connection[] = [
      { id: 'c1', fromPinId: 'mcu0_PA0', toPinId: 'led0_anode' },
    ]
    const netlist = buildNetlist(connections)
    const firmware = compileFirmware('DDR_A = 0xFF;\nODR_A = 0x00;')
    firmware.onRegisterWrite = () => {}
    firmware.onRegisterRead = () => 0

    const ctx = createSimulation({ mcu, components: [led], connections, netlist, firmware, warnings: [] })
    const result = runTicks(ctx, 3)

    const updatedLED = result.components.find(c => c.id === 'led0')!
    expect((updatedLED.state as { kind: 'LED'; on: boolean }).on).toBe(false)
  })

  it('changedRegisters에 write된 레지스터가 포함된다', () => {
    const mcu = createVirtualMCU('mcu0')
    const firmware = compileFirmware('DDR_A = 0xFF;')
    firmware.onRegisterWrite = () => {}
    firmware.onRegisterRead = () => 0

    const ctx = createSimulation({ mcu, components: [], connections: [], netlist: new Map(), firmware, warnings: [] })
    const result = tick(ctx)
    expect(result.changedRegisters).toContain('DDR_A')
  })
})
