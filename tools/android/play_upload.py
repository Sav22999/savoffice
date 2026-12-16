"""
Uploads a signed .aab to Google Play Console as a DRAFT release (nothing is sent for review, nothing reaches users):
    python3 tools/android/play_upload.py <app folder> <file.aab> <track>        track: production | internal
Used by .github/workflows/savoffice-android.yml. Needs the environment variable PLAY_SERVICE_ACCOUNT_JSON (the JSON key of
a Google Cloud service account invited to Play Console with release permission on the app) and the official Google
libraries (pip install google-api-python-client google-auth).
The package name comes from <app>/android/app/build.gradle.kts (for the apps of SavOffice:
mobile/android/<app>/app/build.gradle.kts), the release notes (en-US, it-IT) from the newest entry of
<app>/releases.js (SavOffice: mobile/android/releases.js, the same for the whole suite; the app with all of them in it:
mobile/android/hub/releases.js), cut to the 500 characters Play allows.
    python3 tools/android/play_upload.py <app folder> --notes      prints the notes only (no upload, no key needed)
    python3 tools/android/play_upload.py <app folder> --markdown   the full notes in Markdown, for the GitHub release
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
LANGS = {'en-US': 'en', 'it-IT': 'it'}
LIMIT = 500


SAVOFFICE = os.path.join(ROOT, 'mobile', 'android')


def project(app):
    """The Android project of an app: mobile/android/<app> for the apps of SavOffice, <app>/android otherwise."""
    suite = os.path.join(SAVOFFICE, app)
    return suite if os.path.exists(os.path.join(suite, 'app', 'build.gradle.kts')) else os.path.join(ROOT, app, 'android')


def package(app):
    s = open(os.path.join(project(app), 'app', 'build.gradle.kts'), encoding='utf-8').read()
    m = re.search(r'applicationId\s*=\s*"([^"]+)"', s)
    if not m:
        raise SystemExit(f'{app}: no applicationId in build.gradle.kts')
    return m.group(1)


def version_code(app):
    s = open(os.path.join(project(app), 'app', 'build.gradle.kts'), encoding='utf-8').read()
    return int(re.search(r'versionCode\s*=\s*(\d+)', s).group(1))


def newest(app):
    """The newest entry of <app>/releases.js ({version, notes: {en: [...], it: [...]}}), or None."""
    path = os.path.join(ROOT, app, 'releases.js')
    if project(app).startswith(SAVOFFICE):
        # SavOffice, the app with all the others in it, has notes of its own
        path = os.path.join(SAVOFFICE, 'hub' if app == 'savoffice' else '', 'releases.js')
    if not os.path.exists(path):
        return None
    # releases.js is either "const RELEASES = [...]" or "window.XReleases = [...]": run it in an empty sandbox
    js = ("const vm=require('vm'),fs=require('fs');const c={window:{}};"
          "vm.runInNewContext(fs.readFileSync(process.argv[1],'utf8')+"
          "';__R=(typeof RELEASES!==\"undefined\")?RELEASES:Object.values(window).find(Array.isArray);',c);"
          "process.stdout.write(JSON.stringify(c.__R&&c.__R[0]||null))")
    return json.loads(subprocess.run(['node', '-e', js, path], capture_output=True, text=True, check=True).stdout or 'null')


def markdown(app):
    """The newest release's notes in full (no 500-character cut), English then Italian, for the GitHub release."""
    n = (newest(app) or {}).get('notes', {})
    parts = []
    for lang, head in (('en', "What's new"), ('it', 'Novità')):
        lines = n.get(lang) or []
        if lines:
            parts.append(f'### {head}\n\n' + '\n'.join('- ' + line.strip() for line in lines))
    return '\n\n'.join(parts)


def notes(app):
    """The notes of the newest release of the game, per Play language: bullet points while they fit in 500 characters."""
    latest = newest(app)
    out = {}
    for play, lang in LANGS.items():
        lines = (latest or {}).get('notes', {}).get(lang) or (latest or {}).get('notes', {}).get('en') or []
        text = ''
        for line in lines:
            nxt = (text + '\n' if text else '') + '• ' + line.strip()
            if len(nxt) > LIMIT:
                break
            text = nxt
        if text:
            out[play] = text
    return out


def upload(app, aab, track):
    from google.oauth2 import service_account
    from googleapiclient.discovery import build
    from googleapiclient.errors import HttpError
    from googleapiclient.http import MediaFileUpload

    raw = os.environ.get('PLAY_SERVICE_ACCOUNT_JSON', '')
    if not raw.strip():
        raise SystemExit('PLAY_SERVICE_ACCOUNT_JSON is empty: add the secret first')
    creds = service_account.Credentials.from_service_account_info(json.loads(raw), scopes=['https://www.googleapis.com/auth/androidpublisher'])
    api = build('androidpublisher', 'v3', credentials=creds, cache_discovery=False).edits()
    pkg, code = package(app), version_code(app)

    edit = api.insert(packageName=pkg, body={}).execute()['id']
    try:
        media = MediaFileUpload(aab, mimetype='application/octet-stream', resumable=True)
        uploaded = api.bundles().upload(packageName=pkg, editId=edit, media_body=media).execute()
        if int(uploaded['versionCode']) != code:
            raise SystemExit(f'{app}: the bundle has versionCode {uploaded["versionCode"]}, build.gradle.kts says {code}')
        release = {'versionCodes': [str(code)], 'status': 'draft'}
        n = notes(app)
        if n:
            release['releaseNotes'] = [{'language': k, 'text': v} for k, v in n.items()]
        api.tracks().update(packageName=pkg, editId=edit, track=track, body={'track': track, 'releases': [release]}).execute()
        try:
            api.commit(packageName=pkg, editId=edit).execute()
        except HttpError as e:
            # Some apps (e.g. with other changes pending in Play Console) refuse an automatic "send for review": a draft never
            # needs one, so commit without it
            if 'changesNotSentForReview' not in str(e):
                raise
            api.commit(packageName=pkg, editId=edit, changesNotSentForReview=True).execute()
    except HttpError as e:
        try:
            api.delete(packageName=pkg, editId=edit).execute()
        except Exception:
            pass
        detail = e.content.decode('utf-8', 'replace') if getattr(e, 'content', None) else str(e)
        raise SystemExit(f'{app}: Play Console refused the upload: {detail[:600]}')
    print(f'{app}: {pkg} versionCode {code} uploaded to Play Console, draft release on the "{track}" track')


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[2] == '--notes':
        print(json.dumps({'package': package(sys.argv[1]), 'versionCode': version_code(sys.argv[1]), 'notes': notes(sys.argv[1])}, ensure_ascii=False, indent=1))
    elif len(sys.argv) == 3 and sys.argv[2] == '--markdown':
        print(markdown(sys.argv[1]))
    elif len(sys.argv) == 4 and sys.argv[3] in ('production', 'internal'):
        upload(*sys.argv[1:])
    else:
        raise SystemExit(__doc__)
