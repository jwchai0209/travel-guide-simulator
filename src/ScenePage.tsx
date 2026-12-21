import { useMemo, useState } from 'react'
import { VARIANTS, castFor, scenes } from './data/scenes'
import Scene from './ui/Scene'
import { t } from './strings'

// 장면 이름 문구 키이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
const NAME_KEYS: Record<string, string> = {
  'family-walk': 'ui.scene.name.family-walk',
  'family-joy': 'ui.scene.name.family-joy',
  'family-disappointment': 'ui.scene.name.family-disappointment',
  'couple-walk': 'ui.scene.name.couple-walk',
}

// 협동 장면 시제품 페이지이다. 주소에 page=scene이 있을 때만 열린다. 게임 흐름과 분리되어 있다.
export default function ScenePage() {
  // 주소의 scene과 variant와 flip과 paused와 guides로 처음 상태를 정한다. 같은 화면을 다시 열 때 쓴다.
  const q = useMemo(() => new URLSearchParams(window.location.search), [])
  const [sceneId, setSceneId] = useState(scenes.find((s) => s.id === q.get('scene'))?.id ?? scenes[0].id)
  const [variant, setVariant] = useState([...VARIANTS, 'random'].includes(q.get('variant') ?? '') ? q.get('variant')! : '01')
  const [flip, setFlip] = useState(q.get('flip') === '1')
  const [paused, setPaused] = useState(q.get('paused') === '1')
  const [guides, setGuides] = useState(q.get('guides') === '1')
  const [seed, setSeed] = useState(0)
  const scene = scenes.find((s) => s.id === sceneId) ?? scenes[0]
  // 변형을 다시 뽑는 단추가 있어 seed가 바뀔 때만 새로 뽑는다.
  const cast = useMemo(() => castFor(scene, variant), [scene, variant, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="desk-screen scene-page">
      <h1 className="desk-title">{t('ui.scene.title')}</h1>
      <p>{t('ui.scene.help')}</p>
      <div className="scene-controls">
        <label>{t('ui.scene.pick')}
          <select value={sceneId} onChange={(e) => setSceneId(e.target.value)}>
            {scenes.map((s) => <option key={s.id} value={s.id}>{t(NAME_KEYS[s.id] ?? s.id)}</option>)}
          </select>
        </label>
        <label>{t('ui.scene.variant')}
          <select value={variant} onChange={(e) => setVariant(e.target.value)}>
            {[...VARIANTS, 'random'].map((v) => <option key={v} value={v}>{v === 'random' ? t('ui.scene.random') : v}</option>)}
          </select>
        </label>
        {variant === 'random' && <button type="button" onClick={() => setSeed((n) => n + 1)}>{t('ui.scene.reroll')}</button>}
        <label><input type="checkbox" checked={flip} onChange={(e) => setFlip(e.target.checked)} />{t('ui.scene.flip')}</label>
        <label><input type="checkbox" checked={paused} onChange={(e) => setPaused(e.target.checked)} />{t('ui.scene.paused')}</label>
        <label><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />{t('ui.scene.guides')}</label>
      </div>
      <div className="scene-stage">
        <Scene scene={scene} cast={cast} flip={flip} paused={paused} guides={guides} />
      </div>
      <ul className="scene-cast">
        {scene.members.map((m) => <li key={m.role}>{m.role} {cast[m.role]} x {m.x} y {m.y} z {m.z}</li>)}
      </ul>
    </main>
  )
}
