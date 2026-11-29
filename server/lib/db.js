import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { PROFILES } from "./seed.js";

export function createDb(file = path.join(process.cwd(), "data", "coy.db")) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      age        INTEGER NOT NULL,
      photo      TEXT NOT NULL,
      bio        TEXT NOT NULL,
      place      TEXT NOT NULL,
      interests  TEXT NOT NULL,              -- JSON array
      likes_me   INTEGER NOT NULL DEFAULT 0  -- server-only, never exposed
    );
    -- One swipe per profile, enforced by the PK: a profile can never be swiped twice.
    CREATE TABLE IF NOT EXISTS swipes (
      profile_id INTEGER PRIMARY KEY REFERENCES profiles(id),
      direction  TEXT NOT NULL CHECK (direction IN ('like','pass')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS matches (
      profile_id INTEGER PRIMARY KEY REFERENCES profiles(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const { n } = db.prepare("SELECT COUNT(*) AS n FROM profiles").get();
  if (n === 0) {
    const ins = db.prepare(
      "INSERT INTO profiles (name, age, photo, bio, place, interests, likes_me) VALUES (?,?,?,?,?,?,?)"
    );
    db.transaction(() => {
      for (const p of PROFILES) {
        ins.run(p.name, p.age, p.photo, p.bio, p.place, JSON.stringify(p.interests), p.likesMe ? 1 : 0);
      }
    })();
  }
  return db;
}

export function getDb() {
  // Survive Next.js hot reloads without reopening the DB.
  return (globalThis.__coyDb ??= createDb());
}
