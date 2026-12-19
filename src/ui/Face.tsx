// 손님 반응 표정이다. 플랫 색면 SVG 파일을 그대로 쓴다.
import { t } from '../strings'
import dislike from '../../assets/ui/RES-UI-12-face-dislike.svg?url'
import like from '../../assets/ui/RES-UI-12-face-like.svg?url'
import soso from '../../assets/ui/RES-UI-12-face-soso.svg?url'

const FACES = { like, soso, dislike } as const

export default function Face({ kind, className }: { kind: keyof typeof FACES; className?: string }) {
  return <img className={className} src={FACES[kind]} alt="" title={t(`ui.proposal.face_${kind}`)} width={56} height={56} />
}
