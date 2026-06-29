import type { RegisterName, RegisterMap } from './types'

export const PIN_NAMES = ['PA0', 'PA1', 'PA2', 'PA3', 'PA4', 'PA5', 'PA6', 'PA7'] as const
export type PinName = typeof PIN_NAMES[number]

export interface VirtualMCU {
  id: string
  registers: RegisterMap
  pinMap: Record<string, string>
}

export function createVirtualMCU(id: string): VirtualMCU {
  const pinMap: Record<string, string> = {}
  PIN_NAMES.forEach(name => { pinMap[name] = `${id}_${name}` })

  return {
    id,
    registers: {
      DDR_A: { name: 'DDR_A', value: 0x00, highlighted: false },
      ODR_A: { name: 'ODR_A', value: 0x00, highlighted: false },
      IDR_A: { name: 'IDR_A', value: 0x00, highlighted: false },
    },
    pinMap,
  }
}

export function writeRegister(mcu: VirtualMCU, name: RegisterName, value: number): VirtualMCU {
  const newRegs: RegisterMap = {
    DDR_A: { ...mcu.registers.DDR_A, highlighted: false },
    ODR_A: { ...mcu.registers.ODR_A, highlighted: false },
    IDR_A: { ...mcu.registers.IDR_A, highlighted: false },
  }
  newRegs[name] = { name, value: value & 0xFF, highlighted: true }
  return { ...mcu, registers: newRegs }
}

export function readRegister(mcu: VirtualMCU, name: RegisterName): number {
  return mcu.registers[name].value
}

export function clearHighlights(mcu: VirtualMCU): VirtualMCU {
  return {
    ...mcu,
    registers: {
      DDR_A: { ...mcu.registers.DDR_A, highlighted: false },
      ODR_A: { ...mcu.registers.ODR_A, highlighted: false },
      IDR_A: { ...mcu.registers.IDR_A, highlighted: false },
    },
  }
}

export function getPinSignal(mcu: VirtualMCU, pinName: PinName): 0 | 1 {
  const bit = PIN_NAMES.indexOf(pinName)
  if (bit === -1) return 0
  const ddr = mcu.registers.DDR_A.value
  const odr = mcu.registers.ODR_A.value
  const idr = mcu.registers.IDR_A.value
  const isOutput = (ddr >> bit) & 1
  return (((isOutput ? odr : idr) >> bit) & 1) as 0 | 1
}

export function setInputPin(mcu: VirtualMCU, pinName: PinName, signal: 0 | 1): VirtualMCU {
  const bit = PIN_NAMES.indexOf(pinName)
  if (bit === -1) return mcu
  const idr = mcu.registers.IDR_A.value
  const next = signal === 1 ? (idr | (1 << bit)) : (idr & ~(1 << bit))
  return {
    ...mcu,
    registers: {
      ...mcu.registers,
      IDR_A: { ...mcu.registers.IDR_A, value: next & 0xFF },
    },
  }
}
