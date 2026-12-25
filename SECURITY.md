# Security Policy

## Security Architecture
- **No hardcoded secrets:** API keys, OAuth tokens, and database credentials are never committed to source control (`.gitignore` excludes `.env`, `local.properties`, `*.keystore`, `*.jks`, and `*.apk`).
- **On-device encrypted vault:** Standalone Android AI keys (Groq, OpenRouter, Gemini), Telegram bot tokens, and optional LinkedIn API tokens are encrypted at rest with **Android Keystore AES-256-GCM** (`SecureVault.java`, with automatic one-time migration of legacy plaintext slots) and `android:allowBackup="false"`.
- **Network transport security:** `android:usesCleartextTraffic="false"` with `network_security_config.xml` enforces HTTPS for all external API calls (allowing cleartext HTTP only for `localhost` / `127.0.0.1` / `10.0.2.2` local development).
- **OTP & sensitive-data masking:** Enabled by default (`mask_sensitive_data`), redacting 4–8 digit OTP/PIN/CVV/verification codes and masking 12–19 digit card/account numbers before storing notification logs, forwarding to Telegram, or sending prompts to cloud AI providers.
- **Biometric / Device PIN App Lock & `FLAG_SECURE`:** Optional toggles in **Settings → Safety & Approvals** protect KriyaDeck behind Android's native `BiometricPrompt` (fingerprint/face/PIN) and block screenshots/recents previews.
- **Server-side vault:** Backend credentials use AES-256-GCM encryption via `ENCRYPTION_KEY` (required in production).
- **Android OS boundaries:** KriyaDeck respects Android 10–16 security policies. It does **not** bypass SMS default-app restrictions, read other apps' private sandboxes, or abuse Accessibility APIs for background auto-clearing.
- **Human-in-the-Loop (HITL):** Social publishing workflows pause at an approval gate before any external post is sent.

## Supported Versions
| Version | Supported |
| :--- | :--- |
| `main` (`v1.0.x`) | Yes |

## Reporting a Vulnerability
If you discover a security issue, please open a **private security advisory** on GitHub (`Security → Advisories → Report a vulnerability`) or contact the maintainer through GitHub rather than posting exploit details in a public issue.
