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
    public static final String[] SLUGS = {"savauthenticator", "savbooks", "savcalendar", "savchats", "savclasses", "savcompresser", "savcontacts", "savconverter", "savdiagrams", "savdiary", "savdocuments", "savdrive", "savforms", "savinvites", "savmail", "savnewsletters", "savnotes", "savpdfs", "savphotos", "savpodcasts", "savpresentations", "savreads", "savschedules", "savscores", "savsplits", "savspreadsheets", "savtasks", "savtrackers", "savwhiteboard"};
    /** SavOffice, the app with all the others in it (mobile/android/hub): com.saverio.savoffice. */
    public static final String HUB = "savoffice";
    /** The apps that may be installed, each with its session: com.saverio.<one of these>. */
    static final String[] PACKAGES = {"savauthenticator", "savbooks", "savcalendar", "savchats", "savclasses", "savcompresser", "savcontacts", "savconverter", "savdiagrams", "savdiary", "savdocuments", "savdrive", "savforms", "savinvites", "savmail", "savnewsletters", "savnotes", "savpdfs", "savphotos", "savpodcasts", "savpresentations", "savreads", "savschedules", "savscores", "savsplits", "savspreadsheets", "savtasks", "savtrackers", "savwhiteboard", "savoffice"};
    public static final String[] NAMES = {"SavAuthenticator", "SavBooks", "SavCalendar", "SavChats", "SavClasses", "SavCompresser", "SavContacts", "SavConverter", "SavDiagrams", "SavDiary", "SavDocuments", "SavDrive", "SavForms", "SavInvites", "SavMail", "SavNewsletters", "SavNotebooks", "SavPdfs", "SavPhotos", "SavPodcasts", "SavPresentations", "SavReads", "SavSchedules", "SavScores", "SavSplits", "SavSpreadsheets", "SavTasks", "SavTrackers", "SavWhiteboard"};
    /** The class of each page in SavOffice (hub/: PageActivity): Apps.<this>, the name an app had before a rename. */
    public static final String[] CLASSES = {"SavAuthenticator", "SavBooks", "SavCalendar", "SavChats", "SavClasses", "SavCompresser", "SavContacts", "SavConverter", "SavDiagrams", "SavDiary", "SavDocuments", "SavDrive", "SavForms", "SavInvites", "SavMail", "SavNewsletters", "SavNotes", "SavPdfs", "SavPhotos", "SavPodcasts", "SavPresentations", "SavReads", "SavSchedules", "SavScores", "SavSplits", "SavSpreadsheets", "SavTasks", "SavTrackers", "SavWhiteboard"};
    public static final String[] SHORT_IT = {"Codici di verifica", "Libri", "Calendario", "Messaggi", "Classi", "Comprimi i file", "Contatti", "Converti i file", "Diagrammi", "Diario", "Documenti", "File e cartelle", "Moduli", "Inviti", "Posta", "Newsletter", "Quaderni", "PDF", "Foto e video", "Podcast", "Presentazioni", "Da leggere", "Sondaggi e posti", "Spartiti", "Spese condivise", "Fogli di calcolo", "Attività", "Viaggi, ricette e altro", "Lavagna"};
    public static final String[] SHORT_EN = {"Verification codes", "Books", "Calendar", "Messages", "Classes", "Compress files", "Contacts", "Convert files", "Diagrams", "Diary", "Documents", "Files and folders", "Forms", "Invitations", "Email", "Newsletters", "Notebooks", "PDFs", "Photos and videos", "Podcasts", "Presentations", "Read later", "Polls and slots", "Scores", "Shared expenses", "Spreadsheets", "Tasks", "Trips, recipes and more", "Whiteboard"};
    public static final int[] PRIMARY = {0xFF0E6F86, 0xFF2D5084, 0xFFC93A2F, 0xFF24345A, 0xFF2F7A4C, 0xFF5B34C9, 0xFF9C3D0A, 0xFF0B7D47, 0xFF3A3E45, 0xFF8A3F74, 0xFF4743D0, 0xFF0A6FB0, 0xFF86329E, 0xFFB4566A, 0xFF27449C, 0xFFC2307A, 0xFF8C6A3C, 0xFFC12D00, 0xFF946C00, 0xFF3B4B63, 0xFFC51446, 0xFF0D42B4, 0xFFC25000, 0xFF7A1F3D, 0xFF377D00, 0xFF007E74, 0xFF6F4321, 0xFFA828A0, 0xFF7A7E82};
    public static final int[] BACKGROUND = {0xFFF4F8F9, 0xFFF5F5F7, 0xFFFBF4F2, 0xFFF3F5F9, 0xFFEFF8F3, 0xFFF6F5FB, 0xFFFAF5F1, 0xFFF4F8F5, 0xFFF5F5F6, 0xFFFAF6F8, 0xFFEFF4FD, 0xFFF2F6FA, 0xFFF8F3FA, 0xFFFBF1EE, 0xFFF5F7FF, 0xFFF9F4F7, 0xFFF9F6EE, 0xFFF8F5F6, 0xFFF9F8F1, 0xFFF4F6FA, 0xFFFCF4F4, 0xFFF3F5FD, 0xFFF9F4F0, 0xFFF5F5F6, 0xFFF3F8F2, 0xFFF0F7F5, 0xFFFAF5F3, 0xFFFAF4FA, 0xFFF7F7F7};
    /** The apps whose page uses the camera (generate.mjs: CAMERA). */
    public static final String[] CAMERA = {"savauthenticator", "savchats"};
    /** The apps whose page uses the microphone (generate.mjs: MIC). */
    public static final String[] MIC = {"savchats"};
    /** The apps whose page asks for the location (generate.mjs: LOCATION). */
    public static final String[] LOCATION = {"savdiary", "savchats", "savtrackers"};
    /** The types of the formats of the suite, by extension (Android does not know them). */
    private static final String[][] TYPES = {{"savboo", "application/vnd.savbooks.book+zip"}, {"savdoc", "application/vnd.savdocuments.document+zip"}, {"savcal", "application/vnd.savcalendar.calendar+zip"}, {"savcha", "application/vnd.savchats.archive+json"}, {"savcla", "application/vnd.savclasses.class+zip"}, {"savcon", "application/vnd.savcontacts.contacts+json"}, {"savpre", "application/vnd.savpresentations"}, {"savspr", "application/vnd.savspreadsheets.workbook+zip"}, {"savwhi", "application/vnd.savwhiteboard.board+zip"}, {"savdia", "application/vnd.savdiagrams.diagram+zip"}, {"savnot", "application/vnd.savnotes.notebook+zip"}, {"savtas", "application/vnd.savtasks.list+zip"}, {"savfor", "application/vnd.savforms.form+zip"}, {"savinv", "application/vnd.savinvites.invite+json"}, {"savnew", "application/vnd.savnewsletters.newsletter+zip"}, {"savpdf", "application/vnd.savpdfs.document+zip"}, {"savrea", "application/vnd.savreads.library+json"}, {"savsch", "application/vnd.savschedules.schedule+zip"}, {"savsco", "application/vnd.savscores.score+zip"}, {"savspl", "application/vnd.savsplits.group+json"}, {"savtra", "application/vnd.savtrackers.tracker+json"}};

    /** The keys of the suite (mobile/android/certificates.txt): SHA-256 of the signing certificates. */
    private static final String[] TRUSTED = {"778dcc21a2b9aa9ef3d27b8ec9eb16fd49c88cf6931dd0bfbee8547131a9d68e",
            "8f05972260112937ee2dff1bf045398967b2885dd372d7896f3bb36b040c88e3",
            "f5e4275bc9ff02a0540de09b26b39927c148b53a09837a7ae211dbda857543ee",
            "1ead0a7fabd4bd3ae2f9fd23ef11b35a6ab6b97f4dcc7f3b18c3d1098b2784b6",
            "106a101eab0fe74de0e6288d6b02f8981283ac75c9e71c243f48eaa5c7f2b75e",
            "dd6459fafe6a8be51d65e8e5d02a7e7470e11b892377415719eb90cee127d81c",
            "9a1b70825ab2abebb7f0b61c6ab002ef529df2bd5856ddd9c784d85f5be3a88e",
            "e0034678f653c586dbe9f784c9d332e2fcc0b981822e0436ad8b3987b3c84872",
            "3cfeb5f2ced26382868fef2fef2faceb5a45269b682f646c5d973d7dacaefbda",
            "c8e9732c488fd4bdfbb29d5064e07852fa8f3af05a14e5674fa5cd6d95e1b618",
            "39445a5f7984385de2d2d9826b49932913787f4b094c2372238b33943e57cd7f",
            "ddebd38cf46a606e629daf0cbb8b32f9ab7a3c7ac9d713520cb41bca6a46e8e9",
            "b7f1b167cc4d1d10dc330888d35b7d12efd79e7207ce02f470b5ff1e30fcece2",
            "97fc3d56b05c30b1c0e5a92e8ae41469e26e62fe7633736e1130d6639b1eef45",
            "056ef823c37f70804b570a56df26375133a87402e6d73513398681ae1baeb484",
            "5d62ac12c3c63d77db91c5f0cf446fc8e94ed2479151f42c53dc6d6a87537a08",
            "29db51addb312cc9512c5f59d1b23431e3b5116d47734f3e98a293f8cc999436",
            "92644df3d25f8e7269480205fa8d9f30e21612e6e65638d74c0e8a5f31353f46",
            "ec023349a447b00312d4d06af1512ce8197a6d5485d45842e3f829b791b252be",
            "5ccdd66b4be5a311633d08cd6fa0a2289836d3e7aa48608f186667ea9779fba0",
            "bc0518e5f4298e03c2bf6f5238cd55f30de84d14785c4116da9c303dab1e176e",
            "b5e4314c1c7272813270daf275646044a8406b5ec1a285a13866ad2c7bd3ebb7",
            "33783ccdcab52b2816404cad8c8c499d8037fdee329f615bcc3cd900f4d2f854",
            "5dac8f9bd843a392174922e287867737d59ababc00946c6c2fc0171b64530272",
            "38cc853cd5e76895c28bc0fb5c7254913b3a5fd0238cdddf69c5de477fd2c546",
            "be90eb35fb06f862b89cd786836f93da77cb3769b51a4cb4c60faff480257ae7",
            "5d8765acf86d790ee56b80b528c6103128eb8f35190ed2dde477a681389e30ea",
            "f96bfd3809c109eda1f52076802f2da2c4ea819e4db4b4ea3246123f0e3d8506",
            "4543db94debb8c7218ca1c304ea74a585143932b4f7ffe0b7ef7694316fd04c8",
            "eca2e0151d82c0804097de620ac2bb41b5f652ae614c334aaee2202e78379dd2",
            "0b41da869521f2bec290e792ed6c047988953e3bd087b43e54499c940423f288",
            "0e8e76cb43a2d669d6f40990647bbd90698dbcb9a2ae5bebf9aa7682f6ca23c9",
            "afee26adb8f674b4ab75dbd370e0066ed474b65212c30e47e98cd0d4ce7e27ce",
            "ef7f207150b7684f533626d52ac6790d3cb8ed5ea2c256921a5c760dc0b5b510",
            "e4b39356498bfe72c888997586cbfabfcfb765da5470d7a4ce0d49aac0394bcf",
            "7b124e1989064c6d6680c6f84213362a01b5274c0ac625352e6c7ea8e2456ba8",
            "cf7eea2db995fbc8309a7127d2495fb9539232e26baf040e3aa198ef168ca7c0",
            "e99b8cccb23daf6373386323d2b6c422edd4b730c35cf8475e60afb1f6ba66b4",
            "57969bc0af0e9defb93c98aa01e0958b0dc0c8900bfdaa886a13c2e4f3071291",
            "141a1bfaee03f2326470e8cc59de74959ac7802a6d685590d5eff0bba7c01a07",
            "317edd5d23ea633ff95fac6fed85c20694621603576eabb4dfea4a6e1e2618b0",
            "55b5d98ff40c03b9423310c05b0543723deb280d9454b3276df4240e2d23f5ab",
            "e2868b762774428e428e900bcec30e0ce5d2f4bb5faeeec3dd624c55cd347a7e",
            "f01393971119e6121086b68fb9946f2acfd5255f8023c5163ddf94a5f2fd7eff",
            "18f5074508b360006d96089ed151f44c601eb7ff188367866da5273c586b5e0f",
            "f30199d00c1dcf1d22aa87163a8e575de6a5046ad1de9b2387f5b0da505bf3bd",
            "fa40aa7345cd018a38dd2f818472278053b700f9ec94cab45f97b2182ed9f841",
            "73892d3422e89e25080160623a2690bfb59613a7a4c3b88ea4cdf6b3665f62b0",
            "f71c0acc991debc58f5eb43ee0b0cdf1ce75d9029e3e2e02a8747875ca87b7d5",
            "62f0524eaaef0b28d0c73553773ca45afd803870cdb70f1cd2bbe4ff77aa24ee",
            "ae23b41dcc65b67be01c098479e3e2a4832ac9f5d52466e6cc87786cfaaf1b07",
            "024b96f7e2d55d5bb7b495e30c354067ab83cfd3e573636d45f7a3e8614730fc",
            "b8936e403f30bc514e8c8fd60f4bf0f27c605ffe5cc40ff38efc7b0348e58ab9",
            "17bd2e9ff079a96365c3870a2d4ad58a17e2f6c2eafb9e30a89d517a493412fd",
            "fc7c8008e73c88687414ad398ac3aceb2df4e42cb8ac00626859cce5f9abb617",
            "202d49abd0ecb2ca035a0372e72b3f746caac1fdac0052adefe682cf0b038c32",
            "b52384af6c63623506a25f8e90cbfb64d90d2c97fd1cc0ed4c98081a7d42daa0",
            "b1680734db7c5abd668224d256374b50c117bd2a4b6d06e7b335b31270b51b7a",
            "bbc1b7197bc1a4cea7b69c04d1aafd3991affd2d8ec69831b465e94ed695568e",
            "beab2f69382644db75221460f93b52c4668b263b7e1c3a07e2ece20e2380da10",
            "a826d6e05bd789f4af8fb279fa2a6495db27d1f71c181ba81136cd89696ea892",
            "987240286e4b430b467611a3ec963c01086aba3fd598b151eadba2d5943cb2c8",
            "52cc63b982478491f82df182ed9446c3b582178749b5c70436387c01906c4e28",
            "f70ae01a9b90a8b9a791ce0e73c3eb7c3701283259377dd8a5aaa93276e77232",
            "9333994ff75e0903dd1d0e757b3827decb8126a456eeaa7fe0673ab041ec9645",
            "c9235c265852b8f2ee768f22363fbde621f6bbbbac0123b42985a01a1cae5fa9",
            "2bf42157f90a3e594b1b67104bcf7e6d6c0da4c765e48f3c8031c9efe3a6fcdb",
            "84bf03644a18b0095775e2d47a218d59003fb5f3385d43f83dd0259e96ce8a16",
            "3249eb636366217b2b6b02b02df860dfb9d9a40d9426c6e086a4a5cde7e9d1f4",
            "a75ce07a42f6c0bbe9a44539e976241a13ea22e6b0009091a61bd4c9a43c018c",
            "2a40aa4fb00539f6f791de135a88ad4c80036b1b8741d2678825a7b692c612a6",
            "588962404462cd762ffead1c1d680c3ab256cea22f9043be0c74a18a15b68666",
            "af4965bfb82ed349d062ac86c47367a38cb97fcd003bbe1bbac195328949dd14",
            "b243317e651614d7fd65b0d25302d09259b0eb2fe15128197de4a3b81884d377",
            "6037588a54d98017900a2b1d225887a9ad369313ddd3376817f5bcd0dae694e6",
            "c80718040f1e2668c945833f2f90fab3e7dff4045b7ca477d0bc080a42467d34",
            "fbe10356bc63dd90e157b3007ece46b44a1ff8a2e051ee6675480ad9dccb3fc4",
            "e4d13de1ce8fa019d0cafed0e670c49793c5be2aef2ec63651412967ba1f99a4",
            "ddab8484566ddfb1fa090ba886f374b63f51795eaf25412605b49cedff01bd4e",
            "8287aa85da18492ceef4cc6a0cc5422997bbd1b972dbf83c2f7041d79bfa351e",
            "5a3af22742293556b4ef46d76e9193a62cf60455ea4aed3a8dfa43efd1c3509e",
            "39426b8350e7e3b26e105b6e20e2b237d43762dbf01423b6dc77b73e1931d8bc",
            "1a5ef9a888e2ccc9c939d9b5ec1eec6c0cbdd300fdbabb53357f516b949d30b3",
            "9e4ccc30f6504824203d338ef74c1e7669fc89043ec2a1a60ae2fd976dc6a7c7",
            "d45bd16bf552dedec5bb2b1f42be18e89cfe3a6fb9a70dbab591c91c343383bc",
            "efb1a3e39b17e9c0239d50f337eacc5cf13facea996080ed2c6556117868d3ac",
            "973b2460230ebfadfee67f54a2e7bd277f977d55f9e4a8f77a091837529ad799",
            "43f20d98d54eaa32a2cd466b931690753bfd673140a42673a255d19bc9d28ff1",
            "48db242a22754701511a4caa619fb4ede058c6e27883df5bc3d036b5b333c688",
            "fb8c89923960f8de5646cafbec1dea3ee0032183dd2e90a3aeccb26df2cfed99"};
    /** The keys of the SavAccount app (as above), which is not of the suite: it only signs in (SavAccountApp). */
    static final String[] SAVACCOUNT = {"3aa678aea5d30107592176ffdff144ad6aadd0adda21cd3688ddac1da17ee584"};

    public static String packageOf(String slug) { return "com.saverio." + slug; }

    static String slugOf(String pkg) { return pkg.substring(pkg.lastIndexOf('.') + 1); }

    /** Where the pages of an app open: its own app when installed, else SavOffice when installed (it has them all), else null. */
    static String placeOf(Context ctx, String slug) {
        return installed(ctx, slug) ? slug : installed(ctx, HUB) ? HUB : null;
    }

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
        return pkg != null && pkg.startsWith("com.saverio.") && (pkg.equals(packageOf(HUB)) || isSlug(pkg.substring("com.saverio.".length())));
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
