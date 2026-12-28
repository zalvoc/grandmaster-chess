import { Button } from '@/components/ui/button'
import { analysis } from '@/lib/engine/analysis'
import type { AnalysisStatus } from '@/lib/engine/analysis'

/** Says so when the engine is still downloading or couldn't be reached. */
export function EngineNotice({ status }: { status: AnalysisStatus }) {
  if (status === 'loading')
    return (
      <p
        role="status"
        className="animate-pulse text-xs text-muted-foreground motion-reduce:animate-none"
      >
        Downloading Stockfish. Grades appear once it’s ready.
      </p>
    )
  if (status === 'error')
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-lg border border-blunder/50 bg-blunder/10 px-3 py-2 text-xs"
      >
        Stockfish couldn’t load, so moves aren’t being graded.
        <Button size="xs" variant="secondary" onClick={analysis.retry}>
          Try again
        </Button>
      </div>
    )
  return null
}
