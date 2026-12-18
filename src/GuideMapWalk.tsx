import { MAP_SIZE, centerOf } from './data/puzzleMap'
import mapUrl from './assets/map/mihang-map-redraw.webp'
import Sprite, { Party } from './ui/Sprite'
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
const WALK_W = 64
const WALK_H = 64

// 지도 위를 손님이나 탈것이 걸어간다. 지도는 화면을 꽉 채우고 좌표는 지도 그림 기준이다.
export default function GuideMapWalk({ fromId, toId, party, vehicle, passerby }: Props) {
  const [w, h] = MAP_SIZE
  const [ax, ay] = centerOf(fromId)
  const [bx, by] = centerOf(toId)
  const flip = bx < ax
  // 출발지와 도착지가 다 들어오도록 확대한다. 상자는 화면 비율에 맞추고 지도 밖은 배경색이 보인다.
  const aspect = typeof window === 'undefined' || window.innerHeight === 0 ? 0.5 : window.innerWidth / window.innerHeight
  const vw = Math.max(Math.abs(bx - ax) + 280, (Math.abs(by - ay) + 280) * aspect, 400)
  const vh = vw / aspect
  const vx = (ax + bx) / 2 - vw / 2
  const vy = (ay + by) / 2 - vh / 2
  const size = vehicle ? 110 : WALK_W * Math.max(1, party.length) * 0.8
  const anim = (x1: number, y1: number, x2: number, y2: number) => (
    <>
      <animate attributeName="x" from={x1 - size / 2} to={x2 - size / 2} dur={`${SECONDS}s`} fill="freeze" />
      <animate attributeName="y" from={y1 - WALK_H} to={y2 - WALK_H} dur={`${SECONDS}s`} fill="freeze" />
    </>
  )
  return (
    <svg className="guide-map-walk" viewBox={`${vx.toFixed(0)} ${vy.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={t('ui.guide.map_walk_label')}>
      <image href={mapUrl} x={0} y={0} width={w} height={h} preserveAspectRatio="none" />
      <line x1={ax} y1={ay} x2={bx} y2={by} className="walk-route" />
      <foreignObject x={ax - size / 2} y={ay - WALK_H} width={size} height={WALK_H + 8}>
        <div className="walker-box">
          {vehicle ? <Sprite sheet={vehicle} anim="move" flip={flip} /> : <Party sheets={party} anim="walk" flip={flip} />}
        </div>
        {anim(ax, ay, bx, by)}
      </foreignObject>
      {passerby && !vehicle && (
        <foreignObject x={bx - 30} y={by - WALK_H} width={60} height={WALK_H + 8}>
          <div className="walker-box"><Sprite sheet={passerby} anim="walk" flip={!flip} /></div>
          <animate attributeName="x" from={bx - 30} to={ax - 30} dur={`${SECONDS}s`} fill="freeze" />
          <animate attributeName="y" from={by - WALK_H} to={ay - WALK_H} dur={`${SECONDS}s`} fill="freeze" />
        </foreignObject>
      )}
    </svg>
  )
}
