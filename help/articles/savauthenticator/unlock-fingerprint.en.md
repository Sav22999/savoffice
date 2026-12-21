---
title: Open the Vault with fingerprint, face, Touch ID or a passkey
summary: Open your codes without typing the PIN: a passkey in the browser, the fingerprint or the face in the app for Android, Touch ID in SavOffice for Mac.
category: start
order: 30
keywords: fingerprint, face, touch id, face id, windows hello, passkey, biometrics, without pin, unlock, security key, password manager, android, mac
---

The PIN of the Vault always opens your codes. If you do not want to type it every time, you can open the Vault with the fingerprint, the face, a passkey or Touch ID. What you can use depends on where you open SavAuthenticator:

| Where | What opens the Vault | Where it works |
|---|---|---|
| in the browser (computer, phone, tablet) | a **passkey**: the fingerprint or the face of the device (Touch ID, Face ID, Windows Hello), your password manager or a security key | in every app that uses the Vault, on every device the passkey reaches |
| in the app for Android | the **fingerprint or face** of the phone | only in that app, on that phone |
| in SavOffice for Mac | **Touch ID** | in the SavOffice apps on that Mac |

None of them takes the place of the PIN: the PIN keeps working everywhere.

## Turn it on

1. Open [[menu:Settings > Security]].
2. Next to **Fingerprint, face and passkeys** press **Set up**.
3. Type the PIN of the Vault (**First, the PIN of the Vault.**) and press **Continue**.
4. Then, depending on where you are:
   - in the browser press **Add a passkey** and follow the window of the device: you read **From now on this passkey opens the Vault too**;
   - in the app for Android turn on **Open with the fingerprint or the face**;
   - in SavOffice for Mac turn on **Open with Touch ID**.
5. Press [[done]].

You can also start from the **Open the Vault** window: where the device allows it, under the PIN there is **Open without typing the PIN…**.

![Fingerprint, face and passkeys](img:savauthenticator/vault-keys "The Fingerprint, face and passkeys window in the browser, with one passkey and Add a passkey")

## Open the Vault

When SavAuthenticator needs to open the Vault, the device asks for the fingerprint, the face or the passkey straight away. If you cancel it, the **Open the Vault** window shows: type the PIN, or press **Use fingerprint, face or passkey** to try again (in the app for Android **Use fingerprint or face**, on the Mac **Use Touch ID**).

A passkey works in SavDrive, SavPhotos, SavMail, SavDiary and the other apps that use the Vault, and on every device your password manager brings it to. See also [The Vault](help:savdrive/vault).

## Touch ID in SavOffice for Mac

- Turned on once, it works for the SavOffice apps on that Mac. In another app, the first time you read **Touch ID: type the PIN once in this app, then it works here too.**
- Every 30 days you are asked for the PIN again, once: **Touch ID: 30 days have passed. Type the PIN once and it works again.**
- If you change the PIN of the Vault, Touch ID turns off: type the new PIN and turn it on again ([Change the PIN or the recovery password](help:savauthenticator/change-pin)).
- The key of the Vault stays on that Mac, encrypted with its keychain, and SavOffice uses it only after Touch ID.

## In the app for Android

It works only in that app and on that phone: in the other apps for Android you turn it on again. If you add a fingerprint or a face to the phone, it turns off by itself and you read **The fingerprints or faces of this device have changed: type the PIN, then set it up again.**

## Turn it off

- A passkey: in **Set up** press **Remove** next to its name. You read **That passkey no longer opens the Vault**: anywhere, in any app.
- In the app for Android and on the Mac: in **Set up** turn the switch off. You read **Only the PIN opens the Vault here**.

> [!warning]
> Anyone whose fingerprint or face is set up on that device, or who knows the code that unlocks it, may open your Vault there, and so your codes. Turn it on only on devices of yours.

## If it does not work

| Message | What to do |
|---|---|
| **This device or this browser cannot open the Vault with a fingerprint, a face or a passkey…** | in SavOffice for Windows and Linux, and on a Mac without Touch ID, use the PIN, or open SavAuthenticator in the browser |
| **This passkey cannot open the Vault: the browser or the password manager does not support it (extension PRF)…** | try an up-to-date browser or another place to keep the passkey |
| **This device already has a passkey of the Vault.** | it is already there: use it |
| **There are already 20 passkeys: remove one first.** | remove a passkey you no longer use |
| **It did not work: use the PIN, or try again.** | type the PIN, or try again with **Use fingerprint, face or passkey** |
