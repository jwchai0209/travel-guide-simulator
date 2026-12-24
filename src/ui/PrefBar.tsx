import { useCallback, useRef, useState } from 'react'
import { useOutsideClose } from './useOutsideClose'
import { dialogueArt } from '../data/dialogueArt'
import { lodgingTypeById } from '../data/lodgings'
import { places } from '../data/places'
import { tagLabel } from '../data/tags'
import type { Guest } from '../data/types'
import { knownPrefs, recommended } from '../game/talk'
import { t } from '../strings'

interface Props {
  guest: Guest
  // 대화에서 물어본 화제이다. 알게 된 선호만 색 아이콘으로 보인다.
  asked: string[]
}

// 손님 선호 아이콘 줄. 대화로 알게 된 장소 선호 셋과 숙소 선호 하나를 보인다. 모르는 선호는 물음표이다. 누르면 이름과 추천 장소가 열린다.
export default function PrefBar({ guest, asked }: Props) {
  const known = knownPrefs(guest, asked)
  const recs = recommended(guest, asked)
  const [open, setOpen] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(null), [])
  useOutsideClose(ref, open !== null, close)
  const slots = [
    ...guest.preferredTags.map((tag) => ({ key: `tag-${tag}`, label: tagLabel(tag), icon: dialogueArt(`notebook/${tag}`), known: known.tags.includes(tag), place: recs.find((r) => r.tag === tag)?.placeId })),
    { key: 'lodging', label: lodgingTypeById(guest.lodgingPref)?.name ?? t('ui.talk.slot_lodging'), icon: dialogueArt(`notebook/${guest.lodgingPref}`), known: known.lodging, place: undefined as string | undefined },
  ]
  const cur = slots.find((s) => s.key === open)
  const placeName = cur?.place ? places.find((p) => p.id === cur.place)?.name : undefined
  return (
    <div className="pref-bar" ref={ref} role="group" aria-label={t('ui.prefbar.label')}>
      <span className="pref-title" aria-hidden="true">{t('ui.prefbar.title')}</span>
      {slots.map((s) => (
        <button key={s.key} type="button" className={`pref-slot ${s.known ? 'known' : 'unknown'}`} aria-expanded={open === s.key} aria-label={s.known ? t('ui.prefbar.known', { name: s.label }) : t('ui.prefbar.unknown')} onClick={() => setOpen(open === s.key ? null : s.key)}>
          {s.known ? (s.icon ? <img src={s.icon} alt="" draggable={false} /> : <span>{s.label}</span>) : <img src={dialogueArt('notebook/unknown')} alt="" draggable={false} />}
        </button>
      ))}
      {cur && (
        <div className="pref-pop" role="status">
          {cur.known ? <><strong>{cur.label}</strong>{placeName ? ` ${t('ui.prefbar.place', { place: placeName })}` : ''}</> : t('ui.prefbar.unknown_tip')}
        </div>
      )}
    </div>
  )
}
