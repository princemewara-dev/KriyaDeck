<div align="center">

<img src="docs/kriyadeck_icon.png" alt="KriyaDeck Icon" width="88" />

# KriyaDeck

**Think `n8n` — built to live right on your Android phone instead of a 24/7 server.**

Standalone **Android + Web node-based AI automation studio** powered by Next.js, Capacitor, Fastify, BullMQ, PostgreSQL, and Android's `NotificationListenerService`.

[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![Android Capacitor](https://img.shields.io/badge/Android-Capacitor-119EFF?logo=android&logoColor=white)](https://capacitorjs.com/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-14B8A6.svg)](CONTRIBUTING.md)

<br />
<img src="docs/kriyadeck_showcase.png" alt="KriyaDeck Android Dashboard and Workflows Showcase" width="520" />

</div>

---

## Why KriyaDeck?
Most automation tools (`n8n`, Make, Zapier) expect an always-on server or paid cloud plan. **KriyaDeck** *(formerly AutoPilot AI)* flips that model for everyday personal phone automation:
- Runs **standalone on Android** with zero laptop or 24/7 server required.
- Uses **free-tier cloud AI failover** (`Groq → OpenRouter → Gemini`) on mobile, plus **100% offline Ollama** on PC.
- Protects you with **Human-in-the-Loop (HITL) approval gates** so nothing posts or sends blindly.
- Stays **honest about Android OS boundaries** — no root tricks, no sketchy Accessibility hacks.

---

## Architecture

```mermaid
flowchart LR
  N["Android Notifications\n(Email · WhatsApp · Instagram)"] --> L["NotificationListenerService\n(On-Device Filter)"]
  L --> W["KriyaDeck Visual Workflow\n(Triggers · AI · IF/Else)"]
  W --> AI["Free AI Failover\nGroq → OpenRouter → Gemini\n(or Ollama on PC)"]
  AI --> G["Human-in-the-Loop Gate\n(Review / Approve)"]
  G --> O1["Priority Phone Alert"]
  G --> O2["LinkedIn Share / Official API"]
  G --> O3["Optional PC Backend\n(Fastify · BullMQ · Postgres)"]
```

---

## Key Features & Built-In Templates (19)

| Category | Workflows | Mode |
| :--- | :--- | :--- |
| **Security** | `SMS Spam Filter and Alert` *(editable 4-node template for spam/phishing reminder alerts)*, `Bank, OTP & Login Security Watch` | Template / Phone |
| **Study & Career** | `Job Offer & Placement Tracker` *(editable 6-node prompt template — uses your optional AI key)*, `College Exam & Timetable Catcher`, `Study Flashcard & Quiz Generator` | Template / AI |
| **Phone Alerts** | `Morning Priority Digest`, `WhatsApp Priority Message Recap`, `Focus Mode Quiet-Hours Digest` | Standalone Phone |
| **Social & Creator** | `Instagram DM & Collab Alert Filter`, `Instagram Story & Reel Draft Planner`, `Instagram Comment Reply Assistant`, `LinkedIn Profile & Post Maintenance` | Draft + Approval (HITL) |
| **Finance & Productivity** | `Daily Expense & UPI Spend Recap`, `Gmail Smart Inbox Triage`, `Notes → Action Items & Deadlines`, `Friday Weekly Review & Next Goals` | Phone / AI Triage |
| **Dev & Ops** | `GitHub PR & Release Update Watcher`, `Website Uptime & Price Drop Monitor`, `Local Log Aggregator & Error Summary` | Webhook / PC Backend |

### LinkedIn Integration (HITL Safe)
Inside **Integrations & SaaS Hub**:
- **1-Tap Native Share** — copies your draft and opens the official LinkedIn Android composer with zero API keys.
- **Optional Official LinkedIn UGC API (`v2/ugcPosts`)** — bring your own `OAuth Access Token (w_member_social)` and `Person URN` (stored strictly in private on-device `SharedPreferences`).

---

## Tech Stack
| Layer | Stack |
| :--- | :--- |
| **Web & Mobile UI** | Next.js 15, React, TypeScript, Tailwind CSS, `@xyflow/react`, Zustand |
| **Android Bridge** | Capacitor + Java (`NotificationListenerService`, `AutoPilotBridgePlugin`) |
| **Backend (Optional)** | Fastify, BullMQ, Redis, PostgreSQL (Prisma), AES-256-GCM Vault |
| **AI Providers** | Groq, OpenRouter (`:free`), Google Gemini, Local Ollama |

---

## Project Structure
```text
KriyaDeck/
├── apps/
│   ├── web/              # Next.js 15 UI + Capacitor Android wrapper
│   ├── api/              # Optional Fastify REST API + auth + credentials vault
│   └── worker/           # Optional BullMQ background workflow runner
├── packages/
│   ├── workflow-engine/  # DAG validation & execution runner
│   ├── nodes/            # Built-in node handlers (AI, HTTP, FS, Postgres, Browser)
│   ├── ai/               # Provider routing & workflow synthesizer
│   ├── database/         # Prisma schema & seed scripts
│   ├── shared/           # Shared Zod schemas, types & crypto helpers
│   └── config/           # Environment config validation
├── docs/
│   └── kriyadeck_showcase.png
├── docker-compose.yml
├── CONTRIBUTING.md
├── SECURITY.md
└── LICENSE
```

---

## Quick Start

### 1. Standalone Android APK (No Backend Needed)
Prerequisites: **Node.js 20+**, **pnpm 9+**, **JDK 21**, **Android SDK**.
```bash
pnpm install
cd apps/web
pnpm exec next build
pnpm exec cap sync android
cd android
./gradlew assembleDebug
```
Install `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`.
Open **Settings → Free Phone AI** to add a free key from [Groq](https://console.groq.com), [OpenRouter](https://openrouter.ai), or [Google AI Studio](https://aistudio.google.com).

### 2. Full Stack on PC (Optional)
Prerequisites: **Node.js 20+**, **pnpm 9+**, **PostgreSQL 16**, **Redis 7** (or Docker).
```bash
cp .env.example .env
# Set unique JWT_SECRET and ENCRYPTION_KEY in .env
docker compose up --build -d
```
Or run locally:
```bash
pnpm install && pnpm build && pnpm db:generate && pnpm db:push && pnpm dev
```
Open `http://localhost:3000`.

### 3. Local Offline AI (Ollama on PC)
```bash
ollama pull llama3.2
ollama serve
```

---

## Honest Android OS Boundaries & Security
- **On-Device Security Hardening:**
  - **Android Keystore AES-256-GCM (`SecureVault.java`)** encrypts API keys, Telegram bot tokens, and LinkedIn tokens at rest (with `android:allowBackup="false"` and automatic legacy migration).
  - **HTTPS-Only Network Config (`network_security_config.xml`)** blocks cleartext `http://` globally (allowing loopback `localhost` / `127.0.0.1` / `10.0.2.2` only).
  - **OTP & Card Number Masking** (ON by default) redacts 4–8 digit OTP/PIN/CVV codes and masks 12–19 digit card/account numbers before local event logs, Telegram forwarding, or cloud AI calls.
  - **Biometric / Device PIN App Lock & `FLAG_SECURE`** (opt-in toggles in **Settings → Safety & Approvals**).
- **SMS Monitoring & Auto-Block:** The built-in Android listener currently monitors Email (Gmail, Outlook, Yahoo), WhatsApp, and Instagram notifications. Android 10–16 only permits the default SMS app (e.g., Google Messages) to silently block or report spam SMS.
- **Cross-App Cache Clearing:** `CLEAR_APP_CACHE` is restricted to system apps; KriyaDeck does not abuse Accessibility APIs to automate Settings taps.
- **On-Device Model Isolation:** Android blocks third-party apps from reading private model sandboxes of other apps (like Google AI Edge Gallery).
- **Package ID:** Kept as `ai.autopilot.app` so existing local installations upgrade seamlessly without losing saved workflows.

---

## Roadmap
- [ ] On-device JSON export/import backup for workflows
- [ ] Scheduled quiet-hours rules per preset
- [ ] More 1-tap connector cards (WhatsApp, Gmail, Telegram, Instagram)
- [ ] Optional opt-in offline LiteRT / Gemma support

---

## Security & Contributing
- See [SECURITY.md](SECURITY.md) for security architecture and reporting guidelines.
- See [CONTRIBUTING.md](CONTRIBUTING.md) to contribute presets, nodes, or fixes.

## License
Released under the [MIT License](LICENSE) — © 2026 **Prince Mewara**.
