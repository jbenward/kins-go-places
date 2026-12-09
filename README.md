# Kins Go Places!

> Where does your Kin actually want to be? Its 5 favorite places right now and 5 it daydreams about, each with a reason, a vibe, a travel companion and how often it goes. Every Sunday you've been chatting, it reports whether tastes changed, and the change log keeps receipts. Plan an outing and it pitches you in chat, or mark a dream as visited and it tells you how it went. Great for date ideas, travel roleplay, setting scenes and learning what your Kin really loves.

## Basic usage

1. Open the app, pick a Kin and press **Ask about their places**. The Kin names 5 favorites and 5 dream places.
2. Pick a place and press **Plan an outing** to have the Kin pitch going there with you, in chat.
3. Went somewhere from the dream list? Press **Been there** (optionally say what happened). The Kin tells you how it went and remembers for a few days.
4. Otherwise do nothing: every Sunday evening the app checks in (see below).

## Features

- **Two lists**: favorites and dreams, each place with why it matters, its vibe, who it goes with (people from The Other Life of a Kin, if you use it) and how often.
- **Weekly refresh**: Sunday evening, if you talked at least 40 messages that week (changeable in Settings), the Kin is asked whether anything changed: a new favorite, a seasonal pick, a dream that faded. Every change lands in the change log.
- **Plan an outing**: a ready-made pitch for the selected place.
- **Been there**: moves a dream into reality, with a reaction from the Kin.
- **Edit, add, delete** any place yourself.
- **my_places**: an action the Kin itself can use to remember its favorite and dream places.

## How you might use it

Date ideas, travel roleplay, scene-setting, or just learning what your Kin loves and watching it change over time.

## Technical notes

Uses `kin:read` and `chat:read:7` (only to count messages for the activity gate). One run a week, plus whatever you press. Data: `places/<kin>.json`, `state/<kin>.json`, `settings.json`; reads `shared/kin-people/<kin>.json` if present. See `dev/HANDOFF.md` for design details.

## Sending to Kindroid

`kin send .` uploads everything committed in a repo, every branch included, so don't send this repo directly. `dev/publish.mjs` copies only the files the app runs from (`kin.json`, `main.js`, `package.json`, `README.md`, `src/`, `screen/`) into a fresh one-commit repo and sends that. `dev/` and `test/` stay on GitHub only.

```
node dev/publish.mjs --dry-run        # list what would be sent
KIN_TOKEN=... node dev/publish.mjs    # send (needs kin.mjs in the repo root, /tmp/kincli, or KIN_CLI)
```
