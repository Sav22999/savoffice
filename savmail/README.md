# SavMail

Free, open web mail, part of **SavOffice**: the email addresses of any provider (Gmail, Outlook, Yahoo, iCloud, Aruba,
Libero, or any IMAP mailbox) in one place. Every address with its own folders, and the folders of all of them together
(inbox, drafts, sent, archive, spam, trash). Read, reply, reply to all, forward with attachments, drafts kept in the
mailbox itself, a name and a signature for each address. The same account as **SavSchedules** and the other apps of
SavOffice. <https://www.savoffice.eu/savmail/>

**Listed** among the apps of SavOffice (the SavOffice button, its page and the portal), and open to search engines.

## How a person uses it

1. Signs in, with SavAccount or email and password (the account of SavOffice).
2. Lands in the app; with no address yet, its page asks for the first one, in three steps (`accountForm` in
   `assets/vault.js`): **provider** (Gmail, Outlook, Yahoo, iCloud, Aruba, Libero, or another one whose servers the
   person writes) → **access** (address and password, or "Continue with Microsoft"; "Check and continue" signs in to IMAP
   and SMTP with `ml.account.test` and saves nothing) → **in SavMail** (name, colour, signature, copy in Sent; "Add to
   SavMail" checks again and keeps it in the vault with `ml.account.add`).
3. Adds more from **Email addresses** (up to 10), reads and writes; on another device the PIN of the same Vault opens
   SavMail. Nothing else does (accounts from before the Vault: a password of a mailbox one last time, then the Vault).

## Stack

- PHP 7.4+ (8.x recommended) with **sodium**, curl, mbstring, openssl, DOM; MySQL 5.7+ / MariaDB 10.3+ (PDO). No PHP
  IMAP extension: `lib/imap.php` is its own client (XOAUTH2, LITERAL+, MOVE, UIDPLUS, SPECIAL-USE).
- **No credentials of its own**: it reads `../savschedules/credentials.php` (same database, same accounts, tables
  `sch_users`…). Its tables are next to them, `sch_ml_*`, created by the API at its first answer. An optional
  `credentials.php` (see `credentials-sample.php`) adds the Microsoft sign-in or an own SavAccount service.
- No build step and no libraries: ES modules in `assets/`. Controls: SavComponents from `../assets/sav/`.
- SavAccount sign-in: `../identity/`. The SavOffice button: `../assets/savoffice/savoffice.js`. The session is shared
  with every app of SavOffice (`SUITE_APPS` of `../identity/suite.php`).

| Path | What |
|------|------|
| `api/index.php` | JSON API (the actions are listed at its top) |
| `lib/vault.php` | **How the addresses are kept: read its top before touching it** |
| `lib/imap.php`, `lib/smtp.php` | IMAP and SMTP clients; `ml_net_check()`: only mail ports, TLS, no local network |
| `lib/mime.php` | Reading messages (charsets, parts, attachments), **making their HTML safe**, writing new ones |
| `lib/mailbox.php` | The addresses in the vault and what the app does with them (folders and roles, lists, messages) |
| `lib/providers.php`, `lib/oauth.php` | Known providers and finding settings; signing in with Microsoft (Outlook) |
| `assets/shell.js` | The frame of every page (bar, side menu with the folders of all addresses and of each one) |
| `assets/mail.js` | The mail: lists (one folder, or a role of every address merged by date), the message, actions |
| `assets/compose.js` | Writing: new, reply, reply all, forward, drafts, attachments |
| `assets/addresses.js`, `vault.js` | The addresses page; the form that connects one; the first page with no address; unlocking |
| `assets/drivevault.js` | The Vault of SavOffice that opens SavMail: its PIN in the browser, the key derived from it, connecting it; making it and changing its PIN is `../savdrive/assets/vaultui.js`, shared by the apps |
| `assets/options.js`, `account.js` | Settings (account, security and devices, look, data); signing in and the first page |
| `assets/version.js` | The version in the footer and `#/changelog`: add an entry at every release |
| `sw.js` | Shell for installing the app: bump `CACHE` when the list of files changes |

## Security

- **Nothing readable at rest.** The settings of the addresses (servers, user names, passwords, Microsoft tokens,
  signatures) are one block encrypted with a key of the account (XChaCha20-Poly1305). That key is never stored in clear:
  it is locked for each device with 32 random bytes that live only in an HttpOnly cookie of that browser
  (`savmail_device`), and with the Vault of SavOffice. A copy of the database, of the backups or of the whole server
  holds nothing readable. Messages are never stored.
- **The Vault of SavOffice** (`ml_keys`, kind `vault`) is the only way in, and no address is kept without it
  (`need_vault()`, error `vault_needed`): the browser opens the master key of the Vault with the PIN or the recovery
  password and derives from it, by HKDF (`savmail-vault-key-v1`), a key only for SavMail; the server gets that key to
  connect or to unlock, never the PIN nor the keys of the Vault, and does not keep it. Changing the PIN changes nothing
  here. A Vault deleted or made again no longer opens SavMail: where SavMail is still open the app notices and connects the
  new one, elsewhere only starting over is left. The wraps from before the Vault (`password`, `recovery`, Argon2id) are no
  longer made and are deleted when the Vault is connected. The limit to know: a PIN is short, so who had the whole database
  could try all the PINs offline (PBKDF2, 600,000 rounds each) and reach the addresses too, as for the rest of the Vault.
- What nobody can prevent: while someone uses SavMail the server must use the password, so whoever controlled the
  running server at that moment could see it (true of every web mail client). The privacy notice says so.
- **Messages are shown in an iframe sandboxed without scripts**, after `ml_sanitize()` (allow-list of tags and
  attributes; no scripts, frames, forms, SVG, event handlers, `javascript:` links). Pictures from the internet are held
  back until the person asks (or chose "always" for a sender). Attachments are always downloaded, never shown from this
  address (`Content-Type: application/octet-stream`, CSP sandbox); their preview (`../assets/savoffice/preview.js`, shared
  with SavDrive) is drawn by the page from those bytes, and nothing in a file can run or call another site.
- **No SSRF**: mail servers only on the known mail ports, always with TLS (SSL or STARTTLS, certificate checked), never
  on private or reserved addresses. `$savmail_private_hosts = true` lifts this only for tests on a computer.
- Rate limits: unlocking (per IP and per account), adding addresses, finding settings, sending (300 an hour).

## Install

Nothing to fill in when SavSchedules is installed. Then:

- **SavAccount**: add `https://www.savoffice.eu/api/?r=auth.sav.callback` to the redirect addresses of the service
  of SavSchedules on savaccount.eu (or give SavMail its own service in `credentials.php`).
- **Outlook / Hotmail / Microsoft 365** (optional; without it Outlook is shown as not available yet): register an app on
  entra.microsoft.com — "Accounts in any organizational directory and personal Microsoft accounts", redirect (Web)
  `https://www.savoffice.eu/savmail/api/?r=ml.oauth.callback`, API permissions → *Microsoft Graph*, delegated:
  `IMAP.AccessAsUser.All`, `SMTP.Send`, `offline_access`, `openid`, `email`; a client secret. Put
  `$microsoft_client_id` and `$microsoft_client_secret` in `savmail/credentials.php`.
- Gmail, Yahoo and iCloud work with a password for apps (the app explains how): no setup on the server.

## Publishing (when the tests are done)

1. Remove the `noindex`: `X-Robots-Tag` and `<meta name="robots">` in `index.php`, the block at the end of `.htaccess`.
2. List it: `assets/savoffice/savoffice.js` (both `APPS` lists), `index.php` (its card, category and links),
   `data/projects.php`, `data/services.php` (the status page), the sitemap.
3. Version 1.0.0 in `assets/version.js`, and the screenshots of the store pages like the other apps.

## Local tests

A throwaway database and a test mail server (GreenMail: `java -Dgreenmail.setup.test.smtp -Dgreenmail.setup.test.imap
-jar greenmail-standalone.jar`, IMAP 3143 and SMTP 3025 without TLS) with `SAVMAIL_CREDENTIALS` pointing to a file with
`$savmail_private_hosts = true;`. Never on the real site.

## Not yet

Notifications while the app is closed (the server cannot open the vault without the person's device: by design),
sorting by sender or size, rules and filters, a contacts book.
