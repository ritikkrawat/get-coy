import express from "express";
import { getDb } from "./lib/db.js";
import { getFeed, swipe, getMatches, HttpError } from "./lib/service.js";

const app = express();
app.use(express.json());
app.use("/api", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

const wrap = (fn) => (req, res, next) => {
  try { res.json(fn(req)); } catch (e) { next(e); }
};

app.get("/api/feed", wrap(() => ({ profiles: getFeed(getDb()) })));
app.post("/api/swipe", wrap((req) => swipe(getDb(), req.body ?? {})));
app.get("/api/matches", wrap(() => ({ matches: getMatches(getDb()) })));

app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "invalid JSON" });
  console.error(err);
  res.status(500).json({ error: "internal error" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
