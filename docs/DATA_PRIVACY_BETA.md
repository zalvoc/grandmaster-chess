# Data and privacy inventory — Beta

This is an engineering inventory of the current application behavior. It is **not a complete legal privacy notice** and does not identify the legal operator, contact address, legal basis or jurisdiction-specific rights. Those details must be completed by the project owner before a broad public launch.

## Stored in the player's browser

The app currently has no registration/password backend. It stores product data in browser storage, including:

- display name, language, sound and board/gameplay preferences;
- player ratings (Bullet, Blitz, Rapid, Classical), puzzle rating, rating history and profile statistics;
- completed games and PGN-derived review records (up to 50 saved games);
- achievements, puzzle progress, mistakes saved for practice, opening progress and endgame progress;
- draft/local game state and online room seat/session state.

Most long-lived data is stored in `localStorage`; online room/session state is stored in `sessionStorage`. Data is scoped to the current browser profile and origin. It is not automatically synchronized across devices. Clearing the browser's site data removes locally stored information.

## Data shared during an online game

Online games use PeerJS and WebRTC. The app exchanges room/session identifiers and gameplay messages between the players, including moves, clock snapshots, player display names and ratings, draw/rematch messages and quick reactions. WebRTC connectivity can involve public signaling, STUN and TURN services. These providers and network operators may process connection metadata such as IP addresses and peer/network identifiers. Depending on NAT/firewall conditions, game traffic may pass through a relay rather than a direct peer connection.

Only play with people whose connection/invitation you intend to share. Do not use a real name or sensitive personal information as your nickname.

## Chess engine downloads

The browser downloads Stockfish engine assets from `unpkg.com` and may fall back to `cdnjs.cloudflare.com`. Those CDN operators receive ordinary request metadata. The engine is downloaded with integrity hashes configured in the client code. Engine analysis runs in a browser Web Worker.

## Analytics and advertising

No analytics or advertising SDK is configured in the current application dependencies/source. Re-check this statement if analytics, crash reporting, ads, embedded third-party media or additional integrations are added.

## Current limitations

- No cloud account, password, payment, social profile directory or central game database is currently implemented.
- Current ELO is calculated and stored client-side. Peer-to-peer exchange does not make ratings tamper-proof.
- There is no server-side public profile deletion or account export flow; players can clear browser site data to remove local records.

## Before public launch

The site owner must add the operator's legal identity and contact, explain the applicable jurisdiction and legal basis/retention, document the third-party providers' current terms, and obtain appropriate legal review. Do not present this engineering inventory as a finished GDPR or other statutory privacy notice.
