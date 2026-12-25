# Security Policy

## Security Architecture
- **No hardcoded secrets:** API keys, OAuth tokens, and database credentials are never committed to source control (`.gitignore` excludes `.env`, `local.properties`, `*.keystore`, `*.jks`, and `*.apk`).
- **On-device storage:** Standalone Android AI keys (Groq, OpenRouter, Gemini) and optional LinkedIn API credentials stay inside the app's private `SharedPreferences`.
- **Server-side vault:** Backend credentials use AES-256-GCM encryption via `ENCRYPTION_KEY` (required in production).
- **Android OS boundaries:** KriyaDeck respects Android 10–16 security policies. It does **not** bypass SMS default-app restrictions, read other apps' private sandboxes, or abuse Accessibility APIs for background auto-clearing.
- **Human-in-the-Loop (HITL):** Social publishing workflows pause at an approval gate before any external post is sent.

## Supported Versions
| Version | Supported |
| :--- | :--- |
| `main` (`v1.0.x`) | Yes |

## Reporting a Vulnerability
If you discover a security issue, please open a **private security advisory** on GitHub (`Security → Advisories → Report a vulnerability`) or contact the maintainer through GitHub rather than posting exploit details in a public issue.
