import { Link } from '@tanstack/react-router'
import { Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { updateSettings, useSettings } from '@/lib/settings'

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  const { sound } = useSettings()
  return (
    <header className="mx-auto flex h-14 w-full max-w-[96rem] items-center gap-3 px-3 sm:px-6">
      <Link
        to="/"
        className="flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img src="/favicon.svg" alt="" className="size-7 shrink-0" />
        <span className="wordmark truncate text-[0.6875rem] tracking-wide sm:text-sm">
          Grandmaster Analyzer
        </span>
      </Link>
      <div className="ml-auto flex items-center gap-1">
        {children}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Sound"
          aria-pressed={sound}
          title={sound ? 'Mute sounds' : 'Turn sounds on'}
          onClick={() => updateSettings({ sound: !sound })}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </Button>
      </div>
    </header>
  )
}
