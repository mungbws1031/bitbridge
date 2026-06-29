/**
 * Modified Nodal Analysis (MNA) — DC 동작점 해석
 *
 * 참조: Vlach & Singhal, "Computer Methods for Circuit Analysis and Design"
 *
 * 알고리즘:
 *  1. 넷(노드)별 인덱스 부여
 *  2. 도전율 행렬 G (n×n) 와 전류원 벡터 I (n×1) 구성
 *  3. 전압원(VCC/GND) → 패널티법으로 전압 고정 (G[i][i] += P, I[i] += P*V)
 *  4. 저항: G = 1/R 스탬핑
 *  5. LED: 선형화 Thévenin 모델 (Vf=2V, Rs=15Ω) → 2~3회 반복 수렴
 *  6. Gauss-Jordan 소거법으로 V = G⁻¹ I 풀기
 *  7. 전류·전력 계산 → 노이즈 검출
 */

import type { Component, Connection, Netlist, CircuitAnalysisResult, NoiseEvent } from './types'

// ── 물리 상수 ──────────────────────────────────────────────────
const VCC_VOLTAGE   = 5.0    // V
const GND_VOLTAGE   = 0.0    // V
const LED_VF        = 2.0    // V  (순방향 강하전압)
const LED_RS        = 15.0   // Ω  (선형화 직렬저항)
const LED_I_MAX     = 0.030  // A  (최대 허용전류 30mA)
const PENALTY       = 1e10   // 전압 고정용 패널티 도전율
const OPEN_G        = 1e-12  // 개방회로 도전율 (≈ 0)
const CLOSED_G      = 1e5    // 단락 도전율 (버튼 ON)
const CAP_G         = OPEN_G // DC에서 커패시터 = 개방
const BUZZ_VF       = 1.8    // V  (부저 순방향 전압)
const DIODE_VF      = 0.7    // V  (일반 다이오드)
const NPN_VBE       = 0.7    // V  (베이스-이미터 전압)
const NPN_BETA      = 100    // DC 전류이득 hFE
const HIGH_POWER_W  = 0.25   // W  (저항 최대 정격)
const SHORT_R_OHMS  = 1.0    // Ω  이하면 단락으로 판단

// ── 헬퍼 ──────────────────────────────────────────────────────
function findNetId(netlist: Netlist, pinId: string): string | undefined {
  for (const [id, net] of netlist) {
    if (net.pinIds.includes(pinId)) return id
  }
  return undefined
}

function emptyResult(): CircuitAnalysisResult {
  return {
    nodeVoltages: new Map(),
    componentCurrents: new Map(),
    componentPowers: new Map(),
    noises: [],
    converged: true,
  }
}

// ── Gauss-Jordan 소거법 ────────────────────────────────────────
function solveGJ(G: number[][], I: number[]): number[] {
  const n = G.length
  if (n === 0) return []

  // Augmented matrix [G | I]
  const M = G.map((row, i) => [...row, I[i]])

  for (let col = 0; col < n; col++) {
    // Partial pivoting
    let maxRow = col
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[maxRow][col])) maxRow = row
    }
    ;[M[col], M[maxRow]] = [M[maxRow], M[col]]

    const pivot = M[col][col]
    if (Math.abs(pivot) < 1e-15) continue // 특이 행렬

    // 정규화
    for (let k = col; k <= n; k++) M[col][k] /= pivot

    // 소거
    for (let row = 0; row < n; row++) {
      if (row === col) continue
      const factor = M[row][col]
      for (let k = col; k <= n; k++) M[row][k] -= factor * M[col][k]
    }
  }

  return M.map((row, i) => row[n])
}

// ── 메인 해석 함수 ─────────────────────────────────────────────
export function analyzeCircuit(
  components: Component[],
  connections: Connection[],
  netlist: Netlist,
): CircuitAnalysisResult {
  if (netlist.size === 0 || components.length === 0) return emptyResult()

  const nets = Array.from(netlist.keys())
  const n = nets.length
  const netIdx = new Map<string, number>()
  nets.forEach((id, i) => netIdx.set(id, i))

  // LED 운영점 초기값 (순방향 바이어스 가정)
  const ledForward = new Map<string, boolean>() // compId → true=순방향
  components.filter(c => c.type === 'LED' || c.type === 'BUZZER' || c.type === 'DIODE')
    .forEach(c => ledForward.set(c.id, true))

  let V: number[] = new Array(n).fill(0)
  let converged = false

  // 수렴 반복 (최대 8회 — LED/다이오드 비선형성 처리)
  for (let iter = 0; iter < 8; iter++) {
    const G: number[][] = Array.from({ length: n }, () => new Array(n).fill(0))
    const Iv: number[] = new Array(n).fill(0)

    function stamp(i: number, j: number, g: number) {
      if (i >= 0) { G[i][i] += g; Iv[i] -= g * 0 } // auto-handle via matrix
      if (j >= 0) { G[j][j] += g }
      if (i >= 0 && j >= 0) { G[i][j] -= g; G[j][i] -= g }
    }
    function stampFull(i: number, j: number, g: number) {
      if (i >= 0 && j >= 0) {
        G[i][i] += g; G[j][j] += g; G[i][j] -= g; G[j][i] -= g
      } else if (i >= 0) {
        G[i][i] += g
      } else if (j >= 0) {
        G[j][j] += g
      }
    }
    function setV(netId: string, voltage: number) {
      const i = netIdx.get(netId)
      if (i === undefined) return
      G[i][i] += PENALTY
      Iv[i] += PENALTY * voltage
    }
    function addCurrent(netId: string, current: number) {
      const i = netIdx.get(netId)
      if (i !== undefined) Iv[i] += current
    }

    for (const comp of components) {
      switch (comp.type) {
        case 'VCC': {
          const outNet = findNetId(netlist, comp.pins[0]?.id ?? '')
          if (outNet) setV(outNet, comp.value ?? VCC_VOLTAGE)
          break
        }
        case 'GND': {
          const inNet = findNetId(netlist, comp.pins[0]?.id ?? '')
          if (inNet) setV(inNet, GND_VOLTAGE)
          break
        }
        case 'RESISTOR': {
          const pinA = comp.pins.find(p => p.name === 'A')
          const pinB = comp.pins.find(p => p.name === 'B')
          if (!pinA || !pinB) break
          const nA = netIdx.get(findNetId(netlist, pinA.id) ?? '') ?? -1
          const nB = netIdx.get(findNetId(netlist, pinB.id) ?? '') ?? -1
          const R = comp.value ?? 1000
          const g = R > 0 ? 1 / R : 1e6
          stampFull(nA, nB, g)
          break
        }
        case 'LED': {
          const anodePin = comp.pins.find(p => p.role === 'anode')
          const cathPin  = comp.pins.find(p => p.role === 'cathode')
          if (!anodePin || !cathPin) break
          const nA = netIdx.get(findNetId(netlist, anodePin.id) ?? '') ?? -1
          const nC = netIdx.get(findNetId(netlist, cathPin.id)  ?? '') ?? -1
          const isForward = ledForward.get(comp.id) ?? true
          if (isForward) {
            // Thévenin 선형화: V_led = Vf + Rs*I → g = 1/Rs, Ieq = Vf/Rs
            const g = 1 / LED_RS
            stampFull(nA, nC, g)
            // 전압원(Vf) 등가 전류원
            addCurrent(nA, -LED_VF / LED_RS) // 노드A에서 나가는 전류
            addCurrent(nC,  LED_VF / LED_RS)
          } else {
            // 역방향: 개방회로
            stampFull(nA, nC, OPEN_G)
          }
          break
        }
        case 'DIODE': {
          const anodePin = comp.pins.find(p => p.role === 'anode')
          const cathPin  = comp.pins.find(p => p.role === 'cathode')
          if (!anodePin || !cathPin) break
          const nA = netIdx.get(findNetId(netlist, anodePin.id) ?? '') ?? -1
          const nC = netIdx.get(findNetId(netlist, cathPin.id)  ?? '') ?? -1
          const isForward = ledForward.get(comp.id) ?? true
          if (isForward) {
            const g = 1 / 10   // 10Ω
            stampFull(nA, nC, g)
            addCurrent(nA, -DIODE_VF / 10)
            addCurrent(nC,  DIODE_VF / 10)
          } else {
            stampFull(nA, nC, OPEN_G)
          }
          break
        }
        case 'BUZZER': {
          const pinP = comp.pins.find(p => p.role === 'anode' || p.name === '+')
          const pinN = comp.pins.find(p => p.role === 'cathode' || p.name === '-')
          if (!pinP || !pinN) break
          const nA = netIdx.get(findNetId(netlist, pinP.id) ?? '') ?? -1
          const nC = netIdx.get(findNetId(netlist, pinN.id) ?? '') ?? -1
          const isForward = ledForward.get(comp.id) ?? true
          if (isForward) {
            const g = 1 / 20   // 20Ω (buzzer impedance)
            stampFull(nA, nC, g)
            addCurrent(nA, -BUZZ_VF / 20)
            addCurrent(nC,  BUZZ_VF / 20)
          } else {
            stampFull(nA, nC, OPEN_G)
          }
          break
        }
        case 'BUTTON': {
          const pinA = comp.pins.find(p => p.name === 'A')
          const pinB = comp.pins.find(p => p.name === 'B')
          if (!pinA || !pinB) break
          const nA = netIdx.get(findNetId(netlist, pinA.id) ?? '') ?? -1
          const nB = netIdx.get(findNetId(netlist, pinB.id) ?? '') ?? -1
          const st = comp.state as { kind: 'BUTTON'; pressed: boolean }
          stampFull(nA, nB, st.pressed ? CLOSED_G : OPEN_G)
          break
        }
        case 'CAPACITOR': {
          // DC: 개방회로
          const pinA = comp.pins.find(p => p.name === 'A' || p.name === '+')
          const pinB = comp.pins.find(p => p.name === 'B' || p.name === '-')
          if (!pinA || !pinB) break
          const nA = netIdx.get(findNetId(netlist, pinA.id) ?? '') ?? -1
          const nB = netIdx.get(findNetId(netlist, pinB.id) ?? '') ?? -1
          stampFull(nA, nB, CAP_G)
          break
        }
        case 'VOLTMETER': {
          // 전압계: 내부저항 1MΩ (이상적)
          const pinA = comp.pins.find(p => p.name === '+')
          const pinB = comp.pins.find(p => p.name === '-')
          if (!pinA || !pinB) break
          const nA = netIdx.get(findNetId(netlist, pinA.id) ?? '') ?? -1
          const nB = netIdx.get(findNetId(netlist, pinB.id) ?? '') ?? -1
          stampFull(nA, nB, 1e-6) // 1MΩ → g=1e-6
          break
        }
        case 'NPN': {
          // 단순화 BJT: V_BE ≥ 0.7V → 포화 (short C-E), 아니면 차단
          const base   = comp.pins.find(p => p.role === 'base')
          const coll   = comp.pins.find(p => p.role === 'collector')
          const emit   = comp.pins.find(p => p.role === 'emitter')
          if (!base || !coll || !emit) break
          const nB = netIdx.get(findNetId(netlist, base.id)  ?? '') ?? -1
          const nC = netIdx.get(findNetId(netlist, coll.id)  ?? '') ?? -1
          const nE = netIdx.get(findNetId(netlist, emit.id)  ?? '') ?? -1
          const vB = (nB >= 0 ? V[nB] : 0)
          const vE = (nE >= 0 ? V[nE] : 0)
          const vBE = vB - vE
          if (vBE >= NPN_VBE) {
            // 포화 → C-E 거의 단락 (낮은 저항)
            stampFull(nC, nE, CLOSED_G)
          } else {
            // 차단 → 개방
            stampFull(nC, nE, OPEN_G)
          }
          // B-E 접합 (다이오드 모델)
          stampFull(nB, nE, 1 / 10)
          break
        }
        default: break
      }
    }

    // 최소한 하나의 대각 원소 보장 (부유 노드 방지)
    for (let i = 0; i < n; i++) {
      if (Math.abs(G[i][i]) < 1e-15) {
        G[i][i] += OPEN_G * 1000
      }
    }

    const Vnew = solveGJ(G, Iv)
    if (Vnew.length !== n) break

    // LED/다이오드 동작점 재판정
    let changed = false
    for (const comp of components) {
      if (comp.type !== 'LED' && comp.type !== 'DIODE' && comp.type !== 'BUZZER') continue
      const anodePin = comp.pins.find(p => p.role === 'anode' || p.name === '+')
      const cathPin  = comp.pins.find(p => p.role === 'cathode' || p.name === '-')
      if (!anodePin || !cathPin) continue
      const nA = netIdx.get(findNetId(netlist, anodePin.id) ?? '') ?? -1
      const nC = netIdx.get(findNetId(netlist, cathPin.id)  ?? '') ?? -1
      const vAC = (nA >= 0 ? Vnew[nA] : 0) - (nC >= 0 ? Vnew[nC] : 0)
      const vf = comp.type === 'DIODE' ? DIODE_VF : comp.type === 'BUZZER' ? BUZZ_VF : LED_VF
      const shouldBeForward = vAC >= vf * 0.5
      if ((ledForward.get(comp.id) ?? true) !== shouldBeForward) {
        ledForward.set(comp.id, shouldBeForward)
        changed = true
      }
    }

    // 수렴 판정
    const maxDelta = Vnew.reduce((acc, v, i) => Math.max(acc, Math.abs(v - V[i])), 0)
    V = Vnew
    if (!changed && maxDelta < 1e-6) { converged = true; break }
  }

  // ── 결과 집계 ───────────────────────────────────────────────
  const nodeVoltages = new Map<string, number>()
  nets.forEach((id, i) => nodeVoltages.set(id, V[i] ?? 0))

  const componentCurrents = new Map<string, number>()
  const componentPowers   = new Map<string, number>()

  for (const comp of components) {
    let I_comp = 0
    let V_comp = 0

    switch (comp.type) {
      case 'RESISTOR': {
        const pinA = comp.pins.find(p => p.name === 'A')
        const pinB = comp.pins.find(p => p.name === 'B')
        if (!pinA || !pinB) break
        const vA = nodeVoltages.get(findNetId(netlist, pinA.id) ?? '') ?? 0
        const vB = nodeVoltages.get(findNetId(netlist, pinB.id) ?? '') ?? 0
        const R = comp.value ?? 1000
        V_comp = Math.abs(vA - vB)
        I_comp = V_comp / R
        break
      }
      case 'LED':
      case 'BUZZER': {
        const anodePin = comp.pins.find(p => p.role === 'anode' || p.name === '+')
        const cathPin  = comp.pins.find(p => p.role === 'cathode' || p.name === '-')
        if (!anodePin || !cathPin) break
        const vA = nodeVoltages.get(findNetId(netlist, anodePin.id) ?? '') ?? 0
        const vC = nodeVoltages.get(findNetId(netlist, cathPin.id)  ?? '') ?? 0
        const vf = comp.type === 'BUZZER' ? BUZZ_VF : LED_VF
        const rs = comp.type === 'BUZZER' ? 20 : LED_RS
        V_comp = vA - vC
        I_comp = Math.max(0, (V_comp - vf) / rs)
        break
      }
      case 'DIODE': {
        const anodePin = comp.pins.find(p => p.role === 'anode')
        const cathPin  = comp.pins.find(p => p.role === 'cathode')
        if (!anodePin || !cathPin) break
        const vA = nodeVoltages.get(findNetId(netlist, anodePin.id) ?? '') ?? 0
        const vC = nodeVoltages.get(findNetId(netlist, cathPin.id)  ?? '') ?? 0
        V_comp = vA - vC
        I_comp = Math.max(0, (V_comp - DIODE_VF) / 10)
        break
      }
      default: break
    }

    componentCurrents.set(comp.id, I_comp)
    componentPowers.set(comp.id, I_comp * V_comp)
  }

  // ── 노이즈 검출 ─────────────────────────────────────────────
  const noises: NoiseEvent[] = []
  let noiseSeq = 0

  function addNoise(partial: Omit<NoiseEvent, 'id'>) {
    noises.push({ id: `noise_${noiseSeq++}`, ...partial })
  }

  const hasVCC = components.some(c => c.type === 'VCC')
  const hasGND = components.some(c => c.type === 'GND')

  // 접지 없음
  if (hasVCC && !hasGND) {
    const vcc = components.find(c => c.type === 'VCC')!
    addNoise({
      kind: 'NO_GROUND',
      severity: 'error',
      message: '접지(-) 없음',
      detail: '전기가 돌아올 길이 없어요! 접지(-)를 연결하세요.',
      position: { x: vcc.position.x + 50, y: vcc.position.y - 20 },
      affectedIds: [vcc.id],
    })
  }

  // 단락 검출: VCC-GND 직결 (저항 없는 경로)
  for (const compVCC of components.filter(c => c.type === 'VCC')) {
    const vccPin = compVCC.pins[0]
    if (!vccPin) continue
    const vccNetId = findNetId(netlist, vccPin.id)
    if (!vccNetId) continue
    const vccNet = netlist.get(vccNetId)

    for (const pinId of (vccNet?.pinIds ?? [])) {
      const otherComp = components.find(c => c.id !== compVCC.id && c.pins.some(p => p.id === pinId))
      if (otherComp?.type === 'GND') {
        addNoise({
          kind: 'SHORT_CIRCUIT',
          severity: 'error',
          message: '단락(Short)!',
          detail: '전지(+)와 접지(-)가 직접 연결됐어요. 매우 위험해요!',
          position: {
            x: (compVCC.position.x + otherComp.position.x) / 2,
            y: (compVCC.position.y + otherComp.position.y) / 2 - 30,
          },
          affectedIds: [compVCC.id, otherComp.id],
        })
      }
    }
  }

  // LED 과전류
  for (const comp of components.filter(c => c.type === 'LED')) {
    const I = componentCurrents.get(comp.id) ?? 0
    if (I > LED_I_MAX) {
      addNoise({
        kind: 'OVERCURRENT',
        severity: 'error',
        message: `과전류 ${(I * 1000).toFixed(0)}mA`,
        detail: `LED 최대 전류(30mA)를 초과했어요! 저항을 연결하세요. 현재: ${(I * 1000).toFixed(0)}mA`,
        position: { x: comp.position.x + 40, y: comp.position.y - 24 },
        affectedIds: [comp.id],
      })
    }
  }

  // LED 역방향
  for (const comp of components.filter(c => c.type === 'LED')) {
    const anodePin = comp.pins.find(p => p.role === 'anode')
    const cathPin  = comp.pins.find(p => p.role === 'cathode')
    if (!anodePin || !cathPin) continue
    const vA = nodeVoltages.get(findNetId(netlist, anodePin.id) ?? '') ?? 0
    const vC = nodeVoltages.get(findNetId(netlist, cathPin.id)  ?? '') ?? 0
    if (hasVCC && hasGND && vC - vA > 1.0) {
      addNoise({
        kind: 'REVERSE_LED',
        severity: 'warn',
        message: 'LED 역방향',
        detail: 'LED 극성이 반대예요! +(anode)와 -(cathode)를 바꿔 연결하세요.',
        position: { x: comp.position.x + 40, y: comp.position.y - 24 },
        affectedIds: [comp.id],
      })
    }
  }

  // 저항 고전력
  for (const comp of components.filter(c => c.type === 'RESISTOR')) {
    const P = componentPowers.get(comp.id) ?? 0
    if (P > HIGH_POWER_W) {
      addNoise({
        kind: 'HIGH_POWER',
        severity: 'warn',
        message: `고전력 ${P.toFixed(2)}W`,
        detail: `저항 정격(0.25W)을 초과했어요. 더 큰 저항을 쓰거나 저항값을 높이세요. 현재: ${P.toFixed(2)}W`,
        position: { x: comp.position.x + 32, y: comp.position.y - 20 },
        affectedIds: [comp.id],
      })
    }
  }

  // 부유 노드: VCC/GND 있는데 특정 넷의 전압이 미결정(NaN/undefined)
  if (hasVCC || hasGND) {
    for (const [netId, net] of netlist) {
      const v = nodeVoltages.get(netId)
      if (v === undefined || isNaN(v)) {
        // 핀에서 부품 찾기
        const pinId = net.pinIds[0]
        const comp = pinId ? components.find(c => c.pins.some(p => p.id === pinId)) : undefined
        if (comp) {
          addNoise({
            kind: 'FLOATING_NODE',
            severity: 'warn',
            message: '부유 노드',
            detail: '전압이 결정되지 않은 노드가 있어요. VCC나 GND에 연결하세요.',
            position: { x: comp.position.x, y: comp.position.y - 20 },
            affectedIds: [comp.id],
          })
        }
      }
    }
  }

  return { nodeVoltages, componentCurrents, componentPowers, noises, converged }
}

// ── LED/부저 ON 판정 (전압 기반) ────────────────────────────────
export function isLEDOn(
  comp: Component,
  nodeVoltages: Map<string, number>,
  netlist: Netlist,
): boolean {
  const anodePin = comp.pins.find(p => p.role === 'anode' || p.name === '+')
  const cathPin  = comp.pins.find(p => p.role === 'cathode' || p.name === '-')
  if (!anodePin || !cathPin) return false
  const vA = nodeVoltages.get(findNetId(netlist, anodePin.id) ?? '') ?? 0
  const vC = nodeVoltages.get(findNetId(netlist, cathPin.id)  ?? '') ?? 0
  const vf = comp.type === 'BUZZER' ? BUZZ_VF : LED_VF
  return (vA - vC) >= vf * 0.8
}
