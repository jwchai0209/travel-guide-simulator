import { useEffect } from 'react'
import { MAP_SIZE, displayOf } from './data/puzzleMap'
import { fullMapUrl } from './data/mapAssets'
import Sprite, { Party } from './ui/Sprite'
import { spriteScale } from './data/sprites'
import { t } from './strings'

interface Props {
  fromId: string
  toId: string
  // 걸어서 가는 구간은 손님이 걷고, 탈것 구간은 탈것 시트가 달린다.
  party: string[]
  vehicle: string | null
  // 도보 중 마주치는 행인 시트이다.
  passerby: string | null
}

const SECONDS = 2.6
// 지도 이동 화면에서 보이는 지도 폭이다. 작을수록 확대된다.
const ZOOM_WIDTH = 240
// 직전에 이동한 좌우 방향이다. 위아래 이동에서 반전 여부를 바꾸지 않는 데 쓴다.
let lastMovingLeft = false
// 걷는 인물의 기준 키(아빠 1.0 기준)이다. 지도 좌표 기준이고 건물 크기에 맞춘다. 인물 배율은 전역 표를 따른다.
const WALK_H = 84
// 탈것 크기이다. 지도 좌표 기준이고 지도의 길과 건물 크기에 맞춘다. 활주로 길이가 약 480이고 길 폭이 약 6이다.
const VEHICLE_SIZE: Record<string, number> = { 'vehicle-taxi': 34, 'vehicle-bus': 44, 'vehicle-train': 64, 'vehicle-boat': 56, 'vehicle-plane': 88 }

// 지도 위를 손님이나 탈것이 걸어간다. 지도는 화면을 꽉 채우고 좌표는 지도 그림 기준이다.
export default function GuideMapWalk({ fromId, toId, party, vehicle, passerby }: Props) {
  const [w, h] = MAP_SIZE
  const [ax, ay] = displayOf(fromId)
  const [bx, by] = displayOf(toId)
  // 이동이 주로 위아래이면 직전 좌우 방향을 유지한다.
  const horizontal = Math.abs(bx - ax) >= Math.abs(by - ay) && bx !== ax
  const flip = horizontal ? bx < ax : lastMovingLeft
  useEffect(() => { lastMovingLeft = flip }, [flip])
  // 카메라는 이동하는 인물을 화면 가운데에 고정하고 지도가 움직인다. 확대 폭은 지도 좌표 기준 고정값이다.
  const aspect = typeof window === 'undefined' || window.innerHeight === 0 ? 0.5 : window.innerWidth / window.innerHeight
  const vw = ZOOM_WIDTH
  const vh = vw / aspect
  const size = vehicle ? (VEHICLE_SIZE[vehicle] ?? 48) : WALK_H * Math.max(1, party.reduce((a, sheet) => a + spriteScale(sheet), 0)) * 0.85
  const boxH = vehicle ? size : WALK_H
  // 인물의 몸통 중심이 화면 가운데에 오도록 시작과 끝 보기 상자를 만든다.
  // 지도 끝에서는 보기 상자를 지도 안에 묶어 모서리 바깥이 보이지 않게 한다. 그때는 인물이 가운데에서 조금 비켜난다.
  const camAt = (x: number, y: number) => {
    const cx = Math.min(Math.max(0, x - vw / 2), Math.max(0, w - vw))
    const cy = Math.min(Math.max(0, y - boxH / 2 - vh / 2), Math.max(0, h - vh))
    return `${cx.toFixed(1)} ${cy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`
  }
  return (
    <>
    <svg className="guide-map-walk" viewBox={camAt(ax, ay)} preserveAspectRatio="xMidYMid meet" role="img" aria-label={t('ui.guide.map_walk_label')}>
      <animate attributeName="viewBox" from={camAt(ax, ay)} to={camAt(bx, by)} dur={`${SECONDS}s`} fill="freeze" />
      <image href={fullMapUrl()} x={0} y={0} width={w} height={h} preserveAspectRatio="none" />
      <line x1={ax} y1={ay} x2={bx} y2={by} className="walk-route" />
      <g>
        <foreignObject x={ax - size / 2} y={ay - boxH} width={size} height={boxH + 8}>
          <div className="walker-box">
            {vehicle ? <Sprite sheet={vehicle} anim="move" flip={flip} /> : <Party sheets={party} anim="walk" flip={flip} />}
          </div>
        </foreignObject>
        <animateTransform attributeName="transform" type="translate" from="0 0" to={`${bx - ax} ${by - ay}`} dur={`${SECONDS}s`} fill="freeze" />
      </g>
      {passerby && !vehicle && (
        <g>
          <foreignObject x={bx - 30} y={by - WALK_H} width={60} height={WALK_H + 8}>
            <div className="walker-box"><Sprite sheet={passerby} anim="walk" flip={!flip} /></div>
          </foreignObject>
          <animateTransform attributeName="transform" type="translate" from="0 0" to={`${ax - bx} ${ay - by}`} dur={`${SECONDS}s`} fill="freeze" />
        </g>
      )}
    </svg>
    </>
  )
}

// 공항 장면이다. 지도 위 활주로에 비행기가 착륙한다. 비행기는 활주로 길이에 맞춰 그린다.
const RUNWAY_FROM = 285
const RUNWAY_TO = 700
const RUNWAY_Y = 118

export function GuideAirportMap() {
  const [ax] = displayOf('airport')
  const [w, h] = MAP_SIZE
  const aspect = typeof window === 'undefined' || window.innerHeight === 0 ? 0.5 : window.innerWidth / window.innerHeight
  // 지도 세로 전체를 화면에 채운다. 가로는 화면 비율대로 공항 중심에서 자르고 지도 밖으로 나가지 않게 한다.
  const vw = Math.min(w, h * aspect)
  const vh = vw / aspect
  const vx = Math.min(Math.max(ax - vw / 2, 0), w - vw)
  const size = VEHICLE_SIZE['vehicle-plane']
  const from = Math.max(RUNWAY_FROM, vx + size / 2)
  const to = Math.min(RUNWAY_TO, vx + vw - size / 2)
  return (
    <svg className="guide-map-walk" viewBox={`${vx.toFixed(0)} 0 ${vw.toFixed(0)} ${vh.toFixed(0)}`} preserveAspectRatio="xMidYMin slice" role="img" aria-label={t('ui.guide.airport_label')}>
      <image href={fullMapUrl()} x={0} y={0} width={w} height={h} preserveAspectRatio="none" />
      <g>
        <foreignObject x={from - size / 2} y={RUNWAY_Y - size * 0.7} width={size} height={size}>
          <div className="walker-box"><Sprite sheet="vehicle-plane" anim="landing" fps={5} /></div>
        </foreignObject>
        <animateTransform attributeName="transform" type="translate" from="0 0" to={`${to - from} 0`} dur="3.2s" fill="freeze" />
      </g>
    </svg>
  )
}
