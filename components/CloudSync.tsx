"use client";

import type { Session } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

/*
  Signs people in with Supabase (email link) and syncs Jurivo's saved state.
  The legacy app keeps saving to localStorage, so it still works offline.
  When signed in, the cloud copy wins on load, and every save is copied to
  public.user_state (app snapshot + game progress).
*/

type LegacyWindow = Window & {
  jurivoAttachStore?: (ref: unknown) => Promise<void>;
  jurivoDetachStore?: () => void;
  JURIVO_GAME?: { state: () => unknown; load: (g: unknown) => void };
  JURIVO_CLOUD?: { saveGame: (g: unknown) => void };
};

function waitForLegacy(w: LegacyWindow): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (w.jurivoAttachStore && w.JURIVO_GAME ? resolve() : setTimeout(tick, 250));
    tick();
  });
}

export default function CloudSync() {
  const [session, setSession] = useState<Session | null>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [synced, setSynced] = useState(false);
  const attachedFor = useRef<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const w = window as LegacyWindow;
    const uid = session?.user.id ?? null;

    if (!uid) {
      attachedFor.current = null;
      setSynced(false);
      w.jurivoDetachStore?.();
      delete w.JURIVO_CLOUD;
      return;
    }
    if (attachedFor.current === uid) return;
    attachedFor.current = uid;

    let gameTimer: ReturnType<typeof setTimeout> | undefined;
    const ref = {
      async get() {
        const { data, error } = await supabase.from("user_state").select("app").eq("user_id", uid).maybeSingle();
        if (error) throw error;
        const app = data?.app ?? null;
        return { exists: app !== null, data: () => ({ j: JSON.stringify(app) }) };
      },
      async set({ j }: { j: string }) {
        const { error } = await supabase.from("user_state").upsert({ user_id: uid, app: JSON.parse(j) });
        if (error) throw error;
      },
      async delete() {
        const { error } = await supabase.from("user_state").update({ app: null, game: null }).eq("user_id", uid);
        if (error) throw error;
      },
    };

    (async () => {
      await waitForLegacy(w);
      if (attachedFor.current !== uid) return;
      const { data } = await supabase.from("user_state").select("game").eq("user_id", uid).maybeSingle();
      if (data?.game) w.JURIVO_GAME!.load(data.game);
      else await supabase.from("user_state").upsert({ user_id: uid, game: w.JURIVO_GAME!.state() });
      w.JURIVO_CLOUD = {
        saveGame(g) {
          clearTimeout(gameTimer);
          gameTimer = setTimeout(() => {
            supabase.from("user_state").upsert({ user_id: uid, game: g }).then(() => {});
          }, 800);
        },
      };
      await w.jurivoAttachStore!(ref);
      setSynced(true);
    })().catch(() => setSynced(false));

    return () => clearTimeout(gameTimer);
  }, [session]);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    setStatus(error ? "error" : "sent");
  }

  const pill: React.CSSProperties = {
    position: "fixed", top: 10, right: 10, zIndex: 1000, font: "500 12px Inter, system-ui, sans-serif",
    padding: "6px 10px", borderRadius: 999, border: "1px solid var(--line, #ddd)",
    background: "var(--card, #fff)", color: "var(--ink, #111)", cursor: "pointer",
  };

  if (session) {
    return (
      <button style={pill} title={session.user.email ?? ""} onClick={() => supabase.auth.signOut()}>
        {synced ? "Synced" : "Syncing…"} · Sign out
      </button>
    );
  }

  return (
    <>
      <button style={pill} onClick={() => setOpen(true)}>Sign in to sync</button>
      {open && (
        <div
          role="dialog"
          aria-label="Sign in"
          onClick={() => setOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 1001, background: "rgba(0,0,0,.4)", display: "grid", placeItems: "center" }}
        >
          <form
            onSubmit={sendLink}
            onClick={(e) => e.stopPropagation()}
            style={{ background: "var(--card, #fff)", color: "var(--ink, #111)", padding: 20, borderRadius: 14, width: "min(92vw, 360px)", font: "14px Inter, system-ui, sans-serif" }}
          >
            <b style={{ fontSize: 16 }}>Sign in to Jurivo</b>
            <p style={{ margin: "8px 0 12px", opacity: 0.75 }}>We will email you a sign-in link. Your progress then syncs across devices.</p>
            {status === "sent" ? (
              <p>Check your inbox for the link.</p>
            ) : (
              <>
                <input
                  type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
                  style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #ccc", boxSizing: "border-box" }}
                />
                <button type="submit" disabled={status === "sending"} style={{ ...pill, position: "static", marginTop: 12, width: "100%", padding: 10 }}>
                  {status === "sending" ? "Sending…" : "Email me a link"}
                </button>
                {status === "error" && <p style={{ color: "#c00" }}>That didn't work. Check the address and try again.</p>}
              </>
            )}
          </form>
        </div>
      )}
    </>
  );
}
