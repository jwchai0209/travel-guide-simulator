// 사진찍기 그림 주소이다. 동기화된 사본(src/assets)만 쓴다. 그림이 없으면 undefined이다.
const files = import.meta.glob('../assets/minigame/photo/**/*.{webp,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const photoArt = (path: string): string | undefined => files[`../assets/minigame/photo/${path}.webp`] ?? files[`../assets/minigame/photo/${path}.png`]
