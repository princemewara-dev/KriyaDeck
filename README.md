# KriyaDeck

**Think `n8n` — built to live right on your Android phone instead of a 24/7 server.**

KriyaDeck *(formerly AutoPilot AI)* is a standalone **Android + Web node-based AI automation studio** built with **Next.js, Capacitor, Fastify, BullMQ, PostgreSQL**, and Android's **`NotificationListenerService`**.

<p align="center">
  <img src="docs/kriyadeck_showcase.png" alt="KriyaDeck Android Showcase" width="520" />
</p>

## Key Features
- **Standalone Phone Mode** — Runs directly on Android without requiring a laptop or 24/7 server; stores workflows locally on device.
- **Visual Node Builder (`@xyflow/react`)** — Connected DAG workflows with Triggers, AI Routers, `IF / Else` branches, Code Sandbox, and **Human-in-the-Loop Approval Gates**.
- **19+ Built-In Workflow Presets** including:
  - **`SMS Spam Filter and Alert`** *(4-node connected pipeline)* — Flags fake money-earning, lottery, and KYC phishing SMS notifications with a high-priority approval alert so you can Block & Report Spam in Google Messages.
  - **`Job Offer & Placement Tracker (Cyber + Fresher Fit)`** *(6-node pipeline)* — Scores incoming opportunities for Cybersecurity / InfoSec / SOC / AppSec match, basic scam red flags, and fresher eligibility (`0–1 yr`).
  - Morning Priority Digest, Bank/OTP Security Watch, College Exam & Timetable Catcher, WhatsApp Priority Recap, Instagram DM Filter, Daily UPI Spend Recap, Study Flashcards, Friday Weekly Review, and DevOps watchers.
- **Free Cloud AI Failover (On-Device)** — Supports **Groq**, **OpenRouter (`:free` models)**, and **Google Gemini** with automatic provider swap when a quota hits limits — plus offline **Ollama** support on PC.
- **LinkedIn Integration (HITL Safe)** — 1-tap native Android share to LinkedIn's composer (no API key required) plus optional **Official LinkedIn UGC API (`v2/ugcPosts`)** with user-supplied `OAuth Access Token` + `Person URN` stored strictly on-device.
- **Honest About Android OS Limits** — Never fakes silent SMS blocking (restricted to default SMS apps on Android 10–16) or automated cross-app cache clearing, and never uses sketchy Accessibility hacks.

## Free AI Setup
Add any optional free-tier API key directly inside **Settings → Free Phone AI** (or in `.env` on PC):
- **Groq:** `https://console.groq.com`
- **OpenRouter (`:free` models):** `https://openrouter.ai`
- **Google Gemini:** `https://aistudio.google.com`
- **Ollama (Offline PC):** `ollama pull llama3.2 && ollama serve`

## Quick Start (PC — Local Dev)
Prerequisites: **Node.js 20+**, **pnpm 9+**, **PostgreSQL 16**, **Redis 7** (or Docker).

```bash
pnpm install
cp .env.example .env
pnpm build
pnpm db:generate
pnpm db:push
pnpm dev
```
Open `http://localhost:3000`.

## Quick Start (Docker Compose)
```bash
cp .env.example .env
# Set unique JWT_SECRET and ENCRYPTION_KEY in .env
docker compose up --build -d
```

## Build Android APK (Capacitor)
Prerequisites: **JDK 21**, **Android SDK**, **pnpm**.

```bash
cd apps/web
pnpm exec next build
pnpm exec cap sync android
cd android
./gradlew assembleDebug
```
Install `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`.

## Security Notes
- `.gitignore` excludes `.env`, `local.properties`, `node_modules/`, build outputs, `*.apk`, and keystores.
- No API keys, tokens, or personal phone numbers are hardcoded anywhere in the repo.
- LinkedIn & social posting workflows include mandatory **Human-in-the-Loop approval gates**.
- Package ID remains `ai.autopilot.app` so existing local installs upgrade smoothly without data loss.

## License
Personal / Portfolio Project — feel free to learn from it, customize it, and build your own workflows.
