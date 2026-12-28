import { createFileRoute } from '@tanstack/react-router'
import { BoardSkeleton } from '@/components/game/board-skeleton'
import { LocalGame } from '@/components/game/local-game'

export const Route = createFileRoute('/play/local')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Pass & play · Grandmaster Analyzer' }] }),
  pendingComponent: BoardSkeleton,
  component: LocalGame,
})
