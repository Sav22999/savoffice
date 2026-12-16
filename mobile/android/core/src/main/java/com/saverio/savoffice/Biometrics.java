package com.saverio.savoffice;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * The Vault opened with the fingerprint or the face instead of the PIN, in the apps that use it (generate.mjs: VAULT). A
 * WebView has no passkeys, so the page (../../../../../../../../../../savdrive/assets/vaultkeys.js) asks for it here, through
 * window.SavOfficeAndroid.
 *
 * The master key of the Vault is encrypted (AES-256-GCM) with a key of the Android Keystore that never leaves it, works only
 * right after a strong biometric check (class 3), one use for each check, and is destroyed when a fingerprint or a face is
 * added to the device. Only the encrypted block is kept, in the preferences of this app: without that check nothing opens it,
 * not even this app. One Vault at a time (id: the page makes it from the account and the Vault); it goes when the account
 * signs out (SessionSync). The PIN is not known here.
 */
final class Biometrics {
    private static final String STORE = "AndroidKeyStore", ALIAS = "savoffice_vault", PREFS = "savoffice_vault_bio", CIPHER = "AES/GCM/NoPadding";

    interface Answer { void give(String status, String data); }

    private final Activity activity;
    private final SharedPreferences prefs;
    private CancellationSignal showing;

    Biometrics(Activity activity) {
        this.activity = activity;
        this.prefs = activity.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** "" (this app or this device cannot), "off", or "on" for the Vault with this id. */
    String state(String id) {
        if (!available()) return "";
        if (id == null || id.isEmpty() || !id.equals(prefs.getString("id", null))) return "off";
        try { return key() != null ? "on" : "off"; } catch (Exception e) { return "off"; }
    }

    /** A strong fingerprint or face is set up on the device, and this app may ask for it. */
    private boolean available() {
        if (Build.VERSION.SDK_INT < 30 || activity.checkSelfPermission(Manifest.permission.USE_BIOMETRIC) != PackageManager.PERMISSION_GRANTED) return false;
        BiometricManager m = activity.getSystemService(BiometricManager.class);
        return m != null && m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance(STORE);
        ks.load(null);
        return (SecretKey) ks.getKey(ALIAS, null);
    }

    /** Keeps the secret for the Vault with this id, after the biometric check. */
    void keep(String id, String secret, String title, String cancel, Answer answer) {
        if (!available()) { answer.give("failed", ""); return; }
        try {
            forget(activity);
            KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
            g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256)
                    .setUserAuthenticationRequired(true).setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
                    .setInvalidatedByBiometricEnrollment(true).build());
            Cipher c = Cipher.getInstance(CIPHER);
            c.init(Cipher.ENCRYPT_MODE, g.generateKey());
            ask(c, title, cancel, (status, data) -> { if (!status.equals("ok")) forget(activity); answer.give(status, data); }, done -> {
                done.updateAAD(id.getBytes(StandardCharsets.UTF_8));
                byte[] block = done.doFinal(secret.getBytes(StandardCharsets.US_ASCII));
                prefs.edit().putString("id", id).putString("iv", Base64.encodeToString(done.getIV(), Base64.NO_WRAP)).putString("data", Base64.encodeToString(block, Base64.NO_WRAP)).apply();
                return "";
            });
        } catch (Exception e) {
            forget(activity);
            answer.give("failed", "");
        }
    }

    /** The secret of the Vault with this id, after the biometric check. "gone": the fingerprints or faces changed since. */
    void open(String id, String title, String cancel, Answer answer) {
        if (!state(id).equals("on")) { answer.give("gone", ""); return; }
        try {
            Cipher c = Cipher.getInstance(CIPHER);
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(prefs.getString("iv", ""), Base64.NO_WRAP)));
            ask(c, title, cancel, answer, done -> {
                done.updateAAD(id.getBytes(StandardCharsets.UTF_8));
                return new String(done.doFinal(Base64.decode(prefs.getString("data", ""), Base64.NO_WRAP)), StandardCharsets.US_ASCII);
            });
        } catch (KeyPermanentlyInvalidatedException e) {
            forget(activity);
            answer.give("gone", "");
        } catch (Exception e) {
            answer.give("failed", "");
        }
    }

    /** Only the PIN opens the Vault in this app: the key and the block are deleted. */
    static void forget(Context ctx) {
        ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply();
        try {
            KeyStore ks = KeyStore.getInstance(STORE);
            ks.load(null);
            if (ks.containsAlias(ALIAS)) ks.deleteEntry(ALIAS);
        } catch (Exception e) { /* none */ }
    }

    private interface Use { String with(Cipher c) throws Exception; }

    /** The window of Android; then the cipher, unlocked for one use. On the main thread. */
    private void ask(Cipher cipher, String title, String cancel, Answer answer, Use use) {
        if (Build.VERSION.SDK_INT < 30) { answer.give("failed", ""); return; }
        if (showing != null) showing.cancel();
        CancellationSignal signal = showing = new CancellationSignal();
        new BiometricPrompt.Builder(activity)
                .setTitle(title == null || title.isEmpty() ? activity.getString(R.string.savoffice_app_name) : title)
                .setNegativeButton(cancel == null || cancel.isEmpty() ? activity.getString(android.R.string.cancel) : cancel, activity.getMainExecutor(), (d, w) -> answer.give("cancelled", ""))
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .setConfirmationRequired(false)
                .build()
                .authenticate(new BiometricPrompt.CryptoObject(cipher), signal, activity.getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        try { answer.give("ok", use.with(result.getCryptoObject().getCipher())); } catch (Exception e) { answer.give("failed", ""); }
                    }

                    @Override
                    public void onAuthenticationError(int code, CharSequence message) {
                        boolean closed = code == BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED || code == BiometricPrompt.BIOMETRIC_ERROR_CANCELED || code == BiometricPrompt.BIOMETRIC_ERROR_TIMEOUT;
                        answer.give(closed ? "cancelled" : "failed", "");
                    }
                });
    }
}
