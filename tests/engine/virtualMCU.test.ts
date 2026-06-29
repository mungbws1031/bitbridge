import { describe, it, expect } from 'vitest'
import { createVirtualMCU, writeRegister, readRegister, getPinSignal, clearHighlights, setInputPin } from '../../src/engine/virtualMCU'

describe('VirtualMCU', () => {
  it('초기 레지스터 값은 모두 0이다', () => {
    const mcu = createVirtualMCU('mcu0')
    expect(readRegister(mcu, 'DDR_A')).toBe(0x00)
    expect(readRegister(mcu, 'ODR_A')).toBe(0x00)
    expect(readRegister(mcu, 'IDR_A')).toBe(0x00)
  })

  it('DDR_A를 0xFF로 쓰면 읽어서 0xFF다', () => {
    const mcu = createVirtualMCU('mcu0')
    const next = writeRegister(mcu, 'DDR_A', 0xFF)
    expect(readRegister(next, 'DDR_A')).toBe(0xFF)
  })

  it('DDR_A=0x01, ODR_A=0x01이면 PA0 핀 신호는 1이다', () => {
    let mcu = createVirtualMCU('mcu0')
    mcu = writeRegister(mcu, 'DDR_A', 0x01)
    mcu = writeRegister(mcu, 'ODR_A', 0x01)
    expect(getPinSignal(mcu, 'PA0')).toBe(1)
  })

  it('write는 immutable — 원본 mcu를 변경하지 않는다', () => {
    const mcu = createVirtualMCU('mcu0')
    writeRegister(mcu, 'DDR_A', 0xFF)
    expect(readRegister(mcu, 'DDR_A')).toBe(0x00)
  })

  it('highlighted 플래그: writeRegister 후 해당 레지스터만 highlighted=true', () => {
    const mcu = createVirtualMCU('mcu0')
    const next = writeRegister(mcu, 'ODR_A', 0x01)
    expect(next.registers['ODR_A'].highlighted).toBe(true)
    expect(next.registers['DDR_A'].highlighted).toBe(false)
  })

  it('clearHighlights 호출 후 모든 highlighted=false', () => {
    let mcu = createVirtualMCU('mcu0')
    mcu = writeRegister(mcu, 'ODR_A', 0x01)
    mcu = clearHighlights(mcu)
    expect(mcu.registers['ODR_A'].highlighted).toBe(false)
  })

  it('setInputPin: IDR_A의 특정 비트를 외부에서 설정한다', () => {
    const mcu = createVirtualMCU('mcu0')
    const next = setInputPin(mcu, 'PA3', 1)
    expect(readRegister(next, 'IDR_A') & (1 << 3)).toBeTruthy()
  })

  it('PA0 출력 LOW면 신호 0이다', () => {
    let mcu = createVirtualMCU('mcu0')
    mcu = writeRegister(mcu, 'DDR_A', 0x01)
    mcu = writeRegister(mcu, 'ODR_A', 0x00)
    expect(getPinSignal(mcu, 'PA0')).toBe(0)
  })
})
