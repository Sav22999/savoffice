package com.saverio.savoffice.hub;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import com.saverio.savoffice.Suite;

import java.util.List;

/**
 * Where the links and the files of the apps enter SavOffice ("Open with", "Share", an address of the site): never seen,
 * it goes on to the page of the app. Each app has a name of its own for it (the aliases open.<slug> in the manifest of
 * savoffice/), with the files that app opens. They are not names of the page itself because Doors turns them off, and
 * turning off the name a task was started with closes the task.
 */
public class EntryActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent in = getIntent();
        String slug = slugOf(in);
        try {
            if (slug == null) startActivity(new Intent(this, HomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            else if (isLink(in) && Suite.installed(this, slug)) {
                // the app was installed on its own meanwhile: a link is for it (a file was given to SavOffice by the person)
                startActivity(new Intent(Intent.ACTION_VIEW, in.getData()).setPackage(Suite.packageOf(slug)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else startActivity(forPage(in, slug));
        } catch (ActivityNotFoundException | SecurityException e) {
            if (slug != null) startActivity(PageActivity.intent(this, slug));
        }
        finish();
        Doors.refresh(this);
    }

    /** The same thing to open, for the page of the app: only what it reads, and the permission to read the files. */
    private Intent forPage(Intent in, String slug) {
        Intent out = PageActivity.intent(this, slug).setAction(in.getAction()).setDataAndType(in.getData(), in.getType());
        out.setClipData(in.getClipData());
        if (in.hasExtra(Intent.EXTRA_STREAM)) out.putExtras(stream(in));
        if (!isLink(in)) out.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        return out;
    }

    @SuppressWarnings("deprecation")
    private static Bundle stream(Intent in) {
        Bundle b = new Bundle();
        if (Intent.ACTION_SEND_MULTIPLE.equals(in.getAction())) b.putParcelableArrayList(Intent.EXTRA_STREAM, in.getParcelableArrayListExtra(Intent.EXTRA_STREAM));
        else b.putParcelable(Intent.EXTRA_STREAM, in.getParcelableExtra(Intent.EXTRA_STREAM));
        return b;
    }

    private static boolean isLink(Intent in) {
        Uri u = in.getData();
        return u != null && "https".equals(u.getScheme());
    }

    /** The app: from the address of a link, or from the name this activity was started with. */
    private static String slugOf(Intent in) {
        if (isLink(in)) {
            List<String> path = in.getData().getPathSegments();
            return !path.isEmpty() && Suite.isSlug(path.get(0)) ? path.get(0) : null;
        }
        String name = in.getComponent() == null ? "" : in.getComponent().getClassName();
        String slug = name.substring(name.lastIndexOf('.') + 1);
        return Suite.isSlug(slug) ? slug : null;
    }
}
