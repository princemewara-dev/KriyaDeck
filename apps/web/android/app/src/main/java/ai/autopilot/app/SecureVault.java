package ai.autopilot.app;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Hardware-backed Android Keystore AES-256-GCM vault for secrets stored in SharedPreferences.
 * Transparently migrates legacy plaintext entries on first read.
 */
public final class SecureVault {
    private static final String KEYSTORE_PROVIDER = "AndroidKeyStore";
    private static final String KEY_ALIAS = "kriyadeck_master_key_v1";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final String PREFIX = "enc:v1:";
    private static final int GCM_TAG_BITS = 128;

    private SecureVault() {}

    private static synchronized SecretKey getOrCreateKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(KEYSTORE_PROVIDER);
        ks.load(null);
        if (ks.containsAlias(KEY_ALIAS)) {
            KeyStore.SecretKeyEntry entry = (KeyStore.SecretKeyEntry) ks.getEntry(KEY_ALIAS, null);
            if (entry != null && entry.getSecretKey() != null) {
                return entry.getSecretKey();
            }
        }
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER);
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build();
        kg.init(spec);
        return kg.generateKey();
    }

    public static boolean isVaultAvailable() {
        try {
            return getOrCreateKey() != null;
        } catch (Exception e) {
            return false;
        }
    }

    public static void putSecret(SharedPreferences.Editor editor, String key, String plaintext) {
        if (editor == null || key == null) return;
        String clean = plaintext == null ? "" : plaintext.trim();
        if (clean.isEmpty()) {
            editor.remove(key);
            return;
        }
        try {
            SecretKey secretKey = getOrCreateKey();
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, secretKey);
            byte[] iv = cipher.getIV();
            byte[] ct = cipher.doFinal(clean.getBytes(StandardCharsets.UTF_8));
            String encoded = PREFIX
                + Base64.encodeToString(iv, Base64.NO_WRAP)
                + ":"
                + Base64.encodeToString(ct, Base64.NO_WRAP);
            editor.putString(key, encoded);
        } catch (Exception e) {
            // Never silently wipe user's key on rare broken vendor keystore; store raw only as last resort
            throw new IllegalStateException("Keystore encryption failed for " + key + ": " + e.getMessage(), e);
        }
    }

    public static String getSecret(SharedPreferences prefs, String key) {
        if (prefs == null || key == null) return "";
        String stored = prefs.getString(key, "");
        if (stored == null || stored.isEmpty()) return "";

        if (!stored.startsWith(PREFIX)) {
            // One-time transparent migration from legacy plaintext SharedPreferences
            String plain = stored.trim();
            try {
                if (!plain.isEmpty()) {
                    SharedPreferences.Editor ed = prefs.edit();
                    putSecret(ed, key, plain);
                    ed.apply();
                }
            } catch (Exception ignored) {
                // Keep returning legacy plaintext if device keystore cannot migrate yet
            }
            return plain;
        }

        try {
            String rest = stored.substring(PREFIX.length());
            int sep = rest.indexOf(':');
            if (sep <= 0) return "";
            byte[] iv = Base64.decode(rest.substring(0, sep), Base64.NO_WRAP);
            byte[] ct = Base64.decode(rest.substring(sep + 1), Base64.NO_WRAP);
            SecretKey secretKey = getOrCreateKey();
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, secretKey, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] plainBytes = cipher.doFinal(ct);
            return new String(plainBytes, StandardCharsets.UTF_8).trim();
        } catch (Exception e) {
            return "";
        }
    }

    public static boolean hasSecret(SharedPreferences prefs, String key) {
        return !getSecret(prefs, key).isEmpty();
    }
}
