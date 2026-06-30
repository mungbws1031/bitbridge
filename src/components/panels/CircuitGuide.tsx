import { useSimStore } from '../../store/simulationStore'
import type { Component, Connection } from '../../engine/types'

// ─── 예제 회로 데이터 ──────────────────────────────────────────────────────────

function makeLEDCircuit(): { components: Component[]; connections: Connection[] } {
  const vcc: Component = {
    id: 'ex_vcc', type: 'VCC', label: '전지(+)', value: 5, unit: 'V',
    position: { x: 160, y: 80 },
    pins: [{ id: 'ex_vcc_out', componentId: 'ex_vcc', name: 'out', role: 'power', position: { x: 180, y: 132 } }],
    state: { kind: 'PASSIVE' },
  }
  const res: Component = {
    id: 'ex_res', type: 'RESISTOR', label: 'R', value: 220, unit: 'Ω',
    position: { x: 160, y: 200 },
    pins: [
      { id: 'ex_res_a', componentId: 'ex_res', name: 'A', role: 'in',  position: { x: 160, y: 212 } },
      { id: 'ex_res_b', componentId: 'ex_res', name: 'B', role: 'out', position: { x: 224, y: 212 } },
    ],
    state: { kind: 'PASSIVE' },
  }
  const led: Component = {
    id: 'ex_led', type: 'LED', label: 'LED',
    position: { x: 240, y: 160 },
    pins: [
      { id: 'ex_led_a', componentId: 'ex_led', name: 'anode',   role: 'anode',   position: { x: 258, y: 160 } },
      { id: 'ex_led_k', componentId: 'ex_led', name: 'cathode', role: 'cathode', position: { x: 258, y: 216 } },
    ],
    state: { kind: 'LED', on: false, brightness: 0 },
  }
  const gnd: Component = {
    id: 'ex_gnd', type: 'GND', label: '접지(-)',
    position: { x: 240, y: 260 },
    pins: [{ id: 'ex_gnd_in', componentId: 'ex_gnd', name: 'in', role: 'gnd', position: { x: 260, y: 260 } }],
    state: { kind: 'PASSIVE' },
  }
  return {
    components: [vcc, res, led, gnd],
    connections: [
      { id: 'ex_c1', fromPinId: 'ex_vcc_out', toPinId: 'ex_res_a' },
      { id: 'ex_c2', fromPinId: 'ex_res_b',   toPinId: 'ex_led_a' },
      { id: 'ex_c3', fromPinId: 'ex_led_k',   toPinId: 'ex_gnd_in' },
    ],
  }
}

function makeButtonCircuit(): { components: Component[]; connections: Connection[] } {
  const vcc: Component = {
    id: 'bx_vcc', type: 'VCC', label: '전지(+)', value: 5, unit: 'V',
    position: { x: 80, y: 80 },
    pins: [{ id: 'bx_vcc_out', componentId: 'bx_vcc', name: 'out', role: 'power', position: { x: 100, y: 132 } }],
    state: { kind: 'PASSIVE' },
  }
  const btn: Component = {
    id: 'bx_btn', type: 'BUTTON', label: 'BTN',
    position: { x: 80, y: 190 },
    pins: [
      { id: 'bx_btn_a', componentId: 'bx_btn', name: 'A', role: 'in',  position: { x: 80,  y: 214 } },
      { id: 'bx_btn_b', componentId: 'bx_btn', name: 'B', role: 'out', position: { x: 132, y: 214 } },
    ],
    state: { kind: 'BUTTON', pressed: false },
  }
  const res: Component = {
    id: 'bx_res', type: 'RESISTOR', label: 'R', value: 220, unit: 'Ω',
    position: { x: 180, y: 190 },
    pins: [
      { id: 'bx_res_a', componentId: 'bx_res', name: 'A', role: 'in',  position: { x: 180, y: 202 } },
      { id: 'bx_res_b', componentId: 'bx_res', name: 'B', role: 'out', position: { x: 244, y: 202 } },
    ],
    state: { kind: 'PASSIVE' },
  }
  const led: Component = {
    id: 'bx_led', type: 'LED', label: 'LED',
    position: { x: 260, y: 150 },
    pins: [
      { id: 'bx_led_a', componentId: 'bx_led', name: 'anode',   role: 'anode',   position: { x: 278, y: 150 } },
      { id: 'bx_led_k', componentId: 'bx_led', name: 'cathode', role: 'cathode', position: { x: 278, y: 206 } },
    ],
    state: { kind: 'LED', on: false, brightness: 0 },
  }
  const gnd: Component = {
    id: 'bx_gnd', type: 'GND', label: '접지(-)',
    position: { x: 260, y: 250 },
    pins: [{ id: 'bx_gnd_in', componentId: 'bx_gnd', name: 'in', role: 'gnd', position: { x: 278, y: 250 } }],
    state: { kind: 'PASSIVE' },
  }
  return {
    components: [vcc, btn, res, led, gnd],
    connections: [
      { id: 'bx_c1', fromPinId: 'bx_vcc_out', toPinId: 'bx_btn_a' },
      { id: 'bx_c2', fromPinId: 'bx_btn_b',   toPinId: 'bx_res_a' },
      { id: 'bx_c3', fromPinId: 'bx_res_b',   toPinId: 'bx_led_a' },
      { id: 'bx_c4', fromPinId: 'bx_led_k',   toPinId: 'bx_gnd_in' },
    ],
  }
}

// ─── 상태 감지 ─────────────────────────────────────────────────────────────────

type GuideStep =
  | 'empty'
  | 'need_gnd'
  | 'need_led'
  | 'need_connect'
  | 'partial_connect'
  | 'done'

function detectStep(
  components: Component[],
  connections: Connection[],
): GuideStep {
  if (components.length === 0) return 'empty'
  const hasVCC = components.some(c => c.type === 'VCC')
  const hasGND = components.some(c => c.type === 'GND')
  const hasLoad = components.some(c => ['LED','RESISTOR','BUZZER'].includes(c.type))
  if (!hasVCC || !hasGND) return 'need_gnd'
  if (!hasLoad) return 'need_led'
  if (connections.length === 0) return 'need_connect'

  // 연결됐지만 LED가 안 켜졌는지
  const ledOn = components.some(c =>
    c.type === 'LED' && (c.state as { kind: string; on: boolean }).on
  )
  if (components.some(c => c.type === 'LED') && !ledOn) return 'partial_connect'
  return 'done'
}

// ─── 단계별 안내 카드 ──────────────────────────────────────────────────────────

const STEP_INFO: Record<GuideStep, {
  emoji: string
  title: string
  color: string
  steps: { num: string; text: string; detail: string }[]
}> = {
  empty: {
    emoji: '👋', title: '처음 시작하기',
    color: 'border-blue-700 bg-blue-950/40',
    steps: [
      { num: '1', text: '위 팔레트에서 소자 선택', detail: '🔋 전지(+) 버튼을 눌러보세요' },
      { num: '2', text: '캔버스 위 클릭해서 배치', detail: 'PCB 위 원하는 위치를 클릭하면 올라가요' },
      { num: '3', text: '핀(점)끼리 연결', detail: '소자의 회색 점을 클릭 → 다른 점 클릭' },
    ],
  },
  need_gnd: {
    emoji: '⚡', title: '전원 연결이 필요해요',
    color: 'border-yellow-700 bg-yellow-950/40',
    steps: [
      { num: '✓', text: '전지(+) 배치 완료', detail: '' },
      { num: '!', text: '접지(-) 를 추가하세요', detail: '팔레트에서 ⏚ 접지(-) 선택 후 캔버스 클릭' },
      { num: '3', text: '소자를 추가하고 연결', detail: 'LED, 저항 등을 추가해보세요' },
    ],
  },
  need_led: {
    emoji: '💡', title: '부하 소자를 추가하세요',
    color: 'border-purple-700 bg-purple-950/40',
    steps: [
      { num: '✓', text: '전원 준비 완료', detail: '' },
      { num: '!', text: 'LED 또는 저항 추가', detail: '💡 LED 선택 후 캔버스 클릭해서 배치' },
      { num: '3', text: '핀끼리 연결하기', detail: '회색 점 클릭 → 다른 점 클릭' },
    ],
  },
  need_connect: {
    emoji: '🔗', title: '소자를 선으로 연결하세요!',
    color: 'border-indigo-600 bg-indigo-950/50',
    steps: [
      { num: '1', text: '소자의 핀(회색 점) 클릭', detail: '핀 위로 마우스를 가져가면 점이 보여요' },
      { num: '2', text: '연결할 다른 핀 클릭', detail: '보라색 링이 생기면 선택된 거예요' },
      { num: '3', text: '전지(+) → LED → 접지(-) 순으로', detail: '방향을 맞춰야 전류가 흘러요' },
    ],
  },
  partial_connect: {
    emoji: '🔧', title: '연결을 확인해보세요',
    color: 'border-orange-700 bg-orange-950/40',
    steps: [
      { num: '!', text: 'LED가 아직 꺼져 있어요', detail: '전류가 흐르는 경로가 끊겨 있을 수 있어요' },
      { num: '→', text: '전지(+) 핀에서 시작해서', detail: '전지 아래쪽 점이 출발점이에요' },
      { num: '→', text: 'LED 위쪽(+) → 아래쪽(-) → 접지', detail: '한 방향으로 이어져야 불이 켜져요' },
    ],
  },
  done: {
    emoji: '🎉', title: '회로 완성!',
    color: 'border-emerald-600 bg-emerald-950/40',
    steps: [
      { num: '✓', text: 'LED가 켜졌어요!', detail: '전류가 정상적으로 흐르고 있어요' },
      { num: '→', text: '저항값을 바꿔보세요', detail: '소자 클릭 → 오른쪽 편집기에서 값 변경' },
      { num: '→', text: '소자를 더 추가해보세요', detail: '버튼, 버저, 트랜지스터 도전!' },
    ],
  },
}

// ─── 메인 컴포넌트 ─────────────────────────────────────────────────────────────

export function CircuitGuide() {
  const { components, connections, netlist, loadExample } = useSimStore()

  const step = detectStep(components, connections)
  const info = STEP_INFO[step]

  const ledComps = components.filter(c => c.type === 'LED')
  const ledOn = ledComps.filter(c => (c.state as { kind: string; on: boolean }).on).length

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-900 p-3 gap-3 text-xs">

      {/* 현재 단계 안내 */}
      <div className={`rounded-xl p-3 border ${info.color}`}>
        <div className="flex items-center gap-2 mb-2.5">
          <span className="text-2xl">{info.emoji}</span>
          <span className="font-bold text-white text-sm">{info.title}</span>
        </div>
        <ol className="space-y-2">
          {info.steps.map((s, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                s.num === '✓' ? 'bg-emerald-600 text-white' :
                s.num === '!' ? 'bg-yellow-500 text-black' :
                s.num === '→' ? 'bg-blue-600 text-white' :
                'bg-gray-600 text-white'
              }`}>{s.num}</span>
              <div>
                <div className="text-white font-semibold leading-tight">{s.text}</div>
                {s.detail && <div className="text-gray-400 mt-0.5 leading-tight">{s.detail}</div>}
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* 연결 방법 다이어그램 */}
      {(step === 'need_connect' || step === 'partial_connect') && (
        <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
          <div className="text-gray-400 font-semibold mb-2">📐 연결 순서</div>
          <svg viewBox="0 0 200 120" className="w-full" style={{ maxHeight: 110 }}>
            {/* VCC */}
            <rect x="5" y="40" width="36" height="40" rx="4" fill="#7f1d1d" stroke="#ef4444" strokeWidth="1"/>
            <text x="23" y="58" textAnchor="middle" fontSize="8" fill="white" fontWeight="bold">전지</text>
            <text x="23" y="70" textAnchor="middle" fontSize="7" fill="#fca5a5">(+)</text>
            <circle cx="23" cy="84" r="4" fill="#6b7280"/>

            {/* 화살표 */}
            <line x1="27" y1="84" x2="55" y2="84" stroke="#4ade80" strokeWidth="1.5" markerEnd="url(#arr)"/>
            <text x="41" y="79" textAnchor="middle" fontSize="7" fill="#4ade80">전류</text>

            {/* Resistor */}
            <rect x="55" y="74" width="32" height="18" rx="3" fill="#78350f" stroke="#d97706" strokeWidth="1"/>
            <text x="71" y="86" textAnchor="middle" fontSize="7" fill="#fde68a">저항</text>
            <circle cx="55" cy="83" r="3.5" fill="#6b7280"/>
            <circle cx="87" cy="83" r="3.5" fill="#6b7280"/>

            <line x1="91" y1="83" x2="110" y2="83" stroke="#4ade80" strokeWidth="1.5" markerEnd="url(#arr)"/>

            {/* LED */}
            <rect x="110" y="30" width="30" height="70" rx="4" fill="#1e3a1e" stroke="#4ade80" strokeWidth="1"/>
            <text x="125" y="58" textAnchor="middle" fontSize="8" fill="#4ade80">LED</text>
            <text x="125" y="70" textAnchor="middle" fontSize="7" fill="#86efac">(+)위</text>
            <text x="125" y="90" textAnchor="middle" fontSize="7" fill="#86efac">(-)아래</text>
            <circle cx="125" cy="32" r="4" fill="#6b7280"/>
            <circle cx="125" cy="98" r="4" fill="#6b7280"/>

            <line x1="125" y1="102" x2="125" y2="112" stroke="#4ade80" strokeWidth="1.5"/>
            <line x1="125" y1="112" x2="170" y2="112" stroke="#4ade80" strokeWidth="1.5" markerEnd="url(#arr)"/>

            {/* GND */}
            <rect x="158" y="74" width="36" height="40" rx="4" fill="#052e16" stroke="#16a34a" strokeWidth="1"/>
            <text x="176" y="91" textAnchor="middle" fontSize="8" fill="white">접지</text>
            <text x="176" y="103" textAnchor="middle" fontSize="7" fill="#86efac">(-)</text>
            <circle cx="176" cy="76" r="4" fill="#6b7280"/>

            <defs>
              <marker id="arr" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 Z" fill="#4ade80"/>
              </marker>
            </defs>
          </svg>
          <p className="text-gray-500 text-center mt-1" style={{ fontSize: 10 }}>
            회색 점 클릭 → 다른 점 클릭 = 선 연결
          </p>
        </div>
      )}

      {/* 예제 회로 버튼 */}
      <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
        <div className="text-gray-400 font-semibold mb-2">⚡ 예제 회로 자동 완성</div>
        <div className="space-y-2">
          <button
            onClick={() => { const ex = makeLEDCircuit(); loadExample(ex.components, ex.connections) }}
            className="w-full text-left px-3 py-2 rounded-lg bg-yellow-900/40 border border-yellow-700 hover:bg-yellow-900/70 transition-colors">
            <div className="text-yellow-200 font-semibold">💡 LED 켜기</div>
            <div className="text-yellow-600 mt-0.5" style={{ fontSize: 10 }}>전지 → 220Ω 저항 → LED → 접지</div>
          </button>
          <button
            onClick={() => { const ex = makeButtonCircuit(); loadExample(ex.components, ex.connections) }}
            className="w-full text-left px-3 py-2 rounded-lg bg-blue-900/40 border border-blue-700 hover:bg-blue-900/70 transition-colors">
            <div className="text-blue-200 font-semibold">🔘 버튼으로 LED 켜기</div>
            <div className="text-blue-600 mt-0.5" style={{ fontSize: 10 }}>전지 → 버튼 → 저항 → LED → 접지</div>
          </button>
        </div>
      </div>

      {/* LED 현황 */}
      {ledComps.length > 0 && (
        <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
          <div className="text-gray-400 font-semibold mb-2">💡 LED 현황</div>
          <div className="flex flex-wrap gap-2">
            {ledComps.map((c, i) => {
              const on = (c.state as { kind: string; on: boolean }).on
              return (
                <div key={c.id} className={`flex items-center gap-1.5 px-2 py-1 rounded-lg ${
                  on ? 'bg-yellow-900/60 border border-yellow-600 text-yellow-200'
                     : 'bg-gray-700 border border-gray-600 text-gray-400'
                }`}>
                  <span className={on ? 'animate-pulse' : ''}>{on ? '💡' : '⚫'}</span>
                  <span>LED {i + 1}: {on ? '켜짐!' : '꺼짐'}</span>
                </div>
              )
            })}
          </div>
          {ledOn === 0 && ledComps.length > 0 && (
            <p className="text-gray-600 mt-2" style={{ fontSize: 10 }}>
              연결 경로를 확인하세요. 전지(+) → LED 위쪽 핀 → LED 아래쪽 핀 → 접지(-) 순서로!
            </p>
          )}
        </div>
      )}

      {/* 핀 연결 팁 */}
      <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
        <div className="text-gray-400 font-semibold mb-2">🛠 조작 팁</div>
        <ul className="space-y-1 text-gray-400" style={{ lineHeight: 1.6 }}>
          <li>📍 팔레트 버튼 클릭 → 캔버스 클릭 = 배치</li>
          <li>🔗 소자의 <strong className="text-gray-300">회색 점</strong> 클릭 → 다른 점 클릭 = 연결</li>
          <li>✂️ 선 위 더블클릭 = 연결 끊기</li>
          <li>🗑 소자 우클릭 = 삭제</li>
          <li>↔️ 소자 드래그 = 이동</li>
          <li>⌨️ ESC = 배치/연결 취소</li>
          <li>⇧ Shift+클릭 = 같은 소자 연속 배치</li>
        </ul>
      </div>

      {/* 상태 요약 */}
      <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
        <div className="text-gray-400 font-semibold mb-2">📊 회로 현황</div>
        <div className="space-y-1 text-gray-400" style={{ lineHeight: 1.7 }}>
          <div className="flex justify-between">
            <span>소자 수</span>
            <span className="text-white font-mono">{components.length}개</span>
          </div>
          <div className="flex justify-between">
            <span>연결 수</span>
            <span className="text-white font-mono">{connections.length}개</span>
          </div>
          <div className="flex justify-between">
            <span>노드 수</span>
            <span className="text-white font-mono">{netlist.size}개</span>
          </div>
          {ledComps.length > 0 && (
            <div className="flex justify-between">
              <span>LED 켜짐</span>
              <span className={`font-mono ${ledOn > 0 ? 'text-yellow-300' : 'text-gray-600'}`}>
                {ledOn}/{ledComps.length}
              </span>
            </div>
          )}
        </div>
      </div>

    </div>
  )
}
