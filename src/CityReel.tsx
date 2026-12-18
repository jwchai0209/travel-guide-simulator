import { useState } from 'react'
import { placeImageUrl, placeVideoUrl } from './data/placeImages'
import type { Place } from './data/types'

// 도시 고르기 카드에 넣는 장소 루핑 영상이다. 영상이 있는 장소를 순서대로 한 편씩 재생한다.
// 영상이 하나뿐이면 같은 영상을 반복한다. 영상이 없으면 아무것도 그리지 않는다.
export default function CityReel({ places }: { places: Place[] }) {
  const clips = places.map((p) => ({ id: p.id, video: placeVideoUrl(p), poster: placeImageUrl(p) })).filter((c): c is { id: string; video: string; poster: string | null } => !!c.video)
  const [index, setIndex] = useState(0)
  if (clips.length === 0) return null
  const clip = clips[index % clips.length]
  return (
    <div className="city-reel" aria-hidden="true">
      <video key={clip.id} src={clip.video} poster={clip.poster ?? undefined} autoPlay muted playsInline preload="auto" loop={clips.length === 1} onEnded={() => setIndex((i) => (i + 1) % clips.length)} />
    </div>
  )
}
