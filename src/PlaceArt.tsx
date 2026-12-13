import { placeImageUrl, placeVideoUrl } from './data/placeImages'
import type { Place } from './data/types'

interface Props {
  place: Place
  // 참이면 3초 루프 영상을 재생한다. 영상 파일이 없으면 그림만 보인다.
  playing: boolean
}

// 장소 카드의 그림 자리. 기본은 멈춘 그림이고, 선택하면 같은 자리에서 루프 영상이 재생된다.
// 그림 파일도 없으면 이모지가 보인다. 영상은 재생할 때만 내려받는다.
export default function PlaceArt({ place, playing }: Props) {
  const image = placeImageUrl(place)
  const video = placeVideoUrl(place)
  return (
    <>
      {image ? <img src={image} alt="" loading="lazy" /> : <span className="tip-emoji">{place.icon}</span>}
      {playing && video && <video src={video} poster={image ?? undefined} autoPlay loop muted playsInline preload="auto" aria-hidden="true" />}
    </>
  )
}
