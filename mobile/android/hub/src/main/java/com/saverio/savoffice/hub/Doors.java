package com.saverio.savoffice.hub;

import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;

import com.saverio.savoffice.Suite;

/**
 * Who opens the links and the files of an app when it is both in SavOffice and installed on its own: the app on its own.
 * Its door here (the alias open.<slug>) is turned off, so Android lists it once; it opens again when the app is removed.
 * Android does not tell an app when another one is installed, so the doors are looked at each time the grid is seen too.
 */
public class Doors extends BroadcastReceiver {
    private static final String ALIASES = "com.saverio.savoffice.app.open.";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (Intent.ACTION_PACKAGE_FULLY_REMOVED.equals(intent.getAction())) refresh(ctx);
    }

    static void refresh(Context ctx) {
        PackageManager pm = ctx.getPackageManager();
        for (String slug : Suite.SLUGS) {
            ComponentName door = new ComponentName(ctx.getPackageName(), ALIASES + slug);
            int want = Suite.installed(ctx, slug) ? PackageManager.COMPONENT_ENABLED_STATE_DISABLED : PackageManager.COMPONENT_ENABLED_STATE_DEFAULT;
            if (pm.getComponentEnabledSetting(door) != want) pm.setComponentEnabledSetting(door, want, PackageManager.DONT_KILL_APP);
        }
    }
}
