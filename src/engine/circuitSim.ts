// 기초 회로 시뮬레이터 — MNA 기반 DC 해석
import type { Component, Connection, Netlist } from './types'
import { buildNetlist } from './netlist'
import { analyzeCircuit, isLEDOn } from './circuitAnalysis'
import type { CircuitAnalysisResult } from './types'

export interface CircuitTickResult {
  components: Component[]
  netlist: Netlist
  changedPins: string[]
  changedComponentIds: string[]
  analysis: CircuitAnalysisResult
}

export function circuitTick(
  components: Component[],
  connections: Connection[],
  _prevNetlist: Netlist,
): CircuitTickResult {
  const netlist = buildNetlist(connections)

  // MNA 해석
  const analysis = analyzeCircuit(components, connections, netlist)

  const changedComponentIds: string[] = []
  let updatedComponents = components

  // 부품 상태 갱신 (전압 기반)
  for (const comp of components) {
    if (comp.type === 'LED') {
      const on = isLEDOn(comp, analysis.nodeVoltages, netlist)
      const prev = (comp.state as { kind: 'LED'; on: boolean }).on
      if (on !== prev) {
        updatedComponents = updatedComponents.map(c =>
          c.id === comp.id
            ? { ...c, state: { kind: 'LED' as const, on, brightness: on ? 1 : 0 } }
            : c
        )
        changedComponentIds.push(comp.id)
      }
    }

    if (comp.type === 'BUZZER') {
      const on = isLEDOn(comp, analysis.nodeVoltages, netlist)
      const prev = (comp.state as { kind: 'BUZZER'; on: boolean }).on
      if (on !== prev) {
        updatedComponents = updatedComponents.map(c =>
          c.id === comp.id
            ? { ...c, state: { kind: 'BUZZER' as const, on } }
            : c
        )
        changedComponentIds.push(comp.id)
      }
    }

    if (comp.type === 'VOLTMETER') {
      const pinP = comp.pins.find(p => p.name === '+')
      const pinN = comp.pins.find(p => p.name === '-')
      if (pinP && pinN) {
        const vP = _findNetVoltage(netlist, analysis.nodeVoltages, pinP.id)
        const vN = _findNetVoltage(netlist, analysis.nodeVoltages, pinN.id)
        const voltage = vP - vN
        const prev = (comp.state as { kind: 'VOLTMETER'; voltage: number }).voltage
        if (Math.abs(voltage - prev) > 0.001) {
          updatedComponents = updatedComponents.map(c =>
            c.id === comp.id
              ? { ...c, state: { kind: 'VOLTMETER' as const, voltage } }
              : c
          )
          changedComponentIds.push(comp.id)
        }
      }
    }
  }

  // 넷 signal 갱신 (전압 2.5V 기준)
  let updatedNetlist = netlist
  for (const [netId] of netlist) {
    const v = analysis.nodeVoltages.get(netId) ?? 0
    const signal: 0 | 1 = v > 2.5 ? 1 : 0
    const net = updatedNetlist.get(netId)!
    if (net.signal !== signal || net.voltage !== v) {
      updatedNetlist = new Map(updatedNetlist)
      updatedNetlist.set(netId, { ...net, signal, voltage: v })
    }
  }

  return {
    components: updatedComponents,
    netlist: updatedNetlist,
    changedPins: [],
    changedComponentIds,
    analysis,
  }
}

function _findNetVoltage(
  netlist: Netlist,
  nodeVoltages: Map<string, number>,
  pinId: string,
): number {
  for (const [netId, net] of netlist) {
    if (net.pinIds.includes(pinId)) return nodeVoltages.get(netId) ?? 0
  }
  return 0
}
