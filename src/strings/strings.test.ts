import { describe, expect, it } from 'vitest'
import { t } from './index'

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
