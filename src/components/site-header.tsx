import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Settings2, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { updateSettings, useSettings } from '@/lib/settings'
import { t } from '@/lib/i18n'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const themes = [
  ['classic', 'classicGreen'], ['tournament', 'tournament'], ['wood', 'wood'],
  ['marble', 'marble'], ['cyberpunk', 'cyberpunk'], ['emerald', 'emerald'],
  ['sand', 'sand'], ['graphite', 'graphite'],
] as const
const styles = [
  ['classic', 'classicPieces'], ['wood', 'woodPieces'], ['flat', 'flat'],
  ['outline', 'outline'], ['alpha', 'alpha'],
] as const

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  const settings = useSettings()
  const [open, setOpen] = useState(false)
  return (
    <header className="mx-auto flex h-14 w-full max-w-[96rem] items-center gap-3 px-3 sm:px-6">
      <Link to="/" className="flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <img src="/favicon.svg" alt="" className="size-7 shrink-0" />
        <span className="wordmark truncate text-[0.6875rem] tracking-wide sm:text-sm">Grandmaster Analyzer</span>
      </Link>
      <div className="ml-auto flex items-center gap-1">
        {children}
        <Button variant="ghost" size="sm" onClick={() => updateSettings({ language: settings.language === 'ru' ? 'en' : 'ru' })} aria-label="Switch language">
          {settings.language.toUpperCase()}
        </Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button variant="ghost" size="icon" aria-label={t('settings')} title={t('settings')}><Settings2 /></Button></DialogTrigger>
          <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>{t('settings')}</DialogTitle>
              <DialogDescription>{t('language')} · {settings.language.toUpperCase()}</DialogDescription>
            </DialogHeader>
            <Tabs defaultValue="board" className="w-full">
              <TabsList className="grid h-auto w-full grid-cols-3">
                <TabsTrigger value="board" className="whitespace-normal">{t('board')}</TabsTrigger>
                <TabsTrigger value="game" className="whitespace-normal">{t('gameplay')}</TabsTrigger>
                <TabsTrigger value="sound" className="whitespace-normal">{t('soundUi')}</TabsTrigger>
              </TabsList>
              <TabsContent value="board" className="space-y-4 pt-3">
                <label className="block space-y-1 text-sm font-semibold">{t('theme')}
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3" value={settings.boardTheme} onChange={e => updateSettings({ boardTheme: e.target.value as typeof settings.boardTheme })}>
                    {themes.map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}
                  </select>
                </label>
                <label className="block space-y-1 text-sm font-semibold">{t('pieces')}
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3" value={settings.pieceStyle} onChange={e => updateSettings({ pieceStyle: e.target.value as typeof settings.pieceStyle })}>
                    {styles.map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}
                  </select>
                </label>
              </TabsContent>
              <TabsContent value="game" className="space-y-3 pt-3 text-sm">
                <label className="flex items-center justify-between">{t('coordinates')}<select className="h-9 rounded-md border bg-background px-2" value={settings.coordinates} onChange={e => updateSettings({ coordinates: e.target.value as typeof settings.coordinates })}><option value="inside">{t('inside')}</option><option value="outside">{t('outside')}</option><option value="hidden">{t('off')}</option></select></label>
                <Toggle label={t('lastMove')} checked={settings.highlightLastMove} change={v => updateSettings({ highlightLastMove: v })} />
                <label className="flex items-center justify-between">{t('legalMoves')}<select className="h-9 rounded-md border bg-background px-2" value={settings.legalMoveStyle} onChange={e => updateSettings({ legalMoveStyle: e.target.value as typeof settings.legalMoveStyle })}><option value="dots">{t('dots')}</option><option value="rings">{t('rings')}</option></select></label>
                <label className="flex items-center justify-between">{t('animation')}<select className="h-9 rounded-md border bg-background px-2" value={settings.pieceAnimation} onChange={e => updateSettings({ pieceAnimation: e.target.value as typeof settings.pieceAnimation })}><option value="smooth">{t('smooth')}</option><option value="instant">{t('instant')}</option></select></label>
                <Toggle label={t('autoQueen')} checked={settings.autoQueen} change={v => updateSettings({ autoQueen: v })} />
                <Toggle label={t('confirmMove')} checked={settings.confirmMove} change={v => updateSettings({ confirmMove: v })} />
              </TabsContent>
              <TabsContent value="sound" className="space-y-3 pt-3 text-sm">
                <label className="flex items-center justify-between">{t('language')}<select className="h-9 rounded-md border bg-background px-2" value={settings.language} onChange={e => updateSettings({ language: e.target.value as 'ru' | 'en' })}><option value="ru">Русский</option><option value="en">English</option></select></label>
                <label className="block space-y-2">{t('volume')} · {settings.volume}%
                  <input className="w-full" type="range" min="0" max="100" value={settings.volume} onChange={e => updateSettings({ volume: Number(e.target.value) })} />
                </label>
                <label className="flex items-center justify-between">{t('soundStyle')}<select className="h-9 rounded-md border bg-background px-2" value={settings.soundStyle} onChange={e => updateSettings({ soundStyle: e.target.value as typeof settings.soundStyle, sound: e.target.value !== 'off' })}><option value="wood">{t('wooden')}</option><option value="modern">{t('modern')}</option><option value="off">{t('off')}</option></select></label>
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>
        <Button variant="ghost" size="icon" aria-label="Sound" aria-pressed={settings.sound} title={settings.sound ? 'Mute sounds' : 'Turn sounds on'} onClick={() => updateSettings({ sound: !settings.sound })}>
          {settings.sound ? <Volume2 /> : <VolumeX />}
        </Button>
      </div>
    </header>
  )
}

function Toggle({ label, checked, change }: { label: string; checked: boolean; change: (value: boolean) => void }) {
  return <label className="flex items-center justify-between gap-3">{label}<input type="checkbox" checked={checked} onChange={event => change(event.target.checked)} className="size-4 accent-primary" /></label>
}
