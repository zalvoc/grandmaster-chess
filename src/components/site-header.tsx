import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Settings, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { updateSettings, useSettings } from '@/lib/settings'

const boardThemes = [
  { value: 'classic', label: 'Classic green · Chess.com' },
  { value: 'wood', label: 'Warm wood' },
  { value: 'ice', label: 'Ice blue' },
  { value: 'neon', label: 'Dark neon' },
] as const

const pieceStyles = [
  { value: 'standard', label: 'Classic · Neo / Standard' },
  { value: 'flat', label: 'Minimal flat SVG' },
  { value: 'outline', label: 'Neon outline SVG' },
] as const

const selectClass =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  const { sound, boardTheme, pieceStyle } = useSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)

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
        <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Appearance settings"
              title="Board and piece settings"
            >
              <Settings />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Board & pieces</DialogTitle>
              <DialogDescription>
                Appearance preferences are saved in this browser.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <label className="block space-y-2">
                <span className="text-sm font-semibold">Board theme</span>
                <select
                  className={selectClass}
                  value={boardTheme}
                  onChange={(event) =>
                    updateSettings({
                      boardTheme: event.target.value as typeof boardTheme,
                    })
                  }
                >
                  {boardThemes.map((theme) => (
                    <option key={theme.value} value={theme.value}>
                      {theme.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-semibold">Piece style</span>
                <select
                  className={selectClass}
                  value={pieceStyle}
                  onChange={(event) =>
                    updateSettings({
                      pieceStyle: event.target.value as typeof pieceStyle,
                    })
                  }
                >
                  {pieceStyles.map((style) => (
                    <option key={style.value} value={style.value}>
                      {style.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </DialogContent>
        </Dialog>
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
