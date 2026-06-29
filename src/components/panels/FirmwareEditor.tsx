import React from 'react'
import Editor from '@monaco-editor/react'
import { useSimStore } from '../../store/simulationStore'

const PLACEHOLDER = `// BitBridge 펌웨어 에디터
// ─────────────────────────────────
// 레지스터:
//   DDR_A = 0xFF;    포트 A 전체 출력 설정
//   ODR_A = 0x01;    PA0 HIGH → LED ON
//   IDR_A            입력 레지스터 읽기
//   delay(500);      500ms 대기
// ─────────────────────────────────

DDR_A = 0xFF;
while (true) {
  ODR_A = 0x01;
  delay(500);
  ODR_A = 0x00;
  delay(500);
}
`

export function FirmwareEditor() {
  const { firmwareSource, setFirmwareSource, status } = useSimStore()
  const isRunning = status === 'running'

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-1.5 bg-gray-800 border-b border-gray-700 shrink-0">
        <span className="text-xs text-gray-400 font-mono">📝 Firmware</span>
        {isRunning && (
          <span className="text-xs text-green-400 font-mono animate-pulse">RUNNING</span>
        )}
      </div>
      <div className="flex-1 min-h-0">
        <Editor
          height="100%"
          defaultLanguage="javascript"
          value={firmwareSource || PLACEHOLDER}
          onChange={(v) => setFirmwareSource(v ?? '')}
          theme="vs-dark"
          options={{
            fontSize: 12,
            minimap: { enabled: false },
            lineNumbers: 'on',
            readOnly: isRunning,
            wordWrap: 'on',
            scrollBeyondLastLine: false,
            padding: { top: 8 },
          }}
        />
      </div>
    </div>
  )
}
