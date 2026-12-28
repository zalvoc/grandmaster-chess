# Grandmaster Analyzer

A dark-mode chess app for playing locally, against Stockfish or against a friend online, with live evaluation, move grades and post-game review. It is in progress: the home page is still a placeholder and online rooms cannot be created yet. See [PLAN.md](PLAN.md).

## Technology

- TanStack Start, React 19, TypeScript, Tailwind CSS 4, Vite, deployed on Netlify
- chess.js for the rules
- Stockfish in a Web Worker, downloaded from a CDN with pinned file hashes
- PeerJS (WebRTC) for online games; its public service introduces the two browsers
- localStorage for settings, drafts and finished games; sessionStorage for a player's seat in an online room
- Web Audio API for sounds

## Run locally

Requires Node 22.13+ (22.x), 24, or 26+, and pnpm.

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm typecheck  # run dev or build once first, to generate the route types
pnpm lint
pnpm test
```

Open `/play/local`, `/play/bot` or `/review/opera-1858` directly. The engine needs an internet connection.

## Structure

- `src/lib/chess`: rules, scores, grading, accuracy
- `src/lib/engine`: Stockfish wrapper, analysis queue, bot levels
- `src/lib/online`: room codes, message protocol, peer session
- `src/components/chess`: board, evaluation bar, move list, graph
- `src/components/game`: game and review screens
- `src/routes`: pages
- `public/pieces`: SVG pieces, recoloured from the RhosGFX set (CC0)

Scores are stored in centipawns from White's side, with forced mates near ±100,000. In online games the host's copy of the game is authoritative. Game and review pages render only in the browser.

## Roadmap

1. Home page: modes, bot level, rooms, saved games
2. Browser testing on desktop and mobile
3. Online testing between two devices
4. Automated tests, credits and code cleanup
