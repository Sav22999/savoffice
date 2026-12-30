package com.saverio.savoffice.hub;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;

import com.saverio.savoffice.SavOfficeActivity;
import com.saverio.savoffice.Suite;

/**
 * Signing in without going through an app: the sign-in of SavDrive (the same of SavOffice for the computer), which is the one of
 * the whole suite, over the grid. It shows SavOffice, and closes by itself when it is done: the pages share the session.
 */
public class SignInActivity extends SavOfficeActivity {
    static final int SAVACCOUNT = 0, EMAIL = 1, NEW = 2;
    private static final String HOST = "savdrive", HOW = "how";

    private final Handler main = new Handler(Looper.getMainLooper());
    private String before;

    static Intent intent(Context ctx, int how) {
        return new Intent(ctx, SignInActivity.class).putExtra(HOW, how).setData(Uri.parse(Suite.ORIGIN + "/" + HOST + "/#/" + (how == NEW ? "signup" : "signin")));
    }

    @Override protected String slug() { return HOST; }
    @Override protected String appName() { return "SavOffice"; }
    @Override protected int primary() { return getColor(R.color.hub_accent); }
    @Override protected boolean has(String other) { return Suite.isSlug(other); }
    @Override protected boolean sharesCookies() { return true; }
    @Override protected boolean usesCamera() { return false; }
    @Override protected boolean usesMicrophone() { return false; }
    @Override protected boolean usesLocation() { return false; }
    @Override protected void openApp(String other, String url) { finish(); }
    @Override protected void showApps() { finish(); }
    @Override protected void leave() { finish(); }
    /** The page was hidden on its way to SavAccount: again from the start, as when its page is cancelled (more). */
    @Override protected void notSignedIn() { load(Suite.ORIGIN + "/" + HOST + "/?sav=cancelled"); }

    @Override
    protected void onCreate(Bundle state) {
        before = session();
        super.onCreate(state);
        main.post(look);
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacks(look);
        super.onDestroy();
    }

    /** A sign-in in the page does not load another page: the cookie tells. */
    private final Runnable look = new Runnable() {
        @Override
        public void run() {
            String now = session();
            if (!now.isEmpty() && !now.equals(before)) { finish(); return; }
            main.postDelayed(this, 400);
        }
    };

    private static String session() {
        String all = CookieManager.getInstance().getCookie(Suite.ORIGIN + "/" + HOST + "/");
        if (all != null) for (String part : all.split(";")) if (part.trim().startsWith("savoffice_auth=")) return part.trim().substring(15);
        return "";
    }

    /** The logo and the colours of SavOffice, no way into SavDrive (its arrow goes back to the grid), and back to the sign-in when SavAccount was cancelled. */
    @Override
    protected String more() {
        boolean straight = getIntent().getIntExtra(HOW, EMAIL) == SAVACCOUNT;
        return "(() => { if (window.top !== window || !/^\\/" + HOST + "\\/(index\\.\\w+)?$/.test(location.pathname)) return;"
                + "const first = !new URLSearchParams(location.search).has('sav');"
                + "if (!/^#\\/(signin|signup)/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search + '#/signin');"
                + "const home = () => { try { SavOfficeAndroid.toolbox(); } catch {} };"
                + "addEventListener('hashchange', () => { if (/^#\\/(welcome)?$/.test(location.hash)) home(); }, true);"
                + "addEventListener('click', (e) => { if (e.composedPath().some((n) => n.classList && n.classList.contains('so-aback'))) { e.preventDefault(); e.stopImmediatePropagation(); home(); } }, true);"
                + "const dress = () => { const s = document.createElement('style'); s.textContent = `" + CSS + "` + (" + straight + " && first ? 'body{visibility:hidden}' : ''); document.documentElement.append(s); return s; };"
                + "const go = async () => { const s = dress(); if (!" + straight + " || !first) return;"
                + "  try { const r = await fetch('api/index.php?r=auth.sav.start', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Lang': navigator.language.slice(0, 2) === 'it' ? 'it' : 'en' }, body: '{\"mode\":\"login\"}' });"
                + "    const u = (await r.json()).url; if (!u) throw 0; location.replace(u); } catch { s.textContent = s.textContent.replace(/body\\{visibility:hidden\\}$/, ''); } };"
                + "if (document.documentElement) go(); else new MutationObserver((m, o) => { if (document.documentElement) { o.disconnect(); go(); } }).observe(document, { childList: true }); })();";
    }

    private static final String CSS = "body:not(:has(.authp,dialog,sav-dialog)){visibility:hidden}"
            + ":root .authp .aw::before,:root .authp .amain:has(>.acard)::before{background-image:url(/icons/favicon.svg)!important}"
            + ".sav-theme-light,.sav-theme-auto,:root:not(.sav-theme-dark){--sav-color-primary:#6a3fe0!important;--sav-color-on-primary:#fff!important;--sav-color-bg:#f6f4f9!important;--sav-color-surface-2:#ebe7f5!important}"
            + ".sav-theme-dark{--sav-color-primary:#b9a2ff!important;--sav-color-on-primary:#1d1038!important;--sav-color-bg:#14161b!important}"
            + "@media (prefers-color-scheme:dark){:root:not(.sav-theme-light){--sav-color-primary:#b9a2ff!important;--sav-color-on-primary:#1d1038!important;--sav-color-bg:#14161b!important;--sav-color-surface-2:#292433!important}}";
}
