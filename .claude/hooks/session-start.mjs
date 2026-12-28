// SessionStart 훅. 세션을 시작하거나 압축하거나 이어 할 때 지금 상황을 요약해 맥락에 넣는다.
// 출력은 짧게 유지한다. 길면 매 세션 토큰을 먹는다.
import { existsSync, readFileSync, readdirSync, unlinkSync } from 'node:fs'
import { git, readStdin } from './lib.mjs'

const input = await readStdin()
const lines = []
const add = (s = '') => lines.push(s)

add('## 프로젝트 상황 (자동 요약)')
const [behind, ahead] = git('rev-list', '--left-right', '--count', '@{u}...HEAD').split(/\s+/)
add(`브랜치 ${git('rev-parse', '--abbrev-ref', 'HEAD')}. 원격 대비 뒤처짐 ${behind ?? '?'} 앞섬 ${ahead ?? '?'}. 작업 시작 시 git pull 로 최신 가이드를 받는다`)
const changed = git('status', '--porcelain').split('\n').filter(Boolean)
add(changed.length ? `커밋하지 않은 변경 ${changed.length}건: ${changed.slice(0, 6).map((l) => l.slice(3)).join(', ')}${changed.length > 6 ? ' 외' : ''}` : '작업 트리 깨끗함')
add('최근 커밋:')
for (const l of git('log', '-4', '--format=%h %s').split('\n')) add(`- ${l}`)

// 가장 최근 보고서의 결론과 미해결 항목이다.
try {
  const reports = readdirSync('.report').filter((f) => /^세션\d+_/.test(f)).sort((a, b) => Number(b.match(/\d+/)[0]) - Number(a.match(/\d+/)[0]))
  if (reports[0]) {
    const text = readFileSync(`.report/${reports[0]}`, 'utf8').replace(/\r/g, '')
    const section = (name) => (text.match(new RegExp(`## ${name}\\n+([\\s\\S]*?)(?=\\n## |$)`)) ?? [])[1]?.trim().split('\n').filter(Boolean).slice(0, 4).join(' / ')
    add(`최근 보고서 ${reports[0]}`)
    if (section('결론')) add(`- 결론: ${section('결론').slice(0, 260)}`)
    const open = section('미해결 사항과 의견') ?? section('미해결')
    if (open) add(`- 미해결: ${open.slice(0, 260)}`)
  }
} catch { /* 보고서가 없으면 건너뛴다 */ }

// 마일스톤 표에서 진행 중이거나 부분 완료인 줄이다.
try {
  const ms = readFileSync('.shared/milestones.md', 'utf8').replace(/\r/g, '').split('\n').filter((l) => /^\| M\d/.test(l) && /진행 중|부분/.test(l))
  for (const l of ms.slice(0, 3)) add(`마일스톤 ${l.split('|').slice(1, 4).map((c) => c.trim().slice(0, 40)).join(' | ')}`)
} catch { /* 문서가 없으면 건너뛴다 */ }

// 승인 대기 중인 초안 수이다.
try { add(`.drafts 문서 ${readdirSync('.drafts').length}개. 승인 전에는 .session_guide 로 옮기지 않는다`) } catch { /* 폴더가 없으면 건너뛴다 */ }

// 압축 직전에 저장한 상태이다. 압축 뒤와 이어 하기에서만 보여 주고 압축 뒤에는 지운다.
const file = '.claude/session-state.json'
if ((input.source === 'compact' || input.source === 'resume') && existsSync(file)) {
  try {
    const s = JSON.parse(readFileSync(file, 'utf8'))
    add('')
    add(`## 압축 직전 상태 (${s.savedAt})`)
    add(`마지막 커밋 ${s.lastCommit}. 변경 ${s.changed?.length ?? 0}건`)
    for (const r of s.recentRequests ?? []) add(`- 사용자 요청: ${r}`)
    if (input.source === 'compact') unlinkSync(file)
  } catch { /* 깨진 파일은 무시한다 */ }
}
console.log(lines.join('\n'))
