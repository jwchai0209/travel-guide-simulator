// 훅이 함께 쓰는 도구이다. 표준 입력의 JSON을 읽고 git 정보를 모은다.
import { execFileSync } from 'node:child_process'

export function readStdin() {
  return new Promise((resolve) => {
    let s = ''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (d) => (s += d))
    process.stdin.on('end', () => { try { resolve(JSON.parse(s || '{}')) } catch { resolve({}) } })
    // 입력이 없는 환경에서도 멈추지 않게 한다.
    setTimeout(() => resolve({}), 1500).unref()
  })
}

export function git(...args) {
  try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trimEnd() } catch { return '' }
}

// 문서와 보고서만 바뀌었는지 본다. 코드나 데이터가 바뀌었으면 true이다.
export function codeChanged() {
  const lines = git('status', '--porcelain').split('\n').filter(Boolean)
  return lines.some((l) => {
    const f = l.slice(3).replace(/^"|"$/g, '')
    return !/^(\.report|\.dashboard|\.drafts|\.shared|\.session_guide|\.preview)\//.test(f) && !/\.md$/.test(f)
  })
}
