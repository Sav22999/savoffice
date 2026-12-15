// Written by mobile/android/generate.mjs: do not edit by hand.
package com.saverio.savoffice;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;

import java.security.MessageDigest;

/** The apps of SavOffice (desktop/src/catalog.json), their packages and the formats of the suite. */
public final class Suite {
    private Suite() {}

    public static final String HOST = "www.savoffice.eu";
    public static final String ORIGIN = "https://" + HOST;
    public static final String[] SLUGS = {"savauthenticator", "savbooks", "savcalendar", "savcompresser", "savcontacts", "savconverter", "savdiagrams", "savdocuments", "savdrive", "savforms", "savmail", "savnewsletters", "savnotes", "savpdfs", "savphotos", "savpodcasts", "savpresentations", "savreads", "savschedules", "savsplits", "savspreadsheets", "savtasks", "savwhiteboard"};
    public static final String[] NAMES = {"SavAuthenticator", "SavBooks", "SavCalendar", "SavCompresser", "SavContacts", "SavConverter", "SavDiagrams", "SavDocuments", "SavDrive", "SavForms", "SavMail", "SavNewsletters", "SavNotes", "SavPdfs", "SavPhotos", "SavPodcasts", "SavPresentations", "SavReads", "SavSchedules", "SavSplits", "SavSpreadsheets", "SavTasks", "SavWhiteboard"};
    public static final String[] SHORT_IT = {"Codici di verifica", "Libri", "Calendario", "Comprimi i file", "Contatti", "Converti i file", "Diagrammi", "Documenti", "File e cartelle", "Moduli", "Posta", "Newsletter", "Quaderni", "PDF", "Foto e video", "Podcast", "Presentazioni", "Da leggere", "Sondaggi e posti", "Spese condivise", "Fogli di calcolo", "Attività", "Lavagna"};
    public static final String[] SHORT_EN = {"Verification codes", "Books", "Calendar", "Compress files", "Contacts", "Convert files", "Diagrams", "Documents", "Files and folders", "Forms", "Email", "Newsletters", "Notebooks", "PDFs", "Photos and videos", "Podcasts", "Presentations", "Read later", "Polls and slots", "Shared expenses", "Spreadsheets", "Tasks", "Whiteboard"};
    /** The types of the formats of the suite, by extension (Android does not know them). */
    private static final String[][] TYPES = {{"savboo", "application/vnd.savbooks.book+zip"}, {"savdoc", "application/vnd.savdocuments.document+zip"}, {"savcal", "application/vnd.savcalendar.calendar+zip"}, {"savcon", "application/vnd.savcontacts.contacts+json"}, {"savpre", "application/vnd.savpresentations"}, {"savspr", "application/vnd.savspreadsheets.workbook+zip"}, {"savwhi", "application/vnd.savwhiteboard.board+zip"}, {"savdia", "application/vnd.savdiagrams.diagram+zip"}, {"savnot", "application/vnd.savnotes.notebook+zip"}, {"savtas", "application/vnd.savtasks.list+zip"}, {"savfor", "application/vnd.savforms.form+zip"}, {"savnew", "application/vnd.savnewsletters.newsletter+zip"}, {"savpdf", "application/vnd.savpdfs.document+zip"}, {"savrea", "application/vnd.savreads.library+json"}, {"savsch", "application/vnd.savschedules.schedule+zip"}, {"savspl", "application/vnd.savsplits.group+json"}};

    /** The keys of the suite (mobile/android/certificates.txt): SHA-256 of the signing certificates. */
    private static final String[] TRUSTED = {"778dcc21a2b9aa9ef3d27b8ec9eb16fd49c88cf6931dd0bfbee8547131a9d68e",
            "8f05972260112937ee2dff1bf045398967b2885dd372d7896f3bb36b040c88e3",
            "f5e4275bc9ff02a0540de09b26b39927c148b53a09837a7ae211dbda857543ee",
            "dd6459fafe6a8be51d65e8e5d02a7e7470e11b892377415719eb90cee127d81c",
            "9a1b70825ab2abebb7f0b61c6ab002ef529df2bd5856ddd9c784d85f5be3a88e",
            "e0034678f653c586dbe9f784c9d332e2fcc0b981822e0436ad8b3987b3c84872",
            "3cfeb5f2ced26382868fef2fef2faceb5a45269b682f646c5d973d7dacaefbda",
            "39445a5f7984385de2d2d9826b49932913787f4b094c2372238b33943e57cd7f",
            "ddebd38cf46a606e629daf0cbb8b32f9ab7a3c7ac9d713520cb41bca6a46e8e9",
            "b7f1b167cc4d1d10dc330888d35b7d12efd79e7207ce02f470b5ff1e30fcece2",
            "056ef823c37f70804b570a56df26375133a87402e6d73513398681ae1baeb484",
            "5d62ac12c3c63d77db91c5f0cf446fc8e94ed2479151f42c53dc6d6a87537a08",
            "29db51addb312cc9512c5f59d1b23431e3b5116d47734f3e98a293f8cc999436",
            "ec023349a447b00312d4d06af1512ce8197a6d5485d45842e3f829b791b252be",
            "5ccdd66b4be5a311633d08cd6fa0a2289836d3e7aa48608f186667ea9779fba0",
            "bc0518e5f4298e03c2bf6f5238cd55f30de84d14785c4116da9c303dab1e176e",
            "b5e4314c1c7272813270daf275646044a8406b5ec1a285a13866ad2c7bd3ebb7",
            "33783ccdcab52b2816404cad8c8c499d8037fdee329f615bcc3cd900f4d2f854",
            "5dac8f9bd843a392174922e287867737d59ababc00946c6c2fc0171b64530272",
            "be90eb35fb06f862b89cd786836f93da77cb3769b51a4cb4c60faff480257ae7",
            "5d8765acf86d790ee56b80b528c6103128eb8f35190ed2dde477a681389e30ea",
            "f96bfd3809c109eda1f52076802f2da2c4ea819e4db4b4ea3246123f0e3d8506",
            "eca2e0151d82c0804097de620ac2bb41b5f652ae614c334aaee2202e78379dd2"};

    public static String packageOf(String slug) { return "com.saverio." + slug; }

    /**
     * An app of the suite we may share the session with: its package is one of the suite and it is signed with the key of
     * this app, or with one of the keys of the suite (each app has its own upload key, and Google its own signing key).
     */
    static boolean trusted(Context ctx, String pkg) {
        if (!isSuitePackage(pkg)) return false;
        PackageManager pm = ctx.getPackageManager();
        try {
            if (pm.checkSignatures(pkg, ctx.getPackageName()) == PackageManager.SIGNATURE_MATCH) return true;
            Signature[] sigs;
            if (Build.VERSION.SDK_INT >= 28) {
                PackageInfo i = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                if (i.signingInfo == null || i.signingInfo.hasMultipleSigners()) return false;
                sigs = i.signingInfo.getSigningCertificateHistory();
            } else {
                sigs = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES).signatures;
            }
            if (sigs == null || sigs.length == 0) return false;
            // the current certificate (the last of the history after a key rotation)
            byte[] d = MessageDigest.getInstance("SHA-256").digest(sigs[sigs.length - 1].toByteArray());
            StringBuilder hex = new StringBuilder();
            for (byte b : d) hex.append(String.format("%02x", b));
            for (String t : TRUSTED) if (t.equals(hex.toString())) return true;
        } catch (Exception e) { /* not installed */ }
        return false;
    }

    public static boolean isSlug(String s) {
        for (String x : SLUGS) if (x.equals(s)) return true;
        return false;
    }

    public static boolean isSuitePackage(String pkg) {
        return pkg != null && pkg.startsWith("com.saverio.") && isSlug(pkg.substring("com.saverio.".length()));
    }

    /** Installed on this device, and not turned off. */
    public static boolean installed(Context ctx, String slug) {
        try {
            ApplicationInfo i = ctx.getPackageManager().getApplicationInfo(packageOf(slug), 0);
            return i.enabled;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    /** The paths of the cookie of the session (identity/suite.php, suite_paths): every app, and the guide. */
    static String[] cookiePaths() {
        String[] out = new String[SLUGS.length + 1];
        for (int i = 0; i < SLUGS.length; i++) out[i] = "/" + SLUGS[i] + "/";
        out[SLUGS.length] = "/help/";
        return out;
    }

    static String typeOf(String ext) {
        for (String[] t : TYPES) if (t[0].equals(ext)) return t[1];
        return null;
    }
}
