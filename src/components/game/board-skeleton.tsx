import { Skeleton } from '@/components/ui/skeleton'

/** Same footprint as a game screen, shown until the browser takes over. */
export function BoardSkeleton() {
  return (
    <div className="min-h-dvh pt-14" role="status" aria-label="Loading board">
      <div className="stage">
        <div className="space-y-2">
          <Skeleton className="h-10 w-40" />
          <div className="flex gap-2">
            <Skeleton className="h-(--board) w-(--eval-width)" />
            <Skeleton className="size-(--board)" />
          </div>
          <Skeleton className="h-10 w-40" />
        </div>
        <Skeleton className="stage-panel min-h-60 rounded-[1.125rem]" />
      </div>
    </div>
  )
}
