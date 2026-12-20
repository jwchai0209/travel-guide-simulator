import { t } from './strings'
import Cta from './ui/Cta'
import loop10 from './assets/comparison/harbor-cruise-10s.webp'
import loop20 from './assets/comparison/harbor-cruise-20s.webp'
import figure1x from './assets/comparison/couple-f-01-1x.png'
import figure2x from './assets/comparison/couple-f-01-2x.png'

// 시험본 비교 화면. 같은 표시 크기에 원본과 시험본을 나란히 놓아 해상도 차이를 본다.
const ITEMS = [
  { key: 'loop10', src: loop10, kind: 'loop' },
  { key: 'loop20', src: loop20, kind: 'loop' },
  { key: 'fig1x', src: figure1x, kind: 'figure' },
  { key: 'fig2x', src: figure2x, kind: 'figure' },
] as const

export default function CompareScreen({ onBack }: { onBack: () => void }) {
  return (
    <main className="desk-screen compare-screen">
      <h1 className="desk-title">{t('ui.compare.title')}</h1>
      <p>{t('ui.compare.note')}</p>
      <div className="compare-grid">
        {ITEMS.map((item) => (
          <figure key={item.key} className={`compare-item compare-${item.kind}`}>
            <img src={item.src} alt="" />
            <figcaption>{t(`ui.compare.${item.key}`)}</figcaption>
          </figure>
        ))}
      </div>
      <Cta onClick={onBack}>{t('ui.common.to_title')}</Cta>
    </main>
  )
}
