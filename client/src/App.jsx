import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

const api = async (url, opts) => {
  const r = await fetch(url, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Request failed. Try again.");
  return j;
};

const THRESHOLD = 110;

const Card = forwardRef(function Card({ profile, onDecide }, ref) {
  const [x, setX] = useState(0);
  const [mode, setMode] = useState("idle"); // idle | drag | fly
  const startX = useRef(null);

  const fling = useCallback(
    (dir) => {
      if (mode === "fly") return;
      setMode("fly");
      setX(dir === "like" ? 700 : -700);
      setTimeout(() => onDecide(dir), 260);
    },
    [mode, onDecide]
  );
  useImperativeHandle(ref, () => ({ fling }), [fling]);

  const down = (e) => {
    if (mode === "fly") return;
    startX.current = e.clientX - x;
    setMode("drag");
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (mode === "drag") setX(e.clientX - startX.current);
  };
  const up = () => {
    if (mode !== "drag") return;
    if (Math.abs(x) > THRESHOLD) fling(x > 0 ? "like" : "pass");
    else {
      setMode("idle");
      setX(0);
    }
  };

  const strength = Math.min(Math.abs(x) / THRESHOLD, 1);
  return (
    <div
      className="card"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      style={{
        transform: `translateX(${x}px) rotate(${x / 18}deg)`,
        transition: mode === "drag" ? "none" : "transform .26s cubic-bezier(.2,.8,.3,1)",
        cursor: mode === "drag" ? "grabbing" : "grab",
      }}
    >
      <img src={profile.photo} alt={`${profile.name}, ${profile.age}`} draggable={false} />
      <span className="stamp like" style={{ opacity: x > 0 ? strength : 0 }}>LIKE</span>
      <span className="stamp pass" style={{ opacity: x < 0 ? strength : 0 }}>PASS</span>
      <div className="info">
        <h2>{profile.name}, {profile.age}</h2>
        <div className="place">{profile.place}</div>
        <p>{profile.bio}</p>
        <div className="chips">
          {profile.interests.map((i) => <span className="chip" key={i}>{i}</span>)}
        </div>
      </div>
    </div>
  );
});

function MatchOverlay({ profile, onKeep, onView }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="It's a match">
      <div className="in">
        <img src={profile.photo} alt="" />
        <h2>It's a match!</h2>
        <p>You and {profile.name} both liked each other.</p>
        <button className="btn" onClick={onView} autoFocus>View matches</button>
        <button className="btn ghost" onClick={onKeep}>Keep swiping</button>
      </div>
    </div>
  );
}

function Discover() {
  const [view, setView] = useState("swipe");
  const [deck, setDeck] = useState(null);
  const [matches, setMatches] = useState([]);
  const [match, setMatch] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const cardRef = useRef(null);

  const loadMatches = useCallback(
    () => api("/api/matches").then((d) => setMatches(d.matches)).catch((e) => setError(e.message)),
    []
  );
  useEffect(() => {
    api("/api/feed").then((d) => setDeck(d.profiles)).catch((e) => { setError(e.message); setDeck([]); });
    loadMatches();
  }, [loadMatches]);

  const decide = useCallback(async (dir) => {
    const p = deck?.[0];
    if (!p) return;
    setBusy(true);
    try {
      const res = await api("/api/swipe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ profileId: p.id, direction: dir }),
      });
      setError("");
      setDeck((d) => d.slice(1));
      if (res.matched) { setMatch(res.profile); loadMatches(); }
    } catch (e) {
      setError(e.message);
      setDeck((d) => [...d]); // re-render card (resets position via key change below)
      setBusy(false);
      return;
    }
    setBusy(false);
  }, [deck, loadMatches]);

  useEffect(() => {
    const onKey = (e) => {
      if (view !== "swipe" || match || busy) return;
      if (e.key === "ArrowRight") cardRef.current?.fling("like");
      if (e.key === "ArrowLeft") cardRef.current?.fling("pass");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, match, busy]);

  const top = deck?.[0];
  const next = deck?.[1];

  return (
    <section className="disc" aria-label="Discover">
      <div className="head">
        <h1>Discover</h1>
        <div className="seg">
          <button aria-pressed={view === "swipe"} onClick={() => setView("swipe")}>Swipe</button>
          <button aria-pressed={view === "matches"} onClick={() => { setView("matches"); loadMatches(); }}>
            Matches{matches.length ? ` (${matches.length})` : ""}
          </button>
        </div>
      </div>
      {error && <div className="err" role="alert">{error}</div>}

      {view === "swipe" && deck === null && <div className="empty"><p>Loading profiles…</p></div>}

      {view === "swipe" && deck && !top && (
        <div className="empty">
          <h2>You've seen everyone</h2>
          <p>No new profiles right now. Check your matches, or come back later.</p>
          <button className="btn" onClick={() => setView("matches")}>View matches</button>
        </div>
      )}

      {view === "swipe" && top && (
        <>
          <div className="stage">
            {next && (
              <div className="card behind">
                <img src={next.photo} alt="" draggable={false} />
              </div>
            )}
            <Card key={top.id} ref={cardRef} profile={top} onDecide={decide} />
          </div>
          <div className="actions">
            <button className="round" aria-label="Pass" disabled={busy} onClick={() => cardRef.current?.fling("pass")}>✕</button>
            <button className="round like" aria-label="Like" disabled={busy} onClick={() => cardRef.current?.fling("like")}>♥</button>
          </div>
        </>
      )}

      {view === "matches" && (
        matches.length === 0 ? (
          <div className="empty">
            <h2>No matches yet</h2>
            <p>A match appears only when you and someone else like each other. Keep swiping.</p>
            <button className="btn" onClick={() => setView("swipe")}>Back to swiping</button>
          </div>
        ) : (
          <div className="grid">
            {matches.map((m) => (
              <div className="mcard" key={m.id}>
                <img src={m.photo} alt={m.name} />
                <div>{m.name}, {m.age}<small>{m.place}</small></div>
              </div>
            ))}
          </div>
        )
      )}

      {match && (
        <MatchOverlay
          profile={match}
          onKeep={() => setMatch(null)}
          onView={() => { setMatch(null); setView("matches"); }}
        />
      )}
    </section>
  );
}

export default function App() {
  const [tab, setTab] = useState("discover");
  return (
    <div className="app">
      <main className="main">{tab === "discover" ? <Discover /> : null}</main>
      <nav className="tabbar" role="tablist">
        <button className="tab" role="tab" aria-selected={tab === "home"} onClick={() => setTab("home")}>Home</button>
        <button className="tab" role="tab" aria-selected={tab === "discover"} onClick={() => setTab("discover")}>Discover</button>
      </nav>
    </div>
  );
}
