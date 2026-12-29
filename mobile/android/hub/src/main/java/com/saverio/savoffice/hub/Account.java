package com.saverio.savoffice.hub;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;

import com.saverio.savoffice.SessionSync;

import org.json.JSONObject;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Who is signed in, for the first screen. The account is one for all the apps and SavSchedules keeps it: this asks it with the
 * session of the pages, and signs out of every app at once.
 */
final class Account {
    private static final String FACES = "https://www.savaccount.eu/picture/";

    private final Context ctx;
    private final SharedPreferences prefs;
    private final Runnable changed;
    private final Handler main = new Handler(Looper.getMainLooper());
    private String face = "";
    private boolean ended; // the site does not know the session any more: it is one to sign in again
    String name, email;
    boolean linked; // with SavAccount
    Bitmap picture;

    Account(Context ctx, Runnable changed) {
        this.ctx = ctx.getApplicationContext();
        this.changed = changed;
        prefs = this.ctx.getSharedPreferences("hub", Context.MODE_PRIVATE);
        name = prefs.getString("name", ""); // the last one seen here, to draw it at once
        email = prefs.getString("email", "");
    }

    boolean signed() { return !ended && !Site.token(ctx).isEmpty(); }

    String initials() {
        StringBuilder s = new StringBuilder();
        for (String w : name.trim().split("\\s+")) if (!w.isEmpty() && s.length() < 2) s.append(w.substring(0, w.offsetByCodePoints(0, 1)));
        return s.toString().toUpperCase();
    }

    void pull() {
        final String asked = Site.token(ctx);
        if (asked.isEmpty()) { set("", "", false, ""); return; }
        Site.WORK.execute(() -> {
            try {
                JSONObject d = Site.ask(ctx, "auth.me", null, "");
                if (d == null) return;
                JSONObject u = d.optJSONObject("user");
                String pic = u == null || u.isNull("picture") ? "" : u.optString("picture", "");
                main.post(() -> {
                    if (!asked.equals(Site.token(ctx))) return; // somebody else meanwhile
                    ended = u == null;
                    if (u == null) set("", "", false, ""); else set(u.optString("name", ""), u.optString("email", ""), u.optBoolean("savLinked"), pic.startsWith(FACES) ? pic : "");
                    changed.run();
                });
            } catch (Exception e) { /* no network: what is known here */ }
        });
    }

    private void set(String name, String email, boolean linked, String face) {
        this.name = name;
        this.email = email;
        this.linked = linked;
        if (name.isEmpty()) prefs.edit().remove("name").remove("email").apply(); else prefs.edit().putString("name", name).putString("email", email).apply();
        if (face.equals(this.face)) return;
        this.face = face;
        picture = null;
        if (!face.isEmpty()) Site.WORK.execute(() -> {
            Bitmap b = load(face);
            main.post(() -> { if (b != null && face.equals(this.face)) { picture = b; changed.run(); } });
        });
    }

    private static Bitmap load(String address) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(address).openConnection();
            c.setConnectTimeout(12000);
            c.setReadTimeout(12000);
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) { return BitmapFactory.decodeStream(in); }
        } catch (Exception e) {
            return null; // the initials stay
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** On this device at once, whatever the network; on the site as soon as it answers. */
    void signOut() {
        final String token = Site.token(ctx);
        SessionSync.signOut(ctx);
        set("", "", false, "");
        changed.run();
        Site.WORK.execute(() -> {
            try {
                JSONObject me = Site.ask(token, "auth.me", null, "");
                if (me != null && !me.optString("csrf").isEmpty()) Site.ask(token, "auth.logout", "{}", me.optString("csrf"));
            } catch (Exception e) { /* the session ends by itself */ }
        });
    }
}
