package com.saverio.savoffice.hub;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.Icon;
import android.graphics.drawable.RippleDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.ScrollView;
import android.widget.Space;
import android.widget.TextView;
import android.widget.Toast;

import com.saverio.savoffice.Suite;

/** The first screen of SavOffice: the grid of all the apps. A touch opens one; holding it offers to put it on the home screen. */
public class HomeActivity extends Activity {
    private static final int MAX_WIDTH = 1080, TILE = 108, MAX_COLUMNS = 8;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Configuration c = getResources().getConfiguration();
        boolean night = (c.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        boolean italian = c.getLocales().get(0).getLanguage().equals("it");

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(getColor(com.saverio.savoffice.R.color.savoffice_background));
        scroll.setFillViewport(true);
        LinearLayout page = column();
        page.setGravity(Gravity.CENTER_HORIZONTAL);
        scroll.addView(page, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        int side = dp(c.screenWidthDp >= 600 ? 24 : 12);
        int width = Math.min(c.screenWidthDp - 2 * (c.screenWidthDp >= 600 ? 24 : 12), MAX_WIDTH);
        LinearLayout body = column();
        page.setPadding(side, dp(16), side, dp(24));
        page.addView(body, new LinearLayout.LayoutParams(dp(width), ViewGroup.LayoutParams.WRAP_CONTENT));

        body.addView(header());
        body.addView(grid(width, italian));
        TextView hint = text(getString(R.string.hub_hint), 13, R.color.hub_muted, false);
        hint.setPadding(dp(8), dp(16), dp(8), 0);
        if (Build.VERSION.SDK_INT >= 26) body.addView(hint);
        setContentView(scroll);
        bars(scroll, night);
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
        ImageView help = new ImageView(this);
        help.setImageResource(R.drawable.hub_help);
        help.setImageTintList(ColorStateList.valueOf(getColor(R.color.hub_title)));
        help.setScaleType(ImageView.ScaleType.CENTER);
        help.setContentDescription(getString(R.string.hub_help));
        help.setBackground(touch(24, 0));
        help.setOnClickListener((v) -> {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Suite.ORIGIN + "/help/")).addCategory(Intent.CATEGORY_BROWSABLE));
            } catch (ActivityNotFoundException e) {
                Toast.makeText(this, com.saverio.savoffice.R.string.savoffice_no_app, Toast.LENGTH_SHORT).show();
            }
        });
        row.addView(help, new LinearLayout.LayoutParams(dp(48), dp(48)));
        return row;
    }

    /** Rows of tiles of the same width, as many as fit: three on a phone, more on a tablet. */
    private View grid(int width, boolean italian) {
        int columns = Math.max(3, Math.min(MAX_COLUMNS, width / TILE));
        LinearLayout grid = column();
        for (int i = 0; i < Suite.SLUGS.length; i += columns) {
            LinearLayout row = new LinearLayout(this);
            for (int k = i; k < i + columns; k++) {
                View tile = k < Suite.SLUGS.length ? tile(k, italian) : new Space(this); // (a View would take all the height left)
                LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1);
                p.setMargins(dp(4), dp(4), dp(4), dp(4));
                row.addView(tile, p);
            }
            grid.addView(row);
        }
        return grid;
    }

    private View tile(int i, boolean italian) {
        String slug = Suite.SLUGS[i], name = Suite.NAMES[i], what = italian ? Suite.SHORT_IT[i] : Suite.SHORT_EN[i];
        LinearLayout t = column();
        t.setGravity(Gravity.CENTER_HORIZONTAL);
        t.setPadding(dp(4), dp(14), dp(4), dp(12));
        t.setBackground(touch(20, getColor(R.color.hub_surface)));
        t.setContentDescription(name + ", " + what);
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
        t.setOnClickListener((v) -> startActivity(PageActivity.intent(this, slug)));
        if (Build.VERSION.SDK_INT >= 26) t.setOnLongClickListener((v) -> { menu(v, slug, name); return true; });
        return t;
    }

    private void menu(View tile, String slug, String name) {
        ShortcutManager sm = getSystemService(ShortcutManager.class);
        if (Build.VERSION.SDK_INT < 26 || sm == null || !sm.isRequestPinShortcutSupported()) return;
        PopupMenu m = new PopupMenu(this, tile, Gravity.CENTER);
        m.getMenu().add(R.string.hub_pin).setOnMenuItemClickListener((item) -> {
            sm.requestPinShortcut(new ShortcutInfo.Builder(this, "app-" + slug).setShortLabel(name)
                    .setIcon(Icon.createWithResource(this, resource("mipmap", "app_" + slug)))
                    .setIntent(PageActivity.intent(this, slug).setAction(Intent.ACTION_MAIN)).build(), null);
            return true;
        });
        m.show();
    }

    @Override
    protected void onResume() {
        super.onResume();
        Context app = getApplicationContext();
        new Thread(() -> Doors.refresh(app), "savoffice-doors").start();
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
    private void bars(View scroll, boolean night) {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(night ? 0 : light, light);
            scroll.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        } else if (!night) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
        }
    }
}
