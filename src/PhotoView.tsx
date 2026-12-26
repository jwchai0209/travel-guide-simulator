import { Party } from './ui/Sprite'
import { photoArt } from './game/photoUrls'
import { PHOTO_BG_OF, PHOTO_LANDMARK_OF } from './game/photoArt'
import { BOX_FROM, BOX_TO, makeWalkers, trainX, walkerX } from './game/photoShoot'
import type { PhotoVariant } from './game/photoShoot'
import { BOX_H_CQW, boxTopCss, trainTopCss } from './game/photoLayout'

const art = photoArt

const WALKERS = ['a', 'b', 'c', 'd']
const MAX_BLUR = 12
// 촬영 사각형의 세로 위치이다. 피사체가 서는 높이에 맞춘다. 판정은 가로만 쓴다.
const BOX_Y: Record<PhotoVariant, { top: string; height: string }> = {
  guest: { top: '50%', height: '46%' },
  passerby: { top: '50%', height: '46%' },
  landmark: { top: '14%', height: '48%' },
  passing: { top: '0', height: '0' },
}

interface Props {
  variant: PhotoVariant
  placeId: string
  // 손님 전신 시트이다. 손님 초점과 행인 피하기에서 서 있는 손님으로 쓴다.
  sheets?: string[]
  // 성공 범위의 반폭이다. 이 안에서는 또렷하고 벗어날수록 흐려진다.
  half: number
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
export default function PhotoView({ variant, placeId, sheets, half, scene, subject, pos, elapsedMs, phase, shot }: Props) {
  const bg = art(`bg/${PHOTO_BG_OF[placeId] ?? placeId}`)
  const finder = art('ui/phone-overlay') ?? art('ui/viewfinder')
  const focusSquare = art('ui/focus-square')
  const blur = ((Math.max(0, Math.abs(pos - 0.5) - half) / (0.5 - half)) * MAX_BLUR).toFixed(1)
  const landmark = art(`landmark/${PHOTO_LANDMARK_OF[placeId] ?? ''}`)
  const walkers = variant === 'passerby' ? makeWalkers(phase) : []
  const trainPos = variant === 'passing' ? trainX(elapsedMs / 1000, phase) : 0
  const t = elapsedMs / 1000
  return (
    <div className="photo-view" aria-hidden="true" style={bg ? { backgroundImage: `url(${bg})` } : undefined}>
      {!bg && <span className="photo-scene">{scene}</span>}
      {/* 촬영 영역은 가는 점선으로 보이고 카메라 틀 그림은 화면 전체를 덮는다. */}
      {variant !== 'passing' && (
        <div className={`photo-box ${focusSquare ? 'art' : ''}`} style={{ left: `${BOX_FROM * 100}%`, width: `${(BOX_TO - BOX_FROM) * 100}%`, ...BOX_Y[variant] }}>
          {focusSquare && <img src={focusSquare} alt="" draggable={false} />}
        </div>
      )}
      {finder ? <img className="photo-finder" src={finder} alt="" draggable={false} /> : <span className="photo-finder-css" />}
      {variant === 'passing' ? (
        // 지면 층은 배경 그림과 같은 크기와 위치이다. 열차와 사각형을 이 안에 두어 어느 화면 비에서도 선로에 맞는다.
        <div className="photo-ground">
          <div className={`photo-box ${focusSquare ? 'art' : ''}`} style={{ left: `${BOX_FROM * 100}%`, width: `${(BOX_TO - BOX_FROM) * 100}%`, top: boxTopCss, height: `${BOX_H_CQW}cqw`, bottom: 'auto' }}>
            {focusSquare && <img src={focusSquare} alt="" draggable={false} />}
          </div>
          <span className="photo-train" style={{ left: `${trainPos * 100}%`, top: trainTopCss }}>{landmark ? <img src={landmark} alt="" draggable={false} /> : subject}</span>
        </div>
      ) : variant === 'landmark' ? (
        <span className="photo-subject landmark" style={{ filter: `blur(${blur}px)` }}>{landmark ? <img src={landmark} alt="" draggable={false} /> : subject}</span>
      ) : (
        <span className="photo-subject guest" style={variant === 'guest' ? { filter: `blur(${blur}px)` } : undefined}>{sheets && sheets.length > 0 ? <Party sheets={sheets} anim="talk" paused /> : '🧍'}</span>
      )}
      {walkers.map((w, i) => {
        const x = walkerX(w, t)
        if (x < -0.3 || x > 1.3) return null
        const url = art(`passerby/walker-${WALKERS[w.kind]}-${(Math.floor(t * 4) % 2) + 1}`)
        return <span key={i} className={`photo-walker ${w.speed < 0 ? 'back' : ''}`} style={{ left: `${x * 100}%`, bottom: `${w.row < 0.4 ? 5 : 1}%` }}>{url ? <img src={url} alt="" draggable={false} /> : '🚶'}</span>
      })}
      {shot && (art('ui/shutter-flash') ? <img className="photo-flash-art" src={art('ui/shutter-flash')} alt="" draggable={false} /> : <span className="photo-flash" />)}
    </div>
  )
}
