package com.saverio.savoffice.hub;

import android.content.Context;

import com.saverio.savoffice.Suite;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The API of the accounts of the suite (../../../../../../../../../../../savschedules/api/), asked by the first screen itself with the session of the pages. */
final class Site {
    /** One thing at a time, away from the screen. */
    static final ExecutorService WORK = Executors.newSingleThreadExecutor((r) -> { Thread t = new Thread(r, "savoffice-site"); t.setDaemon(true); return t; });

    private Site() {}

    /** The session of the pages (SessionSync); empty when nobody is signed in. */
    static String token(Context ctx) { return ctx.getSharedPreferences("savoffice_session", Context.MODE_PRIVATE).getString("token", ""); }

    /** The answer of the site; null when nobody is signed in, or when it says no. */
    static JSONObject ask(Context ctx, String call, String body, String csrf) throws Exception { return ask(token(ctx), call, body, csrf); }

    static JSONObject ask(String token, String call, String body, String csrf) throws Exception {
        if (token.isEmpty()) return null;
        HttpURLConnection c = (HttpURLConnection) new URL(Suite.ORIGIN + "/savschedules/api/?r=" + call).openConnection();
        try {
            c.setConnectTimeout(12000);
            c.setReadTimeout(12000);
            c.setUseCaches(false);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Cookie", "savoffice_auth=" + token);
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.setRequestProperty("X-CSRF-Token", csrf);
                try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            if (c.getResponseCode() != 200) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) { byte[] b = new byte[4096]; for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n); }
            return new JSONObject(out.toString("UTF-8"));
        } finally {
            c.disconnect();
        }
    }
}
