# GRANDMASTER ANALYZER

**Play. Learn. Master.** A browser-based chess platform for playing, training and reviewing games, built with React, TanStack Start and Stockfish.

> **Public Beta status:** the app is currently a client-side beta. Player profiles, ratings, achievements and game history are stored in the browser. There are no cloud accounts, cross-device profile sync, server-verified ratings, public leaderboard or global matchmaking yet. See [Beta scope and launch checklist](docs/PUBLIC_BETA_LAUNCH.md) before sharing the app widely.

## What is included

- **Play:** Pass & Play, Stockfish opponents at five player-facing strengths, and private friend games over PeerJS/WebRTC.
- **Time controls:** Bullet, Blitz, Rapid and Unlimited, clocks, opponent time bonus and online clock synchronization.
- **Review:** PGN import, Stockfish evaluation, move classifications, accuracy, Coach Review, opening recognition and a variation explorer.
- **Training:** tactical puzzles, positions from your own mistakes, opening trainer and endgame drills.
- **Progress:** local ELO pools, player profile, rating graph, achievements, practice streak and opening statistics.
- **Customization:** Russian/English interface, board themes, SVG piece sets, coordinates, move hints, animations and sounds.
- **Online play:** private invite rooms, reconnect attempts, draw offers, rematches, quick reactions and premoves.

## Run locally

Requirements: Node.js 24 (see `.nvmrc`) and pnpm 12.31.0.

```bash
corepack enable
corepack prepare pnpm@12.31.0 --activate
pnpm install --frozen-lockfile
pnpm dev
```

Open <http://localhost:3000>.

Useful checks:

```bash
pnpm run build       # production build; also generates route types
pnpm run typecheck   # strict TypeScript check
pnpm run lint        # ESLint
pnpm run test        # Vitest
```

## Deployment

The project is configured for **Netlify + TanStack Start**:

- `@netlify/vite-plugin-tanstack-start` is included in `vite.config.ts`.
- `netlify.toml` defines `vite build`, `dist/client`, and Node.js 24.
- `.github/workflows/ci.yml` runs the production build, typecheck, lint and tests for pull requests and pushes to `main`.

Connect `zalvoc/grandmaster-chess` to Netlify and keep the repository's `netlify.toml` build settings. See [the launch runbook](docs/PUBLIC_BETA_LAUNCH.md). Netlify's current TanStack Start instructions are at <https://docs.netlify.com/build/frameworks/framework-setup-guides/tanstack-start/>.

## Beta architecture and limitations

- **Local data:** settings, nickname, ELO, puzzle rating, achievements, training progress, mistake positions, drafts and up to 50 saved games live in browser storage. They do not automatically follow a player to another device or browser.
- **Ratings:** ELO is calculated in the client. PeerJS exchanges the opponent's displayed nickname/rating, but there is no trusted server adjudicating results. Treat current ratings as casual beta ratings, not a protected competitive ladder.
- **Online games:** PeerJS provides matchmaking/signaling for private room codes; WebRTC carries the game data between browsers. Public signaling/STUN/TURN infrastructure and network restrictions can affect connectivity.
- **Engine:** Stockfish is fetched from a pinned CDN URL (with a fallback CDN). Analysis and bot play require an internet connection and a browser that supports Web Workers and WebAssembly.
- **No account backend:** registration, password recovery, cloud saves, social graph, moderation tools and global matchmaking are not implemented yet.

These limitations are deliberate for the first public test. Do not enter sensitive personal information in a nickname or send private room links to people you do not trust.

## Feedback and bug reports

Use the GitHub issue templates in this repository. Do not include passwords, personal information, private room codes or invite links in public issues. For connection bugs, include browser/OS, whether both players were on the same network, and the visible connection status.

## Project structure

- `src/routes` — home, play, review and training routes
- `src/components/chess` — board, move list, evaluation bar and analysis visuals
- `src/components/game` — play/review screens and board layout
- `src/lib/chess` — rules, clocks, opening detection and move classifications
- `src/lib/engine` — Stockfish wrapper, analysis queue and bot profiles
- `src/lib/online` — PeerJS session, message protocol and room storage
- `src/lib` — browser persistence, profiles, ELO, achievements and training data
- `public/pieces` — SVG chess-piece sets

## Локально (RU)

**GRANDMASTER ANALYZER** — браузерная шахматная платформа для игры, обучения и разбора партий.

Чтобы запустить проект, нужны Node.js 24 и pnpm 12.31.0:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Откройте <http://localhost:3000>. Проверки перед публикацией: `pnpm run build`, `pnpm run typecheck`, `pnpm run lint`, `pnpm run test`.

**Важно для Beta:** профиль, никнейм, рейтинги, достижения и история сохраняются локально в браузере. Облачных аккаунтов и синхронизации между устройствами пока нет. Текущий ELO рассчитывается на клиенте и не является защищённым серверным рейтингом. Онлайн-игры используют PeerJS/WebRTC и публичную инфраструктуру сигналинга/STUN/TURN. Подробности и список проверок перед открытием доступа — в [руководстве запуска](docs/PUBLIC_BETA_LAUNCH.md).
