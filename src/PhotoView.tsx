import { portraitArt } from './data/dialogueArt'
import { BOX_FROM, BOX_TO, makeWalkers, walkerX } from './game/photoShoot'
import type { PhotoVariant } from './game/photoShoot'

// 장소 그림이 있으면 쓰고 없으면 이모지와 색으로 대신한다. 그림은 assets/minigame/photo 에서 자동 반영된다.
const files = import.meta.glob('../assets/minigame/photo/**/*.{webp,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const art = (path: string): string | undefined => files[`../assets/minigame/photo/${path}.webp`] ?? files[`../assets/minigame/photo/${path}.png`]

const BG_OF: Record<string, string> = {
  lighthouse: 'lighthouse',
  'wave-beach-promenade': 'wave-beach',
  'hill-view-cafe': 'hill-cafe',
  'yacht-pier': 'yacht-pier',
  'scenic-train': 'scenic-train',
  'fishing-village-walk': 'fishing-village',
  'night-sea-promenade': 'night-sea',
}
const LANDMARK_OF: Record<string, string> = { 'yacht-pier': 'yacht', 'scenic-train': 'train', 'fishing-village-walk': 'buoy' }
const WALKERS = ['a', 'b', 'c', 'd']
const MAX_BLUR = 12

interface Props {
  variant: PhotoVariant
  placeId: string
  guestId?: string
  // 장소 그림이 없을 때 쓰는 이모지이다.
  scene?: string
  subject?: string
  // 초점 흐림 위치이다. 0.5가 가장 또렷하다.
  pos: number
  // 이번 시도에서 흐른 시간(밀리초)과 시도 위상이다.
  elapsedMs: number
  phase: number
  shot: boolean
}

// 사진찍기 화면. 배경 위에 촬영 영역이 있고 영역 안의 대상이 또렷해졌다 흐려지거나 행인이 지나간다.
export default function PhotoView({ variant, placeId, guestId, scene, subject, pos, elapsedMs, phase, shot }: Props) {
  const bg = art(`bg/${BG_OF[placeId] ?? placeId}`)
  const finder = art('ui/viewfinder')
  const blur = (Math.abs(pos - 0.5) * 2 * MAX_BLUR).toFixed(1)
  const guestImg = guestId ? portraitArt(guestId, 'neutral') : undefined
  const landmark = art(`landmark/${LANDMARK_OF[placeId] ?? ''}`)
  const walkers = variant === 'passerby' ? makeWalkers(phase) : []
  const t = elapsedMs / 1000
  return (
    <div className="photo-view" aria-hidden="true" style={bg ? { backgroundImage: `url(${bg})` } : undefined}>
      {!bg && <span className="photo-scene">{scene}</span>}
      {/* 촬영 영역은 가는 점선으로 보이고 카메라 틀 그림은 화면 전체를 덮는다. */}
      <div className="photo-box" style={{ left: `${BOX_FROM * 100}%`, width: `${(BOX_TO - BOX_FROM) * 100}%` }} />
      {finder ? <img className="photo-finder" src={finder} alt="" draggable={false} /> : <span className="photo-finder-css" />}
      {variant === 'landmark' ? (
        <span className="photo-subject landmark" style={{ filter: `blur(${blur}px)` }}>{landmark ? <img src={landmark} alt="" draggable={false} /> : subject}</span>
      ) : (
        <span className="photo-subject guest" style={variant === 'guest' ? { filter: `blur(${blur}px)` } : undefined}>{guestImg ? <img src={guestImg} alt="" draggable={false} /> : '🧍'}</span>
      )}
      {walkers.map((w, i) => {
        const x = walkerX(w, t)
        if (x < -0.3 || x > 1.3) return null
        const url = art(`passerby/walker-${WALKERS[w.kind]}-${(Math.floor(t * 4) % 2) + 1}`)
        return <span key={i} className={`photo-walker ${w.speed < 0 ? 'back' : ''}`} style={{ left: `${x * 100}%`, top: `${w.row * 100}%` }}>{url ? <img src={url} alt="" draggable={false} /> : '🚶'}</span>
      })}
      {shot && <span className="photo-flash" />}
    </div>
  )
}
