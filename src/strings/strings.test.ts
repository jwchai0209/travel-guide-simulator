import { describe, expect, it } from 'vitest'
import { t, withRo } from './index'

describe('t', () => {
  it('변수 자리를 값으로 바꾼다', () => {
    const text = t('ui.test.guest_info', { name: '가', tags: '나', stamina: 5 })
    expect(text).toContain('가')
    expect(text).not.toContain('{')
  })

  it('없는 키는 키 이름을 그대로 돌려준다', () => {
    expect(t('ui.없는.키')).toBe('ui.없는.키')
  })

  it('값을 주지 않은 변수 자리는 그대로 둔다', () => {
    expect(t('ui.test.guest_info', { name: '가' })).toContain('{tags}')
  })
})

describe('withRo', () => {
  it('받침에 맞는 조사를 붙인다', () => {
    expect(withRo('대중교통')).toBe('대중교통으로')
    expect(withRo('택시')).toBe('택시로')
    expect(withRo('도보')).toBe('도보로')
    expect(withRo('렌터카')).toBe('렌터카로')
    expect(withRo('지하철')).toBe('지하철로')
  })
})
