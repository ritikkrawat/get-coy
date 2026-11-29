export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Explicit allow-list of columns. `likes_me` is deliberately absent.
const PUBLIC_COLS = "id, name, age, photo, bio, place, interests";
const shape = (r) => ({ ...r, interests: JSON.parse(r.interests) });

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Unswiped profiles, shuffled so ordering can't hint at who liked the user. */
export function getFeed(db, { limit = 50, rng = Math.random } = {}) {
  const rows = db
    .prepare(`SELECT ${PUBLIC_COLS} FROM profiles WHERE id NOT IN (SELECT profile_id FROM swipes)`)
    .all();
  return shuffle(rows, rng).slice(0, limit).map(shape);
}

/**
 * Record a like/pass. Idempotent: re-swiping a profile returns the original
 * outcome and never changes it. Match creation + swipe insert are atomic.
 */
export function swipe(db, { profileId, direction } = {}) {
  if (!Number.isInteger(profileId)) throw new HttpError(400, "profileId must be an integer");
  if (direction !== "like" && direction !== "pass") {
    throw new HttpError(400, "direction must be 'like' or 'pass'");
  }

  return db.transaction(() => {
    const profile = db
      .prepare(`SELECT ${PUBLIC_COLS}, likes_me FROM profiles WHERE id = ?`)
      .get(profileId);
    if (!profile) throw new HttpError(404, "profile not found");
    const { likes_me, ...pub } = profile;

    const existing = db.prepare("SELECT 1 FROM swipes WHERE profile_id = ?").get(profileId);
    if (existing) {
      const matched = !!db.prepare("SELECT 1 FROM matches WHERE profile_id = ?").get(profileId);
      return matched ? { matched: true, profile: shape(pub) } : { matched: false };
    }

    db.prepare("INSERT INTO swipes (profile_id, direction) VALUES (?, ?)").run(profileId, direction);

    // Match only if the user liked AND they already liked the user.
    if (direction === "like" && likes_me === 1) {
      db.prepare("INSERT INTO matches (profile_id) VALUES (?)").run(profileId);
      return { matched: true, profile: shape(pub) };
    }
    return { matched: false }; // identical shape for pass / non-mutual like
  })();
}

export function getMatches(db) {
  return db
    .prepare(
      `SELECT ${PUBLIC_COLS.split(", ").map((c) => "p." + c).join(", ")}, m.created_at AS matchedAt
       FROM matches m JOIN profiles p ON p.id = m.profile_id
       ORDER BY m.created_at DESC, p.id DESC`
    )
    .all()
    .map(shape);
}
