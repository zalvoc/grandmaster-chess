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
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { updateSettings, useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'

const boardThemes = [
  { value: 'classic', label: 'Classic green · Chess.com', colors: ['#eeeed2', '#769656'] },
  { value: 'tournament', label: 'Tournament blue', colors: ['#e1e9f2', '#6687aa'] },
  { value: 'wood', label: 'Walnut wood', colors: ['#ead4ae', '#986b45'] },
  { value: 'marble', label: 'Marble', colors: ['#e7e8e7', '#858c91'] },
  { value: 'cyberpunk', label: 'Cyberpunk neon', colors: ['#25314b', '#111827'] },
  { value: 'emerald', label: 'Emerald', colors: ['#d8ead8', '#34795b'] },
  { value: 'sand', label: 'Sand', colors: ['#f0dfc0', '#b48a58'] },
  { value: 'graphite', label: 'Dark graphite', colors: ['#69717b', '#303741'] },
] as const

const pieceStyles = [
  { value: 'neo', label: 'Classic Neo' },
  { value: 'wood', label: 'Wooden / dimensional' },
  { value: 'minimal', label: 'Minimalist flat' },
  { value: 'neon', label: 'Neon outline' },
  { value: 'tournament', label: 'Alpha / tournament' },
] as const

const selectClass =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold">{label}</span>
      {children}
    </label>
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2.5 text-sm">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  )
}

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  const settings = useSettings()
  const { sound, language, boardTheme, pieceStyle } = settings
  const [settingsOpen, setSettingsOpen] = useState(false)
  const text = (value: string) => tr(language, value)

  return (
    <header className="mx-auto flex h-14 w-full max-w-[96rem] items-center gap-3 px-3 sm:px-6">
      <Link
        to="/"
        className="flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img src="/favicon.svg" alt="" className="size-7 shrink-0" />
        <span className="wordmark truncate text-[0.6875rem] tracking-wide sm:text-sm">
          GRANDMASTER ANALYZER
        </span>
      </Link>
      <div className="ml-auto flex items-center gap-1">
        {children}
        <div className="flex items-center rounded-lg border border-white/10 bg-white/[0.035] p-0.5" aria-label={text('Language')}>
          {(['ru', 'en'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              aria-pressed={language === lang}
              onClick={() => updateSettings({ language: lang })}
              className={`rounded-md px-2 py-1 text-[0.7rem] font-bold transition-colors ${language === lang ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {lang.toUpperCase()}
            </button>
          ))}
        </div>
        <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={text('Settings')}
              title={text('Settings')}
            >
              <Settings />
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[88dvh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{text('Settings')}</DialogTitle>
              <DialogDescription>{text('Appearance preferences are saved in this browser.')}</DialogDescription>
            </DialogHeader>
            <Tabs defaultValue="board" className="w-full">
              <TabsList className="grid h-auto w-full grid-cols-3">
                <TabsTrigger value="board" className="whitespace-normal py-2 text-xs sm:text-sm">{text('Board & pieces')}</TabsTrigger>
                <TabsTrigger value="gameplay" className="whitespace-normal py-2 text-xs sm:text-sm">{text('Gameplay')}</TabsTrigger>
                <TabsTrigger value="sound" className="whitespace-normal py-2 text-xs sm:text-sm">{text('Sound & interface')}</TabsTrigger>
              </TabsList>

              <TabsContent value="board" className="space-y-5 pt-4">
                <Field label={text('Board theme')}>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {boardThemes.map((theme) => (
                      <button
                        key={theme.value}
                        type="button"
                        onClick={() => updateSettings({ boardTheme: theme.value })}
                        aria-pressed={boardTheme === theme.value}
                        className={`rounded-lg border p-2 text-left transition-colors ${boardTheme === theme.value ? 'border-primary bg-primary/10' : 'border-white/10 hover:bg-white/5'}`}
                      >
                        <span className="mb-2 grid aspect-[2/1] grid-cols-2 overflow-hidden rounded-md">
                          <span style={{ backgroundColor: theme.colors[0] }} />
                          <span style={{ backgroundColor: theme.colors[1] }} />
                        </span>
                        <span className="block text-xs font-semibold">{text(theme.label)}</span>
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label={text('Piece style')}>
                  <select
                    className={selectClass}
                    value={pieceStyle}
                    onChange={(event) => updateSettings({ pieceStyle: event.target.value as typeof pieceStyle })}
                  >
                    {pieceStyles.map((style) => (
                      <option key={style.value} value={style.value}>{text(style.label)}</option>
                    ))}
                  </select>
                </Field>
                <Field label={text('Language')}>
                  <select
                    className={selectClass}
                    value={language}
                    onChange={(event) => updateSettings({ language: event.target.value as 'ru' | 'en' })}
                  >
                    <option value="ru">Русский</option>
                    <option value="en">English</option>
                  </select>
                </Field>
              </TabsContent>

              <TabsContent value="gameplay" className="space-y-3 pt-4">
                <Field label={text('Coordinates')}>
                  <select
                    className={selectClass}
                    value={settings.coordinates}
                    onChange={(event) => updateSettings({ coordinates: event.target.value as typeof settings.coordinates })}
                  >
                    <option value="inside">{text('Inside the board')}</option>
                    <option value="outside">{text('Outside the board')}</option>
                    <option value="off">{text('Hide coordinates')}</option>
                  </select>
                </Field>
                <Toggle label={text('Highlight last move')} checked={settings.highlightLastMove} onChange={(checked) => updateSettings({ highlightLastMove: checked })} />
                <Field label={text('Legal move hints')}>
                  <select className={selectClass} value={settings.legalMoveStyle} onChange={(event) => updateSettings({ legalMoveStyle: event.target.value as typeof settings.legalMoveStyle })}>
                    <option value="dots">{text('Dots')}</option>
                    <option value="rings">{text('Rings')}</option>
                    <option value="off">{text('Off')}</option>
                  </select>
                </Field>
                <Field label={text('Piece animation')}>
                  <select className={selectClass} value={settings.moveAnimation} onChange={(event) => updateSettings({ moveAnimation: event.target.value as typeof settings.moveAnimation })}>
                    <option value="smooth">{text('Smooth')}</option>
                    <option value="instant">{text('Instant')}</option>
                  </select>
                </Field>
                <Toggle label={text('Auto-queen on promotion')} checked={settings.autoQueen} onChange={(checked) => updateSettings({ autoQueen: checked })} />
                <Toggle label={text('Confirm moves')} checked={settings.confirmMove} onChange={(checked) => updateSettings({ confirmMove: checked })} />
              </TabsContent>

              <TabsContent value="sound" className="space-y-4 pt-4">
                <Field label={text('Sound style')}>
                  <select className={selectClass} value={settings.soundStyle} onChange={(event) => updateSettings({ soundStyle: event.target.value as typeof settings.soundStyle, sound: event.target.value !== 'off' })}>
                    <option value="wood">{text('Classic wooden pieces')}</option>
                    <option value="soft">{text('Soft modern')}</option>
                    <option value="off">{text('Sound off')}</option>
                  </select>
                </Field>
                <Field label={`${text('Sound volume')} · ${settings.soundVolume}%`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={settings.soundVolume}
                    onChange={(event) => updateSettings({ soundVolume: Number(event.target.value) })}
                    className="w-full accent-primary"
                  />
                </Field>
                <Toggle label={text('Sound off')} checked={!sound || settings.soundStyle === 'off'} onChange={(checked) => updateSettings({ sound: !checked, soundStyle: checked ? 'off' : 'wood' })} />
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>
        <Button
          variant="ghost"
          size="icon"
          aria-label={sound ? (language === 'ru' ? 'Выключить звук' : 'Mute sounds') : (language === 'ru' ? 'Включить звук' : 'Turn sounds on')}
          aria-pressed={sound}
          title={sound ? (language === 'ru' ? 'Выключить звук' : 'Mute sounds') : (language === 'ru' ? 'Включить звук' : 'Turn sounds on')}
          onClick={() => updateSettings({ sound: !sound, soundStyle: sound ? 'off' : 'wood' })}
        >
          {sound && settings.soundStyle !== 'off' ? <Volume2 /> : <VolumeX />}
        </Button>
      </div>
    </header>
  )
}
