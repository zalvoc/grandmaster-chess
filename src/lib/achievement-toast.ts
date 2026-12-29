import { toast } from 'sonner'
import { ACHIEVEMENTS } from './achievements'
import { tr } from './i18n'
import type { Language } from './i18n'

export function showAchievementToasts(ids: string[], language: Language): void {
  for (const id of ids) {
    const achievement = ACHIEVEMENTS.find((item) => item.id === id)
    if (!achievement) continue
    toast.success(`🏅 ${tr(language, achievement.title)}`, {
      description: tr(language, achievement.description),
      duration: 5_000,
    })
  }
}
