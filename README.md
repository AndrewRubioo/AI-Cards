# AI Card Studio (Next.js Skeleton)

Minimal, low-cost web app to generate **print-ready greeting cards** with AI.

## Features
- Web app, anonymous users
- Launch occasions: **Birthday / Congratulations / Thank You**
- **Front-only** or **Front + Inside** templates
- **Two-line** primary message (soft limit), optional secondary
- User **photo upload** (hook up later via dropzone or input)
- **Print-ready export**: 8.5×11in, 300 DPI, ~0.125in bleed, 0.25in safe margin, duplex layout
- Free fallback (no API key) with placeholder images and canned copy

## Stack
- Next.js (App Router), React, Tailwind
- Client-only export via **jsPDF** + canvas
- Optional OpenAI for text & images (BYO API key)

## Getting Started
```bash
npm i
npm run dev
# or: pnpm i && pnpm dev
# or: yarn && yarn dev
```
Open http://localhost:3000

### Enable AI (optional)
```bash
cp .env.local.example .env.local
# put your OpenAI key into .env.local
```

## Deploy (Vercel)
1. Push to a GitHub repo
2. Import into Vercel
3. (Optional) Add `OPENAI_API_KEY` to Project → Settings → Environment Variables
4. Deploy

## Print Notes
- Export creates a 2-page PDF: **Outside** (Back/Front) then **Inside** (Left/Right).
- Use printer duplex; flip on long edge.
- For borderless printing, keep bleed on and print scale 100%.

## Customize
- Occasions/styles: edit `lib/constants.ts`.
- Fonts: edit `lib/fonts.ts`.
- Safety: tune `lib/safety.ts`.
- Text/image providers: update API routes under `app/api/*`.
