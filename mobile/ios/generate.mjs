/*
 * SavOffice for iPhone and iPad, and the apps of the suite that have an app of their own (SINGLE): what comes from the rest
 * of the repository. Run it after a change to the apps, their icons or the files they open, or to the list below (needs only
 * Node):   node mobile/ios/generate.mjs
 * It writes the Xcode project, Shared/Suite.swift, Config/ (Info.plist and permissions of every app and extension), the
 * icons of the apps and the logo in Shared/Assets.xcassets, the texts of Apps/ and Agenda/calendar.js.
 * The app icons (Apps/<app>/Assets.xcassets) are not touched.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const SHARED = path.join(HERE, 'Shared'), ASSETS = path.join(SHARED, 'Assets.xcassets');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src/catalog.json'), 'utf8'));
const manifest = (slug) => JSON.parse(fs.readFileSync(path.join(ROOT, slug, 'manifest.webmanifest'), 'utf8'));
/** The apps whose page uses them: the same lists as mobile/android/generate.mjs. */
const CAMERA = ['savauthenticator', 'savchats'], MIC = ['savchats'];

/** SavOffice, and the apps with one of their own: the version, the category, what else of the device they use. */
const SUITE = { version: '1.1', build: 1, category: 'productivity' };
const SINGLE = {
  savscores: { version: '1.0.1', build: 1, category: 'music' },
  savdrive: { version: '1.0.1', build: 1, category: 'productivity', vault: true, video: true },
  savreads: { version: '1.0.1', build: 1, category: 'news' },
  savphotos: { version: '1.0.1', build: 1, category: 'photography', vault: true, video: true },
  savpodcasts: { version: '1.0.1', build: 1, category: 'entertainment', audio: true },
  savauthenticator: { version: '1.0.1', build: 1, category: 'utilities', vault: true, camera: ['The camera reads the QR codes of the services you add.', 'La fotocamera legge i codici QR dei servizi che aggiungi.'] },
};

/** The types iOS knows, by extension. */
const KNOWN = {
  pdf: 'com.adobe.pdf', docx: 'org.openxmlformats.wordprocessingml.document', xlsx: 'org.openxmlformats.spreadsheetml.sheet',
  pptx: 'org.openxmlformats.presentationml.presentation', xls: 'com.microsoft.excel.xls', csv: 'public.comma-separated-values-text',
  ods: 'org.oasis-open.opendocument.spreadsheet', odt: 'org.oasis-open.opendocument.text', odp: 'org.oasis-open.opendocument.presentation',
  ics: 'com.apple.ical.ics', vcf: 'public.vcard', epub: 'org.idpf.epub-container',
};
const id = (ext) => `com.saverio.savoffice.${ext}`;

const opens = {}, own = {}, others = {}, known = new Set();
for (const { slug } of catalog) {
  for (const h of manifest(slug).file_handlers || []) {
    for (const [mime, exts] of Object.entries(h.accept)) {
      for (const dot of exts) {
        const ext = dot.slice(1).toLowerCase();
        (opens[ext] ||= []).includes(slug) || opens[ext].push(slug);
        if (/^image\//.test(mime)) known.add('public.image');
        else if (/^video\//.test(mime)) known.add('public.movie');
        else if (/^audio\//.test(mime)) known.add('public.audio');
        else if (KNOWN[ext]) known.add(KNOWN[ext]);
        else if (/^sav[a-z]{3}$/.test(ext)) own[ext] = mime;
        else if (/drawio|musicxml|mxl/.test(ext)) others[ext] = mime;
      }
    }
  }
}
// SavConverter and SavCompresser open nearly everything: after the app the file is made for
const LAST = ['savcompresser', 'savconverter'];
for (const list of Object.values(opens)) list.sort((a, b) => LAST.indexOf(a) - LAST.indexOf(b));
// a file of the suite: first the app it belongs to
for (const ext of Object.keys(own)) opens[ext].sort((a, b) => b.startsWith(ext) - a.startsWith(ext));

// ------------------------------------------------------------------ Suite.swift
const str = JSON.stringify;
const list = (a) => `[${a.map(str).join(', ')}]`;
fs.writeFileSync(path.join(SHARED, 'Suite.swift'), `// Written by mobile/ios/generate.mjs: do not edit by hand.
import Foundation

struct SuiteApp: Identifiable, Hashable {
    let id: String, name: String, shortEn: String, shortIt: String
    let color: UInt32, background: UInt32
    var short: String { Suite.italian ? shortIt : shortEn }
}

enum Suite {
    static let host = "www.savoffice.eu"
    static let origin = "https://" + host
    static let italian = Bundle.main.preferredLocalizations.first == "it"
    static let apps: [SuiteApp] = [
${catalog.map((a) => `        SuiteApp(id: ${str(a.slug)}, name: ${str(a.name)}, shortEn: ${str(a.en.short)}, shortIt: ${str(a.it.short)}, color: 0x${a.color.slice(1).toUpperCase()}, background: 0x${(manifest(a.slug).background_color || '#f6f4f9').slice(1).toUpperCase()}),`).join('\n')}
    ]
    static let camera: Set<String> = ${list(CAMERA)}
    static let microphone: Set<String> = ${list(MIC)}
    /// The apps that open a file, by extension: first the one it is made for.
    static let opens: [String: [String]] = [
${Object.keys(opens).sort().map((e) => `        ${str(e)}: ${list(opens[e])},`).join('\n')}
    ]
    /// The apps that have an app of their own too.
    static let single: Set<String> = ${list(Object.keys(SINGLE))}
    /// In one of those, its app; nil in SavOffice, which has them all.
    static let alone = (Bundle.main.object(forInfoDictionaryKey: "SavOfficeApp") as? String).flatMap(app)
    static func app(_ id: String) -> SuiteApp? { apps.first { $0.id == id } }
}
`);

// ------------------------------------------------------------------ Info.plist
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const plist = (v, t = '') => {
  const n = t + '\t';
  if (Array.isArray(v)) return `<array>\n${v.map((x) => n + plist(x, n)).join('\n')}\n${t}</array>`;
  if (typeof v === 'boolean') return `<${v}/>`;
  if (typeof v === 'number') return `<integer>${v}</integer>`;
  if (typeof v === 'object') return `<dict>\n${Object.entries(v).map(([k, x]) => `${n}<key>${esc(k)}</key>\n${n}${plist(x, n)}`).join('\n')}\n${t}</dict>`;
  return `<string>${esc(v)}</string>`;
};
const type = ([ext, mime]) => ({
  UTTypeIdentifier: id(ext), UTTypeDescription: ext === ext.toLowerCase() && own[ext] ? `SavOffice .${ext}` : `.${ext}`,
  UTTypeConformsTo: ['public.data', 'public.content'], UTTypeTagSpecification: { 'public.filename-extension': [ext], 'public.mime-type': [mime] },
});
const SAY = { // why something of the device is asked: [English, Italian]
  face: ['Face ID opens your Vault in the place of the PIN.', 'Face ID apre il tuo Vault al posto del PIN.'],
  camera: ['The camera takes the pictures you add.', 'La fotocamera scatta le immagini che aggiungi.'],
  video: ['The microphone records the sound of the videos you take.', 'Il microfono registra l’audio dei video che giri.'],
  photos: ['The pictures you save go in your photo library.', 'Le immagini che salvi vanno nella tua libreria foto.'],
};
const used = Object.fromEntries(Object.entries(SINGLE).map(([slug, a]) => [slug, {
  ...(a.vault && { NSFaceIDUsageDescription: SAY.face }),
  NSCameraUsageDescription: a.camera || SAY.camera,
  ...(a.video && { NSMicrophoneUsageDescription: SAY.video }),
  NSPhotoLibraryAddUsageDescription: SAY.photos,
}]));
used.savoffice = {
  NSFaceIDUsageDescription: SAY.face,
  NSCameraUsageDescription: ['The camera reads the QR codes of SavAuthenticator, records the video messages of SavChats and takes the pictures you add.', 'La fotocamera legge i codici QR di SavAuthenticator, registra i videomessaggi di SavChats e scatta le immagini che aggiungi.'],
  NSMicrophoneUsageDescription: ['The microphone records the voice messages of SavChats and the sound of the videos you take.', 'Il microfono registra i messaggi vocali di SavChats e l’audio dei video che giri.'],
  NSPhotoLibraryAddUsageDescription: SAY.photos,
  NSLocationWhenInUseUsageDescription: ['The place is added to what you write only when you ask for it.', 'Il luogo si aggiunge a quello che scrivi solo quando lo chiedi tu.'],
};

const bundle = (slug) => `com.saverio.${slug}`;
/** What the app and its widgets both need: the keychain they share (Shared/Keep.swift) and the links of the widgets (Shared/Place.swift). */
const both = (slug) => ({ SavOfficeGroup: `$(AppIdentifierPrefix)${bundle(slug)}.shared`, SavOfficeScheme: bundle(slug), ...(slug !== 'savoffice' && { SavOfficeApp: slug }), ITSAppUsesNonExemptEncryption: false });
const info = (slug) => {
  const all = slug === 'savoffice', mine = (o) => Object.entries(o).filter(([ext]) => all || opens[ext].includes(slug)).sort();
  const own_ = mine(own), others_ = mine(others);
  return {
    CFBundleDisplayName: all ? 'SavOffice' : catalog.find((a) => a.slug === slug).name,
    ...both(slug),
    LSApplicationCategoryType: `public.app-category.${(SINGLE[slug] || SUITE).category}`,
    CFBundleURLTypes: [{ CFBundleURLName: bundle(slug), CFBundleURLSchemes: [bundle(slug)] }], // not savoffice:, which is of SavOffice for Mac (desktop/)
    LSApplicationQueriesSchemes: ['savoffice', ...Object.keys(SINGLE)].filter((x) => x !== slug).concat('savaccount').map(bundle), // savaccount: its app signs in (SavAccount.swift)
    ...((own_.length || others_.length) && {
      CFBundleDocumentTypes: [
        ...(own_.length ? [{ CFBundleTypeName: 'SavOffice', LSHandlerRank: 'Owner', LSItemContentTypes: own_.map(([e]) => id(e)) }] : []),
        ...(all || others_.length ? [{ CFBundleTypeName: 'Document', LSHandlerRank: 'Alternate', LSItemContentTypes: [...(all ? [...known].sort() : []), ...others_.map(([e]) => id(e))] }] : []),
      ],
      // the types are of SavOffice: a single app knows them also where SavOffice is not installed
      [all ? 'UTExportedTypeDeclarations' : 'UTImportedTypeDeclarations']: own_.map(type),
      ...(all ? { UTImportedTypeDeclarations: others_.map(type) } : {}),
      LSSupportsOpeningDocumentsInPlace: true, // read once and copied (Incoming.swift)
    }),
    // the pages may use a service worker (the apps work offline) only on these domains, and the web view goes nowhere else
    WKAppBoundDomains: ['savoffice.eu', 'savaccount.eu'],
    ...((all || SINGLE[slug].audio) && { UIBackgroundModes: ['audio'] }), // the episodes of SavPodcasts go on with the screen off
    ...Object.fromEntries(Object.entries(used[slug]).map(([k, v]) => [k, v[0]])),
    UIApplicationSceneManifest: {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: { UIWindowSceneSessionRoleApplication: [{ UISceneConfigurationName: 'Default', UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate' }] },
    },
    UILaunchScreen: { UIColorName: 'HomeBackground' },
  };
};
const write = (name, v) => fs.writeFileSync(path.join(HERE, name), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- Written by mobile/ios/generate.mjs: do not edit by hand. -->
<plist version="1.0">
${plist(v)}
</plist>
`);
fs.mkdirSync(path.join(HERE, 'Config'), { recursive: true });
const SLUGS = ['savoffice', ...Object.keys(SINGLE)];
// a single app has the types that are not of SavOffice too, in the same list
const infoOf = (slug) => {
  const i = info(slug);
  if (slug !== 'savoffice' && i.UTImportedTypeDeclarations) i.UTImportedTypeDeclarations.push(...Object.entries(others).filter(([e]) => opens[e].includes(slug)).sort().map(type));
  return i;
};
for (const slug of SLUGS) {
  write(`Config/${slug}.plist`, infoOf(slug));
  write(`Config/${slug}-Widgets.plist`, { CFBundleDisplayName: infoOf(slug).CFBundleDisplayName, ...both(slug), NSExtension: { NSExtensionPointIdentifier: 'com.apple.widgetkit-extension' } });
  // the first group is the app's own: what does not say its group (the key of the Vault) stays there, out of the reach of the widgets
  const mine = `$(AppIdentifierPrefix)${bundle(slug)}`, shared = mine + '.shared', box = { 'com.apple.security.app-sandbox': true, 'com.apple.security.network.client': true };
  write(`Config/${slug}.entitlements`, { 'keychain-access-groups': [mine, shared] });
  write(`Config/${slug}-Widgets.entitlements`, { 'keychain-access-groups': [shared] });
  write(`Config/${slug}-Mac.entitlements`, { ...box, 'com.apple.security.files.user-selected.read-write': true, 'com.apple.security.print': true, ...(slug === 'savoffice' && { 'com.apple.security.personal-information.location': true }), 'keychain-access-groups': [mine, shared] });
  write(`Config/${slug}-Widgets-Mac.entitlements`, { ...box, 'keychain-access-groups': [shared] });
  const it = path.join(HERE, 'Apps', slug, 'it.lproj');
  fs.mkdirSync(it, { recursive: true });
  fs.writeFileSync(path.join(it, 'InfoPlist.strings'), Object.entries(used[slug]).map(([k, v]) => `"${k}" = "${v[1]}";\n`).join(''));
}

// ------------------------------------------------------------------ the previews in Files (../quicklook)
const shows = Object.keys(own).sort().map(id);
const extension = (point, main, more) => ({
  CFBundleDisplayName: 'SavOffice',
  NSExtension: { NSExtensionPointIdentifier: `com.apple.quicklook.${point}`, NSExtensionPrincipalClass: main, NSExtensionAttributes: { QLSupportedContentTypes: shows, ...more } },
});
write('Config/Preview.plist', extension('preview', 'PreviewController', { QLSupportsSearchableItems: false }));
write('Config/Thumbnail.plist', extension('thumbnail', 'ThumbnailProvider', { QLThumbnailMinimumDimension: 0 }));

// ------------------------------------------------------------------ pictures and colours
const INFO = { author: 'xcode', version: 1 };
const DARK = [{ appearance: 'luminosity', value: 'dark' }];
const json = (dir, v) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'Contents.json'), JSON.stringify({ ...v, info: INFO }, null, 2) + '\n'); };
json(ASSETS, {});
for (const { slug } of catalog) {
  const dir = path.join(ASSETS, `${slug}.imageset`);
  json(dir, { images: [{ idiom: 'universal', filename: 'icon.png' }] });
  fs.copyFileSync(path.join(ROOT, 'mobile/android/savoffice/app/src/main/res/drawable-nodpi', `grid_${slug}.png`), path.join(dir, 'icon.png'));
}
const sav = path.join(ASSETS, 'SavAccount.imageset');
fs.mkdirSync(sav, { recursive: true });
fs.copyFileSync(path.join(ROOT, 'identity/savaccount.svg'), path.join(sav, 'savaccount.svg'));
fs.writeFileSync(path.join(sav, 'Contents.json'), JSON.stringify({ images: [{ idiom: 'universal', filename: 'savaccount.svg' }], info: { author: 'xcode', version: 1 }, properties: { 'preserves-vector-representation': true } }, null, 2) + '\n');
const logo = path.join(ASSETS, 'Logo.imageset');
json(logo, { images: [{ idiom: 'universal', filename: 'logo.svg' }, { idiom: 'universal', filename: 'logo-dark.svg', appearances: DARK }], properties: { 'preserves-vector-representation': true } });
fs.copyFileSync(path.join(ROOT, 'assets/brand/savoffice-lockup.svg'), path.join(logo, 'logo.svg'));
fs.copyFileSync(path.join(ROOT, 'assets/brand/savoffice-lockup-dark.svg'), path.join(logo, 'logo-dark.svg'));
// the colours of SavOffice for Android (mobile/android/hub)
const colour = (hex) => ({ 'color-space': 'srgb', components: { red: `0x${hex.slice(0, 2)}`, green: `0x${hex.slice(2, 4)}`, blue: `0x${hex.slice(4, 6)}`, alpha: '1.000' } });
for (const [name, light, dark] of [['HomeBackground', 'F6F4F9', '14161B'], ['Surface', 'FFFFFF', '1E2229'], ['Title', '1B1724', 'ECE8F3'], ['Muted', '625B70', 'A9A3B5'], ['AccentColor', '6A3FE0', 'A58BFF']]) {
  json(path.join(ASSETS, `${name}.colorset`), { colors: [{ idiom: 'universal', color: colour(light) }, { idiom: 'universal', color: colour(dark), appearances: DARK }] });
}

// ------------------------------------------------------------------ the day in a widget (Agenda/agenda.js)
// the modules of SavCalendar, one after the other without imports and exports: JavaScriptCore has no modules
const bare = (f) => fs.readFileSync(path.join(ROOT, 'savcalendar/assets', f), 'utf8').replace(/^import [^;]*;\s*$/gm, '').replace(/^export (?=(async )?(function|const|let|class))/gm, '').replace(/^export \{[^}]*\};?\s*$/gm, '');
fs.writeFileSync(path.join(HERE, 'Agenda/calendar.js'), `// Written by mobile/ios/generate.mjs from savcalendar/assets/time.js and rrule.js and from Agenda/agenda.js: do not edit by hand.\nvar getLang = () => LANG, LANG = 'en';\n${bare('time.js')}\nconst { expand } = (() => {\n${bare('rrule.js')}\nreturn { expand };\n})();\n${fs.readFileSync(path.join(HERE, 'Agenda/agenda.js'), 'utf8')}`);

// ------------------------------------------------------------------ the Xcode project
const uid = (s) => createHash('sha256').update('savoffice ' + s).digest('hex').slice(0, 24).toUpperCase();
const q = (v) => (Array.isArray(v) ? `(${v.map((x) => q(x) + ', ').join('')})` : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${q(k)} = ${q(x)}; `).join('')}}` : /^[A-Za-z0-9_./]+$/.test(String(v)) ? String(v) : JSON.stringify(String(v)));
const objects = {};
const add = (key, isa, o) => { const i = uid(key); objects[i] = { isa, ...o }; return i; };
const yes = 'YES', no = 'NO';
const configs = (key, debug, release = debug) => add(key + ' configs', 'XCConfigurationList', {
  buildConfigurations: [add(key + ' Debug', 'XCBuildConfiguration', { buildSettings: debug, name: 'Debug' }), add(key + ' Release', 'XCBuildConfiguration', { buildSettings: release, name: 'Release' })],
  defaultConfigurationIsVisible: 0, defaultConfigurationName: 'Release',
});
const folder = (p) => add('folder ' + p, 'PBXFileSystemSynchronizedRootGroup', { path: p, sourceTree: '<group>' });
const file = (p, kind, root = '<group>') => add('file ' + p, 'PBXFileReference', { lastKnownFileType: kind, name: path.basename(p), path: p, sourceTree: root });
const phase = (key, isa, files = [], more = {}) => add(key, isa, { buildActionMask: 2147483647, files, runOnlyForDeploymentPostprocessing: 0, ...more });
const inBuild = (key, fileRef, settings) => add(key, 'PBXBuildFile', { fileRef, ...(settings && { settings }) });
const PROJECT = uid('project');
const target = (name, kind, { folders = [], sources = [], resources = [], phases = [], extensions = [], debug, release = debug }) => {
  const app = kind === 'application';
  const product = add('product ' + name, 'PBXFileReference', { explicitFileType: app ? 'wrapper.application' : 'wrapper.app-extension', includeInIndex: 0, path: `${name}.${app ? 'app' : 'appex'}`, sourceTree: 'BUILT_PRODUCTS_DIR' });
  const embed = extensions.length ? [phase(name + ' embed', 'PBXCopyFilesBuildPhase', extensions.map((x) => inBuild(`${name} embeds ${x}`, uid('product ' + x), { ATTRIBUTES: ['RemoveHeadersOnCopy'] })), { dstPath: '', dstSubfolderSpec: 13, name: 'Embed Foundation Extensions' })] : [];
  const i = add('target ' + name, 'PBXNativeTarget', {
    buildConfigurationList: configs(name, debug, release),
    buildPhases: [phase(name + ' sources', 'PBXSourcesBuildPhase', sources.map((f) => inBuild(`${name} compiles ${f}`, f))), phase(name + ' frameworks', 'PBXFrameworksBuildPhase'), phase(name + ' resources', 'PBXResourcesBuildPhase', resources.map((f) => inBuild(`${name} has ${f}`, f))), ...phases, ...embed],
    buildRules: [],
    dependencies: extensions.map((x) => add(`${name} needs ${x}`, 'PBXTargetDependency', { target: uid('target ' + x), targetProxy: add(`${name} proxy ${x}`, 'PBXContainerItemProxy', { containerPortal: PROJECT, proxyType: 1, remoteGlobalIDString: uid('target ' + x), remoteInfo: x }) })),
    ...(folders.length && { fileSystemSynchronizedGroups: folders }),
    name, productName: name, productReference: product, productType: `com.apple.product-type.${kind}`,
  });
  return { i, product };
};
const mac = (entitlements) => ({ SUPPORTS_MACCATALYST: yes, DERIVE_MACCATALYST_PRODUCT_BUNDLE_IDENTIFIER: no, 'CODE_SIGN_ENTITLEMENTS[sdk=macosx*]': `Config/${entitlements}-Mac.entitlements`, 'ENABLE_HARDENED_RUNTIME[sdk=macosx*]': yes });
const common = (slug) => { const a = SINGLE[slug] || SUITE; return { CODE_SIGN_STYLE: 'Automatic', CURRENT_PROJECT_VERSION: a.build, MARKETING_VERSION: a.version, GENERATE_INFOPLIST_FILE: yes, PRODUCT_NAME: '$(TARGET_NAME)', SWIFT_VERSION: '5.0', TARGETED_DEVICE_FAMILY: '1,2,6' }; };
const extensionOf = (slug, plistName, idEnd) => ({ ...common(slug), APPLICATION_EXTENSION_API_ONLY: yes, INFOPLIST_FILE: `Config/${plistName}.plist`, LD_RUNPATH_SEARCH_PATHS: ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks'], PRODUCT_BUNDLE_IDENTIFIER: `${bundle(slug)}.${idEnd}`, SKIP_INSTALL: yes });
const APP_CODE = folder('SavOffice'), SHARED_CODE = folder('Shared'), WIDGETS = folder('Widgets');
const calendarFile = file('Agenda/calendar.js', 'sourcecode.javascript', 'SOURCE_ROOT');
const quick = Object.fromEntries(['PreviewPage', 'PreviewController', 'ThumbnailProvider'].map((n) => [n, file(`../quicklook/${n}.swift`, 'sourcecode.swift', 'SOURCE_ROOT')]));
const targets = [], groups = [APP_CODE, SHARED_CODE, WIDGETS];
const scheme = (name) => {
  const ref = `<BuildableReference BuildableIdentifier = "primary" BlueprintIdentifier = "${uid('target ' + name)}" BuildableName = "${name}.app" BlueprintName = "${name}" ReferencedContainer = "container:SavOffice.xcodeproj"></BuildableReference>`;
  const dir = path.join(HERE, 'SavOffice.xcodeproj/xcshareddata/xcschemes');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name + '.xcscheme'), `<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion = "2700" version = "1.7">
   <BuildAction parallelizeBuildables = "YES" buildImplicitDependencies = "YES">
      <BuildActionEntries>
         <BuildActionEntry buildForTesting = "YES" buildForRunning = "YES" buildForProfiling = "YES" buildForArchiving = "YES" buildForAnalyzing = "YES">
            ${ref}
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <LaunchAction buildConfiguration = "Debug" selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB" allowLocationSimulation = "YES">
      <BuildableProductRunnable runnableDebuggingMode = "0">
         ${ref}
      </BuildableProductRunnable>
   </LaunchAction>
   <ArchiveAction buildConfiguration = "Release" revealArchiveInOrganizer = "YES"></ArchiveAction>
</Scheme>
`);
};
for (const slug of SLUGS) {
  const all = slug === 'savoffice', name = infoOf(slug).CFBundleDisplayName, widgets = name + 'Widgets', flag = slug.toUpperCase();
  const w = { ...extensionOf(slug, slug + '-Widgets', 'widgets'), CODE_SIGN_ENTITLEMENTS: `Config/${slug}-Widgets.entitlements`, ...mac(slug + '-Widgets'), ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME: 'AccentColor', SWIFT_ACTIVE_COMPILATION_CONDITIONS: `$(inherited) ${flag}` };
  const extensions = [target(widgets, 'app-extension', { folders: [SHARED_CODE, WIDGETS], resources: all ? [calendarFile] : [], debug: w })];
  if (all) {
    for (const [n, main] of [['Preview', 'PreviewController'], ['Thumbnail', 'ThumbnailProvider']]) extensions.push(target(n, 'app-extension', { sources: [quick.PreviewPage, quick[main]], debug: { ...extensionOf(slug, n, n.toLowerCase()), ...mac('Preview'), ENABLE_USER_SCRIPT_SANDBOXING: yes } }));
  }
  const own_ = folder('Apps/' + slug);
  groups.push(own_);
  const main = target(name, 'application', {
    folders: [APP_CODE, SHARED_CODE, own_],
    extensions: all ? [widgets, 'Preview', 'Thumbnail'] : [widgets],
    phases: all ? [phase('quicklook page', 'PBXShellScriptBuildPhase', [], { alwaysOutOfDate: 1, name: 'Quick Look page', outputPaths: [], shellPath: '/bin/sh', shellScript: 'export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"\nnode "$SRCROOT/../quicklook/build.mjs" "$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/quicklook"\n' })] : [],
    debug: {
      ...common(slug), ASSETCATALOG_COMPILER_APPICON_NAME: 'AppIcon', ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME: 'AccentColor', ENABLE_USER_SCRIPT_SANDBOXING: no,
      CODE_SIGN_ENTITLEMENTS: `Config/${slug}.entitlements`, ...mac(slug), SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD: no, INFOPLIST_FILE: `Config/${slug}.plist`,
      INFOPLIST_KEY_UISupportedInterfaceOrientations_iPad: 'UIInterfaceOrientationPortrait UIInterfaceOrientationPortraitUpsideDown UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight',
      INFOPLIST_KEY_UISupportedInterfaceOrientations_iPhone: 'UIInterfaceOrientationPortrait UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight',
      LD_RUNPATH_SEARCH_PATHS: ['$(inherited)', '@executable_path/Frameworks'], PRODUCT_BUNDLE_IDENTIFIER: bundle(slug),
    },
  });
  targets.push(main, ...extensions);
  scheme(name);
}
const group = (key, o) => add('group ' + key, 'PBXGroup', { ...o, sourceTree: '<group>' });
const base = { ALWAYS_SEARCH_USER_PATHS: no, CLANG_ENABLE_MODULES: yes, ENABLE_USER_SCRIPT_SANDBOXING: yes, IPHONEOS_DEPLOYMENT_TARGET: '17.0', SDKROOT: 'iphoneos' };
const products = group('Products', { children: targets.map((x) => x.product), name: 'Products' });
objects[PROJECT] = {
  isa: 'PBXProject', attributes: { BuildIndependentTargetsInParallel: 1, LastUpgradeCheck: 2700 },
  buildConfigurationList: configs('project', { ...base, DEBUG_INFORMATION_FORMAT: 'dwarf', ENABLE_TESTABILITY: yes, ONLY_ACTIVE_ARCH: yes, SWIFT_ACTIVE_COMPILATION_CONDITIONS: 'DEBUG', SWIFT_OPTIMIZATION_LEVEL: '-Onone' }, { ...base, DEBUG_INFORMATION_FORMAT: 'dwarf-with-dsym', SWIFT_COMPILATION_MODE: 'wholemodule', VALIDATE_PRODUCT: yes }),
  developmentRegion: 'en', hasScannedForEncodings: 0, knownRegions: ['en', 'it', 'Base'],
  mainGroup: group('main', { children: [...groups, calendarFile, group('Quick Look', { children: Object.values(quick), name: 'Quick Look' }), products] }),
  preferredProjectObjectVersion: 77, productRefGroup: products, projectDirPath: '', projectRoot: '', targets: targets.map((x) => x.i),
};
fs.writeFileSync(path.join(HERE, 'SavOffice.xcodeproj/project.pbxproj'), `// !$*UTF8*$!
// Written by mobile/ios/generate.mjs: do not edit by hand.
{
	archiveVersion = 1;
	classes = {};
	objectVersion = 77;
	objects = {
${Object.entries(objects).map(([k, v]) => `\t\t${k} = ${q(v)};`).join('\n')}
	};
	rootObject = ${PROJECT};
}
`);
console.log(`${catalog.length} apps, ${Object.keys(opens).length} extensions`);
