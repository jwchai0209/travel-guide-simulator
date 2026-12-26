// 전망 열차 사진의 세로 배치 기준이다. 새 아트가 오면 이 값만 고친다.
// 배경 그림은 720x1280이고 가까운 쪽 레일 윗면의 세로 위치는 937이다.
export const RAIL_Y = 937 / 1280
// 열차 그림은 1024x384이고 영역 폭에 대한 비율이 TRAIN_W이다. 바퀴 바닥은 그림 높이의 277/384 지점이고 몸통 중심은 200.5/384 지점이다.
export const TRAIN_W = 0.58
export const TRAIN_ASPECT = 384 / 1024
export const WHEEL_Y = 277 / 384
export const BODY_CENTER_Y = 200.5 / 384
// 초점 사각형의 세로 크기이다. 영역 폭에 대한 비율(퍼센트 단위의 cqw)이다.
export const BOX_H_CQW = 34

// 열차 그림의 높이(영역 폭 퍼센트)이다.
export const trainHeightCqw = TRAIN_W * 100 * TRAIN_ASPECT

// 지면 층 안의 세로 위치이다. 바퀴 바닥이 레일에 닿고 사각형 중심이 열차 몸통 중심에 온다.
export const trainTopCss = `calc(${RAIL_Y * 100}% - ${(WHEEL_Y * trainHeightCqw).toFixed(3)}cqw)`
export const boxTopCss = `calc(${RAIL_Y * 100}% - ${(((WHEEL_Y - BODY_CENTER_Y) * trainHeightCqw) + BOX_H_CQW / 2).toFixed(3)}cqw)`
