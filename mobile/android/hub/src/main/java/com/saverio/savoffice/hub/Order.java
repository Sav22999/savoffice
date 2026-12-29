package com.saverio.savoffice.hub;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;

import com.saverio.savoffice.Suite;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * The order of the apps in the grid: alphabetical, or the one chosen here, in the grid of the site or in SavOffice for the
 * computer. Signed in it is the one of the account (suite.order of SavSchedules, ../../../../../../../../../../../assets/savoffice/savoffice.js);
 * it is kept on this device too, to draw it at once and for whoever has no account.
 */
final class Order {
    private static final String KEY = "order";

    private final Context ctx;
    private final SharedPreferences prefs;
    private final Runnable changed;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable push = this::push;
    private List<String> ids;
    private String csrf = "";
    private int turn = 0; // what was asked before the last change made here is not listened to

    Order(Context ctx, Runnable changed) {
        this.ctx = ctx.getApplicationContext();
        this.changed = changed;
        this.prefs = this.ctx.getSharedPreferences("hub", Context.MODE_PRIVATE);
        this.ids = clean(Arrays.asList(prefs.getString(KEY, "").split(",")));
    }

    /** All the apps; one that is not in the list (a new one) comes after the others. */
    List<String> apps() {
        List<String> all = new ArrayList<>(ids);
        for (String s : Suite.SLUGS) if (!all.contains(s)) all.add(s);
        return all;
    }

    boolean alphabetical() { return ids.isEmpty(); }

    void set(List<String> list) {
        ids = list.equals(Arrays.asList(Suite.SLUGS)) ? new ArrayList<>() : new ArrayList<>(list);
        turn++;
        keep();
        main.removeCallbacks(push);
        main.postDelayed(push, 700);
    }

    private void keep() { prefs.edit().putString(KEY, TextUtils.join(",", ids)).apply(); }

    /** The order of the account, each time the grid comes back: it may have been changed elsewhere. */
    void pull() {
        final int mine = turn;
        Site.WORK.execute(() -> {
            try {
                JSONObject d = Site.ask(ctx, "suite.order", null, "");
                JSONArray list = d == null ? null : d.optJSONArray("order");
                if (list == null) return;
                List<String> theirs = new ArrayList<>();
                for (int i = 0; i < list.length(); i++) theirs.add(list.optString(i));
                String key = d.optString("csrf", "");
                main.post(() -> {
                    csrf = key;
                    if (turn != mine) return;
                    List<String> now = clean(theirs);
                    if (now.equals(ids)) return;
                    ids = now;
                    keep();
                    changed.run();
                });
            } catch (Exception e) { /* no network: the one kept here */ }
        });
    }

    private void push() {
        if (csrf.isEmpty()) return;
        final String body, key = csrf;
        try { body = new JSONObject().put("order", new JSONArray(ids)).toString(); } catch (Exception e) { return; }
        Site.WORK.execute(() -> { try { Site.ask(ctx, "suite.order.set", body, key); } catch (Exception e) { /* the account keeps the one it had */ } });
    }

    private static List<String> clean(List<String> list) {
        List<String> out = new ArrayList<>();
        for (String s : list) if (Suite.isSlug(s) && !out.contains(s)) out.add(s);
        return out;
    }
}
