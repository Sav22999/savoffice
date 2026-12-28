/*
 * SavOffice for Mac — makes the DMG: npm run dist.
 * The app is put together outside the repository (in the temporary folder of the system): the repository may sit in a
 * folder kept by iCloud (Documents), which keeps adding Finder attributes to the files, and codesign refuses them.
 * With a Developer ID and the access to Apple's notary (README), the app and the DMG are signed, notarized and stapled.
 * Only the finished DMGs (to install) and ZIPs (for the updates of the installed app) come back, into dist/.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const here = path.join(__dirname, '..');
const bin = (n) => path.join(here, 'node_modules', '.bin', n);
const run = (cmd, args) => execFileSync(cmd, args, { cwd: here, stdio: 'inherit' });
const out = path.join(os.tmpdir(), 'savoffice-dist');

run(process.execPath, [path.join(__dirname, 'prepare.js'), '--catalog']);
run(bin('electron'), [path.join(__dirname, 'brand.js')]);
fs.rmSync(out, { recursive: true, force: true });
// Signed with a Developer ID when there is one in the keychain (then macOS trusts it on every Mac, once notarized), ad hoc
// otherwise (tools/adhoc-sign.js: trusted only where it was built, elsewhere "Open Anyway" the first time)
let devId = '';
try { devId = (execFileSync('security', ['find-identity', '-v', '-p', 'codesigning'], { encoding: 'utf8' }).match(/"(Developer ID Application: [^"]+)"/) || [])[1] || ''; } catch { /* no keychain */ }
// notarization by Apple: an App Store Connect API key, or an Apple ID with an app-specific password (README)
const notarize = !!(process.env.APPLE_API_KEY && process.env.APPLE_API_KEY_ID && process.env.APPLE_API_ISSUER) || !!(process.env.APPLE_ID && process.env.APPLE_APP_SPECIFIC_PASSWORD && process.env.APPLE_TEAM_ID) || !!process.env.APPLE_KEYCHAIN_PROFILE;
const signing = devId
  ? ['--config.mac.hardenedRuntime=true', `--config.mac.notarize=${notarize}`]
  : ['--config.mac.identity=null', '--config.mac.hardenedRuntime=false', '--config.mac.notarize=false'];
console.log(devId ? `\n  Signing with ${devId}${notarize ? ', notarized by Apple' : ' (NOT notarized: set the APPLE_… variables, README)'}\n` : '\n  No Developer ID in the keychain: signed ad hoc (macOS will warn on other Macs, README)\n');
run(bin('electron-builder'), ['--config', 'electron-builder.config.js', '--mac', 'dmg', 'zip', '--arm64', '--x64', `--config.directories.output=${out}`, ...signing]); // Apple silicon and Intel; the ZIPs are for the updates (updater.js)
// what is about to go out must carry the signature of the Developer ID (and nothing may have changed it on the way)
if (devId) for (const d of fs.readdirSync(out).filter((d) => /^mac(-arm64)?$/.test(d))) {
  const app = path.join(out, d, 'SavOffice.app');
  run('codesign', ['--verify', '--deep', '--strict', app]);
  if (!(spawnSync('codesign', ['-dvv', app], { encoding: 'utf8' }).stderr || '').includes(`Authority=${devId}`)) throw new Error(`${app} is not signed with ${devId}`);
  if (notarize) run('xcrun', ['stapler', 'validate', app]);
}
// The app inside is notarized and stapled by electron-builder; the DMG too, so that it opens without questions, even without
// a connection
if (devId && notarize) {
  const E = process.env;
  const who = E.APPLE_KEYCHAIN_PROFILE ? ['--keychain-profile', E.APPLE_KEYCHAIN_PROFILE]
    : E.APPLE_API_KEY ? ['--key', E.APPLE_API_KEY, '--key-id', E.APPLE_API_KEY_ID, '--issuer', E.APPLE_API_ISSUER]
      : ['--apple-id', E.APPLE_ID, '--password', E.APPLE_APP_SPECIFIC_PASSWORD, '--team-id', E.APPLE_TEAM_ID];
  for (const f of fs.readdirSync(out).filter((f) => /^SavOffice-(arm64|x64)\.dmg$/.test(f))) {
    const dmg = path.join(out, f);
    run('codesign', ['--force', '--timestamp', '--sign', devId, dmg]);
    console.log(`\n  ${f}: sent to Apple to be notarized…`);
    const r = JSON.parse(execFileSync('xcrun', ['notarytool', 'submit', dmg, ...who, '--wait', '--output-format', 'json'], { encoding: 'utf8' }));
    if (r.status !== 'Accepted') throw new Error(`${f}: ${r.status} (xcrun notarytool log ${r.id})`);
    run('xcrun', ['stapler', 'staple', dmg]);
  }
}
fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
for (const f of fs.readdirSync(out).filter((f) => /^SavOffice-(arm64|x64)\.(dmg|zip)$/.test(f))) {
  fs.copyFileSync(path.join(out, f), path.join(here, 'dist', f));
  console.log('\n  ' + (f.endsWith('.zip') ? 'ZIP' : 'DMG') + ': ' + path.join(here, 'dist', f));
}
