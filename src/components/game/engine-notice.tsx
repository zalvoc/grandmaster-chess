import { Button } from '@/components/ui/button'
import { analysis } from '@/lib/engine/analysis'
import type { AnalysisStatus } from '@/lib/engine/analysis'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

/** Says so when the engine is still downloading or couldn't be reached. */
export function EngineNotice({ status }: { status: AnalysisStatus }) {
  const { language } = useSettings()
  const text = (value: string) => tr(language, value)
  if (status === 'loading')
    return (
      <p
        role="status"
        className="animate-pulse text-xs text-muted-foreground motion-reduce:animate-none"
      >
        {text('Downloading Stockfish. Grades appear once it’s ready.')}
      </p>
    )
  if (status === 'error')
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-lg border border-blunder/50 bg-blunder/10 px-3 py-2 text-xs"
      >
        {text('Stockfish couldn’t load, so moves aren’t being graded.')}
        <Button size="xs" variant="secondary" onClick={analysis.retry}>
          {text('Try again')}
        </Button>
      </div>
    )
  return null
}
