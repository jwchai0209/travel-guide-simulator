import MiniGame from './MiniGame'
import MiniStage from './MiniStage'
import { MiniFlow } from './MiniFx'
import CardMatch from './CardMatch'
import FruitMerge from './FruitMerge'
import JigsawPuzzle from './JigsawPuzzle'
import OrderMemory from './OrderMemory'
import SequenceTap from './SequenceTap'
import TopDownRun from './TopDownRun'
import SeafoodFind from './SeafoodFind'
import type { MiniGame as Def } from './game/minigames'

interface Props {
  game: Def
  note?: string
  // 탑뷰 달리기에서 걷는 손님 그림을 고르는 데 쓴다.
  guestId?: string
  // 점수는 0에서 100이다. 체력 계수는 부르는 쪽이 곱한다.
  onDone: (score: number) => void
  onSkip: () => void
}

// 장소의 미니게임을 종류에 맞는 놀이로 열고 무대에 올린다. 새 놀이는 이 분기에 더한다.
export default function MiniHost({ game, note, guestId, onDone, onSkip }: Props) {
  return (
    <MiniStage title={game.name} note={note}>
      <MiniFlow title={game.name} onSkip={onSkip}>
      {game.kind === 'find'
        ? <SeafoodFind rule={game.rule} onDone={onDone} onSkip={onSkip} />
        : game.kind === 'merge'
          ? <FruitMerge rule={game.rule} onDone={onDone} onSkip={onSkip} />
          : game.kind === 'card'
            ? <CardMatch pool={game.pool ?? []} rule={game.rule} onDone={onDone} onSkip={onSkip} />
            : game.kind === 'run'
              ? <TopDownRun theme={game.theme ?? 'pier'} guestId={guestId} rule={game.rule} onDone={onDone} onSkip={onSkip} />
            : game.kind === 'puzzle'
              ? <JigsawPuzzle rule={game.rule} onDone={onDone} onSkip={onSkip} />
            : game.kind === 'order'
              ? <OrderMemory game={game} rule={game.rule} onDone={onDone} onSkip={onSkip} />
              : game.kind === 'sequence'
                ? <SequenceTap lamps={game.pool ?? []} rule={game.rule} onDone={onDone} onSkip={onSkip} />
                : <MiniGame game={game} guestId={guestId} onDone={onDone} onSkip={onSkip} />}
      </MiniFlow>
    </MiniStage>
  )
}
