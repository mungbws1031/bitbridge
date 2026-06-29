import { describe, it, expect } from 'vitest'
import { compileFirmware, stepFirmware } from '../../src/engine/interpreter'

describe('compileFirmware', () => {
  it('빈 소스는 immediately done이다', () => {
    const rt = compileFirmware('')
    expect(rt.done).toBe(true)
  })

  it('setReg 명령 실행 후 onRegisterWrite가 호출된다', () => {
    const rt = compileFirmware('DDR_A = 0xFF;')
    const writes: Array<{ reg: string; value: number }> = []
    rt.onRegisterWrite = (reg, value) => writes.push({ reg, value })
    rt.onRegisterRead = () => 0
    stepFirmware(rt)
    expect(writes).toContainEqual({ reg: 'DDR_A', value: 0xFF })
  })

  it('ODR_A 쓰기도 동작한다', () => {
    const rt = compileFirmware('ODR_A = 0x01;')
    const writes: Array<{ reg: string; value: number }> = []
    rt.onRegisterWrite = (reg, value) => writes.push({ reg, value })
    rt.onRegisterRead = () => 0
    stepFirmware(rt)
    expect(writes).toContainEqual({ reg: 'ODR_A', value: 0x01 })
  })

  it('delay(100)은 여러 tick을 소비한다 (10ms/tick → 10 ticks)', () => {
    const rt = compileFirmware('delay(100);')
    rt.onRegisterWrite = () => {}
    rt.onRegisterRead = () => 0
    let ticks = 0
    while (!rt.done && ticks < 100) {
      stepFirmware(rt)
      ticks++
    }
    expect(ticks).toBeGreaterThanOrEqual(10)
  })

  it('getReg으로 IDR_A를 읽을 수 있다', () => {
    const rt = compileFirmware('const v = IDR_A;')
    const reads: string[] = []
    rt.onRegisterWrite = () => {}
    rt.onRegisterRead = (reg) => { reads.push(reg); return 0 }
    stepFirmware(rt)
    expect(reads).toContain('IDR_A')
  })

  it('stepFirmware는 done 이후 호출해도 에러가 없다', () => {
    const rt = compileFirmware('DDR_A = 0x01;')
    rt.onRegisterWrite = () => {}
    rt.onRegisterRead = () => 0
    for (let i = 0; i < 10; i++) stepFirmware(rt)
    expect(rt.done).toBe(true)
  })
})
