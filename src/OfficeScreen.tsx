import officeData from './data/office.json'
import { t } from './strings'
import Cta from './ui/Cta'
import './office.css'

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
  return (
    <main className="desk-screen office-screen">
      <div className="office-head">
        <h2 className="desk-title">{t('ui.office.title')}</h2>
        <p className="desk-help">{t('ui.office.hint')}</p>
      </div>
      <div className="office-stage" role="group" aria-label={t('ui.office.title')}>
        {officeData.areas.map((a) => (
          <div
            key={a.id}
            className={`office-area ${a.active ? 'active' : 'soon'}`}
            data-area={a.id}
            style={{ left: `${a.x}%`, top: `${a.y}%`, width: `${a.w}%`, height: `${a.h}%` }}
          >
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
        ))}
      </div>
      <Cta onClick={onStart}>{t('ui.office.start')}</Cta>
      <button type="button" className="ghost" onClick={onBack}>{t('ui.office.back')}</button>
    </main>
  )
}
