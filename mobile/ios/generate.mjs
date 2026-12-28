/*
 * SavOffice for iPhone and iPad: what comes from the rest of the repository. Run it after a change to the apps, their icons
 * or the files they open (needs only Node):   node mobile/ios/generate.mjs
 * It writes SavOffice/Suite.swift, Info.plist, those of the two extensions of the previews, the icons of the apps and the logo in SavOffice/Assets.xcassets.
 * The app icon (AppIcon.appiconset) is not touched.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const APP = path.join(HERE, 'SavOffice'), ASSETS = path.join(APP, 'Assets.xcassets');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src/catalog.json'), 'utf8'));
const manifest = (slug) => JSON.parse(fs.readFileSync(path.join(ROOT, slug, 'manifest.webmanifest'), 'utf8'));
/** The apps whose page uses them: the same lists as mobile/android/generate.mjs. */
const CAMERA = ['savauthenticator', 'savchats'], MIC = ['savchats'];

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
fs.writeFileSync(path.join(APP, 'Suite.swift'), `// Written by mobile/ios/generate.mjs: do not edit by hand.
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
const info = {
  CFBundleDisplayName: 'SavOffice',
  LSApplicationCategoryType: 'public.app-category.productivity',
  CFBundleURLTypes: [{ CFBundleURLName: 'com.saverio.savoffice', CFBundleURLSchemes: ['com.saverio.savoffice'] }], // not savoffice:, which is of SavOffice for Mac (desktop/)
  CFBundleDocumentTypes: [
    { CFBundleTypeName: 'SavOffice', LSHandlerRank: 'Owner', LSItemContentTypes: Object.keys(own).sort().map(id) },
    { CFBundleTypeName: 'Document', LSHandlerRank: 'Alternate', LSItemContentTypes: [...[...known].sort(), ...Object.keys(others).sort().map(id)] },
  ],
  UTExportedTypeDeclarations: Object.entries(own).sort().map(type),
  UTImportedTypeDeclarations: Object.entries(others).sort().map(type),
  LSSupportsOpeningDocumentsInPlace: true, // read once and copied (Incoming.swift)
  // the pages may use a service worker (the apps work offline) only on these domains, and the web view goes nowhere else
  WKAppBoundDomains: ['savoffice.eu', 'savaccount.eu'],
  NSFaceIDUsageDescription: 'Face ID opens your Vault in the place of the PIN.',
  NSCameraUsageDescription: 'The camera reads the QR codes of SavAuthenticator and records the video messages of SavChats.',
  NSMicrophoneUsageDescription: 'The microphone records the voice messages of SavChats.',
  NSLocationWhenInUseUsageDescription: 'The place is added to what you write only when you ask for it.',
  UIApplicationSceneManifest: {
    UIApplicationSupportsMultipleScenes: false,
    UISceneConfigurations: { UIWindowSceneSessionRoleApplication: [{ UISceneConfigurationName: 'Default', UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate' }] },
  },
  UILaunchScreen: { UIColorName: 'HomeBackground' },
};
const write = (name, v) => fs.writeFileSync(path.join(HERE, name), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- Written by mobile/ios/generate.mjs: do not edit by hand. -->
<plist version="1.0">
${plist(v)}
</plist>
`);
write('Info.plist', info);

// ------------------------------------------------------------------ the previews in Files (../quicklook)
const shows = Object.keys(own).sort().map(id);
const extension = (point, main, more) => ({
  CFBundleDisplayName: 'SavOffice',
  NSExtension: { NSExtensionPointIdentifier: `com.apple.quicklook.${point}`, NSExtensionPrincipalClass: main, NSExtensionAttributes: { QLSupportedContentTypes: shows, ...more } },
});
write('Preview-Info.plist', extension('preview', 'PreviewController', { QLSupportsSearchableItems: false }));
write('Thumbnail-Info.plist', extension('thumbnail', 'ThumbnailProvider', { QLThumbnailMinimumDimension: 0 }));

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
const logo = path.join(ASSETS, 'Logo.imageset');
json(logo, { images: [{ idiom: 'universal', filename: 'logo.svg' }, { idiom: 'universal', filename: 'logo-dark.svg', appearances: DARK }], properties: { 'preserves-vector-representation': true } });
fs.copyFileSync(path.join(ROOT, 'assets/brand/savoffice-lockup.svg'), path.join(logo, 'logo.svg'));
fs.copyFileSync(path.join(ROOT, 'assets/brand/savoffice-lockup-dark.svg'), path.join(logo, 'logo-dark.svg'));
// the colours of SavOffice for Android (mobile/android/hub)
const colour = (hex) => ({ 'color-space': 'srgb', components: { red: `0x${hex.slice(0, 2)}`, green: `0x${hex.slice(2, 4)}`, blue: `0x${hex.slice(4, 6)}`, alpha: '1.000' } });
for (const [name, light, dark] of [['HomeBackground', 'F6F4F9', '14161B'], ['Surface', 'FFFFFF', '1E2229'], ['Title', '1B1724', 'ECE8F3'], ['Muted', '625B70', 'A9A3B5'], ['AccentColor', '6A3FE0', 'A58BFF']]) {
  json(path.join(ASSETS, `${name}.colorset`), { colors: [{ idiom: 'universal', color: colour(light) }, { idiom: 'universal', color: colour(dark), appearances: DARK }] });
}
console.log(`${catalog.length} apps, ${Object.keys(opens).length} extensions`);
