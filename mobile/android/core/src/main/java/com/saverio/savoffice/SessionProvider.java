package com.saverio.savoffice;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;

/**
 * How the SavOffice apps on one device share the sign-in (SessionSync): content://<package>.savoffice, call() only.
 *   get        → {token, at}: the state of the session this app knows
 *   set {token, at}  a newer state, seen by another app
 * Only another app of the suite signed with one of the keys of the suite (Suite.trusted) gets an answer: the token is
 * the session.
 */
public class SessionProvider extends ContentProvider {

    @Override
    public boolean onCreate() { return true; }

    private boolean trusted() {
        Context ctx = getContext();
        return ctx != null && Suite.trusted(ctx, getCallingPackage());
    }

    @Override
    public Bundle call(String method, String arg, Bundle extras) {
        if (!trusted()) throw new SecurityException("Not an app of SavOffice signed with one of its keys");
        SessionSync s = new SessionSync(getContext(), getContext().getString(R.string.savoffice_slug));
        if ("get".equals(method)) {
            Bundle b = new Bundle();
            b.putString("token", s.token());
            b.putLong("at", s.at());
            return b;
        }
        if ("set".equals(method) && extras != null) {
            s.offer(extras.getString("token", ""), extras.getLong("at", 0));
            return Bundle.EMPTY;
        }
        return null;
    }

    @Override public Cursor query(Uri uri, String[] p, String s, String[] a, String o) { return null; }
    @Override public String getType(Uri uri) { return null; }
    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }
}
