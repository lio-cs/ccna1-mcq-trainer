# CCNA 1 MCQ Trainer — IP Based Systems 1 (`IVB127ANMI`)

An AI-powered multiple-choice exam trainer built with **Next.js (App Router)**, **TypeScript**, **Vanilla CSS**, and the **Gemini API** (`@google/genai` / `gemini-2.5-flash`). Grounded directly in all **17 Cisco NetAcad CCNA 1 (ITN v7.02)** module summaries and the **University of Pécs — IP Based Systems 1 (`IVB127ANMI`)** syllabus.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Flio-cs%2Fccna1-mcq-trainer&env=GEMINI_API_KEY&envDescription=Gemini%20API%20key%20from%20Google%20AI%20Studio&envLink=https%3A%2F%2Faistudio.google.com%2Fapikey&project-name=ccna1-mcq-trainer)

## Features

- **All 17 CCNA 1 Modules Bundled** — Grounded in the exact *"What did I learn in this module?"* NetAcad summaries with an inline summary preview drawer per module.
- **Live Gemini Question Generation** — Generates varied CCNA questions on demand (Conceptual, Cisco IOS CLI syntax, Subnetting / Binary / Hex Math, Troubleshooting scenarios, plus multi-select *"Choose two"* questions) with explanations and exact NetAcad section citations.
- **Exam Simulator (University of Pécs Grading Scale)** — Mix any subset of modules and get graded against the official `IVB127ANMI` thresholds:
  - **Fail (1):** `< 40%`
  - **Pass (2):** `40% – 54.9%`
  - **Satisfactory (3):** `55% – 69.9%`
  - **Good (4):** `70% – 84.9%`
  - **Excellent (5):** `85%+`
- **Weak-Area Review Queue** — Missed questions are automatically queued; answer each correctly twice in review to graduate it.
- **Zero-Login Local Persistence** — Caches generated question sets, mastery stats, and exam history in `localStorage` with one-click JSON export/import.

## Local Development

```bash
npm install
cp .env.example .env.local
# Add your GEMINI_API_KEY to .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You can also optionally paste a personal Gemini API key in the **Settings** tab (stored only in your browser's `localStorage`).

## Deploy to Vercel

1. Click **Deploy with Vercel** above (or import `lio-cs/ccna1-mcq-trainer` in your Vercel dashboard).
2. Add the environment variable `GEMINI_API_KEY` (get one from [Google AI Studio](https://aistudio.google.com/apikey)).
3. Deploy — Vercel automatically builds and serves the Next.js App Router and `/api/generate` route.

## Scripts

- `npm run dev` — Start local development server
- `npm run build` — Create production build
- `npm run lint` — Run ESLint
- `npm test` — Run curriculum & grading verification tests
