// src/engine/types.ts

export type ComponentType =
  | 'MCU'
  | 'LED'
  | 'BUTTON'
  | 'RESISTOR'
  | 'CAPACITOR'
  | 'DIODE'
  | 'NPN'
  | 'BUZZER'
  | 'VOLTMETER'
  | 'VCC'
  | 'GND'

export interface Pin {
  id: string
  componentId: string
  name: string
  role: 'gpio' | 'power' | 'gnd' | 'anode' | 'cathode' | 'in' | 'out' | 'base' | 'collector' | 'emitter' | 'measure'
  position: { x: number; y: number }
}

export interface Component {
  id: string
  type: ComponentType
  label: string
  position: { x: number; y: number }
  pins: Pin[]
  state: ComponentState
  /** 저항(Ω), 커패시터(F), VCC(V) 등 부품별 수치 */
  value?: number
  /** 표시 단위 문자열 (ex: "kΩ", "µF", "V") */
  unit?: string
}

export type ComponentState =
  | { kind: 'LED';    on: boolean; brightness: number }
  | { kind: 'BUTTON'; pressed: boolean }
  | { kind: 'MCU';    active: boolean }
  | { kind: 'BUZZER'; on: boolean }
  | { kind: 'VOLTMETER'; voltage: number }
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
  /** 해석된 전압 (V) */
  voltage?: number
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

// ── 노이즈 / 회로 오류 ──────────────────────────────────────────

export type NoiseKind =
  | 'SHORT_CIRCUIT'    // 단락: VCC-GND 직결
  | 'OVERCURRENT'      // 과전류: LED 최대 전류 초과
  | 'FLOATING_NODE'    // 부유 노드: 전압 미결정
  | 'REVERSE_LED'      // 역방향: LED 극성 반대
  | 'HIGH_POWER'       // 고전력: 저항 과열 위험
  | 'NO_GROUND'        // 접지 없음
  | 'VOLTAGE_CONFLICT' // 전압 충돌: 다른 VCC 값 직결

export interface NoiseEvent {
  id: string
  kind: NoiseKind
  message: string
  detail: string
  severity: 'warn' | 'error'
  /** SVG 캔버스에 표시할 좌표 */
  position: { x: number; y: number }
  /** 관련 부품/핀 ID */
  affectedIds: string[]
}

// ── 회로 해석 결과 ────────────────────────────────────────────

export interface CircuitAnalysisResult {
  /** netId → 전압(V) */
  nodeVoltages: Map<string, number>
  /** compId → 전류(A) */
  componentCurrents: Map<string, number>
  /** compId → 전력(W) */
  componentPowers: Map<string, number>
  noises: NoiseEvent[]
  /** 해석 수렴 여부 */
  converged: boolean
}
