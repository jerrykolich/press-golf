# PRE$$

Phone-first golf side-game tracker: Hawk, Wolf, 6/6/6 dice and 9 Point.
Tracks who owes whom (or points only). Never moves money.

Open the hosted link on a phone and tap "Add to Home Screen".

## Live outings
`live.js` adds a shared leaderboard across groups on Firebase Realtime Database. The Live tab stays hidden until `live-config.js` holds the project's web config.
`database.rules.json` must be published in the Firebase console (Realtime Database > Rules). `live-sdk.js` is built from `live-sdk.src.js`.

## Publishing and offline
Run `./stamp.sh` before every commit that changes a `.js` file. It sets each `?v=` to the first 8 characters of the file's sha1.
`sw.js` lets the app reopen with no signal. It tries the network first and only saves files whose stamp matches, so a missed stamp means no offline copy of that version, and phones may keep the old file.
