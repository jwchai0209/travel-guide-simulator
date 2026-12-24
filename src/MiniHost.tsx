import MiniGame from './MiniGame'
import MiniStage from './MiniStage'
import { MiniFlow } from './MiniFx'
import { preloadUrls } from './game/miniAssets'
import CardMatch from './CardMatch'
import FruitMerge from './FruitMerge'
import JigsawPuzzle from './JigsawPuzzle'
import MenuBook from './MenuBook'
import SequenceTap from './SequenceTap'
import TopDownRun from './TopDownRun'
import SeafoodFind from './SeafoodFind'
import type { MiniGame as Def } from './game/minigames'

interface Props {
  game: Def
  note?: string
  // 탑뷰 달리기에서 걷는 손님 그림을 고르는 데 쓴다.
  guestId?: string
  // 손님 전신 그림 시트이다. 사진찍기에서 서 있는 손님으로 쓴다.
  guestSheets?: string[]
  // 점수는 0에서 100이다. 체력 계수는 부르는 쪽이 곱한다.
  onDone: (score: number) => void
  onSkip: () => void
}

// 장소의 미니게임을 종류에 맞는 놀이로 열고 무대에 올린다. 새 놀이는 이 분기에 더한다.
export default function MiniHost({ game, note, guestId, guestSheets, onDone, onSkip }: Props) {
  return (
    <MiniStage title={game.name} note={note}>
      <MiniFlow title={game.name} preload={preloadUrls(game, guestSheets)} onDone={onDone} onSkip={onSkip}>
      {game.kind === 'find'
        ? <SeafoodFind rule={game.rule} />
        : game.kind === 'merge'
          ? <FruitMerge rule={game.rule} />
          : game.kind === 'card'
            ? <CardMatch pool={game.pool ?? []} rule={game.rule} />
            : game.kind === 'run'
              ? <TopDownRun theme={game.theme ?? 'pier'} guestId={guestId} rule={game.rule} />
            : game.kind === 'puzzle'
              ? <JigsawPuzzle rule={game.rule} />
            : game.kind === 'menu'
              ? <MenuBook rule={game.rule} />
              : game.kind === 'sequence'
                ? <SequenceTap lamps={game.pool ?? []} rule={game.rule} />
                : <MiniGame game={game} sheets={guestSheets} />}
      </MiniFlow>
    </MiniStage>
  )
}
