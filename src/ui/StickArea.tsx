import { t } from '../strings'
import type { StickVisual } from './useStick'

interface Props {
  padProps: Record<string, unknown>
  visual: StickVisual | null
  hint: string
}

// 스틱을 끄는 영역이다. 누른 자리에 고리가 뜨고 손잡이가 따라온다. 손을 떼면 놓는 동작이다.
export default function StickArea({ padProps, visual, hint }: Props) {
  return (
    <div className="stick-pad" role="group" aria-label={t('minigame.stick.pad_label')} {...padProps}>
      {!visual && <span className="stick-hint">{hint}</span>}
      {visual && (
        <>
          <span className="stick-ring" style={{ left: visual.ox, top: visual.oy }} />
          <span className="stick-knob" style={{ left: visual.kx, top: visual.ky }} />
        </>
      )}
    </div>
  )
}
