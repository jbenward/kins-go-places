# Kins Go Places!

Your Kin's 5 favorite places to go right now, and 5 places it dreams of going.

- **Setup**: the Kin names both lists, with why each place matters, its vibe, who it goes with (people from The Other Life of a Kin, if you have it) and how often.
- **Every Sunday evening**: if you talked at least 40 messages that week (changeable in Settings), the Kin is asked whether anything changed: a new favorite, a seasonal pick, a dream that faded. Every change lands in the change log.
- **Plan an outing**: the Kin pitches going to the selected place with you, in chat.
- **Been there**: mark a dream place visited (optionally say what happened); the Kin says how it went and remembers it for a few days.
- **Edit, add, delete** any place yourself.
- **my_places**: an action the Kin itself can use to remember its favorite and dream places.

Uses `kin:read` and `chat:read:7` (only to count messages for the activity gate). One run a week, plus whatever you press.

Data: `places/<kin>.json`, `state/<kin>.json`, `settings.json`; reads `shared/kin-people/<kin>.json` if present.
