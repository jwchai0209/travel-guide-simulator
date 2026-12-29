import officeData from './data/office.json'
import { t } from './strings'
import ChapterCue from './ui/ChapterCue'
import './office.css'

// 사무실 그림은 src/assets/office 아래에 두면 파일 이름으로 찾아 쓴다. 파일이 없으면 영역 상자만 보인다.
const IMAGES = import.meta.glob('./assets/office/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const imageOf = (file: string): string | undefined => IMAGES[`./assets/office/${file}`]

// 사무실 영역의 문구 키이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
const AREA_LABEL: Record<string, string> = {
  sign: 'ui.office.area.sign',
  board: 'ui.office.area.board',
  shelf: 'ui.office.area.shelf',
  desk: 'ui.office.area.desk',
  shop: 'ui.office.area.shop',
  decor: 'ui.office.area.decor',
}

interface Props {
  onStart: () => void
  onBack: () => void
}

// 의뢰를 받기 전에 들르는 사무실이다. 지금은 영역만 구분한 자리 표시이다. 의뢰 접수 데스크만 열려 있다.
export default function OfficeScreen({ onStart, onBack }: Props) {
  // 전체 배경은 사무실 단계별이다. 해당 단계 그림이 없으면 단색 바탕이다.
  const bg = officeData.backgrounds.find((b) => b.level === officeData.level)
  const bgUrl = bg ? imageOf(bg.file) : undefined
  return (
    <main className="desk-screen office-screen">
      <ChapterCue label={t('ui.cue.office')} />
      <div className="office-head">
        <h2 className="desk-title">{t('ui.office.title')}</h2>
        <p className="desk-help">{t('ui.office.hint')}</p>
      </div>
      <div className="office-frame">
      <div className="office-stage" role="group" aria-label={t('ui.office.title')} style={bgUrl ? { backgroundImage: `url(${bgUrl})` } : undefined}>
        {officeData.areas.map((a) => {
          const img = 'file' in a && a.file ? imageOf(a.file) : undefined
          const parts = ('parts' in a && a.parts ? a.parts : []).filter((p) => imageOf(p.file))
          return (
          <div
            key={a.id}
            className={`office-area ${a.active ? 'active' : 'soon'}${img || parts.length > 0 ? ' has-art' : ''}`}
            data-area={a.id}
            style={{ left: `${a.x}%`, top: `${a.y}%`, width: `${a.w}%`, height: `${a.h}%`, ...(img ? { backgroundImage: `url(${img})` } : {}) }}
          >
            {parts.map((p) => (
              <span key={p.file} className="office-prop" aria-hidden="true" style={{ left: `${((p.x - a.x) / a.w) * 100}%`, top: `${((p.y - a.y) / a.h) * 100}%`, width: `${(p.w / a.w) * 100}%`, height: `${(p.h / a.h) * 100}%`, backgroundImage: `url(${imageOf(p.file)})` }} />
            ))}
            {a.active ? (
              <button type="button" className="office-area-btn" onClick={onStart}>
                <span className="office-area-name">{t(AREA_LABEL[a.id])}</span>
                <span className="office-area-note">{t('ui.office.start_note')}</span>
              </button>
            ) : (
              <>
                <span className="office-area-name">{t(AREA_LABEL[a.id])}</span>
                <span className="office-area-note">{t('ui.office.soon')}</span>
              </>
            )}
          </div>
          )
        })}
      </div>
      </div>
      <button type="button" className="ghost" onClick={onBack}>{t('ui.office.back')}</button>
    </main>
  )
}
