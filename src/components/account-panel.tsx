import { useEffect, useState } from 'react'
import { Cloud, LogIn, LogOut, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCloudAccount, readCloudProfile, writeCloudProfile } from '@/lib/cloud-account'
import { updatePlayerProfile, usePlayerProfile, type PlayerProfile } from '@/lib/player-profile'
import { replaceAchievementState, useAchievements } from '@/lib/achievements'

export function AccountPanel({ language }: { language: 'ru' | 'en' }) {
  const ru = language === 'ru'
  const account = useCloudAccount()
  const profile = usePlayerProfile()
  const achievements = useAchievements()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [readyForSync, setReadyForSync] = useState(false)

  useEffect(() => {
    if (!account.user || !account.accessToken) { setReadyForSync(false); return }
    let active = true
    setReadyForSync(false)
    const sync = async () => {
      try {
        const remote = await readCloudProfile(account.user!.id, account.accessToken!)
        if (remote && active) {
          updatePlayerProfile(remote.profile as Partial<PlayerProfile>)
          replaceAchievementState(remote.achievements)
        } else if (active) {
          await writeCloudProfile(account.user!.id, account.accessToken!, profile.nickname, { profile, achievements })
        }
        if (active) setReadyForSync(true)
      } catch (error) {
        if (active) setReadyForSync(true)
        if (active) setMessage(error instanceof Error ? error.message : 'Cloud sync failed')
      }
    }
    void sync()
    return () => { active = false }
    // Restore once after the authenticated session becomes available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.user?.id, account.accessToken])

  useEffect(() => {
    if (!account.user || !account.accessToken || !readyForSync) return
    const timeout = window.setTimeout(() => {
      void writeCloudProfile(account.user!.id, account.accessToken!, profile.nickname, { profile, achievements })
        .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Cloud sync failed'))
    }, 700)
    return () => window.clearTimeout(timeout)
  }, [account.user, account.accessToken, profile, achievements, readyForSync])

  const submit = async (mode: 'login' | 'register') => {
    setBusy(true)
    setMessage('')
    try {
      if (mode === 'login') {
        await account.signIn(email.trim(), password)
        setMessage(ru ? 'Вход выполнен. Загружаем профиль…' : 'Signed in. Loading profile…')
      } else {
        const confirmation = await account.signUp(email.trim(), password)
        setMessage(confirmation
          ? (ru ? 'Проверь почту и подтверди регистрацию, затем войди.' : 'Check your email to confirm your account, then sign in.')
          : (ru ? 'Аккаунт создан!' : 'Account created!'))
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : (ru ? 'Не удалось выполнить запрос.' : 'Request failed.'))
    } finally {
      setBusy(false)
    }
  }

  if (!account.configured) {
    return (
      <section className="rounded-xl border border-dashed border-white/15 bg-white/[0.025] p-4">
        <div className="flex items-center gap-2 text-sm font-bold"><Cloud className="size-4 text-primary" />{ru ? 'Облачный аккаунт' : 'Cloud account'}</div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {ru
            ? 'Регистрация появится после подключения бесплатного Supabase-проекта. Локальный профиль и партии продолжают работать как раньше.'
            : 'Sign-up becomes available after connecting a free Supabase project. Your local profile and games keep working as before.'}
        </p>
      </section>
    )
  }

  if (!account.ready) return <p className="text-sm text-muted-foreground">{ru ? 'Проверяем сессию…' : 'Checking session…'}</p>

  if (account.user) {
    return (
      <section className="space-y-3 rounded-xl border border-primary/25 bg-primary/[0.04] p-4">
        <div className="flex items-center gap-2 text-sm font-bold"><Cloud className="size-4 text-primary" />{ru ? 'Облачный профиль подключён' : 'Cloud profile connected'}</div>
        <p className="text-xs text-muted-foreground">{account.user.email}</p>
        <p className="text-xs text-muted-foreground">{ru ? 'Рейтинг и достижения синхронизируются между устройствами.' : 'Ratings and achievements sync between devices.'}</p>
        <Button size="sm" variant="outline" onClick={() => void account.signOut()}><LogOut className="mr-2 size-4" />{ru ? 'Выйти' : 'Sign out'}</Button>
        {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}
      </section>
    )
  }

  return (
    <section className="space-y-3 rounded-xl border border-white/10 bg-white/[0.025] p-4">
      <div className="flex items-center gap-2 text-sm font-bold"><Cloud className="size-4 text-primary" />{ru ? 'Аккаунт GRANDMASTER' : 'GRANDMASTER account'}</div>
      <Input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={ru ? 'Электронная почта' : 'Email address'} />
      <Input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder={ru ? 'Пароль (минимум 6 символов)' : 'Password (at least 6 characters)'} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy || !email.includes('@') || password.length < 6} onClick={() => void submit('login')}><LogIn className="mr-2 size-4" />{ru ? 'Войти' : 'Sign in'}</Button>
        <Button size="sm" variant="outline" disabled={busy || !email.includes('@') || password.length < 6} onClick={() => void submit('register')}><UserPlus className="mr-2 size-4" />{ru ? 'Регистрация' : 'Create account'}</Button>
      </div>
      {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}
    </section>
  )
}
