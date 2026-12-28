import { t } from '../strings'
import type { Help } from '../game/stickGames'

// 결과 문구 뒤에 손님의 도움이 있었다면 한 줄을 덧붙인다. 원점수와 따로 읽히게 한다.
export const withHelp = (text: string, help: Help | null): string => (help ? `${text} ${t(help.key)}` : text)
