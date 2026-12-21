import { t } from '../strings'
import type { Tag } from './types'

// 태그 표시 이름의 문구 키이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
export const TAG_KEY: Record<Tag, string> = {
  food: 'ui.tag.food',
  shopping: 'ui.tag.shopping',
  photo: 'ui.tag.photo',
  nature: 'ui.tag.nature',
  rest: 'ui.tag.rest',
  history: 'ui.tag.history',
  family: 'ui.tag.family',
  experience: 'ui.tag.experience',
}

// 태그의 표시 이름이다. 알 수 없는 값은 그대로 돌려준다.
export const tagLabel = (tag: string): string => (tag in TAG_KEY ? t(TAG_KEY[tag as Tag]) : tag)
