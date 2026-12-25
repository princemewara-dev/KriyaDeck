# Contributing to KriyaDeck

Contributions, bug reports, workflow preset ideas, and documentation improvements are welcome!

## Local Setup
1. Fork and clone the repository:
   ```bash
   git clone https://github.com/princemewara-dev/KriyaDeck.git
   cd KriyaDeck
   ```
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Copy `.env.example` to `.env` and fill in your local values (never commit `.env`).
4. Build and verify the web app:
   ```bash
   cd apps/web
   pnpm exec next build
   ```
5. (Optional) Sync & build the Android APK (requires **JDK 21** and Android SDK):
   ```bash
   cd apps/web
   pnpm exec cap sync android
   cd android
   ./gradlew assembleDebug
   ```

## Guidelines
- Keep **User-in-the-Loop (HITL)** approval gates intact on external messaging/posting workflows.
- Never add hardcoded API keys, tokens, or personal phone numbers.
- Respect Android OS security boundaries (no Accessibility hacks or policy bypasses).
- Keep PRs focused, clean, and verified with `next build` (and `assembleDebug` if touching Android native code).

## Reporting Issues
Include your Android version / device model (or Node/OS version for PC), clear reproduction steps, and redacted logs when opening an issue.
