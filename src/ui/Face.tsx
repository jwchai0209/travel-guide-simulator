// 손님 반응 표정이다. 이모지 대신 플랫 색면에 네모 눈과 입으로 그린 도장풍 아이콘이다. 색은 반응마다 다르다.
const LOOK = {
  like: { fill: '#ffd166', mouth: 'M18 36h28v4h-4v4H22v-4h-4z', eyes: [[20, 20], [38, 20]], cheek: true },
  soso: { fill: '#9fd3e6', mouth: 'M20 40h24v4H20z', eyes: [[20, 22], [38, 22]], cheek: false },
  dislike: { fill: '#f08a7a', mouth: 'M20 44h24v-4h-4v-4H24v4h-4z', eyes: [[20, 22], [38, 22]], cheek: false },
} as const

export default function Face({ kind, className }: { kind: keyof typeof LOOK; className?: string }) {
  const look = LOOK[kind]
  return (
    <svg className={className} viewBox="0 0 64 64" width="56" height="56" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="8" width="56" height="52" rx="6" fill="#1f2d33" />
      <rect x="6" y="6" width="52" height="52" rx="6" fill={look.fill} stroke="#1f2d33" strokeWidth="4" />
      {look.eyes.map(([x, y]) => <rect key={x} x={x} y={y} width="8" height={kind === 'like' ? 6 : 10} fill="#1f2d33" />)}
      {kind === 'dislike' && <path d="M16 14h14v4H16zM34 18h14v-4H34z" fill="#1f2d33" />}
      {look.cheek && <><rect x="14" y="30" width="6" height="4" fill="#e0201f" opacity="0.6" /><rect x="44" y="30" width="6" height="4" fill="#e0201f" opacity="0.6" /></>}
      <path d={look.mouth} fill="#1f2d33" />
    </svg>
  )
}
