# Jurivo (Next.js)

The global legal network, as a Next.js app. Created by **Liya Jenna (LJ)**.

> **Status: working prototype.** All profiles are samples. No money moves, there are no client leads, and nothing here replaces the official bar register.

## Stack

- Next.js (App Router, static export) + React + TypeScript
- The Jurivo screens run from the original vanilla module in `public/legacy/app.js`, loaded by `components/LegacyApp.tsx`. React renders the shell once and never touches the children, so the two do not fight.
- Levels, quests and badges: `public/legacy/game.js`
- PWA: `app/manifest.ts` + `public/sw.js` (installable, works offline after the first visit)
- Styles: `app/globals.css` (CSS variables, light and dark)

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm run build        # static site in ./out
npx serve out        # test the production build
```

## Deploy with the Netlify CLI

```bash
npm install -g netlify-cli
netlify login                       # opens your browser once
netlify init                        # create a new site (build: npm run build, publish: out)
netlify deploy --build --prod       # builds and publishes
```

First time only, to try before going live: `netlify deploy --build` (a draft link), then add `--prod`.

Add your domain: `netlify domains:add jurivo.com` or use **Domain management** in the dashboard, then add `A @ 75.2.60.5` and `CNAME www your-site.netlify.app` at your registrar.

## Deploy with the Vercel CLI (alternative)

```bash
npm install -g vercel
vercel --prod
```

## Updating

Change `VERSION` in `public/sw.js` on every release so returning users get the new copy.

## Porting to React

`components/LegacyApp.tsx` is the seam. Move one screen at a time (Atlas, Law, Experts, Matters, Grow, Hub, Chats, Me) into React components, and delete the matching code from `public/legacy/app.js` as each one is ported.

## Data and privacy

Everything, including XP and badges, is saved in the user's browser (`localStorage`), so the app works offline.

## Supabase (accounts and cloud sync)

- Project: `jurivo` (`https://bzlisvjgbiyuuwuzanws.supabase.co`). Client: `lib/supabase.ts`.
- Sign-in: email link, from the "Sign in to sync" button (`components/CloudSync.tsx`).
- When signed in, the app snapshot and game progress are copied to `public.user_state`; on sign-in the cloud copy wins.
- Backend: a trigger on `auth.users` creates `public.profiles` and `public.user_state` rows on signup. Row level security lets each user read and write only their own rows.
- Community wall: real `posts`, `post_replies` and `post_helpful` tables, readable by everyone and updated live (Supabase Realtime). The server stamps author names and limits posting to 10 posts / 30 replies an hour.
- Directory: people list themselves from the account panel (top right). Listed `profiles` are public and appear on the Atlas and Experts screens next to the sample profiles, marked "Member".
- Matters: whenever the app saves, a database trigger copies saved matters into `public.matters` and the name / headline / bio into `public.profiles`.
- Verified XP: `public.my_xp()` and `public.leaderboard()` count XP on the server from real rows (posts, replies, helpful votes received, matters, being listed), so it cannot be edited in the browser.
- Schema lives in `supabase/migrations/` (already applied to the project).
- Optional env vars (Netlify > Site configuration > Environment variables): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The publishable key is safe to expose; never put the secret / service_role key in the frontend.
- In Supabase > Authentication > URL Configuration, set the Site URL to the live site and add it (and `http://localhost:3000`) to Redirect URLs, or sign-in links will point to the wrong place.
