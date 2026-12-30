package com.saverio.savoffice;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;

import java.util.ArrayList;
import java.util.List;

/**
 * One sign-in for every SavOffice app on the device, as in SavOffice for Mac (../../../../../../../../desktop/src/session-sync.js).
 * Each app has its own WebView, so its own cookies; the session of the suite is the cookie savoffice_auth
 * (../../../../../../../../identity/suite.php), set by the server on the path of every app.
 *
 * Each app keeps the last state it knows (the token, or "" when signed out) with the time it changed. Whoever sees its
 * cookie change (a sign-in or a sign-out in its pages) tells the other installed apps (SessionProvider "set"); they put
 * the same cookie in their WebView when they come to the front, or at once when they are there already. An app installed
 * later asks the others once ("get"). The newest state wins: a sign-in made here after another app told its sign-out stays.
 * Only apps of the suite signed with one of its keys may ask or tell, both ways (Suite.trusted: the one asking is
 * checked by SessionProvider, the one answering or told is checked here).
 */
public final class SessionSync {
    static final String COOKIE = "savoffice_auth";
    private static final String PREFS = "savoffice_session";
    private static final long MAX_AGE = 90L * 86400; // the server decides how long the session lasts; this only keeps it

    /** Called when another app tells a newer state and this one is on the screen (any thread). */
    public static volatile Runnable told;

    private final Context ctx;
    private final String slug, own;
    private final SharedPreferences prefs;

    SessionSync(Context ctx, String slug) {
        this.ctx = ctx.getApplicationContext();
        this.slug = slug;
        this.own = Suite.slugOf(this.ctx.getPackageName()); // SavOffice holds many apps: to the others it is one
        this.prefs = this.ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    // ------------------------------------------------------------------ what this app knows

    synchronized String token() { return prefs.getString("token", ""); }
    synchronized long at() { return prefs.getLong("at", 0); }

    /** Another app tells a newer state: kept, put in the WebView at the next apply(). "had" is what the pages here had until then. */
    boolean offer(String token, long at) {
        synchronized (this) {
            if (at <= at()) return false;
            SharedPreferences.Editor e = prefs.edit();
            if (!prefs.getBoolean("pending", false)) { if (at() > 0) e.putString("had", token()); else e.remove("had"); }
            e.putString("token", token == null ? "" : token).putLong("at", at).putBoolean("pending", true).apply();
        }
        Runnable r = told;
        if (r != null) r.run();
        return true;
    }

    /** The pages here got a session of their own after a state told by another app that is still waiting: that one is older. */
    private boolean newer(String now) {
        String had = prefs.getString("had", null);
        return had != null && !now.isEmpty() && !now.equals(had) && !now.equals(token());
    }

    /** The cookie of the session in this app's WebView ("" when there is none). */
    String cookie() {
        String all = CookieManager.getInstance().getCookie(Suite.ORIGIN + "/" + slug + "/");
        if (all == null) return "";
        for (String part : all.split(";")) {
            String p = part.trim();
            if (p.startsWith(COOKIE + "=")) return p.substring(COOKIE.length() + 1);
        }
        return "";
    }

    /** A state told by another app, not yet in the WebView: written there now. True when the cookie changed. */
    boolean apply() {
        return prefs.getBoolean("pending", false) && !observe() && put();
    }

    /** At the start of the app: a session this app knows and its WebView lost (closed before it wrote its cookies) goes back
     *  there, or the other apps would be told of a sign-out nobody asked for. */
    synchronized void restore() {
        if (!prefs.getBoolean("pending", false) && !token().isEmpty() && cookie().isEmpty()) write(token());
    }

    private synchronized boolean put() {
        if (!prefs.getBoolean("pending", false)) return false;
        prefs.edit().putBoolean("pending", false).apply();
        String want = token();
        if (want.isEmpty()) Biometrics.forget(ctx); // signed out: the fingerprint opens the Vault no more (Biometrics)
        if (want.equals(cookie())) return false;
        write(want);
        return true;
    }

    private static void write(String want) {
        CookieManager cm = CookieManager.getInstance();
        for (String path : Suite.cookiePaths()) {
            String v = want.isEmpty()
                    ? COOKIE + "=; Path=" + path + "; Max-Age=0; Secure; HttpOnly; SameSite=Lax"
                    : COOKIE + "=" + want + "; Path=" + path + "; Max-Age=" + MAX_AGE + "; Secure; HttpOnly; SameSite=Lax";
            cm.setCookie(Suite.ORIGIN + path, v);
        }
        cm.flush();
    }

    /** The cookie changed in this app (signed in or out in its pages): kept, and the other apps are told. True when it changed. */
    boolean observe() {
        String now = cookie();
        synchronized (this) {
            if (prefs.getBoolean("pending", false) ? !newer(now) : now.equals(token())) return false;
            prefs.edit().putString("token", now).putLong("at", System.currentTimeMillis()).putBoolean("pending", false).apply();
        }
        if (now.isEmpty()) Biometrics.forget(ctx);
        new Thread(() -> tellAll(null), "savoffice-session").start();
        return true;
    }

    /** Signed out from the first screen of SavOffice: the cookie goes from the pages, and the other apps are told. */
    public static void signOut(Context ctx) {
        SessionSync s = new SessionSync(ctx, Suite.SLUGS[0]);
        if (s.offer("", System.currentTimeMillis())) s.put();
        new Thread(() -> s.tellAll(null), "savoffice-session").start();
    }

    /** Tells the state of this app to the other installed apps (only to `only` when given), all at once, for a few seconds at most. */
    void tellAll(String only) {
        Bundle b = new Bundle();
        b.putString("token", token());
        b.putLong("at", at());
        if (b.getLong("at") == 0) return;
        List<Thread> all = new ArrayList<>();
        for (String other : Suite.PACKAGES) {
            if (other.equals(own) || (only != null && !only.equals(other)) || !Suite.trusted(ctx, Suite.packageOf(other))) continue;
            Thread t = new Thread(() -> {
                try {
                    ctx.getContentResolver().call(authority(other), "set", null, b);
                } catch (Exception e) { /* another key, or an older version: it signs in by itself */ }
            }, "savoffice-tell-" + other);
            t.setDaemon(true);
            t.start();
            all.add(t);
        }
        waitFor(all, 6000);
    }

    /**
     * First start of this app: the newest state of the other apps, asked to all of them at once (an app that is not
     * running has to start first), for timeoutMs at most. True when one was found.
     */
    boolean askOthers(long timeoutMs) {
        if (at() > 0) return false;
        final String[] best = {null};
        final long[] bestAt = {0};
        List<Thread> all = new ArrayList<>();
        for (String other : Suite.PACKAGES) {
            if (other.equals(own) || !Suite.trusted(ctx, Suite.packageOf(other))) continue;
            Thread t = new Thread(() -> {
                try {
                    Bundle r = ctx.getContentResolver().call(authority(other), "get", null, null);
                    if (r == null) return;
                    synchronized (best) {
                        if (r.getLong("at") > bestAt[0]) { bestAt[0] = r.getLong("at"); best[0] = r.getString("token", ""); }
                    }
                } catch (Exception e) { /* another key, or an older version */ }
            }, "savoffice-ask-" + other);
            t.setDaemon(true);
            t.start();
            all.add(t);
        }
        waitFor(all, timeoutMs);
        String found;
        long foundAt;
        synchronized (best) { found = best[0]; foundAt = bestAt[0]; }
        if (found == null) {
            // nobody knows: what this WebView has (an app updated from an older version) is the state
            String mine = cookie();
            synchronized (this) { if (at() == 0) prefs.edit().putString("token", mine).putLong("at", mine.isEmpty() ? 1 : System.currentTimeMillis()).apply(); }
            return false;
        }
        return offer(found, foundAt);
    }

    /** The first start of SavOffice, whose first screen is not a page: another app may be signed in already ("told" says it). Not on the UI thread. */
    public static void ask(Context ctx) { new SessionSync(ctx, Suite.SLUGS[0]).askOthers(8000); }

    private static void waitFor(List<Thread> threads, long ms) {
        long end = System.currentTimeMillis() + ms;
        for (Thread t : threads) {
            long left = end - System.currentTimeMillis();
            if (left <= 0) break;
            try { t.join(left); } catch (InterruptedException e) { Thread.currentThread().interrupt(); return; }
        }
    }

    static Uri authority(String slug) {
        return Uri.parse("content://" + Suite.packageOf(slug) + ".savoffice");
    }
}
