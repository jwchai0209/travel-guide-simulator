import { placeImageUrl, placeLoopUrl, placeVideoUrl } from './data/placeImages'
import type { LoopKind } from './data/placeImages'
import type { Place } from './data/types'
import MotionImg from './ui/MotionImg'

interface Props {
  place: Place
  // 참이면 3초 루프 영상을 재생한다. 영상 파일이 없으면 그림만 보인다.
  playing: boolean
  // 고정 루핑은 카메라가 멈춘 장면이고 이동 루핑은 화면이 좌우로 흔들리는 장면이다. 이동 중 끼어드는 대화와 이벤트에서 이동 루핑을 쓴다.
  kind?: LoopKind
}

// 장소 카드의 그림 자리. 기본은 멈춘 그림이고, 선택하면 같은 자리에서 루프 영상이 재생된다.
// 그림 파일도 없으면 이모지가 보인다. 영상은 재생할 때만 내려받는다.
export default function PlaceArt({ place, playing, kind = 'fixed' }: Props) {
  // 새 루핑은 움직이는 webp라 이미지 태그가 그대로 재생한다. 없으면 이동 루핑 대신 고정 루핑을 쓴다.
  const loop = placeLoopUrl(place.id, kind) ?? placeLoopUrl(place.id, 'fixed')
  if (loop) return <MotionImg src={loop} className="place-loop" />
  const image = placeImageUrl(place)
  const video = placeVideoUrl(place)
  return (
    <>
      {image ? <img src={image} alt="" loading="lazy" /> : <span className="tip-emoji">{place.icon}</span>}
      {playing && video && <video src={video} poster={image ?? undefined} autoPlay loop muted playsInline preload="auto" aria-hidden="true" />}
    </>
  )
}
