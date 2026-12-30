package com.saverio.savoffice.hub;

import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.drawable.Drawable;

import com.saverio.savoffice.SavOfficeActivity;
import com.saverio.savoffice.Suite;

/**
 * An app of the suite inside SavOffice: what its own Android app is (core: SavOfficeActivity), with the other apps next to
 * it in this same app. Each app has its own class (savoffice/…/Apps.java, written by generate.mjs), named after it (Suite.CLASSES), so its
 * own task. All the pages share one WebView store: signing in once is enough, whatever the app.
 */
public abstract class PageActivity extends SavOfficeActivity {
    private static final String CLASSES = "com.saverio.savoffice.app.Apps$";

    private final int index = indexOfClass(getClass().getSimpleName());

    private static int indexOfClass(String name) {
        for (int i = 0; i < Suite.CLASSES.length; i++) if (Suite.CLASSES[i].equals(name)) return i;
        throw new IllegalStateException(name + ": not an app of SavOffice");
    }

    /** Opens the app `slug`, where it was left (or at the address given with setData). */
    static Intent intent(Context ctx, String slug) {
        for (int i = 0; i < Suite.SLUGS.length; i++) {
            if (Suite.SLUGS[i].equals(slug)) return new Intent().setClassName(ctx, CLASSES + Suite.CLASSES[i]).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        }
        throw new IllegalArgumentException(slug);
    }

    @Override protected String slug() { return Suite.SLUGS[index]; }

    @Override protected String appName() { return Suite.NAMES[index]; }

    @Override protected int primary() { return Suite.PRIMARY[index]; }

    @Override
    protected int background() {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        return night ? super.background() : Suite.BACKGROUND[index];
    }

    @Override protected Drawable logo() { return getDrawable(getResources().getIdentifier("grid_" + slug(), "drawable", getPackageName())); }

    @Override protected boolean has(String other) { return Suite.isSlug(other); }

    @Override protected boolean sharesCookies() { return true; }

    /** Android knows the permission of the whole app: the pages of the other apps are refused here. */
    @Override
    protected boolean usesCamera() {
        for (String s : Suite.CAMERA) if (s.equals(slug())) return true;
        return false;
    }

    /** The same for the microphone: only the pages of the apps that record (Suite.MIC: SavChats). */
    @Override
    protected boolean usesMicrophone() {
        for (String s : Suite.MIC) if (s.equals(slug())) return true;
        return false;
    }

    /** The same for the location: only the pages of the apps that ask for it (Suite.LOCATION). */
    @Override
    protected boolean usesLocation() {
        for (String s : Suite.LOCATION) if (s.equals(slug())) return true;
        return false;
    }

    /** Another app opens in its own Android app when it is installed, with the same account; else here, in SavOffice. */
    @Override
    protected void openApp(String other, String url) {
        if (Suite.installed(this, other)) { super.openApp(other, url); return; }
        Intent i = intent(this, other);
        if (url != null) i.setAction(Intent.ACTION_VIEW).setData(android.net.Uri.parse(url));
        startActivity(i);
    }

    @Override
    protected void showApps() {
        startActivity(new Intent(this, HomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
}
