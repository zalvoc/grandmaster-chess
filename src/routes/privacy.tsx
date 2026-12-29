import { createFileRoute } from '@tanstack/react-router'
import { ExternalLink, ShieldCheck } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { useSettings } from '@/lib/settings'

export const Route = createFileRoute('/privacy')({
  head: () => ({
    meta: [
      { title: 'Privacy · Grandmaster Analyzer' },
      {
        name: 'description',
        content: 'How the Grandmaster Analyzer beta stores data and connects online games.',
      },
    ],
  }),
  component: PrivacyPage,
})

function PrivacyPage() {
  const { language } = useSettings()
  const ru = language === 'ru'

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          {ru ? 'ПУБЛИЧНАЯ BETA' : 'PUBLIC BETA'}
        </div>
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
          {ru ? 'Данные и конфиденциальность' : 'Data & privacy'}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {ru ? 'Техническая информация о текущей Beta-версии. Обновлено 29 декабря 2026 года.' : 'Technical information about the current beta. Updated December 29, 2026.'}
        </p>

        <div className="mt-7 rounded-xl border border-amber-400/30 bg-amber-400/5 p-4 text-sm leading-relaxed">
          <p className="font-bold text-foreground">
            {ru ? 'Важно: это не полная юридическая политика конфиденциальности.' : 'Important: this is not a complete legal privacy policy.'}
          </p>
          <p className="mt-2 text-muted-foreground">
            {ru
              ? 'Перед широким публичным запуском оператор проекта должен добавить юридическое наименование и контакт, указать применимую юрисдикцию, сроки хранения и права пользователей, а также проверить требования закона. Ниже описано фактическое поведение приложения.'
              : 'Before a broad public launch, the project operator must add its legal identity and contact, specify the applicable jurisdiction, retention periods and user rights, and review legal requirements. The sections below describe the application as it currently works.'}
          </p>
        </div>

        <div className="mt-8 space-y-8 text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-bold">{ru ? 'Что хранится в браузере' : 'What is stored in your browser'}</h2>
            <p className="mt-2 text-muted-foreground">
              {ru
                ? 'Настройки, язык, история партий (до 50 записей), прогресс обучения, сохранённые ошибки и черновики партий хранятся локально в браузере. Если вы создаёте аккаунт, адрес электронной почты и пароль обрабатываются Supabase Auth; пароль не хранится приложением. Рейтинги ELO, статистика профиля и достижения синхронизируются с Supabase и привязаны к вашему аккаунту.'
                : 'Settings, language, game history (up to 50 records), training progress, saved mistakes and unfinished game drafts are stored locally in your browser. If you create an account, Supabase Auth processes your email address and password; the app does not store your password. ELO ratings, profile statistics and achievements sync to Supabase and are associated with your account.'}
            </p>
            <p className="mt-2 text-muted-foreground">
              {ru
                ? 'Долгосрочные данные сохраняются в LocalStorage, а состояние онлайн-комнаты — в SessionStorage. Облачные данные профиля синхронизируются после входа. Очистка данных сайта в настройках браузера удалит локальные записи, но не удалит облачный профиль.'
                : 'Long-lived data uses LocalStorage; online room/session state uses SessionStorage. Cloud profile data syncs after sign-in. Clearing this site’s browser data removes local records but does not delete the cloud profile.'}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold">{ru ? 'Онлайн-партии и PeerJS' : 'Online games and PeerJS'}</h2>
            <p className="mt-2 text-muted-foreground">
              {ru
                ? 'Для онлайн-игр приложение использует PeerJS и WebRTC. Сопернику передаются ходы, снимки часов, отображаемый никнейм и рейтинг, предложения ничьей и реванша, а также быстрые реакции. Сигналинг, STUN и TURN помогают установить соединение; соответствующие сетевые службы могут обрабатывать IP-адреса и технические идентификаторы соединения. При некоторых типах NAT трафик может идти через TURN-реле.'
                : 'Online games use PeerJS and WebRTC. The opponent receives moves, clock snapshots, the displayed nickname and rating, draw/rematch offers and quick reactions. Signaling, STUN and TURN services help establish connectivity and may process IP addresses and technical connection identifiers. With some NAT configurations, traffic may pass through a TURN relay.'}
            </p>
            <p className="mt-2 text-muted-foreground">
              {ru
                ? 'Текущий ELO рассчитывается в браузере и не подтверждается сервером. Не используйте в никнейме настоящее имя или другие личные сведения и играйте только с теми, кому готовы передать ссылку-приглашение.'
                : 'Current ELO is calculated in the browser and is not server-verified. Do not use your real name or other personal information as your nickname, and share invitation links only with people you intend to play with.'}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold">{ru ? 'Загрузка Stockfish' : 'Stockfish downloads'}</h2>
            <p className="mt-2 text-muted-foreground">
              {ru
                ? 'Шахматный движок загружается в браузер с unpkg.com; при сбое используется резервная копия с cdnjs.cloudflare.com. Эти CDN получают обычные технические сведения HTTP-запроса. Для загружаемых файлов заданы integrity-хеши; анализ выполняется в Web Worker браузера.'
                : 'The chess engine is downloaded by the browser from unpkg.com, with cdnjs.cloudflare.com as a fallback. These CDNs receive ordinary HTTP request metadata. Integrity hashes are configured for the downloaded files; analysis runs in a browser Web Worker.'}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold">{ru ? 'Аналитика и реклама' : 'Analytics and advertising'}</h2>
            <p className="mt-2 text-muted-foreground">
              {ru
                ? 'В текущем исходном коде не настроены SDK аналитики или рекламные SDK. Это утверждение нужно пересмотреть, если в приложение добавят аналитику, мониторинг ошибок, рекламу, встроенные медиа или другие сторонние интеграции.'
                : 'The current source code does not configure analytics or advertising SDKs. This statement must be reviewed if analytics, error monitoring, advertising, embedded media or other third-party integrations are added.'}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold">{ru ? 'Как удалить локальные данные' : 'How to remove local data'}</h2>
            <p className="mt-2 text-muted-foreground">
              {ru
                ? 'Откройте настройки сайта в браузере и очистите данные Grandmaster Analyzer (Site data / Cookies and site data). Это удалит сохранённый профиль, настройки, историю и прогресс на этом устройстве. Самостоятельное удаление облачного аккаунта пока не реализовано. Перед широким публичным запуском необходимо добавить процедуру удаления аккаунта и контакт оператора проекта.'
                : 'Open this site’s browser settings and clear Grandmaster Analyzer site data (Site data / Cookies and site data). This removes the saved profile, settings, history and progress from this device. Self-service cloud account deletion is not implemented yet. An account deletion process and project operator contact must be added before a broad public launch.'}
            </p>
          </section>
        </div>

        <div className="mt-10 border-t border-white/10 pt-5 text-sm text-muted-foreground">
          <p>
            {ru ? 'Нашли проблему или хотите предложить улучшение?' : 'Found a problem or want to suggest an improvement?'}
          </p>
          <a
            href="https://github.com/zalvoc/grandmaster-chess/issues"
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
          >
            GitHub Issues <ExternalLink className="size-3.5" />
          </a>
          <p className="mt-3 text-xs">
            {ru
              ? 'Пожалуйста, не публикуйте в открытых задачах личные данные, коды комнат, ссылки-приглашения и приватные PGN.'
              : 'Please do not post personal data, room codes, invitation links or private PGNs in public issues.'}
          </p>
        </div>
      </main>
    </div>
  )
}
