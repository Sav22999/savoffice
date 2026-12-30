#!/usr/bin/env node
/*
 * SavOffice for Android — writes the Android project of every app of the suite, from what the site already knows:
 *   ../../desktop/src/catalog.json   the apps: slug, name, colour, short words (it, en)
 *   ../../<slug>/manifest.webmanifest   the files each app opens (file_handlers), its colours
 *   ../../<slug>/icons/   icon-512.png (older Android) and icon-maskable-512.png (the adaptive icon)
 *   versions.json   versionCode and versionName of each app (raise them here before a release)
 * and EXTRA below (formats an app opens beyond its manifest). Last, SavOffice: the app with all of them in it (savoffice/,
 * its screens in hub/).
 *
 *   node mobile/android/generate.mjs            all the apps
 *   node mobile/android/generate.mjs savnotes   only some
 *
 * It writes ../../.well-known/assetlinks.json (the links of the site the apps open), core/src/main/java/com/saverio/savoffice/Suite.java, core/src/main/AndroidManifest.xml and, for each app,
 * <slug>/ (Gradle files, AndroidManifest.xml, MainActivity, resources, icons). It keeps keystore.properties,
 * local.properties, build/ and .gradle/ of an app. The pictures need macOS (sips).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const HOST = 'www.savoffice.eu';
const AGP = '8.11.1';
const GRADLE = '8.13';
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src/catalog.json'), 'utf8'));
const versions = JSON.parse(fs.readFileSync(path.join(HERE, 'versions.json'), 'utf8'));
const only = process.argv.slice(2);
/** SavOffice: one app with all the others in it (hub/), besides the app of each one. */
const HUB = { slug: 'savoffice', name: 'SavOffice', id: 'com.saverio.savoffice', namespace: 'com.saverio.savoffice.app', primary: '#6A3FE0', background: '#F6F4F9' };
/**
 * The class of an app's page inside SavOffice (Apps.<class>) once the app is renamed: the class keeps the old name, since
 * the shortcuts pinned to the Home screen and the recent tasks point at it. SavNotebooks was SavNotes.
 */
const CLASS = { savnotes: 'SavNotes' };
const classOf = (app) => CLASS[app.slug] || app.name;
/** The signing certificates the apps trust (certificates.txt): SHA-256 in hex, without colons. */
const LINES = fs.readFileSync(path.join(HERE, 'certificates.txt'), 'utf8').split('\n').filter((l) => /^[0-9A-F:]{95}\s/.test(l));
const hexOf = (l) => l.slice(0, 95).replace(/:/g, '').toLowerCase(), ofSavAccount = (l) => /^\S+\s+savaccount\b/.test(l);
const TRUSTED = LINES.filter((l) => !ofSavAccount(l)).map(hexOf);
/** The SavAccount app, which is not of the suite: it signs in for the apps (core: SavAccountApp), and gets no session. */
const SAVACCOUNT = LINES.filter(ofSavAccount).map(hexOf);

/** Formats an app opens (its launchQueue consumer reads them) that its web manifest does not list. */
const EXTRA = {
  savdocuments: [['odt', 'application/vnd.oasis.opendocument.text'], ['doc', 'application/msword'], ['rtf', 'application/rtf'], ['md', 'text/markdown']],
  savpresentations: [['odp', 'application/vnd.oasis.opendocument.presentation']],
  savspreadsheets: [['xlsm', 'application/vnd.ms-excel.sheet.macroEnabled.12'], ['tsv', 'text/tab-separated-values']],
  savpodcasts: [['opml', 'text/x-opml']],
};
/**
 * The apps whose page uses the camera (getUserMedia: SavAuthenticator and SavChats read QR codes with it). Only they
 * declare it: Android asks the person the first time the page wants it, and SavOfficeActivity gives it to the pages of
 * the site alone (SavChats also records video messages with it).
 */
const CAMERA = new Set(['savauthenticator', 'savchats']);
/**
 * The apps whose page uses the microphone (getUserMedia: SavChats records voice messages, and the sound of video messages).
 * Only they declare it, as the camera: Android asks the person the first time the page wants it, and SavOfficeActivity gives
 * it to the pages of the site alone; the pages of every other app never get it.
 */
const MIC = new Set(['savchats']);
const MIC_XML = (who) => `
    <!-- The microphone, only for ${who} (getUserMedia), only for https://${HOST}: asked the first time the page wants
         it. Not needed to install the app. MODIFY_AUDIO_SETTINGS: what the WebView needs to record. -->
    <uses-permission android:name="android.permission.RECORD_AUDIO"/>
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS"/>
    <uses-feature android:name="android.hardware.microphone" android:required="false"/>
`;
/**
 * The apps whose page asks for the location (navigator.geolocation: SavDiary, SavChats and SavTrackers, when the person
 * presses for it). Only they declare it: Android asks the person the first time, and SavOfficeActivity gives it to the
 * pages of the site alone.
 */
const LOCATION = new Set(['savdiary', 'savchats', 'savtrackers']);
const LOCATION_XML = (who) => `
    <!-- The location, only for ${who} (navigator.geolocation), only for https://${HOST}: asked the first time the page wants
         it. Not needed to install the app (devices without GPS). -->
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION"/>
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION"/>
    <uses-feature android:name="android.hardware.location.gps" android:required="false"/>
`;
/** The apps that use the Vault: they may ask for the fingerprint or the face to open it (core: Biometrics). */
const VAULT = new Set(['savauthenticator', 'savchats', 'savdiary', 'savdrive', 'savmail', 'savphotos']);
const BIOMETRIC = `
    <!-- The Vault opened with the fingerprint or the face in the place of its PIN (core: Biometrics), when the person sets it up -->
    <uses-permission android:name="android.permission.USE_BIOMETRIC"/>
`;
/** Other names Android gives the same types. */
const ALIASES = { 'text/csv': ['text/comma-separated-values'], 'text/vcard': ['text/x-vcard'], 'text/calendar': ['text/x-vcalendar'], 'text/x-opml': ['application/xml', 'text/xml'] };
/** The formats of the suite are ZIP or JSON files: Android often only says "some bytes". */
const CARRIERS = ['application/octet-stream', 'application/zip', 'application/x-zip-compressed', 'application/json'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, "\\'");
const jstr = (s) => JSON.stringify(String(s));
/**
 * Every file is written only when its content changes, and nothing is deleted and written again: the checkout may sit in
 * a folder kept by iCloud or OneDrive, which turns a file deleted and made again into "name 2.ext" copies.
 */
const written = new Set();
const write = (file, data) => {
  written.add(path.resolve(file));
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data));
  if (fs.existsSync(file) && fs.readFileSync(file).equals(buf)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
};
/** What is left in the folder of an app that this run did not write: the files of an older version (keys, SDK path and builds stay). */
const KEEP = new Set(['keystore.properties', 'local.properties', 'build', '.gradle', '.idea', 'store']);
function prune(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (KEEP.has(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { prune(f); if (!fs.readdirSync(f).length) fs.rmdirSync(f); } else if (!written.has(path.resolve(f))) fs.rmSync(f);
  }
}
const head = (c = '//') => `${c} Written by mobile/android/generate.mjs: do not edit by hand.\n`;

/** The files of an app: [{ext, mime}], its own format first. */
function filesOf(slug) {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, slug, 'manifest.webmanifest'), 'utf8'));
  const out = new Map();
  for (const h of m.file_handlers || []) for (const [mime, exts] of Object.entries(h.accept || {})) for (const e of exts) {
    const ext = e.replace(/^\./, '').toLowerCase();
    if (!out.has(ext)) out.set(ext, mime);
  }
  for (const [ext, mime] of EXTRA[slug] || []) if (!out.has(ext)) out.set(ext, mime);
  return { files: [...out].map(([ext, mime]) => ({ ext, mime })), manifest: m };
}

const coloursOf = (app, m = filesOf(app.slug).manifest) => ({ primary: (m.theme_color || app.color || '#6A3FE0').toUpperCase(), background: (m.background_color || '#F6F4F9').toUpperCase() });

/** The colour of the first pixel of a PNG (the background of a maskable icon). */
function cornerColour(file) {
  const b = fs.readFileSync(file);
  let p = 8, ihdr = null;
  const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), data = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') ihdr = { depth: data[8], colour: data[9] };
    if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  if (!ihdr || ihdr.depth !== 8 || ![2, 6].includes(ihdr.colour)) throw new Error(`${file}: an 8-bit RGB(A) PNG is needed`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  // the first pixel of the first row is the same whatever its filter (nothing before it or above it)
  return '#' + [raw[1], raw[2], raw[3]].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

const DENSITIES = [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]];
function icons(src, res, bg) {
  const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'savoffice-icon-'));
  for (const [d, k] of DENSITIES) {
    const dir = path.join(res, `mipmap-${d}`);
    const legacy = Math.round(48 * k), fg = Math.round(108 * k);
    const l = path.join(tmp, `${d}-legacy.png`);
    execFileSync('sips', ['-z', String(legacy), String(legacy), path.join(src, 'icon-512.png'), '--out', l], { stdio: 'ignore' });
    write(path.join(dir, 'ic_launcher.png'), fs.readFileSync(l));
    write(path.join(dir, 'ic_launcher_round.png'), fs.readFileSync(l));
    // the adaptive icon: the maskable icon (its drawing within the middle 80%) a little smaller than the layer, on its
    // own background colour, so that every mask of the launchers keeps the whole drawing
    const inner = Math.round(fg * 0.92), t = path.join(tmp, `${d}.png`);
    execFileSync('sips', ['-z', String(inner), String(inner), path.join(src, 'icon-maskable-512.png'), '--out', t], { stdio: 'ignore' });
    const f = path.join(tmp, `${d}-fg.png`);
    execFileSync('sips', ['-p', String(fg), String(fg), '--padColor', bg.slice(1), t, '--out', f], { stdio: 'ignore' });
    write(path.join(dir, 'ic_launcher_foreground.png'), fs.readFileSync(f));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  write(path.join(res, 'drawable-nodpi/savoffice_logo.png'), fs.readFileSync(path.join(src, 'icon-192.png'))); // the logo alone (SavOfficeActivity.logo)
  write(path.join(res, 'mipmap-anydpi-v26/ic_launcher.xml'), `<?xml version="1.0" encoding="utf-8"?>
${head('<!--').replace('\n', ' -->\n')}<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`);
  write(path.join(res, 'mipmap-anydpi-v26/ic_launcher_round.xml'), fs.readFileSync(path.join(res, 'mipmap-anydpi-v26/ic_launcher.xml')));
}

const xmlHead = (what) => `<?xml version="1.0" encoding="utf-8"?>\n<!-- Written by mobile/android/generate.mjs: do not edit by hand. ${what} -->\n`;

/** The intent filters of the files an app opens. */
function fileFilters(files) {
  if (!files.length) return '';
  const own = files.filter((f) => /^sav[a-z]{3}$/.test(f.ext));
  const mimes = [...new Set(files.flatMap((f) => [f.mime, ...(ALIASES[f.mime] || [])]))];
  const data = (m) => `                <data android:scheme="content" android:mimeType="${m}"/>\n`;
  let x = `
            <!-- "Open with": ${files.map((f) => '.' + f.ext).join(', ')} -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW"/>
                <category android:name="android.intent.category.DEFAULT"/>
${mimes.map(data).join('')}            </intent-filter>`;
  if (own.length) {
    // its own formats: Android often knows them only by the name (the dots before the extension, as Android matches them)
    const pats = own.flatMap((f) => ['.*\\\\.', '.*\\\\..*\\\\.', '.*\\\\..*\\\\..*\\\\.'].map((p) => p + f.ext));
    x += `
            <intent-filter>
                <action android:name="android.intent.action.VIEW"/>
                <category android:name="android.intent.category.DEFAULT"/>
                <data android:scheme="content"/>
                <data android:host="*"/>
${CARRIERS.map((m) => `                <data android:mimeType="${m}"/>\n`).join('')}${pats.map((p) => `                <data android:pathPattern="${p}"/>\n`).join('')}            </intent-filter>`;
  }
  x += `
            <!-- "Share" a file with the app -->
            <intent-filter>
                <action android:name="android.intent.action.SEND"/>
                <action android:name="android.intent.action.SEND_MULTIPLE"/>
                <category android:name="android.intent.category.DEFAULT"/>
${mimes.map((m) => `                <data android:mimeType="${m}"/>\n`).join('')}            </intent-filter>`;
  return x;
}

/** The colours and the theme of an app, light and dark. */
function look(res, { primary, background, iconBg }) {
  write(path.join(res, 'values/colors.xml'), `${xmlHead('From its manifest.webmanifest and its icon.')}<resources>
    <color name="savoffice_background">${background}</color>
    <color name="savoffice_primary">${primary}</color>
    <color name="savoffice_text">#4A4F57</color>
    <color name="ic_launcher_background">${iconBg}</color>
</resources>
`);
  write(path.join(res, 'values-night/colors.xml'), `${xmlHead('')}<resources>
    <color name="savoffice_background">#14171C</color>
    <color name="savoffice_text">#C9CDD3</color>
</resources>
`);
  const theme = (parent) => `${xmlHead('')}<resources>
    <style name="Theme.App" parent="${parent}">
        <item name="android:windowBackground">@color/savoffice_background</item>
        <item name="android:colorPrimary">@color/savoffice_primary</item>
        <item name="android:colorAccent">@color/savoffice_primary</item>
        <item name="android:statusBarColor">@color/savoffice_background</item>
        <item name="android:navigationBarColor">@color/savoffice_background</item>
    </style>
</resources>
`;
  write(path.join(res, 'values/themes.xml'), theme('android:style/Theme.Material.Light.NoActionBar'));
  write(path.join(res, 'values-night/themes.xml'), theme('android:style/Theme.Material.NoActionBar'));
}

/** The Gradle files of an app: the same for all, SavOffice has the module hub/ too. */
function gradleProject(dir, { name, id, namespace, v, hub = false }) {
  write(path.join(dir, 'settings.gradle.kts'), `${head()}pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = ${jstr(name)}
include(":app")
// what the apps of SavOffice have in common (../core)
include(":core")
project(":core").projectDir = file("../core")
${hub ? `// the screens of SavOffice: the grid of the apps, and where links and files enter (../hub)
include(":hub")
project(":hub").projectDir = file("../hub")
` : ''}`);
  write(path.join(dir, 'build.gradle.kts'), `${head()}plugins {
    id("com.android.application") version "${AGP}" apply false
    id("com.android.library") version "${AGP}" apply false
}

// -PbuildRoot=<folder>: everything is built there, outside the checkout (it reaches the web server, and the files Gradle
// keeps for a release build hold the passwords of the key); build.sh always gives it. The common code is built inside
// this app's build folder: two apps never write the same files.
val buildRoot = providers.gradleProperty("buildRoot").orNull
if (buildRoot != null) {
    allprojects { layout.buildDirectory.set(file("$buildRoot/\${rootProject.name}/\${project.name}")) }
} else {
    project(":core") { layout.buildDirectory.set(rootProject.layout.buildDirectory.dir("core")) }
${hub ? '    project(":hub") { layout.buildDirectory.set(rootProject.layout.buildDirectory.dir("hub")) }\n' : ''}}
`);
  write(path.join(dir, 'gradle.properties'), `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
`);
  write(path.join(dir, 'gradle/wrapper/gradle-wrapper.properties'), `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-${GRADLE}-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`);
  write(path.join(dir, 'keystore.properties.sample'), `# The signing data of the release build. Better: mobile/android/build.sh release (it reads the key of each app
# from the keys folder and gives Gradle a temporary copy of this file, -Pkeystore=<path>), as GitHub Actions does
# (.github/workflows/savoffice-android.yml). The checkout reaches the web server: never keep a filled copy in it.
# Each app has its own upload key (tools/android/savoffice-keys.sh); certificates.txt lists them, so the apps trust each other.
storeFile=/absolute/path/<slug>.jks
storePassword=KEYSTORE_PASSWORD
keyAlias=upload
keyPassword=KEY_PASSWORD
`);
  write(path.join(dir, 'app/build.gradle.kts'), `${head()}import java.util.Properties

plugins {
    id("com.android.application")
}

// Signing data for the release build: the file given with -Pkeystore=<path> (build.sh and GitHub Actions write it in a
// temporary folder, never in the repository), or keystore.properties (git-ignored, see keystore.properties.sample)
val keystoreProps = Properties().apply {
    val f = providers.gradleProperty("keystore").orNull?.let { file(it) } ?: rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "${namespace}"
    compileSdk = 36

    defaultConfig {
        // The applicationId is the identity of the app on Google Play: it can never change after the first upload
        applicationId = "${id}"
        minSdk = 24
        targetSdk = 36
        versionCode = ${v.code}
        versionName = "${v.name}"
    }

    signingConfigs {
        if (keystoreProps.getProperty("storeFile") != null) {
            create("release") {
                storeFile = file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfigs.findByName("release")?.let { signingConfig = it }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(project(":core"))
${hub ? '    implementation(project(":hub"))\n' : ''}}
`);
}

function appProject(app) {
  const { slug, name } = app;
  const v = versions[slug];
  if (!v) throw new Error(`${slug}: no entry in versions.json`);
  const dir = path.join(HERE, slug);
  const { files, manifest } = filesOf(slug);
  const icon = path.join(ROOT, slug, 'icons/icon-maskable-512.png');
  const iconBg = cornerColour(icon);
  const { primary, background } = coloursOf(app, manifest);

  gradleProject(dir, { name, id: `com.saverio.${slug}`, namespace: `com.saverio.${slug}`, v });
  write(path.join(dir, `app/src/main/java/com/saverio/${slug}/MainActivity.java`), `${head()}package com.saverio.${slug};

import com.saverio.savoffice.SavOfficeActivity;

/** ${name}: its web app, with what every app of SavOffice has (mobile/android/core). */
public class MainActivity extends SavOfficeActivity {
}
`);
  write(path.join(dir, 'app/src/main/AndroidManifest.xml'), `${xmlHead(name + '.')}<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET"/>
${CAMERA.has(slug) ? `
    <!-- The camera, only for the page (getUserMedia), only for https://${HOST}: SavOfficeActivity asks Android for it the
         first time the page wants it. Not needed to install the app (tablets and Chromebooks without a camera). -->
    <uses-permission android:name="android.permission.CAMERA"/>
    <uses-feature android:name="android.hardware.camera" android:required="false"/>
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false"/>
` : ''}${MIC.has(slug) ? MIC_XML('the page') : ''}${LOCATION.has(slug) ? LOCATION_XML('the page') : ''}${VAULT.has(slug) ? BIOMETRIC : ''}
    <application
            android:allowBackup="true"
            android:icon="@mipmap/ic_launcher"
            android:roundIcon="@mipmap/ic_launcher_round"
            android:label="@string/app_name"
            android:supportsRtl="true"
            android:hardwareAccelerated="true"
            android:enableOnBackInvokedCallback="true"
            android:resizeableActivity="true"
            android:theme="@style/Theme.App">

        <!-- The web app in a full-screen WebView (mobile/android/core: SavOfficeActivity), on phones and tablets.
             Offline it opens from the copy of its service worker. -->
        <activity
                android:name=".MainActivity"
                android:exported="true"
                android:launchMode="singleTask"
                android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboard|keyboardHidden|navigation|uiMode|density"
                android:windowSoftInputMode="adjustResize">

            <intent-filter>
                <action android:name="android.intent.action.MAIN"/>
                <category android:name="android.intent.category.LAUNCHER"/>
            </intent-filter>

            <!-- Its pages: from the other apps of SavOffice, and links (verified through https://${HOST}/.well-known/assetlinks.json) -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW"/>
                <category android:name="android.intent.category.DEFAULT"/>
                <category android:name="android.intent.category.BROWSABLE"/>
                <data android:scheme="https" android:host="${HOST}" android:pathPrefix="/${slug}/"/>
            </intent-filter>
${fileFilters(files)}
        </activity>
    </application>
</manifest>
`);
  const res = path.join(dir, 'app/src/main/res');
  const it = app.it?.short || name, en = app.en?.short || name;
  write(path.join(res, 'values/strings.xml'), `${xmlHead('')}<resources>
    <string name="app_name" translatable="false">${esc(name)}</string>
    <string name="savoffice_app_name" translatable="false">${esc(name)}</string>
    <string name="savoffice_slug" translatable="false">${slug}</string>
    <string name="savoffice_short">${esc(en)}</string>
</resources>
`);
  write(path.join(res, 'values-it/strings.xml'), `${xmlHead('')}<resources>
    <string name="savoffice_short">${esc(it)}</string>
</resources>
`);
  look(res, { primary, background, iconBg });
  icons(path.join(ROOT, slug, 'icons'), res, iconBg);
  prune(dir);
  return { slug, files };
}

/**
 * SavOffice, the app with all the others in it: the grid (hub/: HomeActivity), then for each app
 *   - Apps.<class>, its page (hub/: PageActivity), in a task of its own: among the recent apps it has its name and icon;
 *   - open.<slug>, where its links and files enter (hub/: EntryActivity). It is turned off while the app itself is
 *     installed (hub/: Doors), so that Android does not offer the same app twice.
 * The icons of the apps are the ones of their own Android projects.
 */
function hubProject() {
  const { slug, name, id, namespace, primary, background } = HUB;
  const v = versions[slug];
  if (!v) throw new Error(`${slug}: no entry in versions.json`);
  const dir = path.join(HERE, slug), res = path.join(dir, 'app/src/main/res');
  const iconBg = cornerColour(path.join(ROOT, 'icons/icon-maskable-512.png'));
  gradleProject(dir, { name, id, namespace, v, hub: true });
  write(path.join(dir, 'app/src/main/java/com/saverio/savoffice/app/Apps.java'), `${head()}package ${namespace};

import com.saverio.savoffice.hub.PageActivity;

/** The page of each app: an activity for each, so that each has its own task, name and icon (mobile/android/hub). */
public final class Apps {
    private Apps() {}

${catalog.map((a) => `    public static class ${classOf(a)} extends PageActivity {}\n`).join('')}}
`);
  write(path.join(dir, 'app/src/main/AndroidManifest.xml'), `${xmlHead('SavOffice: all the apps in one.')}<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET"/>

    <!-- The camera, only for the pages of ${[...CAMERA].join(', ')} (getUserMedia): asked the first time the page wants it.
         Not needed to install the app (tablets and Chromebooks without a camera). -->
    <uses-permission android:name="android.permission.CAMERA"/>
    <uses-feature android:name="android.hardware.camera" android:required="false"/>
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false"/>
${MIC_XML('the pages of ' + [...MIC].join(', '))}${LOCATION_XML('the pages of ' + [...LOCATION].join(', '))}${BIOMETRIC}
    <application
            android:allowBackup="true"
            android:icon="@mipmap/ic_launcher"
            android:roundIcon="@mipmap/ic_launcher_round"
            android:label="@string/app_name"
            android:supportsRtl="true"
            android:hardwareAccelerated="true"
            android:enableOnBackInvokedCallback="true"
            android:resizeableActivity="true"
            android:theme="@style/Theme.App">

        <!-- The grid of the apps -->
        <activity
                android:name="com.saverio.savoffice.hub.HomeActivity"
                android:exported="true"
                android:launchMode="singleTask">
            <intent-filter>
                <action android:name="android.intent.action.MAIN"/>
                <category android:name="android.intent.category.LAUNCHER"/>
            </intent-filter>
        </activity>

        <!-- Signing in from the grid -->
        <activity
                android:name="com.saverio.savoffice.hub.SignInActivity"
                android:exported="false"
                android:launchMode="singleTop"
                android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboard|keyboardHidden|navigation|uiMode|density"
                android:windowSoftInputMode="adjustResize"/>

        <!-- Links and files of every app enter here, and go on to its page -->
        <activity
                android:name="com.saverio.savoffice.hub.EntryActivity"
                android:exported="false"
                android:excludeFromRecents="true"
                android:noHistory="true"
                android:taskAffinity=""
                android:theme="@android:style/Theme.NoDisplay"/>

        <!-- An app of the suite was removed: its links and files come back here -->
        <receiver android:name="com.saverio.savoffice.hub.Doors" android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.PACKAGE_FULLY_REMOVED"/>
                <data android:scheme="package"/>
            </intent-filter>
        </receiver>
${catalog.map((a) => `
        <!-- ${a.name} -->
        <activity
                android:name=".Apps$${classOf(a)}"
                android:exported="false"
                android:label="${a.name}"
                android:icon="@mipmap/app_${a.slug}"
                android:taskAffinity="${id}.${a.slug}"
                android:launchMode="singleTask"
                android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboard|keyboardHidden|navigation|uiMode|density"
                android:windowSoftInputMode="adjustResize"/>
        <activity-alias
                android:name=".open.${a.slug}"
                android:targetActivity="com.saverio.savoffice.hub.EntryActivity"
                android:exported="true"
                android:label="${a.name}"
                android:icon="@mipmap/app_${a.slug}">
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW"/>
                <category android:name="android.intent.category.DEFAULT"/>
                <category android:name="android.intent.category.BROWSABLE"/>
                <data android:scheme="https" android:host="${HOST}" android:pathPrefix="/${a.slug}/"/>
            </intent-filter>
${fileFilters(filesOf(a.slug).files).replace(/^\n/, '')}
        </activity-alias>
`).join('')}    </application>
</manifest>
`);
  write(path.join(res, 'values/strings.xml'), `${xmlHead('')}<resources>
    <string name="app_name" translatable="false">${name}</string>
    <string name="savoffice_app_name" translatable="false">${name}</string>
    <string name="savoffice_slug" translatable="false">${slug}</string>
</resources>
`);
  look(res, { primary, background, iconBg });
  icons(path.join(ROOT, 'icons'), res, iconBg);
  // the icon of each app, from its own Android project (generated above): one size, the launchers make it smaller. An app
  // with no Android project of its own yet (SavChats…) gets the same icons made here, from its icons/, in a folder of TMPDIR
  const made = [];
  for (const { slug: s } of catalog) {
    let from = path.join(HERE, s, 'app/src/main/res');
    if (!fs.existsSync(path.join(from, 'mipmap-xxhdpi/ic_launcher.png'))) {
      from = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', `savoffice-${s}-`));
      made.push(from);
      icons(path.join(ROOT, s, 'icons'), from, cornerColour(path.join(ROOT, s, 'icons/icon-maskable-512.png')));
    }
    write(path.join(res, `mipmap-xxhdpi/app_${s}.png`), fs.readFileSync(path.join(from, 'mipmap-xxhdpi/ic_launcher.png')));
    write(path.join(res, `mipmap-xxhdpi/app_${s}_foreground.png`), fs.readFileSync(path.join(from, 'mipmap-xxhdpi/ic_launcher_foreground.png')));
    write(path.join(res, `drawable-nodpi/grid_${s}.png`), fs.readFileSync(path.join(ROOT, s, 'icons/icon-192.png')));
    write(path.join(res, `mipmap-anydpi-v26/app_${s}.xml`), `${xmlHead('')}<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/app_${s}"/>
    <foreground android:drawable="@mipmap/app_${s}_foreground"/>
</adaptive-icon>
`);
  }
  for (const d of made) fs.rmSync(d, { recursive: true, force: true });
  write(path.join(res, 'values/apps.xml'), `${xmlHead('The background of the icon of each app.')}<resources>
${catalog.map((a) => `    <color name="app_${a.slug}">${cornerColour(path.join(ROOT, a.slug, 'icons/icon-maskable-512.png'))}</color>\n`).join('')}</resources>
`);
  prune(dir);
  return { slug, files: [] };
}

// ---------------------------------------------------------------- the common part: the list of the apps
const suiteJava = `${head()}package com.saverio.savoffice;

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

    public static final String HOST = "${HOST}";
    public static final String ORIGIN = "https://" + HOST;
    public static final String[] SLUGS = {${catalog.map((a) => jstr(a.slug)).join(', ')}};
    /** SavOffice, the app with all the others in it (mobile/android/hub): com.saverio.savoffice. */
    public static final String HUB = ${jstr(HUB.slug)};
    /** The apps that may be installed, each with its session: com.saverio.<one of these>. */
    static final String[] PACKAGES = {${[...catalog.map((a) => a.slug), HUB.slug].map(jstr).join(', ')}};
    public static final String[] NAMES = {${catalog.map((a) => jstr(a.name)).join(', ')}};
    /** The class of each page in SavOffice (hub/: PageActivity): Apps.<this>, the name an app had before a rename. */
    public static final String[] CLASSES = {${catalog.map((a) => jstr(classOf(a))).join(', ')}};
    public static final String[] SHORT_IT = {${catalog.map((a) => jstr(a.it?.short || a.name)).join(', ')}};
    public static final String[] SHORT_EN = {${catalog.map((a) => jstr(a.en?.short || a.name)).join(', ')}};
    public static final int[] PRIMARY = {${catalog.map((a) => '0xFF' + coloursOf(a).primary.slice(1)).join(', ')}};
    public static final int[] BACKGROUND = {${catalog.map((a) => '0xFF' + coloursOf(a).background.slice(1)).join(', ')}};
    /** The apps whose page uses the camera (generate.mjs: CAMERA). */
    public static final String[] CAMERA = {${[...CAMERA].map(jstr).join(', ')}};
    /** The apps whose page uses the microphone (generate.mjs: MIC). */
    public static final String[] MIC = {${[...MIC].map(jstr).join(', ')}};
    /** The apps whose page asks for the location (generate.mjs: LOCATION). */
    public static final String[] LOCATION = {${[...LOCATION].map(jstr).join(', ')}};
    /** The types of the formats of the suite, by extension (Android does not know them). */
    private static final String[][] TYPES = {${catalog.flatMap((a) => filesOf(a.slug).files.filter((f) => /^sav[a-z]{3}$/.test(f.ext))).filter((f, i, l) => l.findIndex((g) => g.ext === f.ext) === i).map((f) => `{${jstr(f.ext)}, ${jstr(f.mime)}}`).join(', ')}};

    /** The keys of the suite (mobile/android/certificates.txt): SHA-256 of the signing certificates. */
    private static final String[] TRUSTED = {${TRUSTED.map(jstr).join(',\n            ')}};
    /** The keys of the SavAccount app (as above), which is not of the suite: it only signs in (SavAccountApp). */
    static final String[] SAVACCOUNT = {${SAVACCOUNT.map(jstr).join(', ')}};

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
`;
write(path.join(HERE, 'core/src/main/java/com/saverio/savoffice/Suite.java'), suiteJava);
write(path.join(HERE, 'core/src/main/AndroidManifest.xml'), `${xmlHead('What every app of SavOffice gets.')}<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET"/>

    <!-- The other apps of the suite: whether they are installed, to open them and to share the sign-in with them -->
    <queries>
${[...catalog, HUB].map((a) => `        <package android:name="com.saverio.${a.slug}"/>\n`).join('')}        <package android:name="com.saverio.savaccount"/>
        <intent>
            <action android:name="android.intent.action.VIEW"/>
            <data android:scheme="https"/>
        </intent>
    </queries>

    <application>
        <!-- One sign-in for all the apps (SessionSync): only apps of the suite signed with the same key get an answer -->
        <provider
                android:name="com.saverio.savoffice.SessionProvider"
                android:authorities="\${applicationId}.savoffice"
                android:exported="true"/>
    </application>
</manifest>
`);

// the site says which apps may open its links: every app of the suite, with each certificate it can be signed with
const CERTS = fs.readFileSync(path.join(HERE, 'certificates.txt'), 'utf8').split('\n').map((l) => l.match(/^([0-9A-F:]{95})\s+(\S+)/)).filter(Boolean);
fs.writeFileSync(path.join(ROOT, '.well-known/assetlinks.json'), JSON.stringify([...catalog, HUB].filter(({ slug }) => CERTS.some((c) => c[2] === slug)).map(({ slug }) => ({
  relation: ['delegate_permission/common.handle_all_urls'],
  target: { namespace: 'android_app', package_name: `com.saverio.${slug}`, sha256_cert_fingerprints: CERTS.filter((c) => c[2] === slug).map((c) => c[1]) },
})), null, 2) + '\n');

const done = [];
for (const app of catalog) if (!only.length || only.includes(app.slug)) done.push(appProject(app));
if (!only.length || only.includes(HUB.slug)) done.push(hubProject());
console.log(`SavOffice for Android: ${done.length} apps written`);
for (const d of done) console.log(`  ${d.slug.padEnd(17)} ${d.files.map((f) => '.' + f.ext).join(' ') || '(no files)'}`);
