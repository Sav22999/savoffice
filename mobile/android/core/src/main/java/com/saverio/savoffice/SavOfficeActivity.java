package com.saverio.savoffice;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Insets;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.SecureRandom;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * One SavOffice app: its web app (https://www.savoffice.eu/<slug>/) in a full-screen WebView, on phones and tablets.
 * Each app is only `public class MainActivity extends SavOfficeActivity {}` with its own resources (savoffice_slug,
 * savoffice_app_name, the colours, the icon) and the files it opens in its AndroidManifest.xml (../generate.mjs).
 *
 *  - offline: the web app's own service worker keeps its files and data, as in the browser;
 *  - the other apps: a link to another app of the suite opens that app when it is installed (else it opens here, with
 *    the same account); the SavOffice button lists the installed apps (savoffice-android.js: window.SavOfficeDesktop);
 *  - one sign-in for all of them: SessionSync / SessionProvider;
 *  - files: "Open with" and "Share" give the file to the page through window.launchQueue (served to it from
 *    /__savoffice/file/<token>, never from the network); a file the page makes is kept where the person chooses;
 *  - printing (window.print), the share sheet (navigator.share), full-screen videos, the back gesture;
 *  - SavOffice, the app with all the others in it (../hub), is made of these too: one activity per app, each in its own
 *    task; it changes only where the other apps are and how they open (the methods under "what SavOffice changes");
 *  - the camera and the microphone (getUserMedia), each only in the apps whose manifest declares it (generate.mjs: CAMERA,
 *    MIC) and only for the pages of the site; every other request of a page (MIDI, protected media) is refused;
 *  - the location (navigator.geolocation), the same way: only in the apps that declare it (generate.mjs: LOCATION), only
 *    for the pages of the site, asked to Android the first time;
 *  - the Vault opened with the fingerprint or the face, in the apps that use it (generate.mjs: VAULT; Biometrics).
 */
public class SavOfficeActivity extends Activity {
    private static final int REQ_CHOOSE = 1, REQ_SAVE = 2, REQ_MEDIA = 3, REQ_LOCATION = 4;
    private static final String FILE_PATH = "/__savoffice/file/";
    /** Files opened with an app, by token: read by the page (and by its service worker) from FILE_PATH. Process-wide. */
    private static final Map<String, Incoming> SERVED = new ConcurrentHashMap<>();
    private static final SecureRandom RANDOM = new SecureRandom();

    private String slug, name, launchUrl;
    private WebView web;
    private FrameLayout root;
    private View fullscreen;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private ValueCallback<Uri[]> chooseCallback;
    /** A request of the page for the camera and/or the microphone, waiting for the answer of the person to Android. */
    private PermissionRequest mediaRequest;
    /** What of mediaRequest this app may give: the camera, the microphone. */
    private boolean mediaVideo, mediaAudio;
    private volatile boolean onSitePage;
    private boolean loaded;
    /** The session the page on the screen was opened with, for the apps that share their cookies (SavOffice). */
    private String seen = "";
    /** The page to open again when the app comes back to the front: the process of the pages had stopped. */
    private String lostPage;
    private boolean inFront;
    private long lostAt;
    private SessionSync session;
    private Biometrics biometrics;
    private SavAccountApp savAccount;
    private final List<Incoming> waitingFiles = Collections.synchronizedList(new ArrayList<>());
    /** The files just given to the page, and when: a page that starts again at once (a new version of the site, a new session,
     *  its process stopped) gets them again, or they would be lost. Used with the lock of waitingFiles. */
    private final List<Incoming> givenFiles = new ArrayList<>();
    private long givenAt;
    private static final long GIVE_AGAIN = 15000;
    // the files to save, one question at a time: the ones waiting, and the one Android is asking about (UI thread)
    private final ArrayDeque<Save> saves = new ArrayDeque<>();
    private Save asking;
    // the file the page is sending, in pieces written into a file of the cache (the thread of the bridge; guarded by saves)
    private String saveName, saveType;
    private File saveFile;
    private OutputStream saveOut;
    /** When this process started using this class: a file of the cache older than this was left by a process that stopped. */
    private static final long LOADED = System.currentTimeMillis();
    private static boolean savesSwept;

    /** A file to save: one made by the page (in the cache, deleted once saved or not), or the address of a download. */
    private static final class Save {
        final String name, type, url; final File file;
        Save(String name, String type, File file, String url) { this.name = name; this.type = type; this.file = file; this.url = url; }
        void drop() { if (file != null) file.delete(); }
    }

    private static final class Incoming {
        final Uri uri; final String name, type; final long size;
        Incoming(Uri uri, String name, String type, long size) { this.uri = uri; this.name = name; this.type = type; this.size = size; }
    }

    // ------------------------------------------------------------------ what SavOffice changes (../hub: PageActivity)

    /** The app of this activity. */
    protected String slug() { return getString(R.string.savoffice_slug); }

    protected String appName() { return getString(R.string.savoffice_app_name); }

    protected int primary() { return getColor(R.color.savoffice_primary); }

    protected int background() { return getColor(R.color.savoffice_background); }

    /** The logo of the app, without the ground it has among the icons of the phone (generate.mjs). */
    protected Drawable logo() { return getDrawable(getResources().getIdentifier("savoffice_logo", "drawable", getPackageName())); }

    /** Another app of the suite can open its own pages: installed on its own, or in SavOffice. Otherwise they open here. */
    protected boolean has(String other) { return Suite.placeOf(this, other) != null; }

    protected boolean usesCamera() { return declares(Manifest.permission.CAMERA); }

    protected boolean usesMicrophone() { return declares(Manifest.permission.RECORD_AUDIO); }

    protected boolean usesLocation() { return declares(Manifest.permission.ACCESS_FINE_LOCATION); }

    /** The other apps live in this same app, with the same cookies: signing in or out in one is seen by the others at once. */
    protected boolean sharesCookies() { return false; }

    /** What else a page gets before its own scripts, after savoffice-android.js. */
    protected String more() { return ""; }

    /** Back from the SavAccount app without having signed in: the page is still as it was. */
    protected void notSignedIn() { }

    /** "Back" from the first page: out of the app, which stays where it was. */
    protected void leave() { moveTaskToBack(true); }

    // ------------------------------------------------------------------ start

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        slug = slug();
        name = appName();
        launchUrl = Suite.ORIGIN + "/" + slug + "/";
        session = new SessionSync(this, slug);
        biometrics = new Biometrics(this);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);

        root = new FrameLayout(this);
        root.setBackgroundColor(background());
        setContentView(root);
        setupSystemBars();
        setupWebView();
        savAccount = new SavAccountApp(this, web, SavOfficeActivity::onSite, logo(), background(), state);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);

        String url = urlFrom(getIntent());
        session.restore();
        if (state != null && web.restoreState(state) != null) { loaded = true; seen = session.cookie(); return; }
        // the first start: the other apps may already be signed in. Asked away from the screen; the page waits a moment
        // for the answer, then opens anyway (and opens again signed in if the answer comes later)
        if (session.at() == 0) {
            new Thread(() -> {
                boolean found = session.askOthers(8000);
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    if (!loaded) { session.apply(); load(url); }
                    else if (found && session.apply()) web.reload();
                });
            }, "savoffice-session").start();
            web.postDelayed(() -> { if (!loaded && !isDestroyed()) load(url); }, 1500);
        } else {
            session.apply();
            load(url);
        }
    }

    protected void load(String url) {
        loaded = true;
        seen = session.cookie();
        web.loadUrl(url);
    }

    @SuppressWarnings("deprecation")
    private void setupWebView() {
        web = new WebView(this);
        web.setBackgroundColor(background());
        root.addView(web, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setGeolocationEnabled(usesLocation()); // the location reaches the page only through location() below
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setSupportMultipleWindows(true); // window.open / target=_blank: onCreateWindow sends each where it belongs
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        // "<Name>App/Android" is what the pages look for (assets/getapp.js, files.js of the apps); SavAccount knows it too
        s.setUserAgentString(s.getUserAgentString() + " " + name + "App/Android SavOffice/Android SavAccount");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);

        Bridge bridge = new Bridge();
        web.addJavascriptInterface(bridge, "SavOfficeAndroid");
        web.addJavascriptInterface(bridge, name + "Android"); // the name the apps already use (SavNotesAndroid.saveFile…)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, script() + more(), Collections.singleton(Suite.ORIGIN));
        }
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener((url, ua, disposition, mime, length) -> download(url, URLUtil.guessFileName(url, disposition, mime), mime));
        ContentResolver files = getApplicationContext().getContentResolver(); // one client for the process: it outlives this activity
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) { return serve(files, request.getUrl()); }
        });
    }

    private String script() {
        try (InputStream in = getAssets().open("savoffice-android.js")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } catch (Exception e) {
            return "";
        }
    }

    /** Edge to edge: the page is padded by the system bars, the cut-outs and the keyboard. */
    private void setupSystemBars() {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(night ? 0 : light, light);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                if (fullscreen != null) v.setPadding(0, 0, 0, 0);
                else {
                    Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                    v.setPadding(i.left, i.top, i.right, i.bottom);
                }
                return WindowInsets.CONSUMED;
            });
        } else {
            getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        }
    }

    // ------------------------------------------------------------------ addresses

    private static boolean onSite(Uri u) {
        return u != null && "https".equals(u.getScheme()) && Suite.HOST.equalsIgnoreCase(u.getHost());
    }

    /** The page of an app ("/savtasks/", "/savtasks/index.html"): the slug, or null for anything else (its API, a file). */
    private static String appPage(Uri u) {
        if (!onSite(u) || u.getPath() == null) return null;
        String p = u.getPath();
        for (String s : Suite.SLUGS) {
            String b = "/" + s;
            if (p.equals(b) || p.equals(b + "/") || p.equals(b + "/index.html") || p.equals(b + "/index.php")) return s;
        }
        return null;
    }

    /** Anything of an app (its pages, API, files): stays in the WebView of the app that opened it. */
    private static boolean underApp(Uri u) {
        if (!onSite(u) || u.getPath() == null) return false;
        for (String s : Suite.SLUGS) if (u.getPath().startsWith("/" + s + "/") || u.getPath().equals("/" + s)) return true;
        return false;
    }

    /** Signing in happens here: SavAccount, Google, and the pages of the suite on the way (a new account…). */
    private static boolean signIn(Uri u) {
        String h = u == null || u.getHost() == null ? "" : u.getHost().toLowerCase(Locale.ROOT);
        if (!"https".equals(u == null ? null : u.getScheme())) return false;
        if (h.equals("savaccount.eu") || h.endsWith(".savaccount.eu") || h.equals("accounts.google.com")) return true;
        String p = u.getPath() == null ? "" : u.getPath();
        return onSite(u) && (p.startsWith("/signin") || p.startsWith("/identity/") || p.equals("/api/"));
    }

    /** Where a link the page follows goes: true when the app took care of it (another app, the browser…). */
    private boolean route(Uri u) {
        String other = appPage(u);
        if (other != null && !other.equals(slug) && has(other)) { openApp(other, u.toString()); return true; }
        if (savAccount.takes(u)) return true; // signing in, in the SavAccount app when it is installed
        if (underApp(u) || signIn(u)) return false; // this app, an app not installed (here, same account), signing in
        String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
        if (scheme.equals("blob") || scheme.equals("data") || scheme.equals("about") || scheme.equals("javascript")) return true;
        if (scheme.equals("intent")) {
            try {
                Intent i = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME).addCategory(Intent.CATEGORY_BROWSABLE).setComponent(null);
                i.setSelector(null);
                startActivity(i);
            } catch (Exception e) { /* nothing can open it */ }
            return true;
        }
        openExternal(u);
        return true;
    }

    private String urlFrom(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        takeFiles(intent);
        if (data != null && underApp(data)) return data.toString();
        return launchUrl;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        Uri data = intent.getData();
        boolean files = takeFiles(intent);
        if (data != null && underApp(data)) load(data.toString());
        else if (files) web.evaluateJavascript("window.__savofficeFiles&&__savofficeFiles()", null);
    }

    private void openExternal(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.savoffice_no_app, Toast.LENGTH_SHORT).show();
        }
    }

    /** Another app of the suite, installed (or in SavOffice): it opens there (with this session: told before it starts). */
    protected void openApp(String other, String url) {
        session.observe();
        String place = Suite.placeOf(this, other);
        new Thread(() -> {
            session.tellAll(place);
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url == null ? Suite.ORIGIN + "/" + other + "/" : url))
                            .setPackage(Suite.packageOf(place == null ? other : place)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (ActivityNotFoundException e) {
                    web.loadUrl(url == null ? Suite.ORIGIN + "/" + other + "/" : url);
                }
            });
        }, "savoffice-open").start();
    }

    /** All the apps of the suite: the installed ones open, the others are on Google Play. */
    protected void showApps() {
        boolean it = Locale.getDefault().getLanguage().equals("it");
        String[] rows = new String[Suite.SLUGS.length];
        for (int i = 0; i < rows.length; i++) {
            String s = Suite.SLUGS[i];
            rows[i] = Suite.NAMES[i] + " · " + (it ? Suite.SHORT_IT[i] : Suite.SHORT_EN[i]) + (has(s) ? "  ✓" : "");
        }
        new AlertDialog.Builder(this)
                .setTitle(R.string.savoffice_apps)
                .setItems(rows, (d, which) -> {
                    String s = Suite.SLUGS[which];
                    if (s.equals(slug)) return;
                    if (has(s)) { openApp(s, null); return; }
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + Suite.packageOf(s))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (ActivityNotFoundException e) {
                        openExternal(Uri.parse("https://play.google.com/store/apps/details?id=" + Suite.packageOf(s)));
                    }
                })
                .setNegativeButton(R.string.savoffice_close, null)
                .show();
    }

    // ------------------------------------------------------------------ the WebView

    private class Client extends WebViewClient {
        /** The last failed request of a page: an older one is no longer looked at. */
        private int failure;

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (!request.isForMainFrame()) return false;
            return route(request.getUrl());
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            return serve(getContentResolver(), request.getUrl());
        }

        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            onSitePage = onSite(Uri.parse(url));
            synchronized (waitingFiles) {
                if (System.currentTimeMillis() - givenAt < GIVE_AGAIN) waitingFiles.addAll(0, givenFiles);
                givenFiles.clear();
            }
            if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) && onSitePage) view.evaluateJavascript(script() + more(), null);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            session.observe(); // signed in or out in this page: the other apps are told
            seen = session.cookie();
            CookieManager.getInstance().flush();
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            pagesStopped(view);
            return true; // without this, Android closes the whole app
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame() || !onSite(request.getUrl())) return;
            // Opened from closed, the WebView asks the network while the service worker is still starting: without a connection
            // that request fails, and a moment later the page comes from the kept copy. So what has opened in the end is looked at.
            view.setVisibility(View.INVISIBLE); // the page of the browser for the error is not seen meanwhile
            whatOpened(view, request.getUrl().toString(), ++failure, 0);
        }

        /** Every 150 ms, for 6 s at most: the page of the browser for an error, or the app? (onPageFinished does not always come.) */
        private void whatOpened(WebView view, String address, int which, int times) {
            view.postDelayed(() -> {
                if (isDestroyed() || which != failure) return;
                view.evaluateJavascript("location.protocol === 'chrome-error:' ? 'error' : window.savofficeOffline || document.readyState === 'loading' ? 'wait' : 'open'", (what) -> {
                    if (isDestroyed() || which != failure) return;
                    if ("\"error\"".equals(what) || ("\"wait\"".equals(what) && times >= 40)) { noConnection(view, address); return; }
                    if ("\"open\"".equals(what)) view.setVisibility(View.VISIBLE);
                    if (times < 40) whatOpened(view, address, which, times + 1); // the page of before may still be there
                    else view.setVisibility(View.VISIBLE);
                });
            }, 150);
        }

        /** The app was never opened here with a connection: it says so, with a button to try again. */
        private void noConnection(WebView view, String address) {
            failure++;
            view.setVisibility(View.VISIBLE);
            String retry = JSONObject.quote(address);
            String primary = String.format("#%06X", 0xFFFFFF & primary());
            String text = String.format("#%06X", 0xFFFFFF & getColor(R.color.savoffice_text));
            String bg = String.format("#%06X", 0xFFFFFF & background());
            String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'><script>window.savofficeOffline=1</script><body style=\"margin:0;font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:90vh;text-align:center;padding:24px;box-sizing:border-box;background:" + bg + ";color:" + text + "\">"
                    + "<h2 style='margin:0 0 8px;color:" + primary + "'>" + esc(getString(R.string.savoffice_offline_title)) + "</h2><p style='max-width:28em'>" + esc(getString(R.string.savoffice_offline_text, name)) + "</p>"
                    + "<button onclick='location.href=" + retry + "' style='margin-top:16px;padding:12px 26px;border:0;border-radius:999px;background:" + primary + ";color:#fff;font-size:16px'>" + esc(getString(R.string.savoffice_retry)) + "</button></body>";
            view.loadDataWithBaseURL(launchUrl, html, "text/html", "UTF-8", address);
        }
    }

    /** The process of the pages has stopped (out of memory, usually): a new WebView, its page opened again when it is seen. */
    private void pagesStopped(WebView view) {
        if (view != web || isDestroyed()) return;
        String at = view.getUrl();
        if (fullscreen != null) view.getWebChromeClient().onHideCustomView();
        if (chooseCallback != null) chooseCallback = null;
        mediaRequest = null;
        onSitePage = false;
        root.removeView(view);
        view.destroy();
        setupWebView();
        lostPage = at != null && underApp(Uri.parse(at)) ? at : launchUrl;
        long now = System.currentTimeMillis();
        if (inFront && now - lostAt < 10000) { finish(); return; } // it stops every time: no endless loop
        lostAt = now;
        if (inFront) openLostPage();
    }

    private void openLostPage() {
        String url = lostPage;
        lostPage = null;
        if (url != null) load(url);
    }

    private static String esc(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (chooseCallback != null) chooseCallback.onReceiveValue(null);
            chooseCallback = callback;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE);
            if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            // the formats of the suite (.savdoc…) have no type of their own on Android: then every file can be chosen,
            // the page checks it; otherwise the types the page asked for
            List<String> types = new ArrayList<>();
            boolean any = false;
            for (String t : params.getAcceptTypes()) {
                for (String one : t.split(",")) {
                    String x = one.trim().toLowerCase(Locale.ROOT);
                    if (x.isEmpty()) continue;
                    if (x.startsWith(".")) {
                        String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(x.substring(1));
                        if (m == null || x.startsWith(".sav")) any = true; else types.add(m);
                    } else if (x.contains("vnd.sav") || !x.contains("/")) any = true;
                    else types.add(x);
                }
            }
            if (any || types.isEmpty()) i.setType("*/*");
            else if (types.size() == 1) i.setType(types.get(0));
            else { i.setType("*/*"); i.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0])); }
            try {
                startActivityForResult(i, REQ_CHOOSE);
                return true;
            } catch (ActivityNotFoundException e) {
                chooseCallback = null;
                return false;
            }
        }

        /** window.open / target=_blank: a WebView of a moment, only to learn where it goes. */
        @Override
        public boolean onCreateWindow(WebView view, boolean dialog, boolean userGesture, Message resultMsg) {
            WebView probe = new WebView(view.getContext());
            probe.setWebViewClient(new WebViewClient() {
                private boolean done;
                private void go(Uri u) {
                    if (done) return;
                    done = true;
                    if (!route(u)) web.loadUrl(u.toString()); // a page of this app, or signing in: here
                    probe.post(probe::destroy);
                }
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { go(r.getUrl()); return true; }
                @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap f) { if (url != null && !url.equals("about:blank")) go(Uri.parse(url)); }
            });
            ((WebView.WebViewTransport) resultMsg.obj).setWebView(probe);
            resultMsg.sendToTarget();
            return true;
        }

        /** getUserMedia: the camera and the microphone, for the pages of the site, each in an app that declares it; anything else is refused. */
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            runOnUiThread(() -> media(request));
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            if (request == mediaRequest) mediaRequest = null;
        }

        /** navigator.geolocation: for the pages of the site, in an app that declares it; anything else is refused. */
        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            runOnUiThread(() -> location(origin, callback));
        }

        @Override
        public void onGeolocationPermissionsHidePrompt() {
            locationAsk = null;
        }

        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            if (fullscreen != null) onHideCustomView();
            fullscreen = view;
            fullscreenCallback = callback;
            view.setBackgroundColor(0xff000000);
            root.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            bars(false);
        }

        @Override
        public void onHideCustomView() {
            if (fullscreen == null) return;
            root.removeView(fullscreen);
            fullscreen = null;
            if (fullscreenCallback != null) fullscreenCallback.onCustomViewHidden();
            fullscreenCallback = null;
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            bars(true);
        }
    }

    @SuppressWarnings("deprecation")
    private void bars(boolean show) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (show) c.show(WindowInsets.Type.systemBars());
            else c.hide(WindowInsets.Type.systemBars());
            root.requestApplyInsets();
        } else {
            getWindow().getDecorView().setSystemUiVisibility(show ? View.SYSTEM_UI_FLAG_VISIBLE : View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    private void goBack() {
        if (fullscreen != null) web.getWebChromeClient().onHideCustomView();
        else if (web.canGoBack()) web.goBack();
        else leave();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        goBack(); // Android 12 and older (13+ use the callback above)
    }

    // ------------------------------------------------------------------ files opened with the app

    /** The files of an intent ("Open with": VIEW; "Share": SEND, SEND_MULTIPLE), waiting for the page. True when there were some. */
    @SuppressWarnings("deprecation")
    private boolean takeFiles(Intent intent) {
        if (intent == null) return false;
        List<Uri> uris = new ArrayList<>();
        String action = intent.getAction() == null ? "" : intent.getAction();
        Uri data = intent.getData();
        if (Intent.ACTION_VIEW.equals(action) && data != null && "content".equals(data.getScheme())) uris.add(data);
        if (Intent.ACTION_SEND.equals(action)) {
            Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) uris.add(u);
        }
        if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> list = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (list != null) uris.addAll(list);
        }
        ClipData clip = intent.getClipData();
        if (uris.isEmpty() && clip != null && !Intent.ACTION_MAIN.equals(action)) for (int i = 0; i < clip.getItemCount(); i++) if (clip.getItemAt(i).getUri() != null) uris.add(clip.getItemAt(i).getUri());
        for (Uri u : uris) {
            String n = null;
            long size = -1;
            try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, null, null, null)) {
                if (c != null && c.moveToFirst()) { n = c.getString(0); if (!c.isNull(1)) size = c.getLong(1); }
            } catch (Exception e) { /* without a name */ }
            if (n == null) n = u.getLastPathSegment() == null ? "file" : u.getLastPathSegment();
            String type = getContentResolver().getType(u);
            String ext = n.contains(".") ? n.substring(n.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
            // the type of the file from its name when Android only knows "some bytes" (application/octet-stream, zip)
            String byName = Suite.typeOf(ext);
            if (byName == null) byName = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            if (type == null || type.equals("application/octet-stream") || type.equals("application/zip")) type = byName != null ? byName : type;
            waitingFiles.add(new Incoming(u, n, type == null ? "" : type, size));
        }
        return !uris.isEmpty();
    }

    /** A file opened with the app, read by the page or its service worker (the token is known only to the page). */
    private static WebResourceResponse serve(ContentResolver files, Uri u) {
        if (!onSite(u) || u.getPath() == null || !u.getPath().startsWith(FILE_PATH)) return null;
        Incoming f = SERVED.get(u.getPath().substring(FILE_PATH.length()));
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-store");
        if (f == null) return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", h, new java.io.ByteArrayInputStream(new byte[0]));
        try {
            InputStream in = files.openInputStream(f.uri);
            if (f.size >= 0) h.put("Content-Length", String.valueOf(f.size));
            return new WebResourceResponse(f.type.isEmpty() ? "application/octet-stream" : f.type, null, 200, "OK", h, in);
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "UTF-8", 410, "Gone", h, new java.io.ByteArrayInputStream(new byte[0]));
        }
    }

    // ------------------------------------------------------------------ files made by the page

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (savAccount.cancelled(requestCode, resultCode, data)) notSignedIn();
        if (requestCode == REQ_CHOOSE && chooseCallback != null) {
            chooseCallback.onReceiveValue(chosen(resultCode, data));
            chooseCallback = null;
        } else if (requestCode == REQ_SAVE) {
            Save s = asking;
            asking = null;
            if (s == null) return;
            if (resultCode != RESULT_OK || data == null || data.getData() == null) { s.drop(); askNext(); return; }
            Uri to = data.getData();
            ContentResolver resolver = getContentResolver();
            new Thread(() -> {
                boolean ok;
                try (OutputStream out = resolver.openOutputStream(to)) {
                    if (out == null) throw new java.io.IOException("no output");
                    if (s.file != null) copy(s.file, out);
                    else if (s.url != null) fetchInto(s.url, out);
                    ok = true;
                } catch (Exception e) {
                    ok = false;
                } finally {
                    s.drop();
                }
                if (!ok) try { android.provider.DocumentsContract.deleteDocument(resolver, to); } catch (Exception e) { /* not ours to delete */ }
                boolean done = ok;
                runOnUiThread(() -> Toast.makeText(getApplicationContext(), done ? R.string.savoffice_saved : R.string.savoffice_save_failed, Toast.LENGTH_SHORT).show());
            }, "savoffice-save").start();
            askNext();
        }
    }

    private static void copy(File from, OutputStream out) throws java.io.IOException {
        try (InputStream in = new FileInputStream(from)) {
            byte[] buf = new byte[1 << 20];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        }
    }

    /** The files chosen: several when the page asked for several (they come as ClipData, which parseResult ignores). */
    private static Uri[] chosen(int resultCode, Intent data) {
        if (resultCode == RESULT_OK && data != null && data.getClipData() != null && data.getClipData().getItemCount() > 0) {
            ClipData clip = data.getClipData();
            Uri[] out = new Uri[clip.getItemCount()];
            for (int i = 0; i < out.length; i++) out[i] = clip.getItemAt(i).getUri();
            return out;
        }
        return WebChromeClient.FileChooserParams.parseResult(resultCode, data);
    }

    /** A file to save joins the others: Android asks where to keep each one, one after the other. */
    private void askWhereToSave(Save s) {
        synchronized (saves) { saves.add(s); }
        runOnUiThread(this::askNext);
    }

    private void askNext() {
        if (asking != null || isFinishing() || isDestroyed()) return;
        Save s;
        synchronized (saves) { s = saves.poll(); }
        if (s == null) return;
        try {
            asking = s;
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(s.type == null || s.type.isEmpty() ? "application/octet-stream" : s.type).putExtra(Intent.EXTRA_TITLE, s.name), REQ_SAVE);
        } catch (ActivityNotFoundException e) {
            asking = null;
            s.drop();
            Toast.makeText(this, R.string.savoffice_save_failed, Toast.LENGTH_SHORT).show();
            askNext();
        }
    }

    /** The folder of the files the page sends; once in a process, what a process that stopped left there goes. */
    private File savesDir() {
        File dir = new File(getCacheDir(), "saves");
        if (!dir.isDirectory() && !dir.mkdirs()) return null;
        synchronized (SavOfficeActivity.class) {
            if (!savesSwept) {
                savesSwept = true;
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) if (f.lastModified() < LOADED) f.delete();
            }
        }
        return dir;
    }

    /** The file the page was sending is dropped (failed, cancelled, or another one begins). Called with the lock of saves. */
    private void dropSending() {
        if (saveOut != null) try { saveOut.close(); } catch (Exception e) { /* gone anyway */ }
        if (saveFile != null) saveFile.delete();
        saveOut = null;
        saveFile = null;
    }

    /** A download of the site (an export of the API): asked with the cookies of this app, kept where the person chooses. */
    private void download(String url, String fileName, String mime) {
        Uri u = Uri.parse(url);
        if (!"https".equals(u.getScheme())) return; // blob: and data: are taken by savoffice-android.js
        if (!onSite(u)) { openExternal(u); return; }
        askWhereToSave(new Save(fileName, mime, null, url));
    }

    private void fetchInto(String url, OutputStream out) throws java.io.IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) c.setRequestProperty("Cookie", cookies);
            c.setRequestProperty("User-Agent", web.getSettings().getUserAgentString());
            if (c.getResponseCode() >= 400) throw new java.io.IOException("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) {
                byte[] buf = new byte[65536];
                for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            }
        } finally {
            c.disconnect();
        }
    }

    // ------------------------------------------------------------------ window.SavOfficeAndroid

    /**
     * What the pages can ask (savoffice-android.js, and the files.js of the apps). Only pages of savoffice.eu: the methods
     * run on a thread of the WebView and do nothing for any other page.
     */
    private final class Bridge {
        @JavascriptInterface
        public String installed() {
            if (!onSitePage) return "[]";
            JSONArray a = new JSONArray();
            for (String s : Suite.SLUGS) if (s.equals(slug) || has(s)) a.put(s);
            return a.toString();
        }

        @JavascriptInterface
        public void open(String other) {
            if (!onSitePage || !Suite.isSlug(other)) return;
            runOnUiThread(() -> {
                if (other.equals(slug)) web.loadUrl(launchUrl);
                else if (has(other)) openApp(other, null);
                else web.loadUrl(Suite.ORIGIN + "/" + other + "/");
            });
        }

        @JavascriptInterface
        public void toolbox() {
            if (onSitePage) runOnUiThread(SavOfficeActivity.this::showApps);
        }

        @JavascriptInterface
        public void uploads(String on) {
            runOnUiThread(() -> {
                if (on != null && !on.isEmpty()) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else if (fullscreen == null) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        /** The files opened with the app and not yet given to the page: [{name, type, url, size}], once. */
        @JavascriptInterface
        public String takeFiles() {
            if (!onSitePage) return "[]";
            JSONArray a = new JSONArray();
            synchronized (waitingFiles) {
                for (Incoming f : waitingFiles) {
                    byte[] t = new byte[18];
                    RANDOM.nextBytes(t);
                    String token = Base64.encodeToString(t, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
                    SERVED.put(token, f);
                    try {
                        a.put(new JSONObject().put("name", f.name).put("type", f.type).put("size", f.size).put("url", Suite.ORIGIN + FILE_PATH + token));
                    } catch (Exception e) { /* never */ }
                }
                if (!waitingFiles.isEmpty()) {
                    givenFiles.clear();
                    givenFiles.addAll(waitingFiles);
                    givenAt = System.currentTimeMillis();
                }
                waitingFiles.clear();
            }
            return a.toString();
        }

        /** Kept for the apps that ask for it (SavDocuments…): the files now come through window.launchQueue. */
        @JavascriptInterface
        public String pendingFile() { return ""; }

        // a file made by the page arrives in pieces (base64), written into a file of the cache as they come, so its size
        // does not matter to the memory; then Android asks where to keep it, and the file of the cache goes. "ok" or ""
        @JavascriptInterface
        public String saveBegin(String fileName, String type) { return saveBegin(fileName, type, ""); }

        /** size: in bytes, when known (savoffice-android.js): a file that does not fit in the device is refused at once. */
        @JavascriptInterface
        public String saveBegin(String fileName, String type, String size) {
            if (!onSitePage) return "";
            synchronized (saves) {
                dropSending();
                File dir = savesDir();
                long need = 0;
                try { need = Long.parseLong(size); } catch (Exception e) { /* not known */ }
                if (dir == null || (need > 0 && dir.getUsableSpace() < need + 32L * 1048576)) { failed(R.string.savoffice_save_space); return ""; }
                try {
                    saveFile = File.createTempFile("save-", ".part", dir);
                    saveOut = new BufferedOutputStream(new FileOutputStream(saveFile), 1 << 20);
                } catch (Exception e) {
                    dropSending();
                    failed(R.string.savoffice_save_failed);
                    return "";
                }
                saveName = (fileName == null || fileName.isEmpty() ? "file" : fileName).replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", " ").trim();
                saveType = type;
                return "ok";
            }
        }

        @JavascriptInterface
        public String saveFile(String base64) {
            synchronized (saves) {
                if (!onSitePage) dropSending(); // the page went elsewhere meanwhile
                if (saveOut == null) return "";
                try {
                    saveOut.write(Base64.decode(base64, Base64.DEFAULT));
                    return "ok";
                } catch (Exception e) { // the device is full, or the piece is not base64
                    dropSending();
                    failed(e instanceof java.io.IOException ? R.string.savoffice_save_space : R.string.savoffice_save_failed);
                    return "";
                }
            }
        }

        @JavascriptInterface
        public void saveEnd() {
            Save s;
            synchronized (saves) {
                if (!onSitePage) dropSending();
                if (saveOut == null) return;
                try {
                    saveOut.close();
                } catch (Exception e) {
                    saveOut = null;
                    dropSending();
                    failed(R.string.savoffice_save_space);
                    return;
                }
                s = new Save(saveName, saveType, saveFile, null);
                saveOut = null;
                saveFile = null;
            }
            askWhereToSave(s);
        }

        /** The page could not read the rest of the file: what arrived goes. */
        @JavascriptInterface
        public void saveCancel() {
            synchronized (saves) { dropSending(); }
        }

        private void failed(int message) {
            runOnUiThread(() -> Toast.makeText(SavOfficeActivity.this, message, Toast.LENGTH_LONG).show());
        }

        @JavascriptInterface
        public void print(String title) {
            if (!onSitePage) return;
            runOnUiThread(() -> {
                String job = (title == null || title.isEmpty()) ? name : title;
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (pm != null) pm.print(job, web.createPrintDocumentAdapter(job), new PrintAttributes.Builder().build());
            });
        }

        @JavascriptInterface
        public String share(String title, String text, String url) {
            if (!onSitePage) return "";
            StringBuilder body = new StringBuilder();
            if (text != null && !text.isEmpty()) body.append(text);
            if (url != null && !url.isEmpty()) { if (body.length() > 0) body.append('\n'); body.append(url); }
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, body.toString());
            if (title != null && !title.isEmpty()) send.putExtra(Intent.EXTRA_SUBJECT, title);
            runOnUiThread(() -> {
                try { startActivity(Intent.createChooser(send, getString(R.string.savoffice_share))); } catch (ActivityNotFoundException e) { /* none */ }
            });
            return "ok";
        }

        // the Vault opened with the fingerprint or the face (savdrive/assets/vaultkeys.js): the answers go to __savofficeBio
        @JavascriptInterface
        public String bioState(String id) { return onSitePage ? biometrics.state(id) : ""; }

        @JavascriptInterface
        public void bioKeep(int call, String id, String secret, String title, String cancel) {
            if (!onSitePage || id == null || id.isEmpty() || secret == null) return;
            runOnUiThread(() -> biometrics.keep(id, secret, title, cancel, (status, data) -> bioAnswer(call, status, data)));
        }

        @JavascriptInterface
        public void bioOpen(int call, String id, String title, String cancel) {
            if (!onSitePage) return;
            runOnUiThread(() -> biometrics.open(id, title, cancel, (status, data) -> bioAnswer(call, status, data)));
        }

        @JavascriptInterface
        public void bioForget() { if (onSitePage) Biometrics.forget(SavOfficeActivity.this); }
    }

    /** The answer to the page that asked; to nobody if the WebView has gone to a page that is not of the site meanwhile. */
    private void bioAnswer(int call, String status, String data) {
        if (isDestroyed() || web.getUrl() == null || !underApp(Uri.parse(web.getUrl()))) return;
        web.evaluateJavascript("window.__savofficeBio&&__savofficeBio(" + call + "," + JSONObject.quote(status) + "," + JSONObject.quote(data) + ")", null);
    }

    // ------------------------------------------------------------------ the camera and the microphone

    /**
     * getUserMedia: the camera (an app of CAMERA) and the microphone (an app of MIC), only what the page asked and the app
     * declares: a page that asks for both in an app with the camera alone gets the camera alone. Android asks the person
     * for what it does not have yet, both at once; the page gets what the person allowed, or is refused.
     */
    private void media(PermissionRequest request) {
        Uri from = request.getOrigin();
        boolean video = false, audio = false;
        for (String r : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) video = true;
            else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) audio = true;
        }
        video = video && usesCamera();
        audio = audio && usesMicrophone();
        if ((!video && !audio) || from == null || !"https".equals(from.getScheme()) || !Suite.HOST.equals(from.getHost())) {
            request.deny();
            return;
        }
        List<String> ask = new ArrayList<>();
        if (video && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) ask.add(Manifest.permission.CAMERA);
        if (audio && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) ask.add(Manifest.permission.RECORD_AUDIO);
        if (ask.isEmpty()) {
            request.grant(resources(video, audio));
            return;
        }
        if (mediaRequest != null) mediaRequest.deny();
        mediaRequest = request;
        mediaVideo = video;
        mediaAudio = audio;
        requestPermissions(ask.toArray(new String[0]), REQ_MEDIA);
    }

    /** The answer of the person to Android: the page gets what is allowed now of what it may have. */
    private void mediaAnswered() {
        PermissionRequest r = mediaRequest;
        mediaRequest = null;
        boolean video = mediaVideo && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
        boolean audio = mediaAudio && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        if (video || audio) r.grant(resources(video, audio));
        else r.deny();
    }

    private static String[] resources(boolean video, boolean audio) {
        List<String> out = new ArrayList<>();
        if (video) out.add(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
        if (audio) out.add(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
        return out.toArray(new String[0]);
    }

    /** Whether the manifest of this app asks for a permission. */
    private boolean declares(String permission) {
        try {
            String[] asked = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_PERMISSIONS).requestedPermissions;
            if (asked != null) for (String p : asked) if (permission.equals(p)) return true;
        } catch (PackageManager.NameNotFoundException e) { /* this app: always there */ }
        return false;
    }

    // ------------------------------------------------------------------ the location

    /** A request of the page for the location, waiting for the answer of the person to Android. */
    private String locationOrigin;
    private GeolocationPermissions.Callback locationAsk;

    private void location(String origin, GeolocationPermissions.Callback callback) {
        Uri from = origin == null ? null : Uri.parse(origin);
        if (!usesLocation() || from == null || !"https".equals(from.getScheme()) || !Suite.HOST.equals(from.getHost())) {
            callback.invoke(origin, false, false);
            return;
        }
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
            callback.invoke(origin, true, false);
            return;
        }
        if (locationAsk != null) locationAsk.invoke(locationOrigin, false, false);
        locationOrigin = origin;
        locationAsk = callback;
        requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == REQ_LOCATION && locationAsk != null) {
            boolean any = false;
            for (int r : results) if (r == PackageManager.PERMISSION_GRANTED) any = true; // the precise one or the approximate
            GeolocationPermissions.Callback c = locationAsk;
            locationAsk = null;
            c.invoke(locationOrigin, any, false);
            return;
        }
        if (requestCode == REQ_MEDIA && mediaRequest != null) mediaAnswered();
    }

    // ------------------------------------------------------------------ life

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        savAccount.save(out);
        web.saveState(out);
    }

    // A sign-in is kept, and told to the other apps, as soon as it is made (often without another page): a web view writes its
    // cookies half a minute later, and an app closed from the recent ones, or stopped by the system, may not be paused before.
    private final Runnable watch = this::watch;

    private void watch() {
        if (!inFront) return;
        root.removeCallbacks(watch);
        if (loaded && !session.cookie().equals(seen)) {
            session.observe();
            seen = session.cookie();
            new Thread(() -> CookieManager.getInstance().flush(), "savoffice-keep").start();
        }
        root.postDelayed(watch, 1000);
    }

    /** Another app signed in or out while this one is on the screen (SessionSync): the same here, now. */
    private final Runnable told = () -> runOnUiThread(() -> {
        if (inFront && loaded && lostPage == null && session.apply()) web.reload();
    });

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        watch();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (SessionSync.told == told) SessionSync.told = null;
        CookieManager.getInstance().flush();
        session.observe();
        seen = session.cookie();
        inFront = false;
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        inFront = true;
        SessionSync.told = told;
        root.post(watch);
        if (lostPage != null) { session.apply(); openLostPage(); return; }
        // signed in or out in another app meanwhile: the same here
        if (loaded && (session.apply() || (sharesCookies() && !session.cookie().equals(seen)))) web.reload();
    }

    @Override
    protected void onDestroy() {
        // the files of the cache that were still to be saved go (a file being copied is deleted by its thread)
        synchronized (saves) {
            dropSending();
            for (Save s : saves) s.drop();
            saves.clear();
        }
        if (asking != null) { asking.drop(); asking = null; }
        web.destroy();
        super.onDestroy();
    }
}
