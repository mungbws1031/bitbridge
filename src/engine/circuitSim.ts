// 기초 회로 시뮬레이터: VCC/GND → 자동 신호 전파 (펌웨어 불필요)
import type { Component, Connection, Netlist } from './types'
import { buildNetlist, propagateSignal } from './netlist'

export interface CircuitTickResult {
  components: Component[]
  netlist: Netlist
  changedPins: string[]
  changedComponentIds: string[]
}

export function circuitTick(
  components: Component[],
  connections: Connection[],
  prevNetlist: Netlist,
): CircuitTickResult {
  let netlist = buildNetlist(connections)
  const changedPins: string[] = []
  const changedComponentIds: string[] = []

  // 1) VCC 핀 → signal=1, GND 핀 → signal=0 설정
  for (const comp of components) {
    if (comp.type === 'VCC') {
      for (const pin of comp.pins) {
        const net = netlist.get(_findNetId(netlist, pin.id) ?? '')
        if (net && net.signal !== 1) {
          netlist = propagateSignal(netlist, net.id, 1)
          changedPins.push(pin.id)
        }
      }
    }
    if (comp.type === 'GND') {
      for (const pin of comp.pins) {
        const net = netlist.get(_findNetId(netlist, pin.id) ?? '')
        if (net && net.signal !== 0) {
          netlist = propagateSignal(netlist, net.id, 0)
          changedPins.push(pin.id)
        }
      }
    }
  }

  // 2) BUTTON pressed → A핀 net signal을 B핀 net으로 전파
  for (const comp of components) {
    if (comp.type === 'BUTTON') {
      const state = comp.state as { kind: 'BUTTON'; pressed: boolean }
      if (!state.pressed) continue
      const pinA = comp.pins.find(p => p.name === 'A')
      const pinB = comp.pins.find(p => p.name === 'B')
      if (!pinA || !pinB) continue

      const netA = netlist.get(_findNetId(netlist, pinA.id) ?? '')
      const netB = netlist.get(_findNetId(netlist, pinB.id) ?? '')
      if (netA && netB && netA.signal !== netB.signal) {
        // 더 높은 신호(VCC 쪽)가 우선
        const dominantSignal = netA.signal === 1 || netB.signal === 1 ? 1 : 0
        netlist = propagateSignal(netlist, netA.id, dominantSignal)
        netlist = propagateSignal(netlist, netB.id, dominantSignal)
        changedPins.push(pinA.id, pinB.id)
      }
    }
  }

  // 3) LED: anode net=1 AND cathode net=0 이면 ON
  let updatedComponents = components
  for (const comp of components) {
    if (comp.type !== 'LED') continue
    const anodePin = comp.pins.find(p => p.role === 'anode')
    const cathodePin = comp.pins.find(p => p.role === 'cathode')
    if (!anodePin || !cathodePin) continue

    const anodeNet = netlist.get(_findNetId(netlist, anodePin.id) ?? '')
    const cathodeNet = netlist.get(_findNetId(netlist, cathodePin.id) ?? '')

    const shouldBeOn = (anodeNet?.signal ?? 0) === 1 && (cathodeNet?.signal ?? 1) === 0
    const isOn = (comp.state as { kind: 'LED'; on: boolean }).on

    if (shouldBeOn !== isOn) {
      updatedComponents = updatedComponents.map(c =>
        c.id === comp.id
          ? { ...c, state: { kind: 'LED' as const, on: shouldBeOn, brightness: shouldBeOn ? 1 : 0 } }
          : c
      )
      if (!changedComponentIds.includes(comp.id)) changedComponentIds.push(comp.id)
    }
  }

  return { components: updatedComponents, netlist, changedPins, changedComponentIds }
}

function _findNetId(netlist: Netlist, pinId: string): string | undefined {
  for (const [id, net] of netlist) {
    if (net.pinIds.includes(pinId)) return id
  }
  return undefined
}
