// RES-UI 리소스 경로 모음이다. 패널 질감과 버튼과 의뢰서와 영수증 배경은 CSS에서 직접 쓴다. 글자는 리소스 안에 없다. 표시 문장은 스트링 파일에서 가져온다.
import ticketBusiness from '../assets/ui/RES-UI-04-business.png'
import ticketEconomy1 from '../assets/ui/RES-UI-04-economy1.png'
import ticketEconomy2 from '../assets/ui/RES-UI-04-economy2.png'
import ticketEconomy3 from '../assets/ui/RES-UI-04-economy3.png'
import stampFlight from '../assets/ui/RES-UI-07-stamp-flight.png'
import stampPort from '../assets/ui/RES-UI-07-stamp-port.png'
import stampHills from '../assets/ui/RES-UI-07-stamp-hills.png'
import stampSea from '../assets/ui/RES-UI-07-stamp-sea.png'
import stampTour from '../assets/ui/RES-UI-07-stamp-tour.png'
import stampHeart from '../assets/ui/RES-UI-07-stamp-heart.png'
import stickerSail from '../assets/ui/RES-UI-07-sticker-sail.png'
import stickerCamera from '../assets/ui/RES-UI-07-sticker-camera.png'
import stickerCafe from '../assets/ui/RES-UI-07-sticker-cafe.png'
import stickerStar from '../assets/ui/RES-UI-07-sticker-star.png'
import stickerBag from '../assets/ui/RES-UI-07-sticker-bag.png'
import stickerFish from '../assets/ui/RES-UI-07-sticker-fish.png'
import badgeS from '../assets/ui/RES-UI-08-S.png'
import badgeA from '../assets/ui/RES-UI-08-A.png'
import badgeB from '../assets/ui/RES-UI-08-B.png'
import badgeC from '../assets/ui/RES-UI-08-C.png'
import badgeD from '../assets/ui/RES-UI-08-D.png'
import badgeF from '../assets/ui/RES-UI-08-F.png'
import pinDefault from '../assets/ui/RES-UI-11-default.png'
import pinSelected from '../assets/ui/RES-UI-11-selected.png'
import pinRequired from '../assets/ui/RES-UI-11-required.png'
import pinComplete from '../assets/ui/RES-UI-11-complete.png'

export const ticketBg = { business: ticketBusiness, economy1: ticketEconomy1, economy2: ticketEconomy2, economy3: ticketEconomy3 } as const
export const stamps = { flight: stampFlight, port: stampPort, hills: stampHills, sea: stampSea, tour: stampTour, heart: stampHeart } as const
export const stickers = { sail: stickerSail, camera: stickerCamera, cafe: stickerCafe, star: stickerStar, bag: stickerBag, fish: stickerFish } as const
export const gradeBadge = { S: badgeS, A: badgeA, B: badgeB, C: badgeC, D: badgeD, F: badgeF } as const
export const pinSkin = { default: pinDefault, selected: pinSelected, required: pinRequired, done: pinComplete } as const

// 취향 태그에 맞는 스티커이다. 없는 태그는 별 스티커를 쓴다.
const tagSticker: Record<string, keyof typeof stickers> = { photo: 'camera', food: 'fish', rest: 'cafe', nature: 'sail', family: 'bag' }
export const stickerOfTag = (tag: string) => stickers[tagSticker[tag] ?? 'star']
