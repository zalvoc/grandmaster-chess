# Plan

## Written, not yet tested in a browser

1. **Chess core**: rules, scores, move grades, accuracy, PGN (`src/lib/chess`). Grading was run on the sample game only.
2. **Engine**: Stockfish 19 from a CDN with a Stockfish 10 fallback, shared analysis queue, eight bot levels (`src/lib/engine`).
3. **Game screens**: `/play/local`, `/play/bot`, live evaluation, badges, sounds, drafts and saved games.
4. **Review**: `/review/$gameId`, with the sample at `/review/opera-1858`.
5. **Online play internals**: room codes, protocol, session, invite and join screens (`src/lib/online`, `/play/online`).

## Remaining

6. **Home page**: replace the placeholder in `src/routes/index.tsx`.
   - Choose a mode, bot level (`updateSettings({ botLevel })`, `BOT_LEVELS`) and colour (`newBotDraft`); resume or discard drafts.
   - Create a room: `createRoomCode()`, then `saveSeat(code, createSeat('host', color))`, then go to `/play/online?room=CODE`. Without a saved seat, the visitor is treated as a guest.
   - Join by code or link with `parseRoomCode`; set a player name.
   - List saved games (`useHistory`, `deleteGame`) and link to `SAMPLE_GAME`.
7. **Browser testing**: every mode, promotion, keyboard play, review, refresh mid-game, engine failure, phone and desktop sizes.
8. **Online testing**: two devices on different networks; reconnect, draw, resign and rematch.
9. **Code health**
   - `src/lib/engine/analysis.ts` uses `toReversed`, which the ES2022 `lib` in `tsconfig.json` does not type. Use `[...fens].reverse()` or raise `lib`.
   - Run build, typecheck, lint, format check and tests. Add tests for grading, room codes and the message protocol.
   - Check the brilliant rule on more games; it was tuned on the sample.
   - Rewrite `AGENTS.md`: it still describes the blank starter and mentions `docs/`, `src/examples/` and `public/favicon.ico`, which were removed.
   - Credit the piece artwork (RhosGFX, CC0) and Stockfish (GPL-3.0) in the app.
10. **Access**: the site is private to the Netlify team. Inviting outside friends needs it to be public.
