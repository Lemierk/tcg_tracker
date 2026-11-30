import React, { useState, useEffect, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";
import { supabase } from "./supabaseClient";

const TCGS = [
  { key: "yugioh", label: "Yu-Gi-Oh!", color: "#8B6BC7", short: "YGO" },
  { key: "riftbound", label: "Riftbound", color: "#3FA9A0", short: "RFB" },
  { key: "onepiece", label: "One Piece", color: "#D3574A", short: "OP" },
  { key: "cyberpunk", label: "Cyberpunk", color: "#F5E642", short: "CP" },
];

const tcgInfo = (key) => TCGS.find((t) => t.key === key) || TCGS[0];

function fmtDate(d) {
  if (!d) return "";
  const dt = new Date(d + "T00:00:00");
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// --- Mapping entre les colonnes Supabase (snake_case) et l'état React (camelCase) ---
const duelFromDb = (r) => ({
  id: r.id,
  tcg: r.tcg,
  date: r.date,
  player1: r.player1,
  deck1: r.deck1 || "",
  player2: r.player2,
  deck2: r.deck2 || "",
  winner: r.winner,
  tournamentId: r.tournament_id,
  round: r.round,
  topCut: r.top_cut,
});
const duelToDb = (d) => ({
  tcg: d.tcg,
  date: d.date,
  player1: d.player1,
  deck1: d.deck1 || null,
  player2: d.player2,
  deck2: d.deck2 || null,
  winner: d.winner,
  tournament_id: d.tournamentId || null,
  round: d.round || null,
  top_cut: d.topCut || null,
});
const tournamentFromDb = (r) => ({ id: r.id, name: r.name, tcg: r.tcg, date: r.date });
const tournamentToDb = (t) => ({ name: t.name, tcg: t.tcg, date: t.date });

export default function App() {
  const [tab, setTab] = useState("duels");
  const [duels, setDuels] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [members, setMembers] = useState([]); // noms (minuscules) des joueurs de l'association

  useEffect(() => {
    (async () => {
      const [{ data: dRows, error: dErr }, { data: tRows, error: tErr }, { data: pRows, error: pErr }] = await Promise.all([
        supabase.from("duels").select("*").order("date", { ascending: false }),
        supabase.from("tournaments").select("*").order("date", { ascending: false }),
        supabase.from("players").select("name").eq("is_member", true),
      ]);
      if (dErr || tErr) setSaveError("Impossible de charger les données depuis Supabase.");
      else if (pErr) setSaveError("Impossible de charger la liste des membres (table players).");
      setMembers((pRows || []).map((r) => r.name.trim().toLowerCase()));
      setDuels((dRows || []).map(duelFromDb));
      setTournaments((tRows || []).map(tournamentFromDb));
      setLoaded(true);
    })();
  }, []);

  const addDuel = async (duel) => {
    const { data, error } = await supabase.from("duels").insert(duelToDb(duel)).select().single();
    if (error) { setSaveError("L'enregistrement du duel a échoué."); return; }
    setSaveError("");
    setDuels((prev) => [duelFromDb(data), ...prev]);
  };

  const removeDuel = async (id) => {
    const { error } = await supabase.from("duels").delete().eq("id", id);
    if (error) { setSaveError("La suppression du duel a échoué."); return; }
    setSaveError("");
    setDuels((prev) => prev.filter((d) => d.id !== id));
  };

  const addTournament = async (t) => {
    const { data, error } = await supabase.from("tournaments").insert(tournamentToDb(t)).select().single();
    if (error) { setSaveError("La création du tournoi a échoué."); return; }
    setSaveError("");
    setTournaments((prev) => [tournamentFromDb(data), ...prev]);
  };

  const removeTournament = async (id) => {
    const { error } = await supabase.from("tournaments").delete().eq("id", id);
    if (error) { setSaveError("La suppression du tournoi a échoué."); return; }
    setSaveError("");
    setTournaments((prev) => prev.filter((t) => t.id !== id));
    // La contrainte ON DELETE SET NULL fait le travail côté base ; on reflète ça localement.
    setDuels((prev) => prev.map((d) => (d.tournamentId === id ? { ...d, tournamentId: null } : d)));
  };

  return (
    <div className="app-root">
      <style>{`
        :root {
          --bg: #17140F;
          --surface: #221E17;
          --surface-2: #2B261D;
          --line: #3A3327;
          --text: #EDE6D6;
          --text-dim: #A89A7E;
          --gold: #C9A227;
          --win: #6E9E5C;
          --loss: #B0554A;
          --draw: #8A8065;
        }
        * { box-sizing: border-box; }
        .app-root {
          background: var(--bg);
          color: var(--text);
          min-height: 100vh;
          font-family: 'IBM Plex Sans', sans-serif;
          padding-bottom: 60px;
        }
        .app-root ::selection { background: var(--gold); color: #17140F; }

        .topbar {
          border-bottom: 1px solid var(--line);
          padding: 28px 24px 0 24px;
          background: linear-gradient(180deg, #1C1811 0%, #17140F 100%);
        }
        .topbar-inner { max-width: 880px; margin: 0 auto; }
        .brand {
          font-family: 'Fraunces', serif;
          font-size: 30px;
          font-weight: 600;
          letter-spacing: 0.2px;
          margin: 0 0 2px 0;
        }
        .brand-sub {
          color: var(--text-dim);
          font-size: 13.5px;
          margin: 0 0 20px 0;
        }
        .tabs { display: flex; gap: 4px; }
        .tab-btn {
          background: none;
          border: none;
          color: var(--text-dim);
          font-family: 'IBM Plex Sans', sans-serif;
          font-size: 14.5px;
          font-weight: 500;
          padding: 10px 4px;
          margin-right: 24px;
          cursor: pointer;
          border-bottom: 2px solid transparent;
          transition: color 0.15s, border-color 0.15s;
        }
        .tab-btn:hover { color: var(--text); }
        .tab-btn.active { color: var(--text); border-bottom-color: var(--gold); }

        .container { max-width: 880px; margin: 0 auto; padding: 28px 24px 0 24px; }

        .save-error {
          max-width: 880px; margin: 12px auto 0 auto; padding: 10px 16px;
          background: rgba(176,85,74,0.15); border: 1px solid var(--loss);
          border-radius: 6px; font-size: 13px; color: #E2B3AC;
        }

        .card {
          background: var(--surface);
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 20px;
        }
        .card + .card { margin-top: 16px; }

        .section-title {
          font-family: 'Fraunces', serif;
          font-size: 19px;
          font-weight: 600;
          margin: 0 0 14px 0;
        }

        .form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px 14px;
        }
        .form-grid .full { grid-column: 1 / -1; }
        .field { display: flex; flex-direction: column; gap: 5px; }
        .field label { font-size: 12px; color: var(--text-dim); }
        .field input, .field select {
          background: var(--surface-2);
          border: 1px solid var(--line);
          color: var(--text);
          border-radius: 5px;
          padding: 8px 10px;
          font-family: 'IBM Plex Sans', sans-serif;
          font-size: 14px;
        }
        .field input:focus, .field select:focus {
          outline: none;
          border-color: var(--gold);
        }
        .winner-picker { display: flex; gap: 8px; }
        .winner-opt {
          flex: 1;
          text-align: center;
          padding: 8px 6px;
          border-radius: 5px;
          border: 1px solid var(--line);
          background: var(--surface-2);
          cursor: pointer;
          font-size: 13px;
          color: var(--text-dim);
        }
        .winner-opt.selected { border-color: var(--gold); color: var(--text); background: rgba(201,162,39,0.12); }

        .btn-primary {
          background: var(--gold);
          color: #1C1710;
          border: none;
          border-radius: 6px;
          padding: 10px 18px;
          font-weight: 600;
          font-size: 14px;
          cursor: pointer;
          margin-top: 14px;
        }
        .btn-primary:hover { filter: brightness(1.08); }
        .btn-secondary {
          background: none;
          border: 1px solid var(--line);
          color: var(--text-dim);
          border-radius: 6px;
          padding: 6px 12px;
          font-size: 13px;
          cursor: pointer;
        }
        .btn-secondary:hover { color: var(--text); border-color: var(--text-dim); }
        .btn-icon {
          background: none; border: none; color: var(--text-dim);
          cursor: pointer; font-size: 15px; padding: 4px 6px; line-height: 1;
        }
        .btn-icon:hover { color: var(--loss); }

        .chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          font-family: 'IBM Plex Mono', monospace;
          font-weight: 600;
          padding: 3px 8px;
          border-radius: 4px;
          letter-spacing: 0.3px;
        }
        .chip-dot { width: 7px; height: 7px; border-radius: 50%; }

        .filter-row { display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
        .filter-chip {
          border: 1px solid var(--line);
          background: var(--surface);
          color: var(--text-dim);
          padding: 6px 12px;
          border-radius: 999px;
          font-size: 12.5px;
          cursor: pointer;
        }
        .filter-chip.active { color: #17140F; font-weight: 600; }

        .duel-row {
          display: grid;
          grid-template-columns: 78px auto 1fr auto 1fr 26px;
          align-items: center;
          gap: 10px;
          padding: 12px 8px;
          border-bottom: 1px solid var(--line);
          font-size: 13.5px;
        }
        .duel-row:last-child { border-bottom: none; }
        .duel-date { color: var(--text-dim); font-size: 12px; font-family: 'IBM Plex Mono', monospace; }
        .duel-side { display: flex; flex-direction: column; gap: 1px; text-align: right; }
        .duel-side.left { text-align: left; }
        .duel-player { font-weight: 600; }
        .duel-player.winner { color: var(--win); }
        .duel-deck { color: var(--text-dim); font-size: 12px; }
        .duel-vs { color: var(--text-dim); font-size: 11px; text-align: center; font-family: 'IBM Plex Mono', monospace; }
        .tournament-tag { font-size: 11px; color: var(--gold); margin-top: 2px; }

        .empty-state {
          text-align: center;
          color: var(--text-dim);
          padding: 36px 12px;
          font-size: 14px;
        }

        .tournament-card {
          border: 1px solid var(--line);
          border-radius: 8px;
          margin-bottom: 12px;
          overflow: hidden;
          background: var(--surface);
        }
        .tournament-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 14px 18px;
          cursor: pointer;
        }
        .tournament-name { font-family: 'Fraunces', serif; font-weight: 600; font-size: 16.5px; }
        .tournament-meta { color: var(--text-dim); font-size: 12px; margin-top: 2px; }
        .tournament-body { padding: 0 18px 18px 18px; border-top: 1px solid var(--line); }

        table.standings { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13.5px; }
        table.standings th {
          text-align: left; color: var(--text-dim); font-weight: 500; font-size: 11.5px;
          text-transform: none; padding: 6px 8px; border-bottom: 1px solid var(--line);
        }
        table.standings td { padding: 7px 8px; border-bottom: 1px solid var(--line); }
        table.standings tr:last-child td { border-bottom: none; }

        .stats-top { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; }
        .stat-box { background: var(--surface); border: 1px solid var(--line); border-radius: 8px; padding: 14px 16px; }
        .stat-num { font-family: 'Fraunces', serif; font-size: 26px; font-weight: 600; }
        .stat-label { color: var(--text-dim); font-size: 12px; margin-top: 2px; }

        .chart-wrap { height: 260px; margin-top: 6px; }

        .tier-badge {
          display: inline-block; font-size: 11.5px; font-weight: 600;
          padding: 3px 9px; border-radius: 999px; letter-spacing: 0.3px; white-space: nowrap;
        }
        .rank-pos { font-family: 'IBM Plex Mono', monospace; color: var(--text-dim); width: 34px; }
        .rank-score { font-family: 'Fraunces', serif; font-weight: 600; font-size: 15px; }
        .rank-legend { display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: var(--text-dim); }
        .rank-legend div { display: flex; align-items: center; gap: 10px; }

        @media (max-width: 640px) {
          .form-grid { grid-template-columns: 1fr; }
          .stats-top { grid-template-columns: 1fr 1fr; }
          .duel-row { grid-template-columns: 60px auto 1fr 20px 1fr 22px; font-size: 12px; }
        }
      `}</style>

      <div className="topbar">
        <div className="topbar-inner">
          <p className="brand">Feuille de match</p>
          <p className="brand-sub">Suivi des duels et tournois — Yu-Gi-Oh!, Riftbound, One Piece, Cyberpunk · données partagées entre tous les utilisateurs de cette app</p>
          <div className="tabs">
            <button className={`tab-btn ${tab === "duels" ? "active" : ""}`} onClick={() => setTab("duels")}>Duels</button>
            <button className={`tab-btn ${tab === "tournois" ? "active" : ""}`} onClick={() => setTab("tournois")}>Tournois</button>
            <button className={`tab-btn ${tab === "classement" ? "active" : ""}`} onClick={() => setTab("classement")}>Classement</button>
            <button className={`tab-btn ${tab === "stats" ? "active" : ""}`} onClick={() => setTab("stats")}>Statistiques</button>
          </div>
        </div>
      </div>

      {saveError && <div className="save-error">{saveError}</div>}

      <div className="container">
        {!loaded ? (
          <div className="empty-state">Chargement…</div>
        ) : tab === "duels" ? (
          <DuelsTab duels={duels} tournaments={tournaments} onAdd={addDuel} onRemove={removeDuel} />
        ) : tab === "tournois" ? (
          <TournamentsTab
            tournaments={tournaments}
            duels={duels}
            onAddTournament={addTournament}
            onRemoveTournament={removeTournament}
            onAddDuel={addDuel}
            onRemoveDuel={removeDuel}
          />
        ) : tab === "classement" ? (
          <RankingTab duels={duels} members={members} />
        ) : (
          <StatsTab duels={duels} />
        )}
      </div>
    </div>
  );
}

function DuelForm({ tournaments, presetTournamentId, onAdd, onDone }) {
  const presetTournament = presetTournamentId ? tournaments.find((t) => t.id === presetTournamentId) : null;
  const [tcg, setTcg] = useState(presetTournament ? presetTournament.tcg : TCGS[0].key);
  const [date, setDate] = useState(presetTournament && presetTournament.date ? presetTournament.date.slice(0, 10) : todayISO());
  const [p1, setP1] = useState("");
  const [d1, setD1] = useState("");
  const [p2, setP2] = useState("");
  const [d2, setD2] = useState("");
  const [winner, setWinner] = useState("p1");
  const [tournamentId, setTournamentId] = useState(presetTournamentId || "");
  const [round, setRound] = useState("");
  const [topCut, setTopCut] = useState("");

  const relevantTournaments = tournaments.filter((t) => t.tcg === tcg);

  const submit = () => {
    if (!p1.trim() || !p2.trim()) return;
    onAdd({
      tcg,
      date,
      player1: p1.trim(),
      deck1: d1.trim(),
      player2: p2.trim(),
      deck2: d2.trim(),
      winner,
      tournamentId: tournamentId || null,
      round: round ? Number(round) : null,
      topCut: topCut ? Number(topCut) : null,
    });
    setP1(""); setD1(""); setP2(""); setD2(""); setRound(""); setTopCut(""); setWinner("p1");
    if (onDone) onDone();
  };

  return (
    <div className="card">
      <p className="section-title">Ajouter un duel</p>
      <div className="form-grid">
        <div className="field">
          <label>Jeu</label>
          <select value={tcg} onChange={(e) => { setTcg(e.target.value); if (tournamentId) { setTournamentId(""); setDate(todayISO()); } }}>
            {TCGS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <div className="field">
          <label>Joueur 1</label>
          <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Nom" />
        </div>
        <div className="field">
          <label>Joueur 2</label>
          <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Nom" />
        </div>

        <div className="field">
          <label>Deck joueur 1</label>
          <input value={d1} onChange={(e) => setD1(e.target.value)} placeholder="Archétype" />
        </div>
        <div className="field">
          <label>Deck joueur 2</label>
          <input value={d2} onChange={(e) => setD2(e.target.value)} placeholder="Archétype" />
        </div>

        <div className="field full">
          <label>Résultat</label>
          <div className="winner-picker">
            <div className={`winner-opt ${winner === "p1" ? "selected" : ""}`} onClick={() => setWinner("p1")}>
              {p1.trim() || "Joueur 1"} gagne
            </div>
            <div className={`winner-opt ${winner === "draw" ? "selected" : ""}`} onClick={() => setWinner("draw")}>
              Égalité
            </div>
            <div className={`winner-opt ${winner === "p2" ? "selected" : ""}`} onClick={() => setWinner("p2")}>
              {p2.trim() || "Joueur 2"} gagne
            </div>
          </div>
        </div>

        {!presetTournamentId && (
          <div className="field">
            <label>Tournoi (optionnel)</label>
            <select value={tournamentId} onChange={(e) => {
              const id = e.target.value;
              setTournamentId(id);
              const t = tournaments.find((x) => x.id === id);
              setDate(t && t.date ? t.date.slice(0, 10) : todayISO()); // date du tournoi, ou aujourd'hui pour un duel isolé
            }}>
              <option value="">Duel isolé</option>
              {relevantTournaments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label>Round (optionnel)</label>
          <input type="number" min="1" value={round} onChange={(e) => setRound(e.target.value)} placeholder="1" />
        </div>
        <div className="field">
          <label>Top cut (optionnel)</label>
          <input type="number" min="2" value={topCut} onChange={(e) => setTopCut(e.target.value)} placeholder="Ex : 8 pour un Top 8" />
        </div>
      </div>
      <button className="btn-primary" onClick={submit}>Enregistrer le duel</button>
    </div>
  );
}

function DuelRow({ duel, onRemove, tournamentName }) {
  const info = tcgInfo(duel.tcg);
  const tag = [
    tournamentName,
    duel.round ? `R${duel.round}` : null,
    duel.topCut ? `Top ${duel.topCut}` : null,
  ].filter(Boolean).join(" · ");
  return (
    <div className="duel-row">
      <div className="duel-date">{fmtDate(duel.date)}</div>
      <span className="chip" style={{ background: info.color + "26", color: info.color }}>
        <span className="chip-dot" style={{ background: info.color }} />{info.short}
      </span>
      <div className="duel-side left">
        <span className={`duel-player ${duel.winner === "p1" ? "winner" : ""}`}>{duel.player1}</span>
        {duel.deck1 && <span className="duel-deck">{duel.deck1}</span>}
        {tag && <span className="tournament-tag">{tag}</span>}
      </div>
      <div className="duel-vs">{duel.winner === "draw" ? "= = =" : "vs"}</div>
      <div className="duel-side">
        <span className={`duel-player ${duel.winner === "p2" ? "winner" : ""}`}>{duel.player2}</span>
        {duel.deck2 && <span className="duel-deck">{duel.deck2}</span>}
      </div>
      <button className="btn-icon" onClick={() => onRemove(duel.id)} title="Supprimer">✕</button>
    </div>
  );
}

function DuelsTab({ duels, tournaments, onAdd, onRemove }) {
  const [filterTcg, setFilterTcg] = useState("all");
  const [showForm, setShowForm] = useState(true);

  const filtered = duels.filter((d) => filterTcg === "all" || d.tcg === filterTcg);
  const tName = (id) => (tournaments.find((t) => t.id === id) || {}).name;

  return (
    <>
      {showForm && <DuelForm tournaments={tournaments} onAdd={onAdd} />}

      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <p className="section-title" style={{ margin: 0 }}>Historique ({filtered.length})</p>
        </div>
        <div className="filter-row">
          <button
            className={`filter-chip ${filterTcg === "all" ? "active" : ""}`}
            style={filterTcg === "all" ? { background: "var(--gold)", borderColor: "var(--gold)" } : {}}
            onClick={() => setFilterTcg("all")}
          >Tous</button>
          {TCGS.map((t) => (
            <button
              key={t.key}
              className={`filter-chip ${filterTcg === t.key ? "active" : ""}`}
              style={filterTcg === t.key ? { background: t.color, borderColor: t.color } : {}}
              onClick={() => setFilterTcg(t.key)}
            >{t.label}</button>
          ))}
        </div>
        {filtered.length === 0 ? (
          <div className="empty-state">Aucun duel enregistré pour l'instant.</div>
        ) : (
          filtered.map((d) => (
            <DuelRow key={d.id} duel={d} onRemove={onRemove} tournamentName={d.tournamentId ? tName(d.tournamentId) : null} />
          ))
        )}
      </div>
    </>
  );
}

function TournamentForm({ onAdd }) {
  const [name, setName] = useState("");
  const [tcg, setTcg] = useState(TCGS[0].key);
  const [date, setDate] = useState(todayISO());

  const submit = () => {
    if (!name.trim()) return;
    onAdd({ name: name.trim(), tcg, date });
    setName("");
  };

  return (
    <div className="card">
      <p className="section-title">Nouveau tournoi</p>
      <div className="form-grid">
        <div className="field full">
          <label>Nom du tournoi</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex : Régional Poitiers" />
        </div>
        <div className="field">
          <label>Jeu</label>
          <select value={tcg} onChange={(e) => setTcg(e.target.value)}>
            {TCGS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
      <button className="btn-primary" onClick={submit}>Créer le tournoi</button>
    </div>
  );
}

function computeStandings(duels) {
  const map = {};
  const ensure = (name) => {
    if (!map[name]) map[name] = { player: name, w: 0, l: 0, d: 0 };
    return map[name];
  };
  duels.forEach((duel) => {
    const a = ensure(duel.player1);
    const b = ensure(duel.player2);
    if (duel.winner === "p1") { a.w++; b.l++; }
    else if (duel.winner === "p2") { b.w++; a.l++; }
    else { a.d++; b.d++; }
  });
  return Object.values(map).sort((x, y) => y.w - x.w || x.l - y.l);
}

function TournamentsTab({ tournaments, duels, onAddTournament, onRemoveTournament, onAddDuel, onRemoveDuel }) {
  const [expanded, setExpanded] = useState(null);
  const [addingDuelFor, setAddingDuelFor] = useState(null);

  return (
    <>
      <TournamentForm onAdd={onAddTournament} />

      <div style={{ marginTop: 16 }}>
        {tournaments.length === 0 ? (
          <div className="card"><div className="empty-state">Aucun tournoi créé pour l'instant.</div></div>
        ) : (
          tournaments.map((t) => {
            const tDuels = duels.filter((d) => d.tournamentId === t.id);
            const standings = computeStandings(tDuels);
            const info = tcgInfo(t.tcg);
            const isOpen = expanded === t.id;
            return (
              <div className="tournament-card" key={t.id}>
                <div className="tournament-head" onClick={() => setExpanded(isOpen ? null : t.id)}>
                  <div>
                    <div className="tournament-name">{t.name}</div>
                    <div className="tournament-meta">
                      <span className="chip" style={{ background: info.color + "26", color: info.color, marginRight: 8 }}>
                        <span className="chip-dot" style={{ background: info.color }} />{info.short}
                      </span>
                      {fmtDate(t.date)} · {tDuels.length} duel{tDuels.length > 1 ? "s" : ""}
                    </div>
                  </div>
                  <button className="btn-icon" onClick={(e) => { e.stopPropagation(); onRemoveTournament(t.id); }} title="Supprimer le tournoi">✕</button>
                </div>
                {isOpen && (
                  <div className="tournament-body">
                    {standings.length > 0 && (
                      <table className="standings">
                        <thead>
                          <tr><th>Joueur</th><th>V</th><th>D</th><th>N</th></tr>
                        </thead>
                        <tbody>
                          {standings.map((s) => (
                            <tr key={s.player}>
                              <td>{s.player}</td><td>{s.w}</td><td>{s.l}</td><td>{s.d}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    <div style={{ marginTop: 14 }}>
                      {tDuels.length === 0 ? (
                        <div className="empty-state" style={{ padding: "18px 0" }}>Pas encore de duel dans ce tournoi.</div>
                      ) : (
                        tDuels.map((d) => <DuelRow key={d.id} duel={d} onRemove={onRemoveDuel} />)
                      )}
                    </div>
                    {addingDuelFor === t.id ? (
                      <div style={{ marginTop: 14 }}>
                        <DuelForm
                          tournaments={tournaments}
                          presetTournamentId={t.id}
                          onAdd={(duel) => onAddDuel({ ...duel, tcg: t.tcg, tournamentId: t.id })}
                          onDone={() => setAddingDuelFor(null)}
                        />
                      </div>
                    ) : (
                      <button className="btn-secondary" style={{ marginTop: 14 }} onClick={() => setAddingDuelFor(t.id)}>
                        + Ajouter un duel à ce tournoi
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

// --- Classement / prestige -------------------------------------------------
// Score = taux de victoire "lissé" : on ajoute PRIOR_GAMES duels fictifs à 50 %.
// Un 5-0 vaut donc ~67 % et non 100 %, et le score ne devient fiable qu'avec du volume.
// Les égalités comptent pour une demi-victoire.
// Pour atteindre un rang il faut À LA FOIS assez de duels ET un score suffisant.
const PRIOR_GAMES = 10;
const PLACEMENT_GAMES = 5; // en dessous : "Non classé"
const TIERS = [
  { key: "bronze",   label: "Bronze",  color: "#B07A4A", minGames: 0,  minScore: 0 },
  { key: "silver",   label: "Argent",  color: "#A9B1BA", minGames: 10, minScore: 50 },
  { key: "gold",     label: "Or",      color: "#C9A227", minGames: 20, minScore: 55 },
  { key: "platinum", label: "Platine", color: "#4FB3BF", minGames: 40, minScore: 60 },
  { key: "diamond",  label: "Diamant", color: "#7AA2F7", minGames: 75, minScore: 65 },
];

// --- Visuels des rangs --------------------------------------------------------
// Les images se placent dans le dossier /public de ton projet (Vite les sert à la racine) :
//   public/ranks/generic/bronze.png, public/ranks/yugioh/bronze.png, etc.
// Pour un jeu donné, on cherche d'abord son visuel spécifique, sinon le visuel générique.
// Il suffit donc de ne remplir que les jeux / rangs que tu veux personnaliser.
// Clés : unranked, bronze, silver, gold, platinum, diamond
const RANK_VISUALS = {
  generic: {
    unranked: { img: "/ranks/generic/unranked.png", name: "Recrue" },
    bronze:   { img: "/ranks/generic/bronze.png",   name: "Bronze" },
    silver:   { img: "/ranks/generic/silver.png",   name: "Argent" },
    gold:     { img: "/ranks/generic/gold.png",     name: "Or" },
    platinum: { img: "/ranks/generic/platinum.png", name: "Platine" },
    diamond:  { img: "/ranks/generic/diamond.png",  name: "Diamant" },
  },
  yugioh: {
    unranked: { img: "/ranks/yugioh/unranked.png", name: "Crane serviteur" },
    bronze:   { img: "/ranks/yugioh/bronze.png",   name: "Kuriboh" },          // à remplacer par ton choix
    silver:   { img: "/ranks/yugioh/silver.png",   name: "Magicien Sombre" },  // idem
    gold:     { img: "/ranks/yugioh/gold.png",     name: "Dragon Blanc aux Yeux Bleus" },
    platinum: { img: "/ranks/yugioh/platinum.png", name: "Obelisk le Tourmenteur" },
    diamond:  { img: "/ranks/yugioh/diamond.png",  name: "Exodia" },
  },
  // riftbound: { bronze: { img: "...", name: "..." }, ... },
   onepiece:  { ... 
    unranked: { img: "/ranks/generic/unranked.png", name: "Brigand des montagnes" },
    bronze:   { img: "/ranks/generic/bronze.png",   name: "Rookie" },
    silver:   { img: "/ranks/generic/silver.png",   name: "Lieutenant" },
    gold:     { img: "/ranks/generic/gold.png",     name: "Capitaine" },
    platinum: { img: "/ranks/generic/platinum.png", name: "Corsaire" },
    diamond:  { img: "/ranks/generic/diamond.png",  name: "Yunko" },
   },
  // cyberpunk: { ... },
};

function rankVisual(tcgKey, tierKey) {
  return (RANK_VISUALS[tcgKey] && RANK_VISUALS[tcgKey][tierKey]) || RANK_VISUALS.generic[tierKey];
}

function RankImg({ visual, size = 40 }) {
  const [broken, setBroken] = useState(false);
  if (!visual || !visual.img || broken) return null; // pas d'image => on n'affiche rien
  return (
    <img
      src={visual.img}
      alt={visual.name}
      title={visual.name}
      onError={() => setBroken(true)}
      style={{ width: size, height: size, objectFit: "cover", borderRadius: 6, flexShrink: 0 }}
    />
  );
}

function computeRanking(duels, members) {
  const map = {};
  const ensure = (name) => {
    const clean = name.trim();
    const key = clean.toLowerCase(); // "ken" et "Ken" = même joueur
    if (!map[key]) map[key] = { player: clean, w: 0, l: 0, d: 0 };
    return map[key];
  };
  duels.forEach((duel) => {
    const a = ensure(duel.player1);
    const b = ensure(duel.player2);
    if (duel.winner === "p1") { a.w++; b.l++; }
    else if (duel.winner === "p2") { b.w++; a.l++; }
    else { a.d++; b.d++; }
  });
  const memberSet = new Set(members);
  return Object.values(map)
    .filter((p) => memberSet.has(p.player.toLowerCase())) // seuls les membres de l'association sont classés
    .map((p) => {
      const games = p.w + p.l + p.d;
      const score = ((p.w + 0.5 * p.d + PRIOR_GAMES * 0.5) / (games + PRIOR_GAMES)) * 100;
      const tier = games < PLACEMENT_GAMES
        ? null
        : [...TIERS].reverse().find((t) => games >= t.minGames && score >= t.minScore);
      return { ...p, games, score, tier };
    })
    .sort((x, y) => (!!y.tier - !!x.tier) || y.score - x.score || y.games - x.games);
}

function RankingTab({ duels, members }) {
  const [tcg, setTcg] = useState("all");
  const ranking = useMemo(
    () => computeRanking(duels.filter((d) => tcg === "all" || d.tcg === tcg), members),
    [duels, tcg, members]
  );

  return (
    <>
      <div className="card">
        <p className="section-title">Classement</p>
        <div className="filter-row" style={{ marginBottom: 0 }}>
          <button
            className={`filter-chip ${tcg === "all" ? "active" : ""}`}
            style={tcg === "all" ? { background: "var(--gold)", borderColor: "var(--gold)" } : {}}
            onClick={() => setTcg("all")}
          >Tous les jeux</button>
          {TCGS.map((t) => (
            <button
              key={t.key}
              className={`filter-chip ${tcg === t.key ? "active" : ""}`}
              style={tcg === t.key ? { background: t.color, borderColor: t.color } : {}}
              onClick={() => setTcg(t.key)}
            >{t.label}</button>
          ))}
        </div>
      </div>

      <div className="card">
        {ranking.length === 0 ? (
          <div className="empty-state">
            {members.length === 0
              ? "Aucun membre défini : ajoute les joueurs de l'association dans la table players de Supabase."
              : "Pas encore de duels pour établir un classement."}
          </div>
        ) : (
          <table className="standings">
            <thead>
              <tr><th></th><th>Joueur</th><th>Rang</th><th>Duels</th><th>V-D-N</th><th>Score</th></tr>
            </thead>
            <tbody>
              {ranking.map((p, i) => (
                <tr key={p.player.toLowerCase()}>
                  <td className="rank-pos">{p.tier ? i + 1 : "–"}</td>
                  <td style={{ fontWeight: 600 }}>{p.player}</td>
                  <td>
                    {(() => {
                      const v = rankVisual(tcg, p.tier ? p.tier.key : "unranked");
                      const color = p.tier ? p.tier.color : "var(--text-dim)";
                      const label = v ? v.name : (p.tier ? p.tier.label : "Non classé");
                      return (
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <RankImg visual={v} />
                          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                            <span style={{ fontWeight: 600, color }}>{label}</span>
                            {!p.tier && (
                              <span style={{ fontSize: 11.5, color: "var(--text-dim)" }}>
                                {p.games}/{PLACEMENT_GAMES} duels pour être classé
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </td>
                  <td>{p.games}</td>
                  <td>{p.w}-{p.l}-{p.d}</td>
                  <td className="rank-score">{p.score.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <p className="section-title">Paliers</p>
        <div className="rank-legend">
          {TIERS.map((t) => (
            <div key={t.key}>
              <RankImg visual={rankVisual(tcg, t.key)} size={28} />
              <span style={{ fontWeight: 600, color: t.color }}>{(rankVisual(tcg, t.key) || {}).name || t.label}</span>
              <span>{t.minGames === 0 ? `${PLACEMENT_GAMES} duels joués minimum` : `${t.minGames}+ duels et score ≥ ${t.minScore}`}</span>
            </div>
          ))}
          <div style={{ marginTop: 6, fontSize: 12 }}>
            Score = taux de victoire lissé ({PRIOR_GAMES} duels fictifs à 50 %), égalité = ½ victoire. Plus on joue, plus le score reflète le vrai niveau.
          </div>
        </div>
      </div>
    </>
  );
}

function StatsTab({ duels }) {
  const [tcg, setTcg] = useState("all");
  const [player, setPlayer] = useState("all");

  const scoped = duels.filter((d) => tcg === "all" || d.tcg === tcg);

  const players = useMemo(() => {
    const s = new Set();
    scoped.forEach((d) => { s.add(d.player1); s.add(d.player2); });
    return Array.from(s).sort();
  }, [scoped]);

  const playerDuels = scoped.filter((d) => player === "all" || d.player1 === player || d.player2 === player);

  const totals = playerDuels.reduce(
    (acc, d) => {
      if (player === "all") {
        if (d.winner === "draw") acc.draws++; else acc.decided++;
        acc.total++;
        return acc;
      }
      const isP1 = d.player1 === player;
      if (d.winner === "draw") acc.draws++;
      else if ((isP1 && d.winner === "p1") || (!isP1 && d.winner === "p2")) acc.wins++;
      else acc.losses++;
      acc.total++;
      return acc;
    },
    { total: 0, wins: 0, losses: 0, draws: 0, decided: 0 }
  );

  const winRate = totals.total > 0 && player !== "all"
    ? Math.round((totals.wins / (totals.total - totals.draws || 1)) * 100)
    : null;

  // Win rate per deck (for selected player, or overall deck popularity if 'all')
  const deckStats = useMemo(() => {
    const map = {};
    playerDuels.forEach((d) => {
      const consider = (deckName, isWinnerSide, isDrawSide) => {
        if (!deckName) return;
        if (!map[deckName]) map[deckName] = { deck: deckName, wins: 0, games: 0 };
        map[deckName].games++;
        if (isWinnerSide) map[deckName].wins++;
      };
      if (player === "all") {
        consider(d.deck1, d.winner === "p1");
        consider(d.deck2, d.winner === "p2");
      } else if (d.player1 === player) {
        consider(d.deck1, d.winner === "p1");
      } else if (d.player2 === player) {
        consider(d.deck2, d.winner === "p2");
      }
    });
    return Object.values(map)
      .map((x) => ({ ...x, rate: x.games ? Math.round((x.wins / x.games) * 100) : 0 }))
      .sort((a, b) => b.games - a.games)
      .slice(0, 8);
  }, [playerDuels, player]);

  // Win rate per TCG (only meaningful when tcg === 'all')
  const tcgStats = useMemo(() => {
    if (tcg !== "all") return [];
    const map = {};
    TCGS.forEach((t) => { map[t.key] = { tcg: t.label, color: t.color, wins: 0, games: 0 }; });
    scoped.forEach((d) => {
      if (player !== "all" && d.player1 !== player && d.player2 !== player) return;
      const m = map[d.tcg];
      if (!m) return;
      m.games++;
      if (player === "all") {
        if (d.winner !== "draw") m.wins++;
      } else {
        const isP1 = d.player1 === player;
        if ((isP1 && d.winner === "p1") || (!isP1 && d.winner === "p2")) m.wins++;
      }
    });
    return Object.values(map).filter((x) => x.games > 0).map((x) => ({ ...x, rate: Math.round((x.wins / x.games) * 100) }));
  }, [scoped, tcg, player]);

  return (
    <>
      <div className="card">
        <p className="section-title">Filtres</p>
        <div className="form-grid">
          <div className="field">
            <label>Jeu</label>
            <select value={tcg} onChange={(e) => { setTcg(e.target.value); setPlayer("all"); }}>
              <option value="all">Tous les jeux</option>
              {TCGS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Joueur</label>
            <select value={player} onChange={(e) => setPlayer(e.target.value)}>
              <option value="all">Tous les joueurs</option>
              {players.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="stats-top" style={{ marginTop: 16 }}>
        <div className="stat-box">
          <div className="stat-num">{totals.total}</div>
          <div className="stat-label">Duels</div>
        </div>
        {player !== "all" ? (
          <>
            <div className="stat-box"><div className="stat-num" style={{ color: "var(--win)" }}>{totals.wins}</div><div className="stat-label">Victoires</div></div>
            <div className="stat-box"><div className="stat-num" style={{ color: "var(--loss)" }}>{totals.losses}</div><div className="stat-label">Défaites</div></div>
            <div className="stat-box"><div className="stat-num" style={{ color: "var(--gold)" }}>{winRate !== null ? winRate + "%" : "—"}</div><div className="stat-label">Taux de victoire</div></div>
          </>
        ) : (
          <>
            <div className="stat-box"><div className="stat-num">{players.length}</div><div className="stat-label">Joueurs</div></div>
            <div className="stat-box"><div className="stat-num">{totals.draws}</div><div className="stat-label">Égalités</div></div>
            <div className="stat-box"><div className="stat-num">{new Set(playerDuels.map((d) => d.tcg)).size}</div><div className="stat-label">Jeux représentés</div></div>
          </>
        )}
      </div>

      {tcgStats.length > 0 && (
        <div className="card">
          <p className="section-title">{player === "all" ? "Répartition par jeu" : "Taux de victoire par jeu"}</p>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tcgStats} layout="vertical" margin={{ left: 8, right: 24, top: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#3A3327" horizontal={false} />
                <XAxis type="number" domain={player === "all" ? [0, "dataMax"] : [0, 100]} tick={{ fill: "#A89A7E", fontSize: 12 }} stroke="#3A3327" />
                <YAxis type="category" dataKey="tcg" width={90} tick={{ fill: "#EDE6D6", fontSize: 12.5 }} stroke="#3A3327" />
                <Tooltip
                  contentStyle={{ background: "#221E17", border: "1px solid #3A3327", borderRadius: 6, fontSize: 12.5 }}
                  formatter={(v, n) => player === "all" ? [v, "duels"] : [v + "%", "victoires"]}
                />
                <Bar dataKey={player === "all" ? "games" : "rate"} radius={[0, 4, 4, 0]}>
                  {tcgStats.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="card">
        <p className="section-title">{player === "all" ? "Decks les plus joués" : "Taux de victoire par deck"}</p>
        {deckStats.length === 0 ? (
          <div className="empty-state">Pas encore assez de données.</div>
        ) : (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deckStats} layout="vertical" margin={{ left: 8, right: 24, top: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#3A3327" horizontal={false} />
                <XAxis type="number" domain={player === "all" ? [0, "dataMax"] : [0, 100]} tick={{ fill: "#A89A7E", fontSize: 12 }} stroke="#3A3327" />
                <YAxis type="category" dataKey="deck" width={110} tick={{ fill: "#EDE6D6", fontSize: 12.5 }} stroke="#3A3327" />
                <Tooltip
                  contentStyle={{ background: "#221E17", border: "1px solid #3A3327", borderRadius: 6, fontSize: 12.5 }}
                  formatter={(v) => player === "all" ? [v, "parties"] : [v + "%", "victoires"]}
                />
                <Bar dataKey={player === "all" ? "games" : "rate"} fill="#C9A227" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </>
  );
}
