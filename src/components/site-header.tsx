import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Settings2, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { updateSettings, useSettings } from '@/lib/settings'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  const { sound, boardTheme, pieceStyle } = useSettings()
  const [appearanceOpen, setAppearanceOpen] = useState(false)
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
        <Dialog open={appearanceOpen} onOpenChange={setAppearanceOpen}>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Appearance settings"
              title="Board and piece appearance"
            >
              <Settings2 />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Board appearance</DialogTitle>
              <DialogDescription>
                Choose a board palette and a vector piece set. Your choices are saved in this browser.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <label htmlFor="board-theme" className="text-sm font-semibold">Board theme</label>
              <select
                id="board-theme"
                value={boardTheme}
                onChange={(event) => updateSettings({ boardTheme: event.target.value as typeof boardTheme })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="classic">Classic green · Chess.com</option>
                <option value="wood">Wooden</option>
                <option value="ice">Ice blue</option>
                <option value="neon">Neon dark</option>
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="piece-style" className="text-sm font-semibold">Piece style</label>
              <select
                id="piece-style"
                value={pieceStyle}
                onChange={(event) => updateSettings({ pieceStyle: event.target.value as typeof pieceStyle })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="classic">Classic · Standard</option>
                <option value="flat">Minimal flat</option>
                <option value="outline">Neon outline</option>
              </select>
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
