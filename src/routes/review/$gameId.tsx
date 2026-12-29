import { Link, createFileRoute } from '@tanstack/react-router'
import { BoardSkeleton } from '@/components/game/board-skeleton'
import { MessageCard } from '@/components/game/message-card'
import { ReviewScreen } from '@/components/game/review-screen'
import { Button } from '@/components/ui/button'
import { findGame, useHistory } from '@/lib/history'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

export const Route = createFileRoute('/review/$gameId')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Game review · Grandmaster Analyzer' }] }),
  pendingComponent: BoardSkeleton,
  component: ReviewPage,
})

function ReviewPage() {
  const { gameId } = Route.useParams()
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  const record = findGame(useHistory(), gameId)

  if (!record)
    return (
      <MessageCard title={text("That game isn’t on this device")}>
        <p className="text-sm text-muted-foreground">
          {text('Games are saved in the browser they were played in. Open the review there, or play a new one here.')}
        </p>
        <Button asChild className="h-11 w-full font-bold">
          <Link to="/">{text('Home')}</Link>
        </Button>
      </MessageCard>
    )

  return <ReviewScreen key={record.id} record={record} />
}
