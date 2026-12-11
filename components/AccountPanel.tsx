"use client";

import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Profile = {
  display_name: string; headline: string; bio: string; kind: "law" | "exp"; city: string; country: string;
  areas: string[]; languages: string; years: number | null; listed: boolean;
};
type Xp = { xp: number; posts: number; replies: number; helpful_received: number; matters: number; listed: boolean };
type Leader = { name: string | null; headline: string | null; country: string | null; xp: number };
type Meta = { areas: string[]; expertTypes: string[]; countries: string[] };

const EMPTY: Profile = { display_name: "", headline: "", bio: "", kind: "law", city: "", country: "", areas: [], languages: "", years: null, listed: false };

const field: React.CSSProperties = { width: "100%", padding: 9, borderRadius: 8, border: "1px solid #ccc", boxSizing: "border-box", font: "inherit", background: "transparent", color: "inherit" };
const label: React.CSSProperties = { display: "block", margin: "10px 0 4px", fontSize: 12, opacity: 0.75 };
const btn: React.CSSProperties = { padding: "9px 14px", borderRadius: 999, border: "1px solid var(--line, #ccc)", background: "var(--ink, #111)", color: "var(--card, #fff)", cursor: "pointer", font: "500 13px Inter, system-ui, sans-serif" };
const ghost: React.CSSProperties = { ...btn, background: "transparent", color: "inherit" };

export default function AccountPanel({ session, onClose, onSaved, onSignOut }: {
  session: Session; onClose: () => void; onSaved: () => void; onSignOut: () => void;
}) {
  const [p, setP] = useState<Profile>(EMPTY);
  const [xp, setXp] = useState<Xp | null>(null);
  const [board, setBoard] = useState<Leader[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const meta: Meta = (typeof window !== "undefined" && (window as unknown as { JURIVO_META?: Meta }).JURIVO_META) || { areas: [], expertTypes: [], countries: [] };

  useEffect(() => {
    const uid = session.user.id;
    supabase.from("profiles").select("display_name, headline, bio, kind, city, country, areas, languages, years, listed").eq("id", uid).maybeSingle()
      .then(({ data }) => data && setP({ ...EMPTY, ...Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v ?? (EMPTY as Record<string, unknown>)[k]])) } as Profile));
    supabase.rpc("my_xp").then(({ data }) => data && data[0] && setXp(data[0] as Xp));
    supabase.rpc("leaderboard", { max_rows: 10 }).then(({ data }) => data && setBoard(data as Leader[]));
  }, [session.user.id]);

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((o) => ({ ...o, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (p.listed && (!p.display_name.trim() || !p.country)) {
      setMsg("Add your name and country to appear in the directory.");
      return;
    }
    setBusy(true);
    setMsg("");
    const { error } = await supabase.from("profiles").update({
      display_name: p.display_name.trim() || null, headline: p.headline.trim() || null, bio: p.bio.trim() || null,
      kind: p.kind, city: p.city.trim() || null, country: p.country || null, areas: p.areas,
      languages: p.languages.trim() || null, years: p.years, listed: p.listed,
    }).eq("id", session.user.id);
    setBusy(false);
    if (error) {
      setMsg("Could not save: " + error.message);
      return;
    }
    setMsg(p.listed ? "Saved. You are listed in the directory." : "Saved.");
    onSaved();
    supabase.rpc("my_xp").then(({ data }) => data && data[0] && setXp(data[0] as Xp));
    supabase.rpc("leaderboard", { max_rows: 10 }).then(({ data }) => data && setBoard(data as Leader[]));
  }

  const toggleArea = (a: string) => set("areas", p.areas.includes(a) ? p.areas.filter((x) => x !== a) : [...p.areas, a].slice(0, 8));

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <b style={{ fontSize: 16, flex: 1 }}>Your account</b>
        <button style={ghost} onClick={onClose}>Close</button>
      </div>
      <p style={{ margin: "4px 0 12px", opacity: 0.7 }}>{session.user.email} · progress syncs to the cloud</p>

      <div style={{ border: "1px solid var(--line, #ddd)", borderRadius: 12, padding: 12 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <b style={{ fontSize: 22 }}>{xp ? xp.xp : "…"}</b><span>verified XP</span>
        </div>
        <p style={{ margin: "4px 0 0", fontSize: 12, opacity: 0.7 }}>
          Counted on the server from real activity: {xp ? `${xp.posts} posts, ${xp.replies} replies, ${xp.helpful_received} helpful votes received, ${xp.matters} saved matters${xp.listed ? ", listed in the directory" : ""}` : "loading"}.
        </p>
      </div>

      <form onSubmit={save}>
        <h4 style={{ margin: "16px 0 0" }}>Directory listing</h4>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
          <input type="checkbox" checked={p.listed} onChange={(e) => set("listed", e.target.checked)} />
          List me in the Jurivo directory so others can find me
        </label>

        <label style={label}>I am a</label>
        <select style={field} value={p.kind} onChange={(e) => { set("kind", e.target.value as Profile["kind"]); set("areas", []); }}>
          <option value="law">Lawyer</option>
          <option value="exp">Expert (medical, forensic, technical…)</option>
        </select>

        <label style={label}>Name</label>
        <input style={field} maxLength={80} value={p.display_name} onChange={(e) => set("display_name", e.target.value)} />
        <label style={label}>Headline</label>
        <input style={field} maxLength={120} value={p.headline} placeholder="Advocate · Your chambers" onChange={(e) => set("headline", e.target.value)} />

        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}>
            <label style={label}>City</label>
            <input style={field} maxLength={80} value={p.city} onChange={(e) => set("city", e.target.value)} />
          </div>
          <div style={{ flex: 1 }}>
            <label style={label}>Country</label>
            <select style={field} value={p.country} onChange={(e) => set("country", e.target.value)}>
              <option value="">Choose</option>
              {meta.countries.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>

        {p.kind === "exp" ? (
          <>
            <label style={label}>Expert type</label>
            <select style={field} value={p.areas[0] || ""} onChange={(e) => set("areas", e.target.value ? [e.target.value] : [])}>
              <option value="">Choose</option>
              {meta.expertTypes.map((t) => <option key={t}>{t}</option>)}
            </select>
          </>
        ) : (
          <>
            <label style={label}>Areas of law (up to 8)</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 140, overflow: "auto" }}>
              {meta.areas.map((a) => (
                <button type="button" key={a} onClick={() => toggleArea(a)} aria-pressed={p.areas.includes(a)}
                  style={{ ...ghost, padding: "4px 9px", fontSize: 12, ...(p.areas.includes(a) ? { background: "var(--ink, #111)", color: "var(--card, #fff)" } : {}) }}>
                  {a}
                </button>
              ))}
            </div>
          </>
        )}

        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 2 }}>
            <label style={label}>Languages</label>
            <input style={field} maxLength={120} value={p.languages} placeholder="English, Hindi" onChange={(e) => set("languages", e.target.value)} />
          </div>
          <div style={{ flex: 1 }}>
            <label style={label}>Years</label>
            <input style={field} type="number" min={0} max={80} value={p.years ?? ""} onChange={(e) => set("years", e.target.value === "" ? null : Math.max(0, Math.min(80, +e.target.value)))} />
          </div>
        </div>

        <label style={label}>Short bio</label>
        <textarea style={field} rows={3} maxLength={1000} value={p.bio} onChange={(e) => set("bio", e.target.value)} />

        <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}>
          <button style={btn} type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <span style={{ fontSize: 12 }}>{msg}</span>
        </div>
      </form>

      <h4 style={{ margin: "18px 0 6px" }}>Leaderboard</h4>
      {board.length ? (
        <ol style={{ margin: 0, paddingLeft: 20 }}>
          {board.map((l, i) => (
            <li key={i} style={{ margin: "4px 0" }}>
              <b>{l.name || "Member"}</b> <span style={{ opacity: 0.7 }}>{[l.headline, l.country].filter(Boolean).join(" · ")}</span> · {l.xp} XP
            </li>
          ))}
        </ol>
      ) : (
        <p style={{ opacity: 0.7, margin: 0 }}>No listed members yet. List yourself to be first.</p>
      )}

      <div style={{ marginTop: 16, textAlign: "right" }}>
        <button style={ghost} onClick={onSignOut}>Sign out</button>
      </div>
    </div>
  );
}
