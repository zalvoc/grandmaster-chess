# Public Beta launch runbook

This runbook describes the smallest safe public release of GRANDMASTER ANALYZER. It does **not** claim that the current client-only rating system is ready for official competition.

## 1. Before connecting hosting

- [ ] Confirm the GitHub repository is the source of truth: `zalvoc/grandmaster-chess`.
- [ ] Merge only after the GitHub Actions checks are green.
- [ ] Choose and register the public domain. The project does not assume a domain name yet.
- [ ] Add a project owner/support contact and a complete privacy notice/terms for the operator's jurisdiction. The engineering inventory in `DATA_PRIVACY_BETA.md` is not a substitute for legal review.
- [ ] Review all third-party asset and engine licenses/attributions before public promotion.

## 2. Netlify deployment

The repository already includes the TanStack Start Netlify Vite plugin and `netlify.toml`.

1. Sign in to Netlify and choose **Add new project → Import an existing project**.
2. Connect GitHub and select `zalvoc/grandmaster-chess`.
3. Set the production branch to `main`.
4. Keep the settings defined in `netlify.toml`:
   - Build command: `vite build`
   - Publish directory: `dist/client`
   - Node.js: `24`
5. Start the first deploy. TanStack Start's Netlify plugin provides the server runtime required by this application; do not replace this with a plain static export.
6. Enable Deploy Previews for pull requests. Test each preview before merging to `main`.
7. In Netlify, add the chosen custom domain and follow the DNS instructions shown for that specific domain. Wait for Netlify to provision HTTPS before announcing the site.
8. Confirm direct navigation and refresh work on `/`, `/play/local`, `/play/bot`, `/play/online`, `/review/<id>`, `/training/puzzles`, `/training/openings` and `/training/endgames`.

No application secrets are currently required for the client-only beta. Never put private credentials in variables prefixed with `VITE_` because those values are exposed to browser code.

Official deployment reference: <https://docs.netlify.com/build/frameworks/framework-setup-guides/tanstack-start/>.

## 3. Release smoke test

Run this checklist on the deployed preview, not only on localhost:

- [ ] Home page and all route links load directly and after refresh.
- [ ] RU/EN switching works on home, play, review and all training pages.
- [ ] Settings and selected theme survive a page reload.
- [ ] Bullet, Blitz, Rapid and Unlimited clocks behave correctly; timeout ends the game.
- [ ] Bot difficulty presets launch the selected strength.
- [ ] Pass & Play works on desktop and a narrow mobile viewport.
- [ ] Online game works between two different devices and, separately, between different networks (for example home Wi-Fi and mobile data).
- [ ] PeerJS status, retry and manual reconnect behave sensibly after briefly disabling a network.
- [ ] Online draw offers, rematches, reactions, premoves and synchronized clocks are tested on both peers.
- [ ] PGN import opens Review; Stockfish loads and analysis starts.
- [ ] Variation Explorer can enter and leave a branch without changing the saved main game.
- [ ] Puzzles, mistake review, opening trainer and endgame drills load their boards and save progress.
- [ ] Profile, achievements, opening statistics and ELO update as expected.
- [ ] Browser console has no uncaught errors; check a Chromium browser and Safari/WebKit if possible.

## 4. What to call this release

Use **Public Beta** or **Casual Beta**. Do not advertise current ELO as a verified competitive rating and do not imply that players have cloud accounts. The current profile/history are browser-local, and online rating messages are exchanged peer-to-peer without server-side verification.

## 5. What must be built before a serious competitive launch

- A server-side identity system and secure account recovery.
- Database-backed profiles, games, preferences and multi-device sync.
- Server-authoritative clocks/results and rating calculation with idempotent result recording.
- Anti-cheat/risk detection and fair-play review tooling.
- Global matchmaking, queue cancellation, disconnect/abort rules and moderation/reporting.
- Operational monitoring, backups, incident response, support contact and abuse handling.
- Formal privacy notice, terms of service, cookie/analytics disclosure if those are added, and age-related policy review.

Do not treat PeerJS as a database or trusted game authority. PeerJS is a transport/signaling layer, not a validation service.
