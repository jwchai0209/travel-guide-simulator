import type { Place } from './types'

// 빌드할 때 src/assets/places 안의 그림 파일을 모은다. 파일이 없으면 빈 목록이라 요청이 나가지 않는다.
const files = import.meta.glob('../assets/places/*.{png,jpg,jpeg,webp,avif,svg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

const byName = new Map(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]))

// 장소 데이터의 image 파일 이름에 맞는 그림 주소. 일러스트 파일만 넣으면 교체된다. 없으면 null이다.
export const placeImageUrl = (p: Place): string | null => byName.get(p.image) ?? null
