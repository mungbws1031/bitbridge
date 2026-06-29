import React from 'react'
import { useSimStore } from '../../store/simulationStore'

const STEPS = [
  { emoji: '🔋', title: '전지(+) 놓기',  desc: '전기를 만들어 주는 전지예요' },
  { emoji: '💡', title: 'LED 놓기',      desc: '전기가 흐르면 빛이 나요' },
  { emoji: '⏚',  title: '접지(-) 놓기', desc: '전기가 돌아오는 길이에요' },
  { emoji: '🔗', title: '핀 연결하기',   desc: '핀을 클릭해서 선으로 잇기' },
]

export function CircuitGuide() {
  const { components, netlist } = useSimStore()

  const ledComps = components.filter(c => c.type === 'LED')
  const vccCount = components.filter(c => c.type === 'VCC').length
  const gndCount = components.filter(c => c.type === 'GND').length

  const onCount  = ledComps.filter(c => (c.state as { kind: 'LED'; on: boolean }).on).length
  const offCount = ledComps.length - onCount

  const netCount = netlist.size
  const hasCircuit = vccCount > 0 && gndCount > 0

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-900 p-3 gap-4">
      {/* Circuit status */}
      <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
        <div className="text-xs text-gray-400 mb-2 font-semibold uppercase tracking-wider">회로 상태</div>
        {!hasCircuit ? (
          <div className="text-sm text-yellow-400">⚡ 전지와 접지를 놓아주세요!</div>
        ) : (
          <div className="space-y-1">
            <StatusRow label="전지(+)" value={`${vccCount}개`} color="text-red-400" />
            <StatusRow label="접지(-)" value={`${gndCount}개`} color="text-green-400" />
            <StatusRow label="LED 켜짐" value={`${onCount}개`} color="text-yellow-300" />
            <StatusRow label="LED 꺼짐" value={`${offCount}개`} color="text-gray-500" />
            <StatusRow label="연결된 선" value={`${netCount}개`} color="text-blue-400" />
          </div>
        )}
      </div>

      {/* LED status cards */}
      {ledComps.length > 0 && (
        <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
          <div className="text-xs text-gray-400 mb-2 font-semibold uppercase tracking-wider">LED 현황</div>
          <div className="flex flex-wrap gap-2">
            {ledComps.map(c => {
              const on = (c.state as { kind: 'LED'; on: boolean }).on
              return (
                <div key={c.id} className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs ${
                  on ? 'bg-yellow-900/60 border border-yellow-600 text-yellow-200' : 'bg-gray-700 border border-gray-600 text-gray-400'
                }`}>
                  <span className={on ? 'animate-pulse' : ''}>{on ? '💡' : '⚫'}</span>
                  <span>{on ? '켜짐!' : '꺼짐'}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* How to use */}
      <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
        <div className="text-xs text-gray-400 mb-2 font-semibold uppercase tracking-wider">사용 방법</div>
        <ol className="space-y-2">
          {STEPS.map((s, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-gray-300">
              <span className="text-base leading-none mt-0.5">{s.emoji}</span>
              <div>
                <div className="font-semibold text-white">{i + 1}. {s.title}</div>
                <div className="text-gray-500">{s.desc}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Tips */}
      <div className="bg-emerald-950/60 rounded-xl p-3 border border-emerald-900">
        <div className="text-xs text-emerald-400 mb-2 font-semibold">💡 팁</div>
        <ul className="space-y-1 text-xs text-emerald-300/80">
          <li>• 전지(+) → LED 위쪽 → LED 아래쪽 → 접지(-) 순으로 연결!</li>
          <li>• 저항을 LED와 직렬로 연결하면 실제 회로와 같아요</li>
          <li>• 버튼을 놓고 누르면 회로가 연결/끊어져요</li>
          <li>• 소자를 우클릭하면 삭제할 수 있어요</li>
          <li>• 선을 더블클릭하면 연결이 끊겨요</li>
        </ul>
      </div>
    </div>
  )
}

function StatusRow({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex justify-between items-center text-xs">
      <span className="text-gray-400">{label}</span>
      <span className={`font-mono font-semibold ${color}`}>{value}</span>
    </div>
  )
}
