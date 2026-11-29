import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDb } from "../lib/db.js";
import { getFeed, swipe, getMatches, HttpError } from "../lib/service.js";

const likers = (db) => db.prepare("SELECT id FROM profiles WHERE likes_me = 1").all().map((r) => r.id);
const nonLikers = (db) => db.prepare("SELECT id FROM profiles WHERE likes_me = 0").all().map((r) => r.id);

test("seeds 30+ profiles, some of whom already like the user", () => {
  const db = createDb(":memory:");
  assert.ok(getFeed(db, { limit: 1000 }).length >= 30);
  assert.ok(likers(db).length >= 5);
});

test("feed never exposes who liked the user", () => {
  const db = createDb(":memory:");
  for (const p of getFeed(db, { limit: 1000 })) {
    assert.deepEqual(
      Object.keys(p).sort(),
      ["age", "bio", "id", "interests", "name", "photo", "place"]
    );
    assert.ok(Array.isArray(p.interests));
  }
});

test("feed order is shuffled, not grouped by likers", () => {
  const db = createDb(":memory:");
  const l = new Set(likers(db));
  const flags = getFeed(db, { limit: 1000 }).map((p) => l.has(p.id));
  assert.ok(flags.slice(0, 7).some((f) => !f) , "likers must not all be first");
  assert.ok(flags.slice(-7).some((f) => !f), "likers must not all be last");
});

test("swiped profiles never reappear in the feed", () => {
  const db = createDb(":memory:");
  const [a, b] = getFeed(db);
  swipe(db, { profileId: a.id, direction: "like" });
  swipe(db, { profileId: b.id, direction: "pass" });
  const ids = getFeed(db, { limit: 1000 }).map((p) => p.id);
  assert.ok(!ids.includes(a.id) && !ids.includes(b.id));
});

test("empty feed after swiping everyone", () => {
  const db = createDb(":memory:");
  for (const p of getFeed(db, { limit: 1000 })) swipe(db, { profileId: p.id, direction: "pass" });
  assert.deepEqual(getFeed(db), []);
});

test("match only when both liked each other", () => {
  const db = createDb(":memory:");
  const [liker] = likers(db);
  const [other] = nonLikers(db);
  assert.equal(swipe(db, { profileId: other, direction: "like" }).matched, false);
  const r = swipe(db, { profileId: liker, direction: "like" });
  assert.equal(r.matched, true);
  assert.equal(r.profile.id, liker);
  assert.deepEqual(getMatches(db).map((m) => m.id), [liker]);
});

test("passing on someone who liked you creates no match and looks identical to any pass", () => {
  const db = createDb(":memory:");
  const a = swipe(db, { profileId: likers(db)[0], direction: "pass" });
  const b = swipe(db, { profileId: nonLikers(db)[0], direction: "pass" });
  assert.deepEqual(a, b);
  assert.equal(getMatches(db).length, 0);
});

test("swipe is idempotent and can't be flipped afterwards", () => {
  const db = createDb(":memory:");
  const liker = likers(db)[0];
  swipe(db, { profileId: liker, direction: "pass" });
  // Trying to flip pass -> like must not create a match (no probing).
  assert.equal(swipe(db, { profileId: liker, direction: "like" }).matched, false);
  assert.equal(getMatches(db).length, 0);

  const liker2 = likers(db)[1];
  const first = swipe(db, { profileId: liker2, direction: "like" });
  const again = swipe(db, { profileId: liker2, direction: "like" });
  assert.deepEqual(first, again);
  assert.equal(getMatches(db).length, 1);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM swipes WHERE profile_id = ?").get(liker2).n, 1);
});

test("input validation", () => {
  const db = createDb(":memory:");
  assert.throws(() => swipe(db, { profileId: "1", direction: "like" }), (e) => e instanceof HttpError && e.status === 400);
  assert.throws(() => swipe(db, { profileId: 1, direction: "superlike" }), (e) => e.status === 400);
  assert.throws(() => swipe(db, { profileId: 99999, direction: "like" }), (e) => e.status === 404);
  assert.throws(() => swipe(db, undefined), (e) => e.status === 400);
});

test("swipes and matches persist across reopening the DB", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "coy-")), "t.db");
  const db1 = createDb(file);
  const liker = likers(db1)[0];
  swipe(db1, { profileId: liker, direction: "like" });
  db1.close();

  const db2 = createDb(file);
  assert.deepEqual(getMatches(db2).map((m) => m.id), [liker]);
  assert.ok(!getFeed(db2, { limit: 1000 }).some((p) => p.id === liker));
  assert.equal(db2.prepare("SELECT COUNT(*) n FROM profiles").get().n, 36); // no re-seeding
});
