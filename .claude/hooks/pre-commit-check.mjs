// PreToolUse 훅(Bash). git commit 을 실행하기 전에 타입 검사와 린트와 콘텐츠 검증과 일관성 검사를 돌린다.
// 실패하면 종료 코드 2로 커밋을 막고 사유를 Claude에게 알린다. 문서와 보고서만 바뀐 커밋은 건너뛴다.
import { spawnSync } from 'node:child_process'
import { codeChanged, readStdin } from './lib.mjs'

const input = await readStdin()
const command = String(input.tool_input?.command ?? '')
if (!/\bgit\s+(?:-C\s+\S+\s+)?commit\b/.test(command)) process.exit(0)
if (!codeChanged()) process.exit(0)

const steps = [
  ['타입 검사', ['npx', 'tsc', '-b']],
  ['린트', ['npm', 'run', '--silent', 'lint']],
  ['콘텐츠 검증', ['npm', 'run', '--silent', 'validate']],
  ['일관성 검사', ['npm', 'run', '--silent', 'consistency']],
]
for (const [name, cmd] of steps) {
  const r = spawnSync(cmd[0], cmd.slice(1), { encoding: 'utf8', shell: process.platform === 'win32' })
  if (r.status !== 0) {
    const tail = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').slice(-15).join('\n')
    console.error(`커밋 전 검사 실패: ${name}. 고친 뒤 다시 커밋한다.\n${tail}`)
    process.exit(2)
  }
}
