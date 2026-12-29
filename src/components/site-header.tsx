import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Settings, Volume2, VolumeX, UserRound, Trophy, BookOpen, ShieldCheck } from 'lucide-react'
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
import { Input } from '@/components/ui/input'
import {
  getPlayerTitle,
  updatePlayerProfile,
  usePlayerProfile,
} from '@/lib/player-profile'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { updateSettings, useSettings } from '@/lib/settings'
import { tr } from '@/lib/i18n'
import { Progress } from '@/components/ui/progress'
import { ACHIEVEMENTS, achievementProgress, replaceAchievementState, useAchievements } from '@/lib/achievements'
import { useHistory } from '@/lib/history'
import { identifyOpening } from '@/lib/chess/openings'
import { replay } from '@/lib/chess/game'
import { AccountPanel } from '@/components/account-panel'
import { readCloudProfile, useCloudAccount, writeCloudProfile } from '@/lib/cloud-account'
import type { PlayerProfile } from '@/lib/player-profile'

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

function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0
}

function ProfileStat({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-lg border border-white/10 bg-white/[0.025] p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 truncate text-sm font-bold tabular-nums">{value}</p></div>
}

function RatingSparkline({ values, language }: { values: number[]; language: 'ru' | 'en' }) {
  const data = values.slice(-20)
  if (data.length < 2) return <p className="py-5 text-center text-xs text-muted-foreground">{language === 'ru' ? 'Пока недостаточно рейтинговых партий.' : 'Not enough rated games yet.'}</p>
  const min = Math.min(...data) - 25
  const max = Math.max(...data) + 25
  const points = data.map((value, index) => `${(index / (data.length - 1)) * 100},${30 - ((value - min) / Math.max(1, max - min)) * 26}`).join(' ')
  return <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-20 w-full overflow-visible" role="img" aria-label="Rating history"><polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.8" vectorEffect="non-scaling-stroke" className="text-primary" strokeLinecap="round" strokeLinejoin="round" /><circle cx={100} cy={30 - ((data[data.length - 1] - min) / Math.max(1, max - min)) * 26} r="2" fill="currentColor" className="text-primary" /></svg>
}

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  const settings = useSettings()
  const { sound, language, boardTheme, pieceStyle } = settings
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [nicknameDraft, setNicknameDraft] = useState(settings.name)
  const [ratingCategory, setRatingCategory] = useState<'bullet' | 'blitz' | 'rapid' | 'classical'>('blitz')
  const profile = usePlayerProfile()
  const achievementState = useAchievements()
  const games = useHistory()
  const cloudAccount = useCloudAccount()
  const [cloudReadySessionKey, setCloudReadySessionKey] = useState<string | null>(null)
  const currentRating = profile.ratings.blitz
  const displayName = settings.name || profile.nickname || (language === 'ru' ? 'Игрок' : 'Player')
  const text = (value: string) => tr(language, value)

  useEffect(() => {
    if (!cloudAccount.user || !cloudAccount.accessToken) return
    let active = true
    const load = async () => {
      try {
        const remote = await readCloudProfile(cloudAccount.user!.id, cloudAccount.accessToken!)
        if (remote && active) {
          updatePlayerProfile(remote.profile as Partial<PlayerProfile>)
          replaceAchievementState(remote.achievements)
          const remoteNickname = (remote.profile as Partial<PlayerProfile>).nickname
          if (typeof remoteNickname === 'string') updateSettings({ name: remoteNickname })
        } else if (active) {
          await writeCloudProfile(cloudAccount.user!.id, cloudAccount.accessToken!, profile.nickname, { profile, achievements: achievementState })
        }
      } catch {
        // Keep local play available when the cloud service is temporarily unavailable.
      } finally {
        if (active) setCloudReadySessionKey(`${cloudAccount.user!.id}:${cloudAccount.accessToken!}`)
      }
    }
    void load()
    return () => { active = false }
    // Load the cloud snapshot once per authenticated session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudAccount.user?.id, cloudAccount.accessToken])

  useEffect(() => {
    if (!cloudAccount.user || !cloudAccount.accessToken || cloudReadySessionKey !== `${cloudAccount.user.id}:${cloudAccount.accessToken}`) return
    const timeout = window.setTimeout(() => {
      void writeCloudProfile(cloudAccount.user!.id, cloudAccount.accessToken!, profile.nickname, { profile, achievements: achievementState })
    }, 700)
    return () => window.clearTimeout(timeout)
  }, [cloudAccount.user, cloudAccount.accessToken, cloudReadySessionKey, profile, achievementState])
  const openingStats = useMemo(() => {
    const groups = new Map<string, { white: { games: number; wins: number }; black: { games: number; wins: number } }>()
    for (const game of games) {
      if (!game.userColor || game.mode === 'sample' || game.moves.length === 0) continue
      const opening = identifyOpening(replay(game.moves, game.initialFen).plies, language)
      if (!opening) continue
      const group = groups.get(opening.name) ?? {
        white: { games: 0, wins: 0 },
        black: { games: 0, wins: 0 },
      }
      const side = game.userColor === 'w' ? group.white : group.black
      side.games++
      if (game.result.winner === game.userColor) side.wins++
      groups.set(opening.name, group)
    }
    return [...groups.entries()]
      .map(([name, stats]) => ({ name, ...stats, total: stats.white.games + stats.black.games }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8)
  }, [games, language])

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
        <Button variant="ghost" size="icon" asChild title={text('Privacy')} aria-label={text('Privacy')}>
          <Link to="/privacy"><ShieldCheck className="size-4" /></Link>
        </Button>
        <Dialog open={profileOpen} onOpenChange={(open) => {
          setProfileOpen(open)
          if (open) setNicknameDraft(settings.name || profile.nickname)
        }}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="h-9 max-w-36 gap-1.5 px-2 sm:max-w-52" aria-label={text('Player profile')}>
              <UserRound className="size-4 shrink-0" />
              <span className="min-w-0 text-left"><span className="block truncate text-xs font-semibold">{displayName}</span><span className="block truncate text-[0.6rem] text-muted-foreground">{getPlayerTitle(currentRating, language)}</span><span className="block text-[0.65rem] font-mono text-primary">{text('Blitz')} · {currentRating} {text('ELO')}</span></span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[88dvh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Trophy className="size-5 text-primary" /> {text('Player profile')}</DialogTitle>
              <DialogDescription>{language === 'ru' ? 'Профиль хранится на устройстве и синхронизируется с аккаунтом после входа.' : 'Your profile is stored locally and synced to your account when signed in.'}</DialogDescription>
            </DialogHeader>
            <AccountPanel language={language} account={cloudAccount} />
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="overview">{text('Overview')}</TabsTrigger>
                <TabsTrigger value="achievements">{text('Achievements')} · {achievementState.unlocked.length}/{ACHIEVEMENTS.length}</TabsTrigger>
              </TabsList>
              <TabsContent value="overview" className="pt-4">
                <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input value={nicknameDraft} maxLength={20} onChange={(event) => setNicknameDraft(event.target.value)} placeholder={text('Enter your nickname')} aria-label={text('Nickname')} />
                <Button onClick={() => {
                  const nickname = nicknameDraft.trim().slice(0, 20)
                  updatePlayerProfile({ nickname })
                  updateSettings({ name: nickname })
                  setProfileOpen(false)
                }}>{text('Save profile')}</Button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(['bullet', 'blitz', 'rapid', 'classical'] as const).map((category) => (
                  <button key={category} type="button" onClick={() => setRatingCategory(category)} aria-pressed={ratingCategory === category} className={`rounded-xl border p-3 text-left ${ratingCategory === category ? 'border-primary bg-primary/10' : 'border-white/10 bg-white/[0.025]'}`}>
                    <span className="block text-xs text-muted-foreground">{text(category === 'classical' ? 'Classical' : category[0].toUpperCase() + category.slice(1))}</span>
                    <span className="mt-1 block font-mono text-xl font-bold">{profile.ratings[category]}</span>
                    <span className="text-[0.65rem] text-muted-foreground">{text('ELO')}</span>
                  </button>
                ))}
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
                <div className="mb-3 flex items-center justify-between gap-2"><div><p className="text-sm font-bold">{getPlayerTitle(profile.ratings[ratingCategory], language)}</p><p className="text-xs text-muted-foreground">{text('Rating progress · last 20 games')}</p></div><strong className="font-mono text-2xl">{profile.ratings[ratingCategory]}</strong></div>
                <RatingSparkline values={profile.ratingHistory[ratingCategory].map((point) => point.rating)} language={language} />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <ProfileStat label={text('Total games')} value={String(profile.totalGames)} />
                <ProfileStat label={text('Win / draw / loss')} value={`${percent(profile.wins, profile.totalGames)}% / ${percent(profile.draws, profile.totalGames)}% / ${percent(profile.losses, profile.totalGames)}%`} />
                <ProfileStat label={text('Best win')} value={profile.bestWin || '—'} />
                <ProfileStat label={text('Peak ELO')} value={String(profile.maxRating)} />
                <ProfileStat label={text('Daily Streak')} value={`${profile.dailyStreak} ${text('days')}`} />
                <ProfileStat label={text('Puzzle ELO')} value={String(profile.puzzleRating)} />
              </div>
              <section className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><BookOpen className="size-4 text-primary" />{text('My openings')}</h3>
                {openingStats.length === 0 ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">{text('Play rated or online games with a recognised opening to see your results here.')}</p>
                ) : (
                  <div className="space-y-2">
                    {openingStats.map((opening) => (
                      <div key={opening.name} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-white/5 pb-2 last:border-0 last:pb-0">
                        <span className="truncate text-xs font-semibold">{opening.name}</span>
                        <span className="whitespace-nowrap text-[0.68rem] text-muted-foreground">{text('White')}: {percent(opening.white.wins, opening.white.games)}% <span className="text-muted-foreground/70">({opening.white.games})</span></span>
                        <span className="whitespace-nowrap text-[0.68rem] text-muted-foreground">{text('Black')}: {percent(opening.black.wins, opening.black.games)}% <span className="text-muted-foreground/70">({opening.black.games})</span></span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
                </div>
              </TabsContent>
              <TabsContent value="achievements" className="space-y-3 pt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {ACHIEVEMENTS.map((achievement) => {
                    const value = achievementProgress(achievement, achievementState)
                    const unlocked = achievementState.unlocked.includes(achievement.id)
                    return (
                      <article key={achievement.id} className={`rounded-xl border p-3 ${unlocked ? 'border-primary/40 bg-primary/[0.07]' : 'border-white/10 bg-white/[0.025]'}`}>
                        <div className="flex items-start gap-3">
                          <span className={`grid size-11 shrink-0 place-items-center rounded-xl text-xl ${unlocked ? 'bg-primary/15' : 'bg-white/5 grayscale'}`} aria-hidden="true">{achievement.icon}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-bold">{text(achievement.title)}</h3>
                              {unlocked && <span className="text-[0.65rem] font-bold uppercase tracking-wide text-primary">{text('Unlocked')}</span>}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text(achievement.description)}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center gap-3">
                          <Progress value={(value / achievement.goal) * 100} className="h-1.5 flex-1" />
                          <span className="font-mono text-[0.68rem] tabular-nums text-muted-foreground">{value}/{achievement.goal}</span>
                        </div>
                      </article>
                    )
                  })}
                </div>
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>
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
