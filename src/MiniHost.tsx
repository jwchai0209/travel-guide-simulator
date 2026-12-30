import MiniGame from './MiniGame'
import MiniStage from './MiniStage'
import { MiniFlow } from './MiniFx'
import { preloadUrls } from './game/miniAssets'
import JigsawPuzzle from './JigsawPuzzle'
import SequenceTap from './SequenceTap'
import TopDownRun from './TopDownRun'
import BalanceGame from './BalanceGame'
import WindingGame from './WindingGame'
import MealGame from './MealGame'
import TrackShot from './TrackShot'
import SteerRun from './SteerRun'
import { helpFor } from './game/stickGames'
import type { StickGame } from './game/stickGames'
import type { MiniEnd } from './game/playLog'
import type { MiniGame as Def } from './game/minigames'

interface Props {
  game: Def
  note?: string
  // 탑뷰 달리기에서 걷는 손님 그림을 고르는 데 쓴다.
  guestId?: string
  // 손님 전신 그림 시트이다. 사진찍기에서 서 있는 손님으로 쓴다.
  guestSheets?: string[]
  // 점수는 0에서 100이다. 체력 계수는 부르는 쪽이 곱한다.
  onDone: (score: number, info?: MiniEnd) => void
  onSkip: () => void
  // 손님의 신뢰와 이번 놀이의 시드이다. 스틱 놀이가 손님의 도움과 코스를 정하는 데 쓴다.
  trust?: number
  playSeed?: number
}

// 스틱 놀이의 도움 종류를 고르는 이름이다. 스틱이 아닌 놀이는 null이다.
const stickOf = (g: Def): StickGame | null => (g.kind === 'balance' ? 'balance' : g.kind === 'winding' ? 'winding' : g.variant === 'track' ? 'tracking' : g.variant === 'steer' ? 'steer' : null)

// 장소의 미니게임을 종류에 맞는 놀이로 열고 무대에 올린다. 새 놀이는 이 분기에 더한다.
export default function MiniHost({ game, note, guestId, guestSheets, onDone, onSkip, trust = 0, playSeed = 1 }: Props) {
  const sg = stickOf(game)
  const help = sg ? helpFor(sg, trust) : null
  return (
    <MiniStage title={game.name} note={note}>
      <MiniFlow title={game.name} preload={preloadUrls(game, guestSheets)} onDone={onDone} onSkip={onSkip} maxSecs={game.kind === 'sequence' || game.kind === 'puzzle' || game.kind === 'meal' ? game.secs : undefined}>
      {game.kind === 'meal'
        ? <MealGame rule={game.rule} seed={playSeed} />
        : game.kind === 'balance'
        ? <BalanceGame rule={game.rule} seed={playSeed} help={help} />
        : game.kind === 'winding'
          ? <WindingGame rule={game.rule} seed={playSeed} help={help} />
          : game.variant === 'track'
            ? <TrackShot rule={game.rule} seed={playSeed} help={help} scene={game.scene} subject={game.subject} />
            : game.variant === 'steer'
              ? <SteerRun rule={game.rule} seed={playSeed} help={help} theme={game.theme} guestId={guestId} guestSheets={guestSheets} />
              : game.kind === 'run'
              ? <TopDownRun theme={game.theme ?? 'pier'} guestId={guestId} rule={game.rule} />
            : game.kind === 'puzzle'
              ? <JigsawPuzzle rule={game.rule} />
            : game.kind === 'sequence'
                ? <SequenceTap lamps={game.pool ?? []} rule={game.rule} />
                : <MiniGame game={game} sheets={guestSheets} />}
      </MiniFlow>
    </MiniStage>
  )
}
