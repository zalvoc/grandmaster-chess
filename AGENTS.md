# GRANDMASTER ANALYZER — contributor notes

## Product status

A client-side chess beta built with TanStack Start, React 19, TypeScript, Tailwind CSS 4 and Vite. Features include local/bot/PeerJS play, time controls, PGN review, Stockfish analysis, coach feedback, opening/tactical/endgame training, browser-local ELO/profile/achievements and RU/EN localization.

Important product constraints:

- The current profile, game history, ratings and training progress are stored in browser storage; there is no account/database backend or cross-device sync.
- Online games use PeerJS/WebRTC. Peer messages are not server-verified; current ELO is not a tamper-proof competitive rating.
- Preserve `server.allowedHosts: true` in `vite.config.ts` when updating project configuration.
- Do not claim production build/typecheck passes unless the commands have actually completed.

## Stack and commands

- Node.js 24 (`.nvmrc`), pnpm 12.31.0 (pinned in GitHub Actions and documented for Corepack)
- `pnpm install --frozen-lockfile`
- `pnpm run build` (generates TanStack route types)
- `pnpm run typecheck`
- `pnpm run lint`
- `pnpm run test`

## Project structure

- `src/routes/` — home, play, review, training pages
- `src/components/chess/` — board, move list, evaluation and move UI
- `src/components/game/` — game and review screens
- `src/lib/chess/` — rules, clocks, openings and move classifications
- `src/lib/engine/` — Stockfish UCI worker, analysis and bot profiles
- `src/lib/online/` — PeerJS session, protocol and room storage
- `src/lib/` — persistence, profile, ELO, achievements, puzzles and progress
- `public/pieces/` — SVG piece sets

## Engineering conventions

- Keep strict TypeScript and existing `@/*` imports.
- Keep browser storage access behind `persistentStore`; don't read `window` or `localStorage` during server render.
- Validate all PeerJS message payloads in `src/lib/online/protocol.ts` before use.
- Preserve idempotency when recording results/achievements because online events and UI rerenders can repeat.
- Keep new UI strings in `src/lib/i18n.ts` for both Russian and English.
- Preserve accessibility labels, keyboard focus rings, reduced-motion support and mobile layouts.
- Run build, typecheck, lint and tests before reporting a change as verified.

## Deployment

The current deployment target is Netlify via `@netlify/vite-plugin-tanstack-start`. See `netlify.toml` and `docs/PUBLIC_BETA_LAUNCH.md`. `allowedHosts: true` is retained for the requested Vite development configuration.
