"use client";

import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import AccountPanel from "./AccountPanel";

/*
  Bridges the legacy Jurivo module and Supabase.
  - Sign-in with an email link.
  - Private state (app snapshot + game progress) syncs to public.user_state; the
    database copies matters and profile text into real rows (see migrations).
  - Shared data: the community wall (posts, replies, helpful votes, live updates)
    and the member directory (profiles people choose to list).
  The legacy app keeps saving to localStorage, so it still works offline.
*/

type LegacyPost = {
  k: string; by: "cloud"; an: string; ah: string; a: string; t: string;
  rp: { n: string; t: string }[]; h: number; mh: boolean; mine: boolean; ago: string;
};

type Cloud = {
  signedIn: () => boolean;
  openSignIn: () => void;
  post: (area: string, body: string) => Promise<void>;
  reply: (postId: string, body: string) => Promise<void>;
  helpful: (postId: string) => Promise<void>;
  del: (postId: string) => Promise<void>;
  saveGame: (g: unknown) => void;
};

type LegacyWindow = Window & {
  jurivoAttachStore?: (ref: unknown) => Promise<void>;
  jurivoDetachStore?: () => void;
  jurivoSetPosts?: (list: LegacyPost[] | null) => void;
  jurivoAddPeople?: (list: unknown[]) => void;
  JURIVO_GAME?: { state: () => unknown; load: (g: unknown) => void };
  JURIVO_CLOUD?: Cloud;
};

function waitForLegacy(w: LegacyWindow): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (w.jurivoAttachStore && w.JURIVO_GAME && w.jurivoSetPosts ? resolve() : setTimeout(tick, 250));
    tick();
  });
}

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + "m ago";
  if (s < 86400) return Math.floor(s / 3600) + "h ago";
  return Math.floor(s / 86400) + "d ago";
}

function friendly(e: unknown): Error {
  const m = (e as { message?: string })?.message || "Something went wrong";
  return new Error(m);
}

export default function CloudSync() {
  const [session, setSession] = useState<Session | null>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [synced, setSynced] = useState(false);
  const uidRef = useRef<string | null>(null);
  const attachedFor = useRef<string | null>(null);
  const gameTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const loadPosts = useCallback(async () => {
    const w = window as LegacyWindow;
    const { data, error } = await supabase
      .from("posts")
      .select("id, author_id, author_name, author_headline, area, body, created_at, post_replies(author_name, body, created_at), post_helpful(user_id)")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error || !data) return;
    const me = uidRef.current;
    const list: LegacyPost[] = data.map((p) => {
      const votes = (p.post_helpful as { user_id: string }[]) || [];
      const replies = ((p.post_replies as { author_name: string | null; body: string; created_at: string }[]) || [])
        .slice()
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
      return {
        k: "c" + p.id, by: "cloud", an: p.author_name || "Member", ah: p.author_headline || "",
        a: p.area, t: p.body, rp: replies.map((r) => ({ n: r.author_name || "Member", t: r.body })),
        h: votes.length, mh: !!me && votes.some((v) => v.user_id === me), mine: !!me && p.author_id === me,
        ago: ago(p.created_at),
      };
    });
    w.jurivoSetPosts?.(list);
  }, []);

  const loadPeople = useCallback(async () => {
    const w = window as LegacyWindow;
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, headline, bio, kind, city, country, areas, languages, years")
      .eq("listed", true)
      .limit(500);
    if (data) w.jurivoAddPeople?.(data);
  }, []);

  // Session.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Shared data: install the bridge, load the wall and directory, and listen for live changes.
  useEffect(() => {
    const w = window as LegacyWindow;
    const need = () => {
      if (!uidRef.current) throw new Error("Sign in first");
      return uidRef.current;
    };
    w.JURIVO_CLOUD = {
      signedIn: () => !!uidRef.current,
      openSignIn: () => setOpen(true),
      async post(area, body) {
        need();
        const { error } = await supabase.from("posts").insert({ area, body });
        if (error) throw friendly(error);
        await loadPosts();
      },
      async reply(postId, body) {
        need();
        const { error } = await supabase.from("post_replies").insert({ post_id: Number(postId), body });
        if (error) throw friendly(error);
        await loadPosts();
      },
      async helpful(postId) {
        const uid = need();
        const { data } = await supabase.from("post_helpful").select("post_id").eq("post_id", Number(postId)).eq("user_id", uid).maybeSingle();
        const { error } = data
          ? await supabase.from("post_helpful").delete().eq("post_id", Number(postId)).eq("user_id", uid)
          : await supabase.from("post_helpful").insert({ post_id: Number(postId) });
        if (error) throw friendly(error);
        await loadPosts();
      },
      async del(postId) {
        need();
        const { error } = await supabase.from("posts").delete().eq("id", Number(postId));
        if (error) throw friendly(error);
        await loadPosts();
      },
      saveGame(g) {
        const uid = uidRef.current;
        if (!uid) return;
        clearTimeout(gameTimer.current);
        gameTimer.current = setTimeout(() => {
          supabase.from("user_state").upsert({ user_id: uid, game: g }).then(() => {});
        }, 800);
      },
    };

    let stop = false;
    waitForLegacy(w).then(() => {
      if (stop) return;
      loadPosts();
      loadPeople();
    });

    let pending: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(pending);
      pending = setTimeout(loadPosts, 400);
    };
    const channel = supabase
      .channel("wall")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "post_replies" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "post_helpful" }, refresh)
      .subscribe();

    return () => {
      stop = true;
      clearTimeout(pending);
      supabase.removeChannel(channel);
    };
  }, [loadPosts, loadPeople]);

  // Private state sync when signed in.
  useEffect(() => {
    const w = window as LegacyWindow;
    const uid = session?.user.id ?? null;
    uidRef.current = uid;

    if (!uid) {
      attachedFor.current = null;
      setSynced(false);
      w.jurivoDetachStore?.();
      loadPosts();
      return;
    }
    if (attachedFor.current === uid) return;
    attachedFor.current = uid;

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
      await w.jurivoAttachStore!(ref);
      await loadPosts();
      setSynced(true);
    })().catch(() => setSynced(false));
  }, [session, loadPosts]);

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

  return (
    <>
      <button style={pill} onClick={() => setOpen(true)} title={session?.user.email ?? ""}>
        {session ? (synced ? "● Synced · Account" : "Syncing…") : "Sign in to sync"}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={session ? "Your account" : "Sign in"}
          onClick={() => setOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 1001, background: "rgba(0,0,0,.4)", display: "grid", placeItems: "center" }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: "var(--card, #fff)", color: "var(--ink, #111)", padding: 20, borderRadius: 14, width: "min(94vw, 440px)", maxHeight: "88vh", overflow: "auto", font: "14px Inter, system-ui, sans-serif" }}
          >
            {session ? (
              <AccountPanel
                session={session}
                onClose={() => setOpen(false)}
                onSaved={loadPeople}
                onSignOut={async () => {
                  await supabase.auth.signOut();
                  setOpen(false);
                }}
              />
            ) : (
              <form onSubmit={sendLink}>
                <b style={{ fontSize: 16 }}>Sign in to Jurivo</b>
                <p style={{ margin: "8px 0 12px", opacity: 0.75 }}>
                  We will email you a sign-in link. Your progress then syncs across devices, and you can post to the live community wall and list yourself in the directory.
                </p>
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
                    {status === "error" && <p style={{ color: "#c00" }}>That didn&apos;t work. Check the address and try again.</p>}
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
