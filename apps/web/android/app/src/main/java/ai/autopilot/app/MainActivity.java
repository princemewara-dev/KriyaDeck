package ai.autopilot.app;

import android.Manifest;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int REQ_POST_NOTIFICATIONS = 1001;
    private static final int REQ_DEVICE_CREDENTIAL = 1002;

    private boolean isUnlocked = false;
    private boolean authPromptVisible = false;
    private View lockOverlay;
    private CancellationSignal cancellationSignal;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AutoPilotBridgePlugin.class);
        super.onCreate(savedInstanceState);
        applyScreenshotFlag();
        buildLockOverlay();
        requestStartupPermissions();
    }

    @Override
    public void onResume() {
        super.onResume();
        applyScreenshotFlag();
        if (shouldRequireLock()) {
            showLockOverlay();
            if (!authPromptVisible) {
                launchUnlockPrompt();
            }
        } else {
            hideLockOverlay();
        }
    }

    @Override
    public void onStop() {
        super.onStop();
        if (cancellationSignal != null) {
            cancellationSignal.cancel();
            cancellationSignal = null;
        }
        // Re-lock once app leaves foreground
        if (isAppLockEnabled()) {
            isUnlocked = false;
            authPromptVisible = false;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_DEVICE_CREDENTIAL) {
            authPromptVisible = false;
            if (resultCode == RESULT_OK) {
                isUnlocked = true;
                hideLockOverlay();
            } else {
                showLockOverlay();
            }
        }
    }

    private SharedPreferences getAppPrefs() {
        return getSharedPreferences(AutoPilotNotificationListener.PREFS_NAME, Context.MODE_PRIVATE);
    }

    private boolean isAppLockEnabled() {
        return getAppPrefs().getBoolean(AutoPilotNotificationListener.KEY_APP_LOCK, false);
    }

    private boolean shouldRequireLock() {
        if (!isAppLockEnabled() || isUnlocked) return false;
        KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        // Never trap user if they disabled OS screen lock after turning App Lock on
        return km != null && km.isDeviceSecure();
    }

    private void applyScreenshotFlag() {
        boolean block = getAppPrefs().getBoolean(AutoPilotNotificationListener.KEY_BLOCK_SCREENSHOTS, false);
        if (block) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        }
    }

    private void buildLockOverlay() {
        LinearLayout overlay = new LinearLayout(this);
        overlay.setOrientation(LinearLayout.VERTICAL);
        overlay.setGravity(Gravity.CENTER);
        overlay.setBackgroundColor(Color.parseColor("#0B0D0F"));
        overlay.setClickable(true);
        overlay.setFocusable(true);
        overlay.setVisibility(View.GONE);
        overlay.setPadding(64, 64, 64, 64);

        TextView title = new TextView(this);
        title.setText("KriyaDeck Locked");
        title.setTextColor(Color.parseColor("#F8FAFC"));
        title.setTextSize(22f);
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, 0, 0, 16);

        TextView sub = new TextView(this);
        sub.setText("Unlock with fingerprint, face, or device PIN to view workflows and alerts.");
        sub.setTextColor(Color.parseColor("#94A3B8"));
        sub.setTextSize(14f);
        sub.setGravity(Gravity.CENTER);
        sub.setPadding(0, 0, 0, 48);

        Button btn = new Button(this);
        btn.setText("Unlock KriyaDeck");
        btn.setAllCaps(false);
        btn.setTextColor(Color.WHITE);
        btn.setBackgroundColor(Color.parseColor("#0D9488"));
        btn.setPadding(56, 28, 56, 28);
        btn.setOnClickListener(v -> launchUnlockPrompt());

        overlay.addView(title);
        overlay.addView(sub);
        overlay.addView(btn);

        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        );
        addContentView(overlay, lp);
        lockOverlay = overlay;
    }

    private void showLockOverlay() {
        if (lockOverlay != null) {
            lockOverlay.setVisibility(View.VISIBLE);
            lockOverlay.bringToFront();
        }
    }

    private void hideLockOverlay() {
        if (lockOverlay != null) {
            lockOverlay.setVisibility(View.GONE);
        }
    }

    private void launchUnlockPrompt() {
        if (authPromptVisible) return;
        KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        if (km == null || !km.isDeviceSecure()) {
            isUnlocked = true;
            hideLockOverlay();
            return;
        }
        authPromptVisible = true;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                cancellationSignal = new CancellationSignal();
                BiometricPrompt.Builder builder = new BiometricPrompt.Builder(this)
                    .setTitle("Unlock KriyaDeck")
                    .setSubtitle("Verify your identity to access workflows & alerts");

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    builder.setAllowedAuthenticators(
                        BiometricManager.Authenticators.BIOMETRIC_WEAK
                            | BiometricManager.Authenticators.DEVICE_CREDENTIAL
                    );
                } else {
                    builder.setDeviceCredentialAllowed(true);
                }

                builder.build().authenticate(
                    cancellationSignal,
                    getMainExecutor(),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            authPromptVisible = false;
                            isUnlocked = true;
                            hideLockOverlay();
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, CharSequence errString) {
                            authPromptVisible = false;
                            showLockOverlay();
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            // Keep lock overlay visible; prompt stays active for retry
                        }
                    }
                );
                return;
            } catch (Exception ignored) {
                // Fall through to legacy KeyguardManager prompt
            }
        }

        try {
            Intent intent = km.createConfirmDeviceCredentialIntent(
                "Unlock KriyaDeck",
                "Enter your device PIN, pattern, or password."
            );
            if (intent != null) {
                startActivityForResult(intent, REQ_DEVICE_CREDENTIAL);
            } else {
                authPromptVisible = false;
                isUnlocked = true;
                hideLockOverlay();
            }
        } catch (Exception e) {
            authPromptVisible = false;
            showLockOverlay();
        }
    }

    private void requestStartupPermissions() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(
                        this,
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        REQ_POST_NOTIFICATIONS
                );
            }
        }
    }
}
