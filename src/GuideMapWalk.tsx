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
  // 출발지와 도착지가 다 들어오도록 확대한다. 상자는 화면 비율에 맞추고 지도 밖은 배경색이 보인다.
  const aspect = typeof window === 'undefined' || window.innerHeight === 0 ? 0.5 : window.innerWidth / window.innerHeight
  const vw = Math.max(Math.abs(bx - ax) + 280, (Math.abs(by - ay) + 280) * aspect, 400)
  const vh = vw / aspect
  // 보이는 영역이 지도 안에 들어가면 밀어 넣는다. 지도보다 크면 가운데에 두고 바깥은 흐린 지도가 채운다.
  const fit = (center: number, size: number, max: number) => (size >= max ? (max - size) / 2 : Math.min(Math.max(center - size / 2, 0), max - size))
  const vx = fit((ax + bx) / 2, vw, w)
  const vy = fit((ay + by) / 2, vh, h)
  const size = vehicle ? (VEHICLE_SIZE[vehicle] ?? 48) : WALK_H * Math.max(1, party.reduce((a, sheet) => a + spriteScale(sheet), 0)) * 0.85
  const boxH = vehicle ? size : WALK_H
  return (
    <>
    <div className="guide-map-bg" style={{ backgroundImage: `url(${fullMapUrl()})` }} aria-hidden="true" />
    <svg className="guide-map-walk" viewBox={`${vx.toFixed(0)} ${vy.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={t('ui.guide.map_walk_label')}>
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
