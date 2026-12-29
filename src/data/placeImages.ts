import type { Place } from './types'

// 빌드할 때 src/assets/places 안의 그림 파일을 모은다. 파일이 없으면 빈 목록이라 요청이 나가지 않는다.
const files = import.meta.glob('../assets/places/*.{png,jpg,jpeg,webp,avif,svg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

const byName = new Map(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]))

// 장소 데이터의 image 파일 이름에 맞는 그림 주소. 일러스트 파일만 넣으면 교체된다. 없으면 null이다.
export const placeImageUrl = (p: Place): string | null => byName.get(p.image) ?? null

// 장소 카드의 3초 루프 영상. 파일 이름 규칙은 그림과 같은 이름에 확장자만 mp4나 webm이다. 예는 hill-view-cafe.mp4이다.
// 파일이 없으면 null이라 그림만 보인다. 이 목록의 주소는 영상을 재생할 때만 내려받는다.
const videoFiles = import.meta.glob('../assets/places/*.{mp4,webm}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

const videoByName = new Map(Object.entries(videoFiles).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]))

const stem = (file: string) => file.replace(/\.[^.]+$/, '')

export const placeVideoUrl = (p: Place): string | null => videoByName.get(`${stem(p.image)}.mp4`) ?? videoByName.get(`${stem(p.image)}.webm`) ?? null

// 세션 56. 미항 장소 루핑과 숙소 시간대 일러스트이다. 파일은 assets/mihang 안에 있고 움직이는 webp이다. 이미지 태그로 그대로 재생된다.
const loopFiles = import.meta.glob('../../assets/mihang/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const loopByName = new Map(Object.entries(loopFiles).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1).replace(/\.webp$/, ''), url]))

// 고정 루핑은 카메라가 움직이지 않는다. 이동 루핑은 같은 장소에서 화면이 좌우로 조금 흔들리는 판이다. 파일이 없으면 null이다.
export type LoopKind = 'fixed' | 'moving'
export const placeLoopUrl = (placeId: string, kind: LoopKind): string | null => loopByName.get(`${placeId}-${kind}`) ?? null

// 숙소 일러스트는 구도가 같고 빛만 다르다. 시각에 따라 아침과 정오와 저녁을 고른다.
export type LodgingLight = 'morning' | 'noon' | 'evening'
export const lodgingLightAt = (minute: number): LodgingLight => (minute < 11 * 60 ? 'morning' : minute < 17 * 60 ? 'noon' : 'evening')
export const lodgingArtUrl = (lodgingId: string, light: LodgingLight): string | null => loopByName.get(`${lodgingId}-${light}`) ?? null

// 제목 화면 배경이다. 장소 고정 루핑 중 하나를 무작위로 고른다.
export const randomPlaceLoop = (): string | null => {
  const names = [...loopByName.keys()].filter((k) => k.endsWith('-fixed'))
  return names.length === 0 ? null : (loopByName.get(names[Math.floor(Math.random() * names.length)]) ?? null)
}

// 제목 화면 배경 타일이다. 장소 고정 루핑에서 서로 다른 그림을 n장 무작위로 고른다.
export const placeLoopTiles = (n: number): string[] => {
  const names = [...loopByName.keys()].filter((k) => k.endsWith('-fixed'))
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[names[i], names[j]] = [names[j], names[i]]
  }
  return names.slice(0, n).map((k) => loopByName.get(k) ?? '').filter((u) => u !== '')
}

// 파일 이름(확장자 제외)으로 찾는 루핑 그림이다. 업데이트 예정 도시 후보 카드가 쓴다.
export const loopByStem = (stem: string): string | null => loopByName.get(stem) ?? null
