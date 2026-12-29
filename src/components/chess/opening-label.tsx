import type { Ply } from '@/lib/chess/types'
import { identifyOpening } from '@/lib/chess/openings'
import { useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

export function OpeningLabel({ plies }: { plies: Ply[] }) {
  const { language } = useSettings()
  const opening = identifyOpening(plies, language)
  if (!opening) return null
  return (
    <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2 text-xs text-muted-foreground">
      <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[0.65rem] font-semibold tracking-wide">
        {opening.eco}
      </span>
      <span className="font-medium text-foreground/80">{opening.name}</span>
      <span className="ml-auto text-[0.65rem] uppercase tracking-[0.12em]">{tr(language, 'Opening')}</span>
    </div>
  )
}
