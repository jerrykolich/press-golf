# PRE$$

Phone-first golf side-game tracker: Hawk, Wolf, 6/6/6 dice and 9 Point.
Tracks who owes whom (or points only). Never moves money.

Open the hosted link on a phone and tap "Add to Home Screen".

## Live outings
`live.js` adds a shared leaderboard across groups on Firebase Realtime Database. The Live tab stays hidden until `live-config.js` holds the project's web config.
`database.rules.json` must be published in the Firebase console (Realtime Database > Rules). `live-sdk.js` is built from `live-sdk.src.js`.
When `core.js`, `live.js` or `live-config.js` changes, update its `?v=` in `index.html` to the first 8 characters of its sha1, or phones keep the old file.
