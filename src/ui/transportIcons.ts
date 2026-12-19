import walk from '../../assets/transport/walk.png'
import transit from '../../assets/transport/transit.png'
import taxi from '../../assets/transport/taxi.png'
import rental from '../../assets/transport/rental.png'

// 이동수단 아이콘이다. 키는 transport.json의 수단 id이다.
export const modeIcons: Record<string, string> = { walk, transit, taxi, rental }
