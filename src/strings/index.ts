import dialogue from './ko/dialogue.json'
import minigame from './ko/minigame.json'
import ui from './ko/ui.json'

// 화면 문구 조회. 현재 언어는 한국어뿐이다. 언어를 더하면 이 표를 언어별로 나눈다.
// 키 접두어는 분류를 따른다. ui.* 는 UI 스트링, minigame.* 는 미니게임 스트링, dialogue.* 는 다이얼로그 스트링이다.
const table: Record<string, string> = { ...ui, ...minigame, ...dialogue }

// 변수 자리는 {이름} 형태이다. 조사 처리는 하지 않으므로 문장 전체를 스트링에 쓴다.
export function t(key: string, vars?: Record<string, string | number>): string {
  const text = table[key]
  if (text === undefined) return key
  return vars ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : text
}

// 이동수단 이름 뒤에 붙는 조사이다. 받침이 있으면 으로, 없거나 ㄹ 받침이면 로이다. 예: 대중교통으로, 택시로, 도보로.
export function withRo(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00
  if (c < 0 || c > 11171) return `${word}로`
  const jong = c % 28
  return `${word}${jong === 0 || jong === 8 ? '로' : '으로'}`
}
