import displayUrl from '../../assets/minigame-resources/seafood-find/display.png'
import { spriteUrl } from '../data/sprites'
import { PHOTO_BG_OF, PHOTO_LANDMARK_OF } from './photoArt'
import { RUN_THEMES } from './runThemes'
import type { MiniGame } from './minigames'

// 미니게임을 시작하기 전에 불러올 그림 주소이다. 그림이 아직 없는 놀이는 빈 목록이다(이모지 대체).
const files = import.meta.glob('../assets/minigame/**/*.{webp,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const pick = (pred: (path: string) => boolean): string[] => Object.entries(files).filter(([p]) => pred(p.replace('../assets/minigame/', ''))).map(([, u]) => u)

export function preloadUrls(game: MiniGame, sheets: string[] = []): string[] {
  const urls: string[] = []
  if (game.kind === 'find' || game.kind === 'puzzle') urls.push(displayUrl)
  if (game.kind === 'run') {
    const th = RUN_THEMES[game.theme ?? 'pier'] ?? RUN_THEMES.pier
    urls.push(...pick((p) => p.startsWith(`runner/floor/${th.floor}`) || p.startsWith(`runner/goal/${th.goal}`) || th.obstacles.some((o) => p.startsWith(`runner/obstacles/${o.id}.`)) || p.startsWith('runner/walker/')))
  }
  if (game.kind === 'shutter') {
    urls.push(...pick((p) => p.startsWith('photo/ui/') || p.startsWith(`photo/bg/${PHOTO_BG_OF[game.placeId] ?? game.placeId}.`) || p.startsWith(`photo/landmark/${PHOTO_LANDMARK_OF[game.placeId] ?? '_'}.`) || (game.photo === 'passerby' && p.startsWith('photo/passerby/'))))
    for (const s of sheets) {
      const u = spriteUrl(s, 'talk')
      if (u) urls.push(u)
    }
  }
  if (game.kind === 'menu') urls.push(...pick((p) => p.startsWith('menu/')))
  return [...new Set(urls)]
}
