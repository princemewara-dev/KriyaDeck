package ai.autopilot.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;

import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "AutoPilotBridge")
public class AutoPilotBridgePlugin extends Plugin {
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final int REQ_POST_NOTIF = 1042;

    private boolean hasNotificationAccess() {
        Set<String> enabled = NotificationManagerCompat.getEnabledListenerPackages(getContext());
        return enabled != null && enabled.contains(getContext().getPackageName());
    }

    private boolean hasPostNotifPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true;
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        JSObject ret = new JSObject();
        String token = SecureVault.getSecret(prefs, AutoPilotNotificationListener.KEY_BOT_TOKEN);
        ret.put("notificationAccessGranted", hasNotificationAccess());
        ret.put("postNotificationsGranted", hasPostNotifPermission());
        ret.put("enabled", prefs.getBoolean(AutoPilotNotificationListener.KEY_ENABLED, false));
        ret.put("localAlertsEnabled", prefs.getBoolean(AutoPilotNotificationListener.KEY_LOCAL_ALERTS, true));
        ret.put("botTokenConfigured", !token.isEmpty());
        ret.put("chatId", prefs.getString(AutoPilotNotificationListener.KEY_CHAT_ID, ""));
        ret.put("watchGmail", prefs.getBoolean(AutoPilotNotificationListener.KEY_WATCH_GMAIL, true));
        ret.put("watchWhatsApp", prefs.getBoolean(AutoPilotNotificationListener.KEY_WATCH_WHATSAPP, true));
        ret.put("watchInstagram", prefs.getBoolean(AutoPilotNotificationListener.KEY_WATCH_INSTAGRAM, true));
        ret.put("onlyImportant", prefs.getBoolean(AutoPilotNotificationListener.KEY_ONLY_IMPORTANT, true));
        ret.put("keywords", prefs.getString(AutoPilotNotificationListener.KEY_KEYWORDS, ""));
        ret.put("totalCaptured", prefs.getInt(AutoPilotNotificationListener.KEY_TOTAL_CAPTURED, 0));
        ret.put("totalLocal", prefs.getInt(AutoPilotNotificationListener.KEY_TOTAL_LOCAL, 0));
        ret.put("totalSent", prefs.getInt(AutoPilotNotificationListener.KEY_TOTAL_SENT, 0));
        ret.put("lastError", prefs.getString(AutoPilotNotificationListener.KEY_LAST_ERROR, ""));
        String groqKey = AutoPilotNotificationListener.getKeyForProvider(prefs, "groq");
        String openrouterKey = AutoPilotNotificationListener.getKeyForProvider(prefs, "openrouter");
        String geminiKey = AutoPilotNotificationListener.getKeyForProvider(prefs, "gemini");
        boolean anyAiKey = !groqKey.isEmpty() || !openrouterKey.isEmpty() || !geminiKey.isEmpty();
        ret.put("directAiProvider", prefs.getString(AutoPilotNotificationListener.KEY_AI_PROVIDER, "groq"));
        ret.put("directAiModel", prefs.getString(AutoPilotNotificationListener.KEY_AI_MODEL, "llama-3.3-70b-versatile"));
        ret.put("directAiKeyConfigured", anyAiKey);
        ret.put("directAiGroqConfigured", !groqKey.isEmpty());
        ret.put("directAiOpenRouterConfigured", !openrouterKey.isEmpty());
        ret.put("directAiGeminiConfigured", !geminiKey.isEmpty());
        ret.put("directAiAutoFailover", prefs.getBoolean(AutoPilotNotificationListener.KEY_AI_AUTO_FAILOVER, true));
        String liToken = SecureVault.getSecret(prefs, AutoPilotNotificationListener.KEY_LINKEDIN_TOKEN);
        String liUrn = prefs.getString(AutoPilotNotificationListener.KEY_LINKEDIN_URN, "");
        ret.put("linkedinConfigured", !liToken.isEmpty() && liUrn != null && !liUrn.trim().isEmpty());
        ret.put("linkedinUrn", liUrn != null ? liUrn : "");
        android.app.KeyguardManager km = (android.app.KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        boolean deviceSecure = km != null && km.isDeviceSecure();
        ret.put("keystoreEncrypted", SecureVault.isVaultAvailable());
        ret.put("maskSensitiveEnabled", prefs.getBoolean(AutoPilotNotificationListener.KEY_MASK_SENSITIVE, true));
        ret.put("appLockEnabled", prefs.getBoolean(AutoPilotNotificationListener.KEY_APP_LOCK, false));
        ret.put("blockScreenshotsEnabled", prefs.getBoolean(AutoPilotNotificationListener.KEY_BLOCK_SCREENSHOTS, false));
        ret.put("deviceSecure", deviceSecure);
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationAccessSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open Notification Access settings: " + e.getMessage());
        }
    }

    @PluginMethod
    public void requestPostNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasPostNotifPermission()) {
            ActivityCompat.requestPermissions(
                getActivity(),
                new String[]{Manifest.permission.POST_NOTIFICATIONS},
                REQ_POST_NOTIF
            );
        }
        AutoPilotNotificationListener.ensureAlertChannel(getContext());
        JSObject ret = new JSObject();
        ret.put("granted", hasPostNotifPermission());
        call.resolve(ret);
    }

    @PluginMethod
    public void sendTestLocalNotification(PluginCall call) {
        AutoPilotNotificationListener.ensureAlertChannel(getContext());
        boolean ok = AutoPilotNotificationListener.postLocalAlert(
            getContext(),
            "KriyaDeck",
            "IMPORTANT",
            "Direct Phone Alert",
            "Direct alerts work with zero laptop and zero Telegram bot! Important Email, WhatsApp & Instagram notifications will appear like this."
        );
        JSObject ret = new JSObject();
        ret.put("ok", ok);
        ret.put("message", ok
            ? "Test notification posted on your phone!"
            : "Allow Notification permission first, then try again.");
        call.resolve(ret);
    }

    @PluginMethod
    public void saveConfig(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        SharedPreferences.Editor editor = prefs.edit();
        if (call.hasOption("enabled")) {
            editor.putBoolean(AutoPilotNotificationListener.KEY_ENABLED, Boolean.TRUE.equals(call.getBoolean("enabled")));
        }
        if (call.hasOption("localAlertsEnabled")) {
            editor.putBoolean(AutoPilotNotificationListener.KEY_LOCAL_ALERTS, Boolean.TRUE.equals(call.getBoolean("localAlertsEnabled")));
        }
        if (call.hasOption("botToken")) {
            String token = call.getString("botToken", "");
            if (token != null && !token.trim().isEmpty()) {
                SecureVault.putSecret(editor, AutoPilotNotificationListener.KEY_BOT_TOKEN, token.trim());
            }
        }
        if (call.hasOption("clearBotToken") && Boolean.TRUE.equals(call.getBoolean("clearBotToken"))) {
            editor.remove(AutoPilotNotificationListener.KEY_BOT_TOKEN);
        }
        if (call.hasOption("chatId")) {
            editor.putString(AutoPilotNotificationListener.KEY_CHAT_ID, call.getString("chatId", "").trim());
        }
        if (call.hasOption("watchGmail")) {
            editor.putBoolean(AutoPilotNotificationListener.KEY_WATCH_GMAIL, Boolean.TRUE.equals(call.getBoolean("watchGmail")));
        }
        if (call.hasOption("watchWhatsApp")) {
            editor.putBoolean(AutoPilotNotificationListener.KEY_WATCH_WHATSAPP, Boolean.TRUE.equals(call.getBoolean("watchWhatsApp")));
        }
        if (call.hasOption("watchInstagram")) {
            editor.putBoolean(AutoPilotNotificationListener.KEY_WATCH_INSTAGRAM, Boolean.TRUE.equals(call.getBoolean("watchInstagram")));
        }
        if (call.hasOption("onlyImportant")) {
            editor.putBoolean(AutoPilotNotificationListener.KEY_ONLY_IMPORTANT, Boolean.TRUE.equals(call.getBoolean("onlyImportant")));
        }
        if (call.hasOption("keywords")) {
            String sanitized = AutoPilotNotificationListener.sanitizeKeywords(call.getString("keywords", ""));
            editor.putString(AutoPilotNotificationListener.KEY_KEYWORDS, sanitized);
        }
        editor.apply();
        getStatus(call);
    }

    @PluginMethod
    public void saveDirectAiConfig(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        SharedPreferences.Editor editor = prefs.edit();
        String provider = prefs.getString(AutoPilotNotificationListener.KEY_AI_PROVIDER, "groq");
        if (call.hasOption("provider")) {
            provider = call.getString("provider", "groq").trim().toLowerCase();
            editor.putString(AutoPilotNotificationListener.KEY_AI_PROVIDER, provider);
        }
        if (call.hasOption("model")) {
            editor.putString(AutoPilotNotificationListener.KEY_AI_MODEL, call.getString("model", AutoPilotNotificationListener.defaultModelFor(provider)).trim());
        }
        if (call.hasOption("autoFailover")) {
            editor.putBoolean(AutoPilotNotificationListener.KEY_AI_AUTO_FAILOVER, Boolean.TRUE.equals(call.getBoolean("autoFailover")));
        }
        if (call.hasOption("apiKey")) {
            String k = call.getString("apiKey", "");
            if (k != null && !k.trim().isEmpty()) {
                String clean = k.trim();
                SecureVault.putSecret(editor, AutoPilotNotificationListener.KEY_AI_API_KEY, clean);
                if ("groq".equals(provider)) SecureVault.putSecret(editor, AutoPilotNotificationListener.KEY_AI_GROQ_KEY, clean);
                else if ("openrouter".equals(provider)) SecureVault.putSecret(editor, AutoPilotNotificationListener.KEY_AI_OPENROUTER_KEY, clean);
                else if ("gemini".equals(provider)) SecureVault.putSecret(editor, AutoPilotNotificationListener.KEY_AI_GEMINI_KEY, clean);
            }
        }
        if (call.hasOption("groqKey")) {
            String k = call.getString("groqKey", "").trim();
            if (!k.isEmpty()) SecureVault.putSecret(editor, AutoPilotNotificationListener.KEY_AI_GROQ_KEY, k);
        }
        if (call.hasOption("openrouterKey")) {
            String k = call.getString("openrouterKey", "").trim();
            if (!k.isEmpty()) SecureVault.putSecret(editor, AutoPilotNotificationListener.KEY_AI_OPENROUTER_KEY, k);
        }
        if (call.hasOption("geminiKey")) {
            String k = call.getString("geminiKey", "").trim();
            if (!k.isEmpty()) SecureVault.putSecret(editor, AutoPilotNotificationListener.KEY_AI_GEMINI_KEY, k);
        }
        if (call.hasOption("clearApiKey") && Boolean.TRUE.equals(call.getBoolean("clearApiKey"))) {
            editor.remove(AutoPilotNotificationListener.KEY_AI_API_KEY);
            editor.remove(AutoPilotNotificationListener.KEY_AI_GROQ_KEY);
            editor.remove(AutoPilotNotificationListener.KEY_AI_OPENROUTER_KEY);
            editor.remove(AutoPilotNotificationListener.KEY_AI_GEMINI_KEY);
        }
        if (call.hasOption("clearProvider")) {
            String cp = call.getString("clearProvider", "").trim().toLowerCase();
            if ("groq".equals(cp)) editor.remove(AutoPilotNotificationListener.KEY_AI_GROQ_KEY);
            else if ("openrouter".equals(cp)) editor.remove(AutoPilotNotificationListener.KEY_AI_OPENROUTER_KEY);
            else if ("gemini".equals(cp)) editor.remove(AutoPilotNotificationListener.KEY_AI_GEMINI_KEY);
            if (cp.equals(prefs.getString(AutoPilotNotificationListener.KEY_AI_PROVIDER, ""))) {
                editor.remove(AutoPilotNotificationListener.KEY_AI_API_KEY);
            }
        }
        editor.apply();
        getStatus(call);
    }

    @PluginMethod
    public void callDirectAi(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        String provider = call.getString("provider", prefs.getString(AutoPilotNotificationListener.KEY_AI_PROVIDER, "groq"));
        String model = call.getString("model", prefs.getString(AutoPilotNotificationListener.KEY_AI_MODEL, "llama-3.3-70b-versatile"));
        String argKey = call.getString("apiKey", "");
        String systemPrompt = call.getString("systemPrompt", "You are KriyaDeck, a concise automation assistant.");
        String userPrompt = call.getString("userPrompt", "");

        if (userPrompt == null || userPrompt.trim().isEmpty()) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("message", "Prompt cannot be empty.");
            call.resolve(fail);
            return;
        }

        final String safePrompt = prefs.getBoolean(AutoPilotNotificationListener.KEY_MASK_SENSITIVE, true)
            ? AutoPilotNotificationListener.maskSensitiveData(userPrompt)
            : userPrompt;

        EXECUTOR.execute(() -> {
            AutoPilotNotificationListener.SendResult res = AutoPilotNotificationListener.callDirectAiWithFailover(
                prefs, provider, model, argKey, systemPrompt, safePrompt
            );
            JSObject ret = new JSObject();
            ret.put("ok", res.ok);
            ret.put("provider", res.provider.isEmpty() ? provider : res.provider);
            ret.put("model", res.model.isEmpty() ? model : res.model);
            ret.put("usedFailover", res.usedFailover);
            if (res.failoverNote != null && !res.failoverNote.isEmpty()) {
                ret.put("failoverNote", res.failoverNote);
            }
            if (res.ok) {
                ret.put("text", res.message);
            } else {
                ret.put("message", res.message);
            }
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void sendTestTelegram(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        String argToken = call.getString("botToken", "");
        String argChat = call.getString("chatId", "");
        String token = (argToken != null && !argToken.trim().isEmpty())
            ? argToken.trim()
            : SecureVault.getSecret(prefs, AutoPilotNotificationListener.KEY_BOT_TOKEN);
        String chatId = (argChat != null && !argChat.trim().isEmpty())
            ? argChat.trim()
            : prefs.getString(AutoPilotNotificationListener.KEY_CHAT_ID, "").trim();

        if (token.isEmpty() || chatId.isEmpty()) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("message", "Bot Token and Chat ID are required.");
            call.resolve(fail);
            return;
        }

        EXECUTOR.execute(() -> {
            AutoPilotNotificationListener.SendResult res = AutoPilotNotificationListener.sendTelegramMessage(
                token,
                chatId,
                "✅ KriyaDeck connected to your Android phone! Important Email, WhatsApp, and Instagram alerts will arrive here."
            );
            JSObject ret = new JSObject();
            ret.put("ok", res.ok);
            ret.put("message", res.message);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void getRecentEvents(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        JSObject ret = new JSObject();
        try {
            JSONArray arr = new JSONArray(prefs.getString(AutoPilotNotificationListener.KEY_EVENTS, "[]"));
            ret.put("events", arr);
        } catch (Exception e) {
            ret.put("events", new JSONArray());
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void clearEvents(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        prefs.edit()
            .putString(AutoPilotNotificationListener.KEY_EVENTS, "[]")
            .putInt(AutoPilotNotificationListener.KEY_TOTAL_CAPTURED, 0)
            .putInt(AutoPilotNotificationListener.KEY_TOTAL_LOCAL, 0)
            .putInt(AutoPilotNotificationListener.KEY_TOTAL_SENT, 0)
            .putString(AutoPilotNotificationListener.KEY_LAST_ERROR, "")
            .apply();
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void saveLinkedInConfig(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        SharedPreferences.Editor editor = prefs.edit();
        if (Boolean.TRUE.equals(call.getBoolean("clear"))) {
            editor.remove(AutoPilotNotificationListener.KEY_LINKEDIN_TOKEN);
            editor.remove(AutoPilotNotificationListener.KEY_LINKEDIN_URN);
        } else {
            if (call.hasOption("accessToken")) {
                String tok = call.getString("accessToken", "").trim();
                if (!tok.isEmpty()) SecureVault.putSecret(editor, AutoPilotNotificationListener.KEY_LINKEDIN_TOKEN, tok);
            }
            if (call.hasOption("personUrn")) {
                editor.putString(AutoPilotNotificationListener.KEY_LINKEDIN_URN, call.getString("personUrn", "").trim());
            }
        }
        editor.apply();
        getStatus(call);
    }

    @PluginMethod
    public void shareToLinkedIn(PluginCall call) {
        String text = call.getString("text", "").trim();
        if (text.isEmpty()) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("message", "Post draft text cannot be empty.");
            call.resolve(fail);
            return;
        }
        try {
            android.content.ClipboardManager cm =
                (android.content.ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) {
                cm.setPrimaryClip(android.content.ClipData.newPlainText("KriyaDeck LinkedIn Draft", text));
            }
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType("text/plain");
            sendIntent.putExtra(Intent.EXTRA_TEXT, text);
            sendIntent.setPackage("com.linkedin.android");
            sendIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(sendIntent);
            JSObject ok = new JSObject();
            ok.put("ok", true);
            ok.put("message", "Opened LinkedIn composer (draft also copied to clipboard).");
            call.resolve(ok);
        } catch (Exception e) {
            try {
                Intent fallback = Intent.createChooser(
                    new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text),
                    "Share KriyaDeck post"
                );
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                JSObject ok = new JSObject();
                ok.put("ok", true);
                ok.put("message", "Draft copied and Android share sheet opened.");
                call.resolve(ok);
            } catch (Exception e2) {
                JSObject fail = new JSObject();
                fail.put("ok", false);
                fail.put("message", e2.getMessage() != null ? e2.getMessage() : "Could not open LinkedIn.");
                call.resolve(fail);
            }
        }
    }

    @PluginMethod
    public void publishLinkedInPost(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        String token = SecureVault.getSecret(prefs, AutoPilotNotificationListener.KEY_LINKEDIN_TOKEN);
        String urn = prefs.getString(AutoPilotNotificationListener.KEY_LINKEDIN_URN, "").trim();
        String text = call.getString("text", "").trim();

        EXECUTOR.execute(() -> {
            AutoPilotNotificationListener.SendResult res =
                AutoPilotNotificationListener.publishLinkedInPost(token, urn, text);
            JSObject ret = new JSObject();
            ret.put("ok", res.ok);
            ret.put("message", res.message);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void saveSecurityConfig(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE
        );
        SharedPreferences.Editor editor = prefs.edit();
        if (call.hasOption("maskSensitiveEnabled")) {
            editor.putBoolean(
                AutoPilotNotificationListener.KEY_MASK_SENSITIVE,
                Boolean.TRUE.equals(call.getBoolean("maskSensitiveEnabled"))
            );
        }
        if (call.hasOption("appLockEnabled")) {
            boolean wantLock = Boolean.TRUE.equals(call.getBoolean("appLockEnabled"));
            if (wantLock) {
                android.app.KeyguardManager km = (android.app.KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
                if (km == null || !km.isDeviceSecure()) {
                    call.reject("Set a phone PIN, Pattern, or Fingerprint first before enabling App Lock.");
                    return;
                }
            }
            editor.putBoolean(AutoPilotNotificationListener.KEY_APP_LOCK, wantLock);
        }
        if (call.hasOption("blockScreenshotsEnabled")) {
            boolean block = Boolean.TRUE.equals(call.getBoolean("blockScreenshotsEnabled"));
            editor.putBoolean(AutoPilotNotificationListener.KEY_BLOCK_SCREENSHOTS, block);
            if (getActivity() != null) {
                getActivity().runOnUiThread(() -> {
                    if (block) {
                        getActivity().getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
                    } else {
                        getActivity().getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
                    }
                });
            }
        }
        editor.apply();
        getStatus(call);
    }
}
