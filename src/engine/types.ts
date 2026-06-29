// src/engine/types.ts

export type ComponentType = 'MCU' | 'LED' | 'BUTTON' | 'RESISTOR' | 'VCC' | 'GND'

export interface Pin {
  id: string
  componentId: string
  name: string
  role: 'gpio' | 'power' | 'gnd' | 'anode' | 'cathode' | 'in' | 'out'
  position: { x: number; y: number }
}

export interface Component {
  id: string
  type: ComponentType
  label: string
  position: { x: number; y: number }
  pins: Pin[]
  state: ComponentState
}

export type ComponentState =
  | { kind: 'LED';    on: boolean; brightness: number }
  | { kind: 'BUTTON'; pressed: boolean }
  | { kind: 'MCU';    active: boolean }
  | { kind: 'PASSIVE' }

export interface Connection {
  id: string
  fromPinId: string
  toPinId: string
}

export interface Net {
  id: string
  pinIds: string[]
  signal: 0 | 1
}

export type Netlist = Map<string, Net>

export type RegisterName = 'DDR_A' | 'ODR_A' | 'IDR_A'

export interface RegisterEntry {
  name: RegisterName
  value: number
  highlighted: boolean
}

export type RegisterMap = Record<RegisterName, RegisterEntry>

export type PinMap = Record<string, string>

export type SimSpeed = 'step' | 'slow' | 'normal'
export type SimStatus = 'idle' | 'running' | 'paused' | 'error'

export interface SimulationState {
  tick: number
  speed: SimSpeed
  status: SimStatus
  errorMessage: string | null
}

export interface FirmwareProgram {
  source: string
  generator: Generator | null
}

export type WarningKind =
  | 'UNCONNECTED_PIN'
  | 'DIRECTION_MISMATCH'
  | 'SHORT_CIRCUIT'

export interface SimWarning {
  id: string
  kind: WarningKind
  message: string
  pinId?: string
}
