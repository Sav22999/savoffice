/*
 * SavOffice for Mac — the previews of the files of SavOffice in the Finder (.savdoc, .savspr…): the two Quick Look extensions
 * of ../mobile/quicklook, put into SavOffice.app after electron-builder has made it and before it is signed (afterPack).
 *   Contents/PlugIns/Preview.appex, Thumbnail.appex   compiled here with swiftc (the command line tools of Xcode)
 *   Contents/Resources/quicklook                      the page that draws, with the modules of the apps (build.mjs)
 *   Info.plist of the app                             the types of the files, known also when their app is not installed
 * An extension is signed here, with its own entitlements (the sandbox, without which macOS does not load it): the signing of
 * electron-builder leaves Contents/PlugIns alone, and does not sign one by one the typefaces of the page (signIgnore): the
 * signature of the app seals both.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const here = path.join(__dirname, '..');
const from = path.join(here, '..', 'mobile', 'quicklook');
const run = (cmd, args, opt = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], ...opt });
const ARCH = { 1: 'x86_64', 3: 'arm64', x64: 'x86_64', arm64: 'arm64' };

/** The formats of SavOffice, [{ext, mime, name}], as the apps of the Mac declare them (src/bundles-mac.js). */
function formats() {
  const catalog = require(path.join(here, 'src', 'catalog.json')), types = require(path.join(here, 'src', 'filetypes.json'));
  const none = ['savconverter', 'savdiary', 'savcompresser', 'savauthenticator']; // no format of their own
  return catalog.filter((a) => !none.includes(a.slug)).flatMap((a) => {
    const ext = 'sav' + a.slug.slice(3, 6), t = (types[a.slug] || []).find((x) => x.ext === ext);
    return t ? [{ ext, mime: t.mime, name: a.name, uti: `eu.illerom.savoffice.${ext}` }] : [];
  });
}

const KINDS = {
  Preview: { point: 'com.apple.quicklook.preview', main: 'PreviewController', frameworks: ['Cocoa', 'QuickLookUI', 'WebKit'], attributes: { QLSupportsSearchableItems: false, QLIsDataBasedPreview: false } },
  Thumbnail: { point: 'com.apple.quicklook.thumbnail', main: 'ThumbnailProvider', frameworks: ['Cocoa', 'QuickLookThumbnailing', 'WebKit'], attributes: { QLThumbnailMinimumDimension: 0 } },
};

/** Puts the extensions into an app. identity: the certificate they are signed with, '-' for an ad hoc signature. */
function add(app, { arch, id, version, identity = '-' }) {
  const contents = path.join(app, 'Contents'), utis = formats();
  execFileSync(process.execPath, [path.join(from, 'build.mjs'), path.join(contents, 'Resources', 'quicklook')], { stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } });
  const plist = path.join(contents, 'Info.plist');
  run('plutil', ['-replace', 'UTImportedTypeDeclarations', '-json', JSON.stringify(utis.map((t) => ({
    UTTypeIdentifier: t.uti, UTTypeDescription: `${t.name} (.${t.ext})`, UTTypeConformsTo: ['public.data', 'public.content'],
    UTTypeTagSpecification: { 'public.filename-extension': [t.ext], ...(t.mime ? { 'public.mime-type': [t.mime] } : {}) },
  }))), plist]);
  for (const [name, k] of Object.entries(KINDS)) {
    const appex = path.join(contents, 'PlugIns', `${name}.appex`), inside = path.join(appex, 'Contents');
    fs.rmSync(appex, { recursive: true, force: true });
    fs.mkdirSync(path.join(inside, 'MacOS'), { recursive: true });
    run('xcrun', ['swiftc', '-O', '-parse-as-library', '-application-extension', '-module-name', name, '-target', `${arch}-apple-macos12.0`,
      ...k.frameworks.flatMap((f) => ['-framework', f]), '-Xlinker', '-e', '-Xlinker', '_NSExtensionMain',
      '-o', path.join(inside, 'MacOS', name), path.join(from, 'PreviewPage.swift'), path.join(from, `${k.main}.swift`)]);
    const info = path.join(inside, 'Info.plist');
    fs.writeFileSync(info, JSON.stringify({
      CFBundleDevelopmentRegion: 'en', CFBundleDisplayName: 'SavOffice', CFBundleExecutable: name, CFBundleIdentifier: `${id}.${name.toLowerCase()}`, CFBundleInfoDictionaryVersion: '6.0',
      CFBundleName: name, CFBundlePackageType: 'XPC!', CFBundleShortVersionString: version, CFBundleVersion: version, CFBundleSupportedPlatforms: ['MacOSX'], LSMinimumSystemVersion: '12.0',
      NSExtension: { NSExtensionPointIdentifier: k.point, NSExtensionPrincipalClass: k.main, NSExtensionAttributes: { QLSupportedContentTypes: utis.map((t) => t.uti), ...k.attributes } },
    }));
    run('plutil', ['-convert', 'xml1', info]);
  }
  run('xattr', ['-cr', app]);
  sign(app, identity);
}

/** Signs the extensions of an app, each with the entitlements it needs. */
function sign(app, identity) {
  for (const name of Object.keys(KINDS)) {
    const appex = path.join(app, 'Contents', 'PlugIns', `${name}.appex`);
    if (!fs.existsSync(appex)) continue;
    run('codesign', ['--force', '--sign', identity, ...(identity === '-' ? [] : ['--timestamp', '--options', 'runtime']), '--entitlements', path.join(__dirname, 'entitlements.quicklook.plist'), appex], { stdio: 'inherit' });
  }
}

/** The Developer ID of the keychain, or ''. */
function developerId() {
  try { return (execFileSync('security', ['find-identity', '-v', '-p', 'codesigning'], { encoding: 'utf8' }).match(/"(Developer ID Application: [^"]+)"/) || [])[1] || ''; } catch { return ''; }
}

exports.add = add;
exports.sign = sign;
exports.developerId = developerId;
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'darwin' || os.platform() !== 'darwin') return;
  const info = ctx.packager.appInfo;
  add(path.join(ctx.appOutDir, `${info.productFilename}.app`), { arch: ARCH[ctx.arch], id: info.id, version: info.version, identity: developerId() || '-' });
  console.log('  • previews for the Finder added');
};
