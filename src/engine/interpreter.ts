import type { RegisterName } from './types'

const TICK_DURATION_MS = 10

export interface FirmwareRuntime {
  generator: Generator
  done: boolean
  onRegisterWrite: (reg: RegisterName, value: number) => void
  onRegisterRead: (reg: RegisterName) => number
  _regValues: Record<RegisterName, number>
}

export function compileFirmware(source: string): FirmwareRuntime {
  const rt: FirmwareRuntime = {
    generator: null as unknown as Generator,
    done: source.trim() === '',
    onRegisterWrite: () => {},
    onRegisterRead: () => 0,
    _regValues: { DDR_A: 0, ODR_A: 0, IDR_A: 0 },
  }

  if (source.trim() === '') {
    rt.generator = (function* () {})()
    return rt
  }

  const transformed = transformSource(source)

  try {
    // eslint-disable-next-line no-new-func
    const genFn = new Function(
      'setReg', 'getReg', '_delay',
      `return (function*() {\n${transformed}\n})()`
    )

    function* _delay(ms: number): Generator {
      const ticks = Math.max(1, Math.ceil(ms / TICK_DURATION_MS))
      for (let i = 0; i < ticks; i++) yield undefined
    }

    function setReg(reg: string, value: number) {
      const name = reg as RegisterName
      rt._regValues[name] = value & 0xFF
      rt.onRegisterWrite(name, value & 0xFF)
    }

    function getReg(reg: string): number {
      return rt.onRegisterRead(reg as RegisterName)
    }

    rt.generator = genFn(setReg, getReg, _delay) as Generator
  } catch {
    rt.done = true
    rt.generator = (function* () {})()
  }

  return rt
}

// Transforms user-friendly register syntax to API calls:
//   DDR_A = 0xFF;        → setReg('DDR_A', 0xFF);
//   ODR_A = x & 0x01;   → setReg('ODR_A', x & 0x01);
//   IDR_A (read)         → getReg('IDR_A')
//   delay(500)           → yield* _delay(500)
function transformSource(source: string): string {
  // One pass: match REG optionally followed by assignment
  const transformed = source.replace(
    /\b(DDR_A|ODR_A|IDR_A)(\s*=(?!=)\s*([^;\n]+))?/g,
    (_full, reg: string, assignPart: string | undefined, expr: string | undefined) => {
      if (assignPart !== undefined && expr !== undefined) {
        return `setReg('${reg}', ${expr.trim()})`
      }
      return `getReg('${reg}')`
    }
  )

  // delay(N) → yield* _delay(N)
  return transformed.replace(/\bdelay\s*\(/g, 'yield* _delay(')
}

export function stepFirmware(rt: FirmwareRuntime): void {
  if (rt.done) return
  try {
    const result = rt.generator.next()
    if (result.done) rt.done = true
  } catch {
    rt.done = true
  }
}
