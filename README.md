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

Everything, including XP and badges, is stored in the user's browser (`localStorage`). There is no server or database yet.
