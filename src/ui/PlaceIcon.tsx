import { mapIconUrl } from '../data/mapAssets'
import Pin from './Pin'

// 꼭 가고 싶은 곳 목록에 쓰는 장소 아이콘이다. 지도에 쓰는 아이콘과 같은 그림이다. 아이콘이 없으면 핀을 보인다.
export default function PlaceIcon({ id, done }: { id: string; done?: boolean }) {
  const url = mapIconUrl(id)
  if (!url) return <Pin state={done ? 'done' : 'required'} />
  return <img className={`place-icon ${done ? 'done' : ''}`} src={url} alt="" aria-hidden="true" />
}
