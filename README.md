# Coy Discover

A swipe-based Discover tab for the Coy SDE intern assignment (Part B). Swipe right to like and left to pass. A match only happens when both people liked each other, and nobody is told who liked them otherwise.

Live demo: <add link>

## Stack

- Frontend: React 18 + Vite
- Backend: Node.js + Express
- Database: SQLite (better-sqlite3), stored in server/data/coy.db
- Tests: Node's built-in test runner

## Running it

Needs Node 18 or newer.

```
npm run install:all
npm run dev
npm test
```

The API runs on port 4000 and the app on port 5173. Vite proxies /api to the server. Open the app in your browser's mobile view to try the drag gestures.

Environment variables: LIKES_PER_DAY (default 5) and PORT (default 4000). To reset the data, stop the server and delete server/data/coy.db.

## Features

- Tab bar with an empty Home tab and the Discover tab
- One profile card at a time. Drag right to like and left to pass, or use the buttons or arrow keys on desktop
- "It's a match!" screen
- Matches view
- Empty, loading and error states
- 36 seeded profiles, 7 of which already like the logged-in user

## API

- GET /api/feed returns { profiles, likesLeft }. These are the profiles not yet swiped on, in random order.
- POST /api/swipe takes { profileId, direction }, where direction is "like" or "pass". It returns { matched: false } or { matched: true, profile }.
- GET /api/matches returns { matches }.

Errors: 400 for bad input, 404 for an unknown profile, 429 when the like limit is used up.

Swipes and matches are saved in SQLite, so they survive reloads and restarts.

## Privacy

Whether a profile liked the user is stored in a likes_me column that only the server reads. Queries select an explicit list of columns, so the field is never sent to the client.

- A pass, a like on someone who hasn't liked you, and a pass on someone who has all return the same { matched: false }.
- Each profile can be swiped once, because swipes.profile_id is the primary key. Repeating a swipe returns the original result, so a pass can't be changed into a like to test for a match.
- The feed is shuffled, so its order says nothing about who liked you.
- Likes are limited to 5 per rolling 24 hours. Without a limit, liking all 36 profiles would reveal all 7 people who liked you. Only new likes count. Passes and repeated swipes don't. The check looks only at the user's own activity, and a blocked like isn't saved.
- The swipe and the match are written in one transaction.

## Data model

```
profiles(id, name, age, photo, bio, place, interests, likes_me)
swipes(profile_id, direction, created_at)
matches(profile_id, created_at)
```

## Tests

There are 15 tests in server/tests/service.test.js. They check that:

- the feed never exposes likes_me
- swiped profiles don't come back
- a match needs both likes
- responses look the same for passes and non-matches
- swipes are idempotent and can't be flipped
- input is validated
- data persists after reopening the database
- the like limit holds, and liking every profile gives at most the limit in matches

## Folder layout

```
server/index.js        Express routes
server/lib/db.js       schema and seeding
server/lib/seed.js     mock profiles
server/lib/service.js  feed, swipe, matches and like limit
server/tests/          tests
client/src/App.jsx     tabs, swipe card, match screen, matches view
client/src/index.css   styles
```

## Notes

- One logged-in user and no auth, as the brief allows.
- The like window uses SQLite's UTC clock.
- Photos come from picsum.photos, so they need internet access.
- Differences in response time between a match and a non-match are not handled.
