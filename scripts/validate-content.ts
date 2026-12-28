// 콘텐츠 검증 스크립트. 빌드 전에 실행한다. 오류가 있으면 종료 코드 1로 빌드를 멈춘다.
// 경고는 이후 세션에서 규격으로 옮길 항목이다. 빌드를 멈추지 않는다.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.cwd()
const errors: string[] = []
const warnings: string[] = []
const readJson = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'))
const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
const HANGUL = /[가-힣ㄱ-ㅎㅏ-ㅣ]/
const IMAGE_RE = /\.(png|jpe?g|webp|avif|gif|svg)$/i

const checkDuplicates = (label: string, ids: string[]) => {
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) errors.push(`중복 식별자 ${label}: ${id}`)
    seen.add(id)
  }
}
// 식별자 형식. 소문자와 숫자와 하이픈만 쓴다. 숙소 조합 식별자는 지역-종류 형태이다.
const checkIdFormat = (label: string, ids: string[], file: string) => {
  for (const id of ids) {
    if (!ID_RE.test(id)) errors.push(`식별자 형식 오류 ${label} ${id} (${file})`)
  }
}

const idFiles: [string, string, (d: any) => string[]][] = [
  ['city', 'src/data/cities.json', (d) => d.map((x: any) => x.id)],
  ['zone', 'src/data/zones.json', (d) => d.zones.map((x: any) => x.id)],
  ['place', 'src/data/places.json', (d) => d.map((x: any) => x.id)],
  ['guest', 'src/data/guests.json', (d) => d.map((x: any) => x.id)],
  ['event', 'src/data/events.json', (d) => d.map((x: any) => x.id)],
  ['lodging-type', 'src/data/lodgings.json', (d) => d.types.map((x: any) => x.id)],
  ['transport', 'src/data/transport.json', (d) => d.modes.map((x: any) => x.id)],
]
const ids: Record<string, string[]> = {}
for (const [label, file, pick] of idFiles) {
  const list = pick(readJson(file))
  ids[label] = list
  checkDuplicates(label, list)
  checkIdFormat(label, list, file)
}
for (const ev of readJson('src/data/events.json')) checkDuplicates(`event ${ev.id} choice`, (ev.choices ?? []).map((c: any) => c.id))

// 참조 무결성
const zoneSet = new Set(ids.zone)
const places = readJson('src/data/places.json')
for (const p of places) {
  if (!zoneSet.has(p.zoneId)) errors.push(`장소 ${p.id}의 zoneId ${p.zoneId}가 구역에 없다`)
  if (!ids.city.includes(p.cityId)) errors.push(`장소 ${p.id}의 cityId ${p.cityId}가 도시에 없다`)
}
for (const l of readJson('src/data/lodgings.json').lodgings) {
  if (!ids['lodging-type'].includes(l.typeId)) errors.push(`숙소 typeId ${l.typeId}가 종류에 없다`)
  if (!zoneSet.has(l.zoneId)) errors.push(`숙소 zoneId ${l.zoneId}가 구역에 없다`)
}

// 빠진 리소스 파일. 장소 그림은 src/assets/places 아래에 있어야 한다.
const placeImageDir = 'src/assets/places'
const fallbackPlaces: string[] = []
for (const p of places) if (!existsSync(join(root, placeImageDir, p.image))) fallbackPlaces.push(p.id)
if (fallbackPlaces.length) warnings.push(`장소 그림 파일이 없어 대체 이미지를 쓴다 ${fallbackPlaces.length}곳: ${fallbackPlaces.join(', ')}`)

// 미니게임 장소 스킨. 모든 장소에 스킨이 있고 사진 변형과 달리기 바닥이 올바른 값이어야 한다.
{
  const skins = readJson('src/data/miniSkins.json')
  const placeIds: string[] = readJson('src/data/places.json').map((p: any) => p.id)
  const photoVariants = ['guest', 'landmark', 'passerby', 'passing']
  const themes = ['pier', 'coast', 'alley']
  for (const id of placeIds) if (!skins[id]) errors.push(`미니게임 스킨이 없는 장소 ${id} (miniSkins.json)`)
  for (const [id, sk] of Object.entries<any>(skins)) {
    if (!placeIds.includes(id)) errors.push(`miniSkins.json 에 없는 장소 ${id}`)
    if (!sk.scene || !sk.subject) errors.push(`스킨 ${id} 의 scene 이나 subject 가 비었다`)
    if (!photoVariants.includes(sk.photo)) errors.push(`스킨 ${id} 의 사진 변형 ${sk.photo}`)
    if (!themes.includes(sk.theme)) errors.push(`스킨 ${id} 의 달리기 바닥 ${sk.theme}`)
  }
}

// 스트링 키. 구조는 src/strings/<언어>/<분류>.json 이다. 분류는 ui와 minigame과 dialogue이다.
// 언어마다 키가 서로 같아야 하고, 화면 코드가 쓰는 UI 스트링 키가 한국어 파일에 있어야 한다.
const stringsDir = join(root, 'src/strings')
const CATEGORIES = ['ui', 'minigame', 'dialogue']
const koKeys = new Set<string>()
if (existsSync(stringsDir)) {
  const langs = readdirSync(stringsDir).filter((f) => statSync(join(stringsDir, f)).isDirectory())
  const byLang: Record<string, Set<string>> = {}
  for (const lang of langs) {
    byLang[lang] = new Set()
    for (const cat of CATEGORIES) {
      const file = join(stringsDir, lang, `${cat}.json`)
      if (!existsSync(file)) { errors.push(`스트링 파일이 없다 src/strings/${lang}/${cat}.json`); continue }
      for (const [k, v] of Object.entries<string>(JSON.parse(readFileSync(file, 'utf8')))) {
        if (!k.startsWith(`${cat}.`)) errors.push(`스트링 키 접두어 오류 ${k} (src/strings/${lang}/${cat}.json). ${cat}. 로 시작해야 한다`)
        if (typeof v !== 'string' || v === '') errors.push(`빈 스트링 ${k} (src/strings/${lang}/${cat}.json)`)
        byLang[lang].add(k)
      }
    }
  }
  const all = new Set(Object.values(byLang).flatMap((s) => [...s]))
  for (const [lang, set] of Object.entries(byLang)) for (const k of all) if (!set.has(k)) errors.push(`빠진 스트링 키 ${k} (src/strings/${lang})`)
  for (const k of byLang.ko ?? []) koKeys.add(k)
  // 코드가 쓰는 UI 스트링과 미니게임 스트링 키 검사. 따옴표 안의 ui. 또는 minigame. 으로 시작하는 값을 키로 본다.
  const listSrc = (dir: string): string[] => readdirSync(join(root, dir)).flatMap((f) => {
    const rel = `${dir}/${f}`
    if (statSync(join(root, rel)).isDirectory()) return f === 'strings' || f === 'assets' ? [] : listSrc(rel)
    return /\.tsx?$/.test(f) ? [rel] : []
  })
  const used = new Set<string>()
  for (const f of listSrc('src')) {
    const text = readFileSync(join(root, f), 'utf8')
    for (const m of text.matchAll(/['"`]((?:ui|minigame)\.[a-z0-9_.-]+)['"`]/g)) {
      used.add(m[1])
      if (!koKeys.has(m[1])) errors.push(`빠진 ${m[1].split('.')[0] === 'ui' ? 'UI' : '미니게임'} 스트링 키 ${m[1]} (${f})`)
    }
  }
  for (const k of koKeys) if ((k.startsWith('ui.') || k.startsWith('minigame.')) && !used.has(k)) warnings.push(`쓰지 않는 스트링 키 ${k}`)
} else errors.push('src/strings 폴더가 없다')

// 좌표. 지도 구역 좌표는 viewBox 안에 있어야 한다. 0에서 1 사이로 옮기는 일은 지도 세션에서 한다.
const map = readJson('src/data/mapRegions.json')
const [vw, vh] = map.viewBox as [number, number]
const regionKeys = Object.keys(map.regions)
let normalized = 0
for (const [key, pts] of Object.entries<[number, number][]>(map.regions)) {
  for (const [x, y] of pts) {
    if (x < 0 || y < 0 || x > vw || y > vh) errors.push(`좌표 범위 오류 ${key}: (${x}, ${y}) viewBox ${vw}x${vh}`)
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) normalized++
  }
}
const regionSet = new Set(regionKeys)
for (const id of [...ids.place, ...readJson('src/data/lodgings.json').lodgings.map((l: any) => `${l.zoneId}-${l.typeId}`)]) {
  // 장소와 숙소 중 지도에 없는 것은 목록으로만 알린다.
  if (!regionSet.has(id)) warnings.push(`지도 구역에 없는 식별자 ${id}`)
}
if (normalized === 0) warnings.push(`지도 좌표가 0에서 1 사이 값이 아니다. 현재 기준은 ${vw}x${vh}이다. 정식 지도 1792x1344 기준 이전은 지도 세션에서 한다`)

// 협동 장면 검증. 장면의 시트와 동작이 assets/sprite 에 있는지 본다.
const SCENE_ANIMS = new Set(['walk', 'talk', 'joy', 'disappointment'])
const scenes = readJson('src/data/scenes.json') as any[]
checkDuplicates('scene', scenes.map((s) => s.id))
checkIdFormat('scene', scenes.map((s) => s.id), 'src/data/scenes.json')
for (const s of scenes) {
  if (!ids.guest.includes(s.guest)) warnings.push(`장면 ${s.id}의 guest ${s.guest}가 손님 목록에 없다`)
  if (!SCENE_ANIMS.has(s.anim)) errors.push(`장면 ${s.id}의 동작 ${s.anim}이 올바르지 않다`)
  if (!(s.width > 0 && s.height > 0 && s.fps > 0)) errors.push(`장면 ${s.id}의 width와 height와 fps는 0보다 커야 한다`)
  if (!s.members?.length) errors.push(`장면 ${s.id}에 구성원이 없다`)
  const roles = new Set<string>()
  for (const m of s.members ?? []) {
    if (roles.has(m.role)) errors.push(`장면 ${s.id}에 역할 ${m.role}이 두 번 있다`)
    roles.add(m.role)
    for (const key of ['x', 'y', 'z', 'phase']) {
      if (typeof m[key] !== 'number' || !Number.isFinite(m[key])) errors.push(`장면 ${s.id} ${m.role}의 ${key}가 숫자가 아니다`)
    }
    if (m.phase < 0 || m.phase > 1) errors.push(`장면 ${s.id} ${m.role}의 phase는 0에서 1 사이이다`)
    if (m.x < 0 || m.x > s.width) errors.push(`장면 ${s.id} ${m.role}의 x가 장면 폭 밖이다`)
    for (const variant of ['01', '02', '03', '04']) {
      const sheet = `assets/sprite/${m.base}-${variant}/${s.anim}.png`
      if (!existsSync(join(root, sheet))) errors.push(`장면 ${s.id} ${m.role}의 시트가 없다 ${sheet}`)
    }
  }
}

// 파일명 한글과 정해진 폴더 밖 이미지
const skipDirs = new Set(['node_modules', '.git', 'dist', '.vercel', '.preview', '.dashboard'])
const imageHomes = ['src/assets', 'public', 'assets']
const walk = (dir: string, out: string[] = []) => {
  for (const name of readdirSync(dir)) {
    if (skipDirs.has(name)) continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full, out)
    else out.push(relative(root, full))
  }
  return out
}
const hangulPaths: string[] = []
const strayImages: string[] = []
for (const f of walk(root)) {
  if (!/\.(png|jpe?g|webp|avif|gif|svg|mp4|webm)$/i.test(f)) continue
  if (HANGUL.test(f)) hangulPaths.push(f)
  const inHome = imageHomes.some((h) => f.startsWith(h + '/'))
  if (!inHome || (f.startsWith('assets/') && !f.slice(7).includes('/')) || (IMAGE_RE.test(f) && !f.includes('/'))) strayImages.push(f)
}
if (hangulPaths.length) warnings.push(`한글이 든 리소스 경로 ${hangulPaths.length}개. 이름 변경 세션에서 바꾼다. 예: ${hangulPaths[0]}`)
if (strayImages.length) warnings.push(`정해진 폴더 밖 이미지 ${strayImages.length}개. 예: ${strayImages.slice(0, 3).join(', ')}`)

const strict = process.argv.includes('--strict')
console.log(`콘텐츠 검증: 도시 ${ids.city.length}, 구역 ${ids.zone.length}, 장소 ${ids.place.length}, 손님 ${ids.guest.length}, 이벤트 ${ids.event.length}, 장면 ${scenes.length}`)
for (const w of warnings) console.log(`경고 ${w}`)
for (const e of errors) console.error(`오류 ${e}`)
if (errors.length || (strict && warnings.length)) {
  console.error(`검증 실패. 오류 ${errors.length}개${strict ? `, 경고 ${warnings.length}개` : ''}`)
  process.exit(1)
}
console.log('검증 통과')
