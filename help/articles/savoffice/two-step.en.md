---
title: Two-step verification
summary: Ask for a second confirmation when you sign in to SavOffice with email and password: passkey, fingerprint or face, codes of an app, recovery codes.
category: account
order: 12
keywords: two-step verification, 2fa, two factor, passkey, fingerprint, face id, touch id, windows hello, otp, totp, code, recovery codes, security, lost phone
---

With two-step verification the password alone is not enough: after typing it you confirm with your **passkey** or with a **code**. It is for signing in to SavOffice with email and password, in every app. It is not the PIN of the [Vault](help:savdrive/vault), which you still need to open that.

## Turn it on

1. Open [[settings]] in any app and go to [[account]].
2. Next to **Two-step verification** press **Set up** and type your password.
3. Choose how to confirm. You can turn on both ways:
   - **Authenticator app**: press **Add**, scan the QR code with your app (or copy the key), then type the 6-digit code the app shows;
   - **Passkeys**: press **Add** and confirm with the fingerprint, the face, the PIN of the device or a security key. You can add up to 10.
4. Keep the 10 **recovery codes** that show: you see them only then.

![Two-step verification](img:savoffice/two-step "The Two-step verification window, with Authenticator app and Passkeys, each with Add")

> [!tip]
> Turn on the authenticator app too if you use the apps for Android or for computers: passkeys do not work there and a code is needed.

## Sign in

Type your email and password as always. If you have a passkey, the device asks for it by itself; if you cancel it, you can try again or choose **Use the code of the app** or **Use a recovery code**. The confirmation is also needed when you choose a new password from the link you get by email.

If you sign in with [SavAccount](help:savoffice/savaccount) it is not asked: the verification of SavAccount counts.

## Recovery codes

Each one lets you in **once**, when you no longer have your phone or your passkey. Keep them outside SavOffice, for example on paper or in a password manager. With **Make new ones** the old ones stop working.

> [!warning]
> If you keep the code only in [SavAuthenticator](help:savauthenticator/add-code), opening it would need the code that is in there. Add it to another app too, or keep your recovery codes at hand.

## Change it or turn it off

Go back to **Set up**: after the password you are asked for the second confirmation, then you can add or remove passkeys and the app. **Turn it off** switches it off completely. You get an email when it is turned on or off.

## If you cannot sign in

| Message | What to do |
|---|---|
| **Wrong code, or already used** | Each code works once: wait for the next one. Check that the time of your phone is automatic. |
| **Too many wrong codes** | After 10 wrong codes wait an hour, or use a passkey or a recovery code. |
| **Time is over** | Start again from email and password. |
| You lost everything | If you linked SavAccount, sign in with it. Otherwise write through [Status and support](help:status-and-support). |

See also [Your account](help:savoffice/account) and [Privacy and security](help:savoffice/privacy-security).
