import type { Connection, Net, Netlist } from './types'

export function buildNetlist(connections: Connection[]): Netlist {
  const parent = new Map<string, string>()

  function find(x: string): string {
    if (!parent.has(x)) parent.set(x, x)
    const p = parent.get(x)!
    if (p === x) return x
    const root = find(p)
    parent.set(x, root)
    return root
  }

  function union(a: string, b: string) {
    parent.set(find(a), find(b))
  }

  for (const conn of connections) {
    union(conn.fromPinId, conn.toPinId)
  }

  const groups = new Map<string, string[]>()
  const allPins = new Set<string>()
  for (const conn of connections) {
    allPins.add(conn.fromPinId)
    allPins.add(conn.toPinId)
  }
  for (const pin of allPins) {
    const root = find(pin)
    if (!groups.has(root)) groups.set(root, [])
    groups.get(root)!.push(pin)
  }

  const netlist: Netlist = new Map()
  let netIdx = 0
  for (const [, pinIds] of groups) {
    const id = `net_${netIdx++}`
    netlist.set(id, { id, pinIds, signal: 0 })
  }
  return netlist
}

export function getPinNet(netlist: Netlist, pinId: string): Net | undefined {
  for (const net of netlist.values()) {
    if (net.pinIds.includes(pinId)) return net
  }
  return undefined
}

export function propagateSignal(netlist: Netlist, netId: string, signal: 0 | 1): Netlist {
  const net = netlist.get(netId)
  if (!net) return netlist
  const updated = new Map(netlist)
  updated.set(netId, { ...net, signal })
  return updated
}
