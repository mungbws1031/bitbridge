import { describe, it, expect } from 'vitest'
import { buildNetlist, getPinNet, propagateSignal } from '../../src/engine/netlist'
import type { Connection } from '../../src/engine/types'

describe('buildNetlist', () => {
  it('연결이 없으면 빈 넷리스트를 반환한다', () => {
    const nl = buildNetlist([])
    expect(nl.size).toBe(0)
  })

  it('핀 A-B 연결 → 하나의 net에 두 핀이 있다', () => {
    const conns: Connection[] = [{ id: 'c1', fromPinId: 'mcu0_PA0', toPinId: 'led0_anode' }]
    const nl = buildNetlist(conns)
    expect(nl.size).toBe(1)
    const net = [...nl.values()][0]
    expect(net.pinIds).toContain('mcu0_PA0')
    expect(net.pinIds).toContain('led0_anode')
  })

  it('A-B, B-C 연결 → 하나의 net에 세 핀이 있다', () => {
    const conns: Connection[] = [
      { id: 'c1', fromPinId: 'pinA', toPinId: 'pinB' },
      { id: 'c2', fromPinId: 'pinB', toPinId: 'pinC' },
    ]
    const nl = buildNetlist(conns)
    expect(nl.size).toBe(1)
    const net = [...nl.values()][0]
    expect(net.pinIds).toHaveLength(3)
  })

  it('A-B, C-D 두 쌍 연결 → 두 개의 net이 생긴다', () => {
    const conns: Connection[] = [
      { id: 'c1', fromPinId: 'pinA', toPinId: 'pinB' },
      { id: 'c2', fromPinId: 'pinC', toPinId: 'pinD' },
    ]
    const nl = buildNetlist(conns)
    expect(nl.size).toBe(2)
  })

  it('getPinNet: 특정 핀의 net을 반환한다', () => {
    const conns: Connection[] = [{ id: 'c1', fromPinId: 'mcu0_PA0', toPinId: 'led0_anode' }]
    const nl = buildNetlist(conns)
    const net = getPinNet(nl, 'mcu0_PA0')
    expect(net).toBeDefined()
    expect(net!.pinIds).toContain('led0_anode')
  })

  it('propagateSignal: net 신호를 업데이트한다', () => {
    const conns: Connection[] = [{ id: 'c1', fromPinId: 'mcu0_PA0', toPinId: 'led0_anode' }]
    const nl = buildNetlist(conns)
    const net = getPinNet(nl, 'mcu0_PA0')!
    const updated = propagateSignal(nl, net.id, 1)
    expect(updated.get(net.id)!.signal).toBe(1)
  })

  it('propagateSignal은 immutable - 원본 넷리스트를 변경하지 않는다', () => {
    const conns: Connection[] = [{ id: 'c1', fromPinId: 'pinA', toPinId: 'pinB' }]
    const nl = buildNetlist(conns)
    const net = [...nl.values()][0]
    propagateSignal(nl, net.id, 1)
    expect(nl.get(net.id)!.signal).toBe(0)
  })
})
