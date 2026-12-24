// 탑뷰 달리기의 장소별 장애물과 목적지와 바닥 묶음이다. 그림이 없으면 이모지로 대신한다.
export interface RunTheme { obstacles: { id: string; emoji: string }[]; goal: string; goalEmoji: string; floor: string }
export const RUN_THEMES: Record<string, RunTheme> = {
  pier: { obstacles: [{ id: 'rope-coil', emoji: '🪢' }, { id: 'barrel', emoji: '🛢️' }, { id: 'gull', emoji: '🐦' }], goal: 'pier-goal', goalEmoji: '🚢', floor: 'pier' },
  coast: { obstacles: [{ id: 'cone', emoji: '🚧' }, { id: 'bike', emoji: '🚲' }, { id: 'sand', emoji: '🏖️' }], goal: 'coast-goal', goalEmoji: '🛖', floor: 'coast' },
  alley: { obstacles: [{ id: 'pot', emoji: '🪴' }, { id: 'moped', emoji: '🛵' }, { id: 'cat', emoji: '🐈' }], goal: 'alley-goal', goalEmoji: '🏪', floor: 'alley' },
}
