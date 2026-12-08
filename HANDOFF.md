# Handoff: Kins Go Places!

A Kindroid App (program) for Ben Ward's Kins. Read this whole file before changing anything.

## Status (Dec 8, 2026)

- **Sent to Kindroid 2026-12-08** (Kindroid was reachable from the cloud, Path A) and Allowed by Ben. Offline tests pass. Manifest schema keywords (`maxLength`, `enum`, etc.) are accepted by `kin send`.
- **Fixed 2026-12-08:** the screen's Kin picker reset to nothing when the host re-sent the `kins` message; `initKins` now ignores empty or unchanged lists. Fixed in all three sister apps.
- **Still open:** the numbered questions below that need a real run (no runs recorded yet when this was written).
- **First job:** send it in, then confirm the open questions below against real behavior.
- **GitHub:** `jbenward/kins-go-places` (public), branch `main`.
- **Kindroid program name:** `kins-go-places`.
- **Sister apps:** `jbenward/secrets-secrets` and `jbenward/other-life`. They share `src/kin.js`, `src/parse.js`, `screen/bridge.js`, `screen/style.css` and the test kit, so if you fix one of those, fix it in all.
- **Platform reference:** https://downloads.kinusercontent.com/workshop/GUIDE.md. Read it before changing anything.
- **Original design:** the user's Claude Doc "Kindroid App Proposals", https://claude.ai/artifact/Y7RgatdWSTV5ToSpQAguLZ.

## Rules

- **The key:** never write `KIN_TOKEN` (starts `kk_`) to any file, commit or log. Ask the user for it and set it only in the environment.
- **Program name:** always `KIN_PROGRAM=kins-go-places`. **Never use `random-events`.** That is the user's separate, existing app, and sending to it replaces its code.
- **Order of work:** commit, push to GitHub `main`, then `kin send .`.
- **Allow step:** the app reads the Kin and its chat, so each new version waits for the user to press Allow. That is in Kindroid → Apps → "Waiting for you".
- **Cost:** the schedule is weekly on purpose. Keep it that way.

## Step 0: can you reach Kindroid?

```sh
curl -fsSO https://downloads.kinusercontent.com/workshop/kin.mjs && node kin.mjs programs
```

`kin.mjs` is the CLI; don't commit it.

- **If it lists programs: use Path A.**
- **If the download fails, or `kin` says it could not reach the platform: use Path B.** Tell the user, and that they'll need to send it from their PC.

### Path A: real Kindroid

1. **Rehearse locally:** pipe a trigger into `node main.js` with `KIN_MOCK=/tmp/try.jsonl` and `KIN_MOCK_ASK="…"`. You need a `kin` executable on PATH, or set `KIN_BIN`; point it at a wrapper that runs `node kin.mjs "$@"`.
2. **Send it:** `export KIN_TOKEN=... KIN_PROGRAM=kins-go-places`, then `kin send .`. Expect `pending`; ask the user to press Allow.
3. **Run it for real.** Have the user open the screen and press "Ask about their places", then "Refresh now". Try Plan an outing on one place. Then run `kin runs kins-go-places`.
4. **Settle the open questions** below, fix what's wrong, and repeat.

### Path B: offline

- **Logic:** `node test/smoke.mjs`. All checks should print `ok`.
- **Chat volume:** `FAKE_CHAT=<n>` sets the chat volume for the gate.
- **Screen:** run `python3 -m http.server 8765` from the repo root and open `/test/host.html`. Messages are in `LOG`. Use Playwright for screenshots.
- **Limits:** the fake proves the logic, not the platform. Say so when you report.

## What the app does

The Kin keeps two lists: **Favorites** (5 places it loves going now) and **Someday** (5 places it wants to go). Each place has why it matters, a one-word vibe, who it goes with and how often (favorites only).

On Sunday evenings, in weeks with enough messages, the app asks for the full updated lists, diffs them against the saved ones and logs every change.

- **Plan an outing:** the Kin pitches the place to the user in chat.
- **Been there:** asks the Kin how a Someday place actually went, moves it off Someday into `been`, and tells the Kin for 3 days.
- **Editing:** the user can edit, add or delete places.
- **`my_places`:** lets the Kin look up its own lists.
- **Other Life:** if The Other Life of a Kin is installed, its people (`shared/kin-people/<kin>.json`) are offered as companions in the prompts.

## Files

| File | Role |
| --- | --- |
| `kin.json` | Manifest. Schedule `23 19 * * 0` (tz user); actions `my_places` (by kin), `setup_places`, `refresh_places`, `plan_outing`, `been_there` (by user); grants `kin:read`, `chat:read:7`. |
| `main.js` | Entry: `setup`, `refresh` (with the gate and the diff via `merge`), `planOuting`, `beenThere`, `myPlaces`. |
| `src/kin.js`, `src/parse.js` | Shared wrapper and answer parser. |
| `screen/` | Two lists, the selected-place action bar, edit form, Been there list, change log, settings. |
| `test/` | Offline kit. |

## Answer format the Kin is asked for

```
FAVORITES: NAME | why | vibe | who with | how often ;; … SOMEDAY: NAME | why | vibe | who with ;; …
```

`splitLists()` splits the answer on `SOMEDAY:`. The `who()` helper stores "alone", "not sure" and similar as an empty companion.

## Data (program files)

- **`places/<kin>.json`:** `{ haunts: [{id, name, why, vibe, with, often, added_at, visited}], someday: [{id, name, why, vibe, with, added_at}], been: [{…, visited_at, story}], log: [{at, text}] }`. The log is newest first, capped at 200.
- **`state/<kin>.json`:** `{ last_refresh, last_count, last_gate_at }`
- **`settings.json`:** `{ threshold }`. The default is 40 messages a week.

## Open questions: confirm on the first real run

1. **`kin files put` and `get`:** do they use stdin and stdout? See `putJSON` in `src/kin.js`.
2. **`kin chat --days 7`:** what is the JSON shape and the timestamp field? Fix `lineTime()` to match.
3. **Shared folder:** can this program read `shared/kin-people/…` written by other-life? Both are the user's own programs, so the guide says yes.
4. **Kin-used actions:** does a `my_places` call arrive with the top-level `kin` field?
5. **Schema keywords:** are `enum` and `maxLength` accepted?
6. **Answer quality:** does the Kin return the full lists in the format? A partial answer currently replaces only the list it returned. Check that this doesn't silently drop places.

## Ideas not built yet

- **Moves between lists:** detect when a place moves between Favorites and Someday, and log it as one "moved" change, not "left" plus "added".
- **Been there:** offer to move a place it loved into Favorites.
- **Seasonal prompts:** already hinted by the month in the refresh question; could be stronger.
- **Random Events:** feed places into the user's Random Events app (`kin-event-generator`), so events happen somewhere the Kin cares about. That needs coordinating with that repo.
