import { describe, expect, it } from 'vitest'
import { BODY_CENTER_Y, BOX_H_CQW, RAIL_Y, WHEEL_Y, boxTopCss, trainHeightCqw, trainTopCss } from './photoLayout'

describe('전망 열차 세로 배치', () => {
  it('바퀴 바닥이 레일 위이고 사각형 중심이 몸통 중심이다', () => {
    const cqw = 3.6 // 폭 360 기준 1cqw
    const h = 1280 * (360 / 720) // 지면 층 높이
    const px = (css: string) => { const m = /calc\(([\d.]+)% - ([\d.]+)cqw\)/.exec(css)!; return (Number(m[1]) / 100) * h - Number(m[2]) * cqw }
    const trainTop = px(trainTopCss)
    const wheel = trainTop + WHEEL_Y * trainHeightCqw * cqw
    expect(Math.abs(wheel - RAIL_Y * h)).toBeLessThan(0.5)
    const boxCenter = px(boxTopCss) + (BOX_H_CQW / 2) * cqw
    const bodyCenter = trainTop + BODY_CENTER_Y * trainHeightCqw * cqw
    expect(Math.abs(boxCenter - bodyCenter)).toBeLessThan(0.5)
  })
})
