package ai.autopilot.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.text.TextUtils;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class AutoPilotNotificationListener extends NotificationListenerService {
    public static final String PREFS_NAME = "autopilot_phone_automation";
    public static final String KEY_ENABLED = "enabled";
    public static final String KEY_LOCAL_ALERTS = "local_alerts_enabled";
    public static final String KEY_BOT_TOKEN = "bot_token";
    public static final String KEY_CHAT_ID = "chat_id";
    public static final String KEY_WATCH_GMAIL = "watch_gmail";
    public static final String KEY_WATCH_WHATSAPP = "watch_whatsapp";
    public static final String KEY_WATCH_INSTAGRAM = "watch_instagram";
    public static final String KEY_ONLY_IMPORTANT = "only_important";
    public static final String KEY_KEYWORDS = "custom_keywords";
    public static final String KEY_EVENTS = "events_json";
    public static final String KEY_TOTAL_CAPTURED = "total_captured";
    public static final String KEY_TOTAL_SENT = "total_sent";
    public static final String KEY_TOTAL_LOCAL = "total_local";
    public static final String KEY_LAST_ERROR = "last_error";

    // Direct Standalone Phone AI keys (stored strictly in private SharedPreferences)
    public static final String KEY_AI_PROVIDER = "direct_ai_provider";
    public static final String KEY_AI_MODEL = "direct_ai_model";
    public static final String KEY_AI_API_KEY = "direct_ai_api_key";
    public static final String KEY_AI_GROQ_KEY = "direct_ai_groq_key";
    public static final String KEY_AI_OPENROUTER_KEY = "direct_ai_openrouter_key";
    public static final String KEY_AI_GEMINI_KEY = "direct_ai_gemini_key";
    public static final String KEY_AI_AUTO_FAILOVER = "direct_ai_auto_failover";
    public static final String KEY_LINKEDIN_TOKEN = "linkedin_access_token";
    public static final String KEY_LINKEDIN_URN = "linkedin_person_urn";

    // On-device security hardening toggles
    public static final String KEY_MASK_SENSITIVE = "mask_sensitive_data";
    public static final String KEY_APP_LOCK = "app_lock_enabled";
    public static final String KEY_BLOCK_SCREENSHOTS = "block_screenshots_enabled";

    public static final String ALERT_CHANNEL_ID = "autopilot_important_alerts";

    private static final int MAX_EVENTS = 50;
    private static final long DEDUPE_WINDOW_MS = 30L * 60_000L;
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final Map<String, Long> RECENT_KEYS = new LinkedHashMap<String, Long>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Long> eldest) {
            return size() > 100;
        }
    };

    private static final String[] URGENT_WORDS = {
        "urgent", "asap", "emergency", "otp", "verification code", "security alert",
        "unauthorized", "failed", "overdue", "immediately", "bank", "transaction",
        "debited", "credited", "password", "login attempt", "new login", "sign-in",
        "protect your account", "did not log in", "didn't log in", "log out from all",
        "suspicious", "account alert", "unusual activity", "verify your", "account compromised",
        "critical", "final notice"
    };

    private static final String[] WORK_WORDS = {
        "interview", "job", "job offer", "offer letter", "recruiter", "internship", "resume", "linkedin",
        "project", "deadline", "meeting", "client", "pull request", "github", "exam",
        "assignment", "submission", "college", "placement", "shortlisted", "hackathon",
        "weekly test", "proctor code", "lab manual", "time table", "timetable", "seating plan"
    };

    private static final String[] IMPORTANT_WORDS = {
        "invoice", "receipt", "payment", "refund", "your order", "order confirmed",
        "order placed", "order shipped", "order delivered", "order cancelled", "order update",
        "order #", "delivered", "your ticket", "ticket confirmed", "ticket booked", "e-ticket",
        "boarding pass", "booking", "flight", "train", "pnr", "call me", "reply", "important",
        "reminder", "schedule", "tomorrow", "today", "please check", "confirm", "expired",
        "absent", "lecture"
    };

    private static final String[] PROMO_WORDS = {
        "f&o", "futures & options", "brokerage", "stock broking", "executed order",
        "special offer", "limited time offer", "use code", "promo code", "coupon",
        "% off", "flat ₹", "flat rs", "unsubscribe", "now arriving:", "buy tickets in-app",
        "skincare", "hey shopper"
    };

    private static final String[] NOISE_PATTERNS = {
        "checking for new messages",
        "checking for messages",
        "checking for new calls",
        "syncing new mail",
        "syncing mail",
        "backing up messages",
        "backup in progress",
        "finished backup",
        "looking for backups",
        "restoring media",
        "downloading media",
        "uploading media",
        "whatsapp web is currently active"
    };

    public static void ensureAlertChannel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(ALERT_CHANNEL_ID);
            if (existing == null) {
                NotificationChannel ch = new NotificationChannel(
                    ALERT_CHANNEL_ID,
                    "KriyaDeck Important Alerts",
                    NotificationManager.IMPORTANCE_HIGH
                );
                ch.setDescription("Categorized important Email, WhatsApp, and Instagram alerts");
                nm.createNotificationChannel(ch);
            }
        }
    }

    public static boolean postLocalAlert(Context ctx, String app, String category, String sender, String body) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                    return false;
                }
            }
            ensureAlertChannel(ctx);
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return false;

            String emoji = "NORMAL".equals(category) ? "💬"
                : "URGENT".equals(category) ? "🚨"
                : "WORK".equals(category) ? "💼" : "⭐";
            String title = emoji + " [" + category + "] " + app + " · " + (sender.isEmpty() ? app : sender);
            String text = body.length() > 260 ? body.substring(0, 260) + "..." : body;

            Intent openIntent = new Intent(ctx, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                ctx,
                (int) (System.currentTimeMillis() & 0x7FFFFFFF),
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Notification notification = new NotificationCompat.Builder(ctx, ALERT_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build();

            int notifId = (int) (System.currentTimeMillis() & 0x7FFFFFFF);
            nm.notify(notifId, notification);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        try {
            String pkg = sbn.getPackageName();
            // Never trigger on our own alerts!
            if (getPackageName().equals(pkg)) return;

            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            if (!prefs.getBoolean(KEY_ENABLED, false)) return;

            Notification n = sbn.getNotification();
            if (n == null) return;
            if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            if ((n.flags & Notification.FLAG_ONGOING_EVENT) != 0) return;

            String sourceApp = mapPackageToSource(pkg, prefs);
            if (sourceApp == null) return;

            Bundle extras = n.extras;
            if (extras == null) return;

            CharSequence titleCs = extras.getCharSequence(Notification.EXTRA_TITLE);
            CharSequence bigTextCs = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
            CharSequence textCs = extras.getCharSequence(Notification.EXTRA_TEXT);

            String title = cleanText(titleCs != null ? titleCs.toString() : "");
            String body = cleanText(
                bigTextCs != null && bigTextCs.length() > 0
                    ? bigTextCs.toString()
                    : (textCs != null ? textCs.toString() : "")
            );

            if (isNoiseNotification(title, body)) return;

            String dedupeKey = pkg + "|" + title + "|" + body;
            long now = System.currentTimeMillis();
            synchronized (RECENT_KEYS) {
                Long prev = RECENT_KEYS.get(dedupeKey);
                if (prev != null && (now - prev) < DEDUPE_WINDOW_MS) return;
                RECENT_KEYS.put(dedupeKey, now);
            }

            String customKeywords = prefs.getString(KEY_KEYWORDS, "");
            String category = categorize(title + " " + body, customKeywords);
            boolean isImportant = !"NORMAL".equals(category);
            boolean onlyImportant = prefs.getBoolean(KEY_ONLY_IMPORTANT, true);
            boolean localAlerts = prefs.getBoolean(KEY_LOCAL_ALERTS, true);

            boolean maskSensitive = prefs.getBoolean(KEY_MASK_SENSITIVE, true);
            String loggedBody = maskSensitive ? maskSensitiveData(body) : body;

            String ts = new SimpleDateFormat("dd MMM HH:mm", Locale.getDefault()).format(new Date(now));
            JSONObject event = new JSONObject();
            event.put("id", String.valueOf(now));
            event.put("app", sourceApp);
            event.put("package", pkg);
            event.put("sender", title.isEmpty() ? sourceApp : title);
            event.put("message", loggedBody.length() > 400 ? loggedBody.substring(0, 400) + "..." : loggedBody);
            event.put("category", category);
            event.put("timestamp", ts);
            event.put("sentLocal", false);
            event.put("sentToTelegram", false);

            incrementInt(prefs, KEY_TOTAL_CAPTURED);

            boolean matchesFilter = !onlyImportant || isImportant;
            if (matchesFilter && localAlerts) {
                boolean localOk = postLocalAlert(getApplicationContext(), sourceApp, category, title, body);
                event.put("sentLocal", localOk);
                if (localOk) incrementInt(prefs, KEY_TOTAL_LOCAL);
            }

            String token = SecureVault.getSecret(prefs, KEY_BOT_TOKEN);
            String chatId = prefs.getString(KEY_CHAT_ID, "").trim();
            boolean shouldSendTelegram = matchesFilter && !token.isEmpty() && !chatId.isEmpty();

            if (!shouldSendTelegram) {
                appendEvent(prefs, event);
                return;
            }

            final String messageText = buildTelegramMessage(sourceApp, category, title, loggedBody, ts);
            final JSONObject eventCopy = event;
            final Context appCtx = getApplicationContext();

            EXECUTOR.execute(() -> {
                SendResult result = sendTelegramMessage(token, chatId, messageText);
                SharedPreferences p = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                try {
                    eventCopy.put("sentToTelegram", result.ok);
                    if (!result.ok) {
                        eventCopy.put("telegramError", result.message);
                        p.edit().putString(KEY_LAST_ERROR, result.message).apply();
                    } else {
                        incrementInt(p, KEY_TOTAL_SENT);
                        p.edit().putString(KEY_LAST_ERROR, "").apply();
                    }
                    appendEvent(p, eventCopy);
                } catch (Exception ignored) {
                }
            });
        } catch (Exception e) {
            try {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().putString(KEY_LAST_ERROR, e.getMessage()).apply();
            } catch (Exception ignored) {
            }
        }
    }

    private String mapPackageToSource(String pkg, SharedPreferences prefs) {
        if (pkg == null) return null;
        if (prefs.getBoolean(KEY_WATCH_GMAIL, true)
            && ("com.google.android.gm".equals(pkg)
                || "com.google.android.email".equals(pkg)
                || "com.microsoft.office.outlook".equals(pkg)
                || "com.yahoo.mobile.client.android.mail".equals(pkg))) {
            return "Email";
        }
        if (prefs.getBoolean(KEY_WATCH_WHATSAPP, true)
            && ("com.whatsapp".equals(pkg) || "com.whatsapp.w4b".equals(pkg))) {
            return "WhatsApp";
        }
        if (prefs.getBoolean(KEY_WATCH_INSTAGRAM, true)
            && "com.instagram.android".equals(pkg)) {
            return "Instagram";
        }
        return null;
    }

    public static String cleanText(String raw) {
        if (raw == null || raw.isEmpty()) return "";
        // Strip invisible Unicode fillers/bidi marks often injected into promo emails (e.g. Unstop/Gmail)
        String cleaned = raw
            .replaceAll("[\\u00AD\\u034F\\u180E\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u2069\\uFEFF]", "")
            .replace('\u00A0', ' ')
            .replace('\u2007', ' ')
            .replace('\u202F', ' ');
        // Collapse repeated spaces/tabs per line and trim empty trailing lines
        cleaned = cleaned.replaceAll("[ \\t\\x0B\\f\\r]+", " ");
        cleaned = cleaned.replaceAll(" *\\n *", "\n");
        cleaned = cleaned.replaceAll("\\n{3,}", "\n\n");
        return cleaned.trim();
    }

    public static boolean isNoiseNotification(String title, String body) {
        String t = title == null ? "" : title.trim();
        String b = body == null ? "" : body.trim();
        if (t.isEmpty() && b.isEmpty()) return true;

        String lowT = t.toLowerCase(Locale.ROOT);
        String lowB = b.toLowerCase(Locale.ROOT);

        if (lowB.matches("^\\d+\\s+new\\s+messages?$")) return true;
        if (lowT.matches("^\\d+\\s+new\\s+messages?$") && lowB.isEmpty()) return true;

        for (String noise : NOISE_PATTERNS) {
            if (lowB.contains(noise)) return true;
            if (lowT.equals(noise) || (lowT.contains(noise) && lowB.isEmpty())) return true;
        }
        if (b.isEmpty() && (lowT.equals("whatsapp") || lowT.equals("gmail") || lowT.equals("email") || lowT.equals("instagram"))) {
            return true;
        }
        return false;
    }

    public static String sanitizeKeywords(String raw) {
        if (raw == null || raw.trim().isEmpty()) return "";
        StringBuilder out = new StringBuilder();
        for (String part : raw.split(",")) {
            String trimmed = cleanText(part);
            // Ignore empty or punctuation-only entries (e.g. "....")
            String alnum = trimmed.replaceAll("[^\\p{L}\\p{N}]", "");
            if (alnum.length() >= 2) {
                if (out.length() > 0) out.append(", ");
                out.append(trimmed);
            }
        }
        return out.toString();
    }

    public static String categorize(String combined, String customKeywords) {
        String low = cleanText(combined).toLowerCase(Locale.ROOT);
        String sanitized = sanitizeKeywords(customKeywords);
        if (!sanitized.isEmpty()) {
            for (String raw : sanitized.split(",")) {
                String kw = raw.trim().toLowerCase(Locale.ROOT);
                if (!kw.isEmpty() && low.contains(kw)) {
                    return "IMPORTANT";
                }
            }
        }
        // Security/OTP/Bank alerts ALWAYS take top priority (even if promo words also appear)
        for (String w : URGENT_WORDS) {
            if (low.contains(w)) return "URGENT";
        }
        for (String w : WORK_WORDS) {
            if (low.contains(w)) return "WORK";
        }
        // Suppress generic promotional/trading blasts from triggering IMPORTANT
        for (String promo : PROMO_WORDS) {
            if (low.contains(promo)) return "NORMAL";
        }
        for (String w : IMPORTANT_WORDS) {
            if (low.contains(w)) return "IMPORTANT";
        }
        return "NORMAL";
    }

    private String buildTelegramMessage(String app, String category, String sender, String body, String ts) {
        String emoji = "NORMAL".equals(category) ? "💬"
            : "URGENT".equals(category) ? "🚨"
            : "WORK".equals(category) ? "💼" : "⭐";
        String safeSender = sender.isEmpty() ? app : sender;
        String safeBody = body.length() > 800 ? body.substring(0, 800) + "..." : body;
        return emoji + " [" + category + "] " + app + "\n"
            + "From: " + safeSender + "\n"
            + "Message: " + safeBody + "\n"
            + "Time: " + ts;
    }

    private static synchronized void appendEvent(SharedPreferences prefs, JSONObject event) {
        try {
            String raw = prefs.getString(KEY_EVENTS, "[]");
            JSONArray existing = new JSONArray(raw);
            JSONArray next = new JSONArray();
            next.put(event);
            for (int i = 0; i < existing.length() && i < MAX_EVENTS - 1; i++) {
                next.put(existing.get(i));
            }
            prefs.edit().putString(KEY_EVENTS, next.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    private static synchronized void incrementInt(SharedPreferences prefs, String key) {
        int val = prefs.getInt(key, 0) + 1;
        prefs.edit().putInt(key, val).apply();
    }

    public static class SendResult {
        public final boolean ok;
        public final String message;
        public final String provider;
        public final String model;
        public final boolean usedFailover;
        public final String failoverNote;
        public SendResult(boolean ok, String message) {
            this(ok, message, "", "", false, "");
        }
        public SendResult(boolean ok, String message, String provider, String model, boolean usedFailover, String failoverNote) {
            this.ok = ok;
            this.message = message;
            this.provider = provider;
            this.model = model;
            this.usedFailover = usedFailover;
            this.failoverNote = failoverNote;
        }
    }

    public static String defaultModelFor(String provider) {
        String p = provider == null ? "groq" : provider.trim().toLowerCase(Locale.ROOT);
        if ("gemini".equals(p)) return "gemini-2.0-flash";
        if ("openrouter".equals(p)) return "meta-llama/llama-3.3-70b-instruct:free";
        return "llama-3.3-70b-versatile";
    }

    public static String maskSensitiveData(String raw) {
        if (raw == null || raw.isEmpty()) return "";
        String masked = raw;
        // Redact 4-8 digit OTP / PIN / verification / CVV / passcode tokens when paired with security keywords
        masked = masked.replaceAll(
            "(?i)\\b(otp|one[- ]?time(?:\\s+password)?|verification\\s+code|security\\s+code|passcode|cvv|cvc|pin|auth\\s+code)\\b([^0-9]{0,20})(\\d{4,8})\\b",
            "$1$2[REDACTED]"
        );
        // Also catch "<4-8 digits> is your OTP / verification code" phrasing
        masked = masked.replaceAll(
            "(?i)\\b(\\d{4,8})\\b([^0-9]{0,24}\\b(?:is\\s+your|otp|verification\\s+code|one[- ]?time|security\\s+code|passcode)\\b)",
            "[REDACTED]$2"
        );
        // Mask 12-19 digit card/account numbers (with optional spaces or hyphens), keeping only last 4 digits
        java.util.regex.Matcher cardMatcher = java.util.regex.Pattern
            .compile("\\b(?:\\d[ -]?){12,18}\\d\\b")
            .matcher(masked);
        StringBuffer sb = new StringBuffer();
        while (cardMatcher.find()) {
            String hit = cardMatcher.group();
            String digits = hit.replaceAll("[^0-9]", "");
            if (digits.length() >= 12) {
                String last4 = digits.substring(digits.length() - 4);
                cardMatcher.appendReplacement(sb, "XXXX-XXXX-" + last4);
            } else {
                cardMatcher.appendReplacement(sb, java.util.regex.Matcher.quoteReplacement(hit));
            }
        }
        cardMatcher.appendTail(sb);
        return sb.toString();
    }

    public static String getKeyForProvider(SharedPreferences prefs, String provider) {
        String p = provider == null ? "groq" : provider.trim().toLowerCase(Locale.ROOT);
        String dedicated = "";
        if ("groq".equals(p)) dedicated = SecureVault.getSecret(prefs, KEY_AI_GROQ_KEY);
        else if ("openrouter".equals(p)) dedicated = SecureVault.getSecret(prefs, KEY_AI_OPENROUTER_KEY);
        else if ("gemini".equals(p)) dedicated = SecureVault.getSecret(prefs, KEY_AI_GEMINI_KEY);
        if (dedicated != null && !dedicated.trim().isEmpty()) return dedicated.trim();
        // Backward compatibility with legacy single key slot (auto-migrates into Keystore vault)
        String legacyProvider = prefs.getString(KEY_AI_PROVIDER, "groq").trim().toLowerCase(Locale.ROOT);
        if (p.equals(legacyProvider)) {
            String legacy = SecureVault.getSecret(prefs, KEY_AI_API_KEY);
            if (legacy != null && !legacy.trim().isEmpty()) return legacy.trim();
        }
        return "";
    }

    public static SendResult callDirectAiWithFailover(
        SharedPreferences prefs,
        String preferredProvider,
        String preferredModel,
        String argKey,
        String systemPrompt,
        String userPrompt
    ) {
        String primary = (preferredProvider == null || preferredProvider.trim().isEmpty())
            ? prefs.getString(KEY_AI_PROVIDER, "groq")
            : preferredProvider.trim().toLowerCase(Locale.ROOT);
        boolean autoFailover = prefs.getBoolean(KEY_AI_AUTO_FAILOVER, true);

        String[] order = new String[]{primary, "groq", "openrouter", "gemini"};
        java.util.List<String> tried = new java.util.ArrayList<>();
        StringBuilder errors = new StringBuilder();
        int attempted = 0;

        for (String p : order) {
            if (tried.contains(p)) continue;
            tried.add(p);

            String key = (p.equals(primary) && argKey != null && !argKey.trim().isEmpty())
                ? argKey.trim()
                : getKeyForProvider(prefs, p);
            if (key.isEmpty()) continue;

            attempted++;
            String model = (p.equals(primary) && preferredModel != null && !preferredModel.trim().isEmpty())
                ? preferredModel.trim()
                : (p.equals(prefs.getString(KEY_AI_PROVIDER, "groq"))
                    ? prefs.getString(KEY_AI_MODEL, defaultModelFor(p))
                    : defaultModelFor(p));

            SendResult res = callDirectAiApi(p, model, key, systemPrompt, userPrompt);
            if (res.ok) {
                boolean swapped = !p.equals(primary) || attempted > 1;
                String note = swapped ? ("Auto-switched from " + primary + " to " + p + " (" + model + ")") : "";
                return new SendResult(true, res.message, p, model, swapped, note);
            }
            if (errors.length() > 0) errors.append(" | ");
            errors.append(p).append(": ").append(res.message);
            if (!autoFailover) break;
        }

        if (attempted == 0) {
            return new SendResult(false, "Add a free Groq, OpenRouter, or Gemini API key in Settings → AI Models → Standalone Phone AI.");
        }
        return new SendResult(false, "All configured AI providers failed: " + errors.toString());
    }

    public static SendResult sendTelegramMessage(String botToken, String chatId, String text) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL("https://api.telegram.org/bot" + botToken + "/sendMessage");
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(10_000);
            conn.setReadTimeout(10_000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");

            JSONObject body = new JSONObject();
            body.put("chat_id", chatId);
            body.put("text", text);
            body.put("disable_web_page_preview", true);

            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(bytes);
            }

            int code = conn.getResponseCode();
            InputStream is = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
            StringBuilder sb = new StringBuilder();
            if (is != null) {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                }
            }

            if (code >= 200 && code < 300) {
                return new SendResult(true, "Sent to Telegram");
            }
            return new SendResult(false, "Telegram HTTP " + code + ": " + sb.toString());
        } catch (Exception e) {
            return new SendResult(false, e.getMessage() != null ? e.getMessage() : "Network error");
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    public static SendResult callDirectAiApi(String provider, String model, String apiKey, String systemPrompt, String userPrompt) {
        HttpURLConnection conn = null;
        try {
            String p = provider == null ? "groq" : provider.trim().toLowerCase(Locale.ROOT);
            String m = (model == null || model.trim().isEmpty())
                ? ("gemini".equals(p) ? "gemini-2.0-flash"
                    : "openrouter".equals(p) ? "meta-llama/llama-3.3-70b-instruct:free"
                    : "llama-3.3-70b-versatile")
                : model.trim();

            if ("gemini".equals(p)) {
                URL url = new URL("https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(15_000);
                conn.setReadTimeout(35_000);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                conn.setRequestProperty("x-goog-api-key", apiKey);

                JSONObject payload = new JSONObject();
                if (systemPrompt != null && !systemPrompt.trim().isEmpty()) {
                    payload.put("system_instruction", new JSONObject()
                        .put("parts", new JSONArray().put(new JSONObject().put("text", systemPrompt))));
                }
                payload.put("contents", new JSONArray().put(
                    new JSONObject()
                        .put("role", "user")
                        .put("parts", new JSONArray().put(new JSONObject().put("text", userPrompt)))
                ));
                payload.put("generationConfig", new JSONObject().put("temperature", 0.5).put("maxOutputTokens", 1500));

                try (OutputStream os = conn.getOutputStream()) {
                    os.write(payload.toString().getBytes(StandardCharsets.UTF_8));
                }
                int code = conn.getResponseCode();
                InputStream is = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
                StringBuilder sb = new StringBuilder();
                if (is != null) {
                    try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = br.readLine()) != null) sb.append(line);
                    }
                }
                if (code >= 200 && code < 300) {
                    JSONObject json = new JSONObject(sb.toString());
                    String text = json.getJSONArray("candidates")
                        .getJSONObject(0)
                        .getJSONObject("content")
                        .getJSONArray("parts")
                        .getJSONObject(0)
                        .optString("text", "");
                    return new SendResult(true, text);
                }
                return new SendResult(false, "Gemini HTTP " + code + ": " + sb.toString());
            }

            // OpenAI-compatible: Groq (free tier) / OpenRouter (:free models)
            String endpoint = "openrouter".equals(p)
                ? "https://openrouter.ai/api/v1/chat/completions"
                : "https://api.groq.com/openai/v1/chat/completions";

            URL url = new URL(endpoint);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(15_000);
            conn.setReadTimeout(35_000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            conn.setRequestProperty("Authorization", "Bearer " + apiKey);
            if ("openrouter".equals(p)) {
                conn.setRequestProperty("X-Title", "KriyaDeck Mobile");
            }

            JSONArray msgs = new JSONArray();
            if (systemPrompt != null && !systemPrompt.trim().isEmpty()) {
                msgs.put(new JSONObject().put("role", "system").put("content", systemPrompt));
            }
            msgs.put(new JSONObject().put("role", "user").put("content", userPrompt));

            JSONObject payload = new JSONObject()
                .put("model", m)
                .put("messages", msgs)
                .put("temperature", 0.5)
                .put("max_tokens", 1500);

            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload.toString().getBytes(StandardCharsets.UTF_8));
            }

            int code = conn.getResponseCode();
            InputStream is = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
            StringBuilder sb = new StringBuilder();
            if (is != null) {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                }
            }
            if (code >= 200 && code < 300) {
                JSONObject json = new JSONObject(sb.toString());
                String text = json.getJSONArray("choices")
                    .getJSONObject(0)
                    .getJSONObject("message")
                    .optString("content", "");
                return new SendResult(true, text);
            }
            return new SendResult(false, p.toUpperCase(Locale.ROOT) + " HTTP " + code + ": " + sb.toString());
        } catch (Exception e) {
            return new SendResult(false, e.getMessage() != null ? e.getMessage() : "Network error");
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    public static SendResult publishLinkedInPost(String accessToken, String personUrn, String text) {
        String token = accessToken != null ? accessToken.trim() : "";
        String urn = personUrn != null ? personUrn.trim() : "";
        String bodyText = text != null ? text.trim() : "";
        if (token.isEmpty() || urn.isEmpty() || bodyText.isEmpty()) {
            return new SendResult(false, "LinkedIn Access Token, Person URN, and post text are required.");
        }
        String author = urn.startsWith("urn:li:") ? urn : "urn:li:person:" + urn;
        HttpURLConnection conn = null;
        try {
            URL url = new URL("https://api.linkedin.com/v2/ugcPosts");
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Authorization", "Bearer " + token);
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            conn.setRequestProperty("X-Restli-Protocol-Version", "2.0.0");

            JSONObject shareContent = new JSONObject()
                .put("shareCommentary", new JSONObject().put("text", bodyText))
                .put("shareMediaCategory", "NONE");
            JSONObject payload = new JSONObject()
                .put("author", author)
                .put("lifecycleState", "PUBLISHED")
                .put("specificContent", new JSONObject().put("com.linkedin.ugc.ShareContent", shareContent))
                .put("visibility", new JSONObject().put("com.linkedin.ugc.MemberNetworkVisibility", "PUBLIC"));

            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload.toString().getBytes(StandardCharsets.UTF_8));
            }
            int code = conn.getResponseCode();
            InputStream is = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
            StringBuilder sb = new StringBuilder();
            if (is != null) {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                }
            }
            if (code >= 200 && code < 300) {
                return new SendResult(true, "Published to LinkedIn via official API (HTTP " + code + ").");
            }
            return new SendResult(false, "LinkedIn HTTP " + code + ": " + sb.toString());
        } catch (Exception e) {
            return new SendResult(false, e.getMessage() != null ? e.getMessage() : "LinkedIn network error");
        } finally {
            if (conn != null) conn.disconnect();
        }
    }
}
