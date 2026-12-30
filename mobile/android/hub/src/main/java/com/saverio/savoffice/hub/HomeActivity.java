package com.saverio.savoffice.hub;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Dialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.Icon;
import android.graphics.drawable.RippleDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.DragEvent;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.ScrollView;
import android.widget.Space;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import com.saverio.savoffice.SessionSync;
import com.saverio.savoffice.Suite;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The first screen of SavOffice: the grid of all the apps. A touch opens one, in its own Android app when it is installed (it has a
 * mark); holding it offers to put it on the home screen. The pencil lets the apps be put in another order (Order). The account is
 * here too: signing in without opening an app first, then who is signed in (Account, SignInActivity).
 */
public class HomeActivity extends Activity {
    private static final int MAX_WIDTH = 1080, TILE = 108, MAX_COLUMNS = 8;
    private static final String ORDERING = "ordering";

    private Order order;
    private Account account;
    private List<String> apps;
    private final Map<String, View> tiles = new HashMap<>();
    private ScrollView scroll;
    private LinearLayout grid;
    private TextView done; // always in sight while the apps are put in order
    private int columns;
    private boolean italian, ordering;
    private String drawn = "", held; // held: the app under the finger
    private float heldX, heldY;
    private Object back; // OnBackInvokedCallback, from Android 13

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Configuration c = getResources().getConfiguration();
        boolean night = (c.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        italian = c.getLocales().get(0).getLanguage().equals("it");
        scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setOnDragListener((v, e) -> dragged(e));
        account = new Account(this, () -> { if (held == null && !drawn.equals(state())) draw(); });
        order = new Order(this, () -> { if (held == null) draw(); });
        LinearLayout all = column();
        all.setBackgroundColor(getColor(com.saverio.savoffice.R.color.savoffice_background));
        all.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        done = text(getString(R.string.hub_done), 16, R.color.hub_on_accent, true);
        done.setGravity(Gravity.CENTER);
        done.setMinHeight(dp(50));
        done.setBackground(touch(25, getColor(R.color.hub_accent)));
        done.setOnClickListener((v) -> order(false));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(Math.min(c.screenWidthDp - 32, 420)), ViewGroup.LayoutParams.WRAP_CONTENT);
        p.gravity = Gravity.CENTER_HORIZONTAL;
        p.setMargins(0, dp(8), 0, dp(12));
        all.addView(done, p);
        draw();
        setContentView(all);
        bars(all, night);
        if (state != null && state.getBoolean(ORDERING)) order(true);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putBoolean(ORDERING, ordering);
    }

    private void draw() {
        drawn = state(); // before: who signs in or out meanwhile is seen as a change
        Configuration c = getResources().getConfiguration();
        apps = order.apps();
        tiles.clear();
        LinearLayout page = column();
        page.setGravity(Gravity.CENTER_HORIZONTAL);
        int side = c.screenWidthDp >= 600 ? 24 : 12;
        int width = Math.min(c.screenWidthDp - 2 * side, MAX_WIDTH);
        columns = Math.max(3, Math.min(MAX_COLUMNS, width / TILE));
        LinearLayout body = column();
        page.setPadding(dp(side), dp(16), dp(side), dp(24));
        page.addView(body, new LinearLayout.LayoutParams(dp(width), ViewGroup.LayoutParams.WRAP_CONTENT));

        body.addView(header());
        if (ordering) body.addView(how());
        else if (!account.signed()) body.addView(join(width));
        grid = column();
        boolean marked = false;
        for (String slug : apps) {
            boolean own = Suite.installed(this, slug);
            marked |= own;
            tiles.put(slug, tile(slug, own));
        }
        place();
        body.addView(grid);
        if (!ordering) {
            if (marked) {
                TextView mark = text(getString(R.string.hub_installed_t), 13, R.color.hub_muted, false);
                mark.setCompoundDrawablesRelativeWithIntrinsicBounds(R.drawable.hub_check, 0, 0, 0);
                mark.setCompoundDrawablePadding(dp(8));
                mark.setPadding(dp(8), dp(16), dp(8), 0);
                body.addView(mark);
            }
            TextView hint = text(getString(R.string.hub_hint), 13, R.color.hub_muted, false);
            hint.setPadding(dp(8), dp(marked ? 8 : 16), dp(8), 0);
            if (Build.VERSION.SDK_INT >= 26) body.addView(hint);
        }
        int at = scroll.getScrollY();
        scroll.removeAllViews();
        scroll.addView(page, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        scroll.post(() -> scroll.scrollTo(0, at));
        done.setVisibility(ordering ? View.VISIBLE : View.GONE);
    }

    /** What the grid shows: when it is not the same any more, it is drawn again. */
    private String state() {
        StringBuilder s = new StringBuilder().append(ordering).append(account.signed()).append(account.name).append(account.picture != null);
        for (String slug : order.apps()) s.append(' ').append(slug).append(Suite.installed(this, slug));
        return s.toString();
    }

    private View header() {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(8), dp(8), 0, dp(20));
        LinearLayout words = column();
        // the logo file, never the name typed again (https://www.savoffice.eu/logos/), with its free space: a quarter of the icon
        ImageView title = new ImageView(this);
        title.setImageResource(R.drawable.hub_logo);
        title.setContentDescription("SavOffice");
        if (Build.VERSION.SDK_INT >= 28) title.setAccessibilityHeading(true);
        words.addView(title, new LinearLayout.LayoutParams(dp(151), dp(36)));
        TextView lead = text(getString(R.string.hub_lead, Suite.SLUGS.length), 14, R.color.hub_muted, false);
        lead.setPadding(0, dp(9), 0, 0);
        words.addView(lead);
        row.addView(words, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        if (ordering) return row;
        row.addView(sign(R.drawable.hub_pencil, R.string.hub_order, () -> order(true)), new LinearLayout.LayoutParams(dp(48), dp(48)));
        row.addView(sign(R.drawable.hub_help, R.string.hub_help, () -> {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Suite.ORIGIN + "/help/")).addCategory(Intent.CATEGORY_BROWSABLE));
            } catch (ActivityNotFoundException e) {
                Toast.makeText(this, com.saverio.savoffice.R.string.savoffice_no_app, Toast.LENGTH_SHORT).show();
            }
        }), new LinearLayout.LayoutParams(dp(48), dp(48)));
        if (account.signed()) {
            FrameLayout me = new FrameLayout(this);
            me.addView(face(34), new FrameLayout.LayoutParams(dp(34), dp(34), Gravity.CENTER));
            me.setBackground(touch(24, 0));
            me.setContentDescription(getString(R.string.hub_account) + (account.name.isEmpty() ? "" : ", " + account.name));
            me.setOnClickListener((v) -> me());
            row.addView(me, new LinearLayout.LayoutParams(dp(48), dp(48)));
        }
        return row;
    }

    // ------------------------------------------------------------------ the account

    /** While nobody is signed in: SavAccount first, then email and password. */
    private View join(int width) {
        LinearLayout card = column();
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.setBackground(touch(20, getColor(R.color.hub_surface)));
        TextView title = text(getString(R.string.hub_join), 17, R.color.hub_title, true);
        if (Build.VERSION.SDK_INT >= 28) title.setAccessibilityHeading(true);
        card.addView(title);
        TextView t = text(getString(R.string.hub_join_t), 14, R.color.hub_muted, false);
        t.setPadding(0, dp(3), 0, dp(14));
        card.addView(t);
        LinearLayout sav = new LinearLayout(this);
        sav.setGravity(Gravity.CENTER);
        sav.setMinimumHeight(dp(50));
        sav.setPadding(dp(12), dp(8), dp(12), dp(8));
        sav.setBackground(touch(14, getColor(R.color.hub_savaccount)));
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.hub_savaccount);
        sav.addView(logo, new LinearLayout.LayoutParams(dp(22), dp(22)));
        TextView with = text(getString(R.string.hub_with_savaccount), 16, R.color.hub_on_savaccount, true);
        with.setPadding(dp(10), 0, 0, 0);
        sav.addView(with);
        sav.setContentDescription(getString(R.string.hub_with_savaccount));
        sav.setOnClickListener((v) -> startActivity(SignInActivity.intent(this, SignInActivity.SAVACCOUNT)));
        card.addView(sav, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        // side by side, or one under the other when the words are larger
        boolean wide = getResources().getConfiguration().fontScale * 330 <= Math.min(width, 560);
        LinearLayout two = new LinearLayout(this);
        two.setOrientation(wide ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        int[] words = {R.string.hub_with_email, R.string.hub_new}, how = {SignInActivity.EMAIL, SignInActivity.NEW};
        for (int i = 0; i < 2; i++) {
            int mine = how[i];
            TextView b = text(getString(words[i]), 14, R.color.hub_accent, true);
            b.setGravity(Gravity.CENTER);
            b.setMinHeight(dp(48));
            b.setPadding(dp(8), dp(6), dp(8), dp(6));
            b.setBackground(touch(14, getColor(R.color.hub_accent) & 0xFFFFFF | 0x1F000000));
            b.setOnClickListener((v) -> startActivity(SignInActivity.intent(this, mine)));
            LinearLayout.LayoutParams p = wide ? new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1) : new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            p.topMargin = dp(8);
            if (wide && i == 1) p.setMarginStart(dp(8));
            two.addView(b, p);
        }
        card.addView(two);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(Math.min(width, 560) - 8), ViewGroup.LayoutParams.WRAP_CONTENT);
        p.gravity = Gravity.CENTER_HORIZONTAL;
        p.bottomMargin = dp(16);
        card.setLayoutParams(p);
        return card;
    }

    /** The picture of the account, or its initials. */
    private View face(int size) {
        FrameLayout f = new FrameLayout(this);
        GradientDrawable round = new GradientDrawable();
        round.setShape(GradientDrawable.OVAL);
        round.setColor(getColor(R.color.hub_accent) & 0xFFFFFF | 0x29000000);
        f.setBackground(round);
        f.setClipToOutline(true);
        if (account.picture != null) {
            ImageView p = new ImageView(this);
            p.setImageBitmap(account.picture);
            p.setScaleType(ImageView.ScaleType.CENTER_CROP);
            f.addView(p);
        } else if (!account.initials().isEmpty()) {
            TextView t = text(account.initials(), 0, R.color.hub_accent, true);
            t.setTextSize(TypedValue.COMPLEX_UNIT_DIP, size * 0.4f);
            f.addView(t, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        } else {
            ImageView p = new ImageView(this);
            p.setImageResource(R.drawable.hub_person);
            f.addView(p, new FrameLayout.LayoutParams(dp(size * 0.55f), dp(size * 0.55f), Gravity.CENTER));
        }
        return f;
    }

    /** Who is signed in, from the picture at the top: a sheet from the bottom, a card in the middle of a tablet. */
    private void me() {
        boolean tablet = getResources().getConfiguration().smallestScreenWidthDp >= 600;
        Dialog d = new Dialog(this);
        LinearLayout box = column();
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(16), dp(24), dp(16), dp(16));
        GradientDrawable ground = new GradientDrawable();
        ground.setColor(getColor(com.saverio.savoffice.R.color.savoffice_background));
        float r = dp(28), low = tablet ? r : 0;
        ground.setCornerRadii(new float[]{r, r, r, r, low, low, low, low});
        box.setBackground(ground);
        box.addView(face(72), new LinearLayout.LayoutParams(dp(72), dp(72)));
        if (!account.name.isEmpty()) {
            TextView name = text(account.name, 20, R.color.hub_title, true);
            name.setGravity(Gravity.CENTER);
            name.setPadding(0, dp(12), 0, 0);
            box.addView(name);
            TextView email = text(account.email, 14, R.color.hub_muted, false);
            email.setGravity(Gravity.CENTER);
            email.setPadding(0, dp(2), 0, 0);
            box.addView(email);
        }
        TextView same = text(getString(R.string.hub_account_t), 13, R.color.hub_muted, false);
        same.setGravity(Gravity.CENTER);
        same.setPadding(0, dp(6), 0, dp(16));
        box.addView(same);
        row(box, R.string.hub_account_settings, R.color.hub_title, d, () -> startActivity(PageActivity.intent(this, "savdrive").setAction(Intent.ACTION_VIEW).setData(Uri.parse(Suite.ORIGIN + "/savdrive/#/settings/account"))));
        if (account.linked) row(box, R.string.hub_savaccount, R.color.hub_title, d, () -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.savaccount.eu/account")).addCategory(Intent.CATEGORY_BROWSABLE)));
        row(box, R.string.hub_sign_out, R.color.hub_danger, d, () -> new AlertDialog.Builder(this).setTitle(R.string.hub_sign_out_q).setMessage(R.string.hub_sign_out_t)
                .setNegativeButton(android.R.string.cancel, null).setPositiveButton(R.string.hub_sign_out, (x, w) -> account.signOut()).show());
        ScrollView all = new ScrollView(this);
        all.addView(box);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        d.setContentView(all);
        d.setCanceledOnTouchOutside(true);
        Window w = d.getWindow();
        w.setBackgroundDrawable(new ColorDrawable(0));
        w.setGravity(tablet ? Gravity.CENTER : Gravity.BOTTOM);
        w.setLayout(tablet ? dp(420) : ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        if (!tablet) {
            w.setWindowAnimations(android.R.style.Animation_InputMethod);
            if (Build.VERSION.SDK_INT >= 30) { // under the bar of the gestures too
                w.setDecorFitsSystemWindows(false);
                box.setOnApplyWindowInsetsListener((v, insets) -> {
                    v.setPadding(dp(16), dp(24), dp(16), dp(16) + insets.getInsets(WindowInsets.Type.systemBars()).bottom);
                    return insets;
                });
            }
        }
        d.show();
    }

    private void row(LinearLayout box, int label, int colour, Dialog d, Runnable run) {
        TextView b = text(getString(label), 16, colour, true);
        b.setGravity(Gravity.CENTER);
        b.setMinHeight(dp(52));
        b.setBackground(touch(16, getColor(R.color.hub_surface)));
        b.setOnClickListener((v) -> {
            d.dismiss();
            try { run.run(); } catch (ActivityNotFoundException e) { Toast.makeText(this, com.saverio.savoffice.R.string.savoffice_no_app, Toast.LENGTH_SHORT).show(); }
        });
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.bottomMargin = dp(8);
        box.addView(b, p);
    }

    /** Rows of tiles of the same width, as many as fit: three on a phone, more on a tablet. */
    private void place() {
        for (View tile : tiles.values()) if (tile.getParent() != null) ((ViewGroup) tile.getParent()).removeView(tile);
        grid.removeAllViews();
        for (int i = 0; i < apps.size(); i += columns) {
            LinearLayout row = new LinearLayout(this);
            for (int k = i; k < i + columns; k++) {
                View tile = k < apps.size() ? tiles.get(apps.get(k)) : new Space(this); // (a View would take all the height left)
                LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1);
                p.setMargins(dp(4), dp(4), dp(4), dp(4));
                row.addView(tile, p);
            }
            grid.addView(row);
        }
    }

    private View tile(String slug, boolean own) {
        int i = Arrays.asList(Suite.SLUGS).indexOf(slug);
        String name = Suite.NAMES[i], what = italian ? Suite.SHORT_IT[i] : Suite.SHORT_EN[i];
        LinearLayout t = column();
        t.setGravity(Gravity.CENTER_HORIZONTAL);
        t.setPadding(dp(4), dp(14), dp(4), dp(12));
        t.setBackground(touch(20, getColor(R.color.hub_surface)));
        ImageView icon = new ImageView(this);
        icon.setImageResource(resource("drawable", "grid_" + slug));
        t.addView(icon, new LinearLayout.LayoutParams(dp(56), dp(56)));
        TextView label = text(name, 13, R.color.hub_title, true);
        label.setGravity(Gravity.CENTER);
        label.setMaxLines(1);
        label.setPadding(0, dp(8), 0, dp(1));
        // the longest names (SavPresentations) a little smaller on the narrowest phones, never cut
        if (Build.VERSION.SDK_INT >= 26) label.setAutoSizeTextTypeUniformWithConfiguration(9, 13, 1, TypedValue.COMPLEX_UNIT_SP);
        else label.setEllipsize(TextUtils.TruncateAt.END);
        t.addView(label, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, sp(13 * 1.4f) + dp(9)));
        TextView sub = text(what, 11, R.color.hub_muted, false);
        sub.setGravity(Gravity.CENTER);
        sub.setMaxLines(2);
        sub.setEllipsize(TextUtils.TruncateAt.END);
        t.addView(sub, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        FrameLayout all = new FrameLayout(this);
        all.addView(t, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        all.setContentDescription(name + ", " + what + (own && !ordering ? ", " + getString(R.string.hub_installed) : ""));
        if (ordering || own) {
            ImageView mark = new ImageView(this);
            mark.setImageResource(ordering ? R.drawable.hub_grip : R.drawable.hub_check);
            FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(dp(16), dp(16), Gravity.TOP | Gravity.END);
            p.setMargins(0, dp(8), dp(8), 0);
            p.setMarginEnd(dp(8));
            all.addView(mark, p);
        }
        t.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        if (ordering) {
            all.setOnLongClickListener((v) -> { lift(v, slug); return true; });
            all.setAccessibilityDelegate(steps(slug));
        } else {
            t.setOnClickListener((v) -> open(slug));
            all.setOnClickListener((v) -> open(slug));
            if (Build.VERSION.SDK_INT >= 26) t.setOnLongClickListener((v) -> { menu(v, slug, name); return true; });
        }
        return all;
    }

    // ------------------------------------------------------------------ another order

    private void order(boolean on) {
        if (ordering == on) return;
        ordering = on;
        if (Build.VERSION.SDK_INT >= 33) { // "back" ends it
            if (back == null) back = (OnBackInvokedCallback) () -> order(false);
            if (on) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, (OnBackInvokedCallback) back);
            else getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) back);
        }
        if (on) scroll.scrollTo(0, 0);
        draw();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (ordering) order(false); else super.onBackPressed();
    }

    private View how() {
        LinearLayout box = column();
        TextView t = text(getString(R.string.hub_order_t), 13, R.color.hub_muted, false);
        t.setPadding(dp(8), 0, dp(8), dp(4));
        box.addView(t);
        TextView az = word(R.string.hub_az, () -> { order.set(Arrays.asList(Suite.SLUGS)); draw(); });
        az.setEnabled(!order.alphabetical());
        az.setAlpha(order.alphabetical() ? 0.4f : 1);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.setMargins(0, 0, 0, dp(12));
        box.addView(az, p);
        return box;
    }

    private void lift(View tile, String slug) {
        held = slug;
        if (tile.startDragAndDrop(ClipData.newPlainText("", ""), new View.DragShadowBuilder(tile), slug, 0)) tile.setAlpha(0.35f); else held = null;
    }

    private boolean dragged(DragEvent e) {
        if (held == null || !held.equals(e.getLocalState())) return false;
        switch (e.getAction()) {
            case DragEvent.ACTION_DRAG_LOCATION:
                heldX = e.getX();
                heldY = e.getY();
                over();
                scroll.removeCallbacks(along);
                scroll.post(along);
                break;
            case DragEvent.ACTION_DRAG_EXITED:
                scroll.removeCallbacks(along);
                break;
            case DragEvent.ACTION_DRAG_ENDED:
                scroll.removeCallbacks(along);
                View tile = tiles.get(held);
                if (tile != null) tile.setAlpha(1);
                held = null;
                if (!apps.equals(order.apps())) { order.set(apps); draw(); }
                break;
            default:
        }
        return true;
    }

    /** Near the top or the bottom of the screen the grid goes on by itself. */
    private final Runnable along = new Runnable() {
        @Override
        public void run() {
            int edge = dp(96), step = heldY < edge ? -dp(6) : heldY > scroll.getHeight() - edge ? dp(6) : 0;
            if (held == null || step == 0 || !scroll.canScrollVertically(step)) return;
            scroll.scrollBy(0, step);
            over();
            scroll.postOnAnimation(this);
        }
    };

    /** The tiles make room where the one under the finger is. */
    private void over() {
        Rect r = new Rect();
        for (int i = 0; i < apps.size(); i++) {
            View tile = tiles.get(apps.get(i));
            tile.getDrawingRect(r);
            scroll.offsetDescendantRectToMyCoords(tile, r);
            if (!r.contains((int) heldX, (int) heldY + scroll.getScrollY())) continue;
            if (!apps.get(i).equals(held)) move(held, i);
            return;
        }
    }

    private void move(String slug, int to) {
        Map<View, int[]> were = new HashMap<>();
        for (View v : tiles.values()) { int[] at = new int[2]; v.getLocationInWindow(at); were.put(v, at); }
        apps.remove(slug);
        apps.add(to, slug);
        place();
        grid.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
            @Override
            public boolean onPreDraw() {
                grid.getViewTreeObserver().removeOnPreDrawListener(this);
                for (Map.Entry<View, int[]> w : were.entrySet()) {
                    View v = w.getKey();
                    v.animate().cancel();
                    v.setTranslationX(0);
                    v.setTranslationY(0);
                    int[] at = new int[2];
                    v.getLocationInWindow(at);
                    if (at[0] == w.getValue()[0] && at[1] == w.getValue()[1]) continue;
                    v.setTranslationX(w.getValue()[0] - at[0]);
                    v.setTranslationY(w.getValue()[1] - at[1]);
                    v.animate().translationX(0).translationY(0).setDuration(180);
                }
                return true;
            }
        });
    }

    /** One place before or after, for who cannot drag. */
    private View.AccessibilityDelegate steps(String slug) {
        return new View.AccessibilityDelegate() {
            @Override
            public void onInitializeAccessibilityNodeInfo(View v, AccessibilityNodeInfo info) {
                super.onInitializeAccessibilityNodeInfo(v, info);
                info.addAction(new AccessibilityNodeInfo.AccessibilityAction(R.id.hub_before, getString(R.string.hub_before)));
                info.addAction(new AccessibilityNodeInfo.AccessibilityAction(R.id.hub_after, getString(R.string.hub_after)));
            }

            @Override
            public boolean performAccessibilityAction(View v, int action, Bundle args) {
                if (action != R.id.hub_before && action != R.id.hub_after) return super.performAccessibilityAction(v, action, args);
                int to = apps.indexOf(slug) + (action == R.id.hub_before ? -1 : 1);
                if (to < 0 || to >= apps.size()) return false;
                move(slug, to);
                order.set(apps);
                return true;
            }
        };
    }

    // ------------------------------------------------------------------ opening

    /** The app installed on its own, where it was left; without it, its page in SavOffice. */
    private void open(String slug) {
        Intent own = Suite.installed(this, slug) ? getPackageManager().getLaunchIntentForPackage(Suite.packageOf(slug)) : null;
        try {
            startActivity(own == null ? PageActivity.intent(this, slug) : own);
        } catch (ActivityNotFoundException e) {
            startActivity(PageActivity.intent(this, slug));
        }
    }

    private void menu(View tile, String slug, String name) {
        ShortcutManager sm = getSystemService(ShortcutManager.class);
        PopupMenu m = new PopupMenu(this, tile, Gravity.CENTER);
        m.getMenu().add(R.string.hub_order).setOnMenuItemClickListener((item) -> { order(true); return true; });
        if (Build.VERSION.SDK_INT >= 26 && sm != null && sm.isRequestPinShortcutSupported()) m.getMenu().add(R.string.hub_pin).setOnMenuItemClickListener((item) -> {
            sm.requestPinShortcut(new ShortcutInfo.Builder(this, "app-" + slug).setShortLabel(name)
                    .setIcon(Icon.createWithResource(this, resource("mipmap", "app_" + slug)))
                    .setIntent(PageActivity.intent(this, slug).setAction(Intent.ACTION_MAIN)).build(), null);
            return true;
        });
        m.show();
    }

    /** Another app signs in or out while the grid is on the screen. */
    private final Runnable told = () -> runOnUiThread(() -> {
        if (isDestroyed()) return;
        if (held == null && !drawn.equals(state())) draw();
        account.pull();
    });

    @Override
    protected void onPause() {
        super.onPause();
        if (SessionSync.told == told) SessionSync.told = null;
    }

    @Override
    protected void onResume() {
        super.onResume();
        SessionSync.told = told; // before looking, or what is told in between is lost
        if (held == null && !drawn.equals(state())) draw(); // an app installed or removed meanwhile
        account.pull();
        order.pull();
        Context app = getApplicationContext();
        new Thread(() -> Doors.refresh(app), "savoffice-doors").start();
        new Thread(() -> SessionSync.ask(app), "savoffice-session").start();
    }

    // ------------------------------------------------------------------ pieces

    private LinearLayout column() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private TextView text(String s, float size, int colour, boolean strong) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, size);
        t.setTextColor(getColor(colour));
        if (strong) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return t;
    }

    /** A button that is only a drawing. */
    private ImageView sign(int drawing, int label, Runnable run) {
        ImageView b = new ImageView(this);
        b.setImageResource(drawing);
        b.setImageTintList(ColorStateList.valueOf(getColor(R.color.hub_title)));
        b.setScaleType(ImageView.ScaleType.CENTER);
        b.setContentDescription(getString(label));
        b.setBackground(touch(24, 0));
        b.setOnClickListener((v) -> run.run());
        return b;
    }

    /** A button that is only words. */
    private TextView word(int label, Runnable run) {
        TextView b = text(getString(label), 15, R.color.hub_accent, true);
        b.setGravity(Gravity.CENTER);
        b.setMinHeight(dp(48));
        b.setPadding(dp(12), 0, dp(12), 0);
        b.setBackground(touch(24, 0));
        b.setOnClickListener((v) -> run.run());
        return b;
    }

    /** A rounded background that answers the touch. */
    private RippleDrawable touch(int radius, int colour) {
        GradientDrawable shape = new GradientDrawable(), mask = new GradientDrawable();
        shape.setColor(colour);
        shape.setCornerRadius(dp(radius));
        mask.setColor(0xFFFFFFFF);
        mask.setCornerRadius(dp(radius));
        return new RippleDrawable(ColorStateList.valueOf(getColor(R.color.hub_touch)), shape, mask);
    }

    /** The pictures of the apps are in savoffice/, written by generate.mjs. */
    private int resource(String type, String name) {
        return getResources().getIdentifier(name, type, getPackageName());
    }

    private int dp(float x) { return Math.round(x * getResources().getDisplayMetrics().density); }

    private int sp(float x) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, x, getResources().getDisplayMetrics())); }

    /** Edge to edge, as the pages of the apps. */
    @SuppressWarnings("deprecation")
    private void bars(View all, boolean night) {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(night ? 0 : light, light);
            all.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        } else if (!night) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
        }
    }
}
