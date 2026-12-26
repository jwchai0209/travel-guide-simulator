// 전망 열차 선로 정렬 측정. 빌드 후 미리보기 서버(npm run preview)를 띄우고 실행한다.
// 사용: PW_DIR=playwright-core가 있는 폴더 node e2e/photo-train-track.mjs 주소 태그 출력폴더
import { createRequire } from 'node:module'
const req = createRequire((process.env.PW_DIR ?? process.cwd()) + '/x.js')
const { chromium } = req('playwright-core')
const sharp = createRequire(process.cwd() + '/package.json')('sharp')
const OUT = process.argv[4] || 'e2e/out'
const URL = process.argv[2] || 'http://localhost:4173'
const tag = process.argv[3] || 'art'
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const sizes = [[320, 568], [390, 844], [412, 850], [840, 960]]
const RAIL_NEAR = 937, RAIL_FAR = 875, WHEEL = 277 / 384, BODY_TOP = 124 / 384, BODY_BOT = 277 / 384
const rows = []
for (const [w, h] of sizes) {
  for (const target of [0.2, 0.5, 0.8]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })
    const p = await ctx.newPage()
    await p.clock.install({ time: 0 })
    await p.goto(`${URL}/?page=test&test=1`); await p.clock.runFor(100)
    await p.locator('select').selectOption('scenic-train')
    await p.getByRole('button', { name: /미니게임 시작/ }).click()
    for (let i = 0; i < 60; i++) { await p.waitForTimeout(60); await p.clock.runFor(100); if (await p.locator('.photo-view').count()) break }
    await p.clock.runFor(200)
    for (let i = 0; i < 700; i++) { const x = await p.evaluate(() => { const e = document.querySelector('.photo-train'); return e ? parseFloat(e.style.left) / 100 : -9 }); if (x >= target) break; await p.clock.runFor(16) }
    const m = await p.evaluate(() => {
      const v = document.querySelector('.photo-view').getBoundingClientRect()
      const tr = document.querySelector('.photo-train'); const im = tr.querySelector('img'); const r = (im ?? tr).getBoundingClientRect()
      const bx = document.querySelector('.photo-box').getBoundingClientRect()
      return { v: [v.left, v.top, v.width, v.height], train: [r.left, r.top, r.width, r.height], hasImg: !!im, box: [bx.left, bx.top, bx.width, bx.height] }
    })
    const [vl, vt, vw, vh] = m.v
    const B = 3; const s = Math.max((vw - 2 * B) / 720, (vh - 2 * B) / 1280); const offY = B + (vh - 2 * B - 1280 * s) / 2
    const railNear = vt + offY + RAIL_NEAR * s, railFar = vt + offY + RAIL_FAR * s
    const [, tt, , th] = m.train
    const wheelBottom = tt + WHEEL * th, bodyCenter = tt + ((BODY_TOP + BODY_BOT) / 2) * th
    const boxCenter = m.box[1] + m.box[3] / 2
    const row = { size: `${w}x${h}`, view: `${Math.round(vw)}x${Math.round(vh)}`, x: target, 바퀴바닥: Math.round(wheelBottom), 가까운레일: Math.round(railNear), 먼레일: Math.round(railFar), 바퀴와가까운레일차이: Math.round(wheelBottom - railNear), 열차중심: Math.round(bodyCenter), 사각형중심: Math.round(boxCenter), 사각형과열차중심차이: Math.round(boxCenter - bodyCenter), hasImg: m.hasImg }
    rows.push(row)
    const buf = await p.screenshot({ clip: { x: Math.max(0, vl - 4), y: Math.max(0, vt - 4), width: Math.min(w - Math.max(0, vl - 4), vw + 8), height: vh + 8 } })
    await sharp(buf).webp({ quality: 80 }).toFile(`${OUT}/${tag}-${w}x${h}-x${Math.round(target * 100)}.webp`)
    await ctx.close()
  }
}
console.table(rows)
const bad = rows.filter((r) => Math.abs(r['바퀴와가까운레일차이']) > 3 || Math.abs(r['사각형과열차중심차이']) > 3)
if (bad.length) { console.log('정렬 실패', bad.length, '건'); process.exitCode = 1 } else console.log('정렬 통과')
await b.close()
