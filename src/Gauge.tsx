import { t } from './strings'

interface Props {
  label: string
  value: number
  max: number
  text: string
  note?: string
  // 많을수록 좋은 값(태그 매칭)이면 참이다. 넘쳐도 경고하지 않는다.
  good?: boolean
}

// 게이지 바. 최대를 넘으면 붉은색, 85퍼센트를 넘으면 주황색으로 바뀐다.
export default function Gauge({ label, value, max, text, note, good = false }: Props) {
  const ratio = max > 0 ? value / max : 0
  const state = good ? 'good' : value > max ? 'over' : ratio > 0.85 ? 'near' : 'ok'
  return (
    <div className="gauge" data-state={state}>
      <div className="gauge-head">
        <span className="gauge-label">{label}</span>
        <span className="gauge-value">{text}{state === 'over' ? t('ui.gauge.over') : ''}</span>
      </div>
      <div className="gauge-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} aria-valuetext={text}>
        <div className="gauge-fill" style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%` }} />
      </div>
      {note && <span className="gauge-note">{note}</span>}
    </div>
  )
}
