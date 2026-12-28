// PreCompact 훅. 대화가 압축되기 전에 지금 상태를 .claude/session-state.json 에 저장한다.
// 압축 뒤 SessionStart 훅이 이 파일을 읽어 다시 보여 준다. 이 파일은 git에 올리지 않는다.
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { git, readStdin } from './lib.mjs'

const input = await readStdin()

// 사용자의 최근 요청 세 개를 대화 기록에서 뽑는다. 시스템 알림과 도구 결과는 건너뛴다.
function recentRequests(path) {
  if (!path || !existsSync(path)) return []
  const out = []
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line.trim()) continue
    try {
      const e = JSON.parse(line)
      if (e.type !== 'user') continue
      const c = e.message?.content
      const text = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b.type === 'text').map((b) => b.text).join('\n') : ''
      const clean = text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim()
      if (clean && !clean.startsWith('<')) out.push(clean.replace(/\s+/g, ' ').slice(0, 300))
    } catch { /* 깨진 줄은 건너뛴다 */ }
  }
  return out.slice(-3)
}

const state = {
  savedAt: new Date().toISOString(),
  trigger: input.trigger ?? '',
  branch: git('rev-parse', '--abbrev-ref', 'HEAD'),
  lastCommit: git('log', '-1', '--format=%h %s'),
  changed: git('status', '--porcelain').split('\n').filter(Boolean).slice(0, 30),
  recentRequests: recentRequests(input.transcript_path),
}
writeFileSync('.claude/session-state.json', JSON.stringify(state, null, 2))
