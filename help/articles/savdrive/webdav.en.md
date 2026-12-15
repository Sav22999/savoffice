---
title: SavDrive in Finder, File Explorer and Linux
summary: Open My drive as a drive of your computer (WebDAV), next to your own folders: Mac, Windows, the file managers of Linux, the terminal and phones.
category: devices
order: 20
keywords: webdav, finder, mac, windows, file explorer, map network drive, linux, ubuntu, fedora, gnome, nautilus, kde, dolphin, mint, nemo, thunar, caja, davfs2, mount, network drive, device password
---

Open **My drive** of SavDrive as a drive of your computer, next to your own folders: open, save, copy and move files with
the apps you already use. It works through **WebDAV**, a standard that macOS, Windows and Linux understand without
anything to install.

## Before you start: a password for the device

Your computer does not use the password of your account: each device gets a password of its own, which you can revoke at
any time without touching the others.

1. Open [SavDrive › Settings › Finder and other apps](app:savdrive#/settings/finder) (sign in if asked).
2. Press [[icon:plus|New password]], give it the name of the device (for example *Work laptop*) and press **Create**.
3. Copy the password that appears with [[copy]]: it is shown **only once**. If you lose it, revoke it and make a new one.
4. Keep the page open: it also shows the **Server** (the address) and the **User name** (your email) used below. The
   address is `https://www.savoffice.eu/savdrive/dav/SavDrive/`.

![Finder and other apps in the settings](img:savdrive/settings-finder "Settings › Finder and other apps: the server, the user name and the passwords of the devices")

> [!note]
> Shared folders and the Vault are not part of the drive: the Vault is encrypted in your browser and can only be opened
> there. Files you delete go to the trash of SavDrive, where you can restore them ([The trash](help:savdrive/trash)).

Under **Passwords of the devices** each password shows when it was made and last used. [[icon:trash|Revoke]] cuts that
device off at once, until you give it a new password.

## Mac: Finder

### With SavOffice for Mac (the quickest)

1. Open SavDrive in [SavOffice for Mac](help:savoffice/desktop-app), then [[menu:Settings > Finder and other apps]].
2. Press [[icon:hard-drive|Show in Finder]]. The first time, a password for this Mac is made and kept in its keychain:
   nothing to copy. If macOS asks you to confirm the server, click **Connect**.
3. SavDrive opens in Finder and stays under **Locations** in the sidebar.

While it connects, a line says which step is going on and for how long. In the sidebar macOS lists the drive with the
name of the server (*www.savoffice.eu*): to see it as *SavDrive*, drag SavDrive from the top of its Finder window into
**Favorites**.

### By hand (any Mac)

1. In Finder, choose **Go › Connect to Server…** (**⌘K**).
2. Paste the address `https://www.savoffice.eu/savdrive/dav/SavDrive/` and press **Connect**. Press the **+** to keep it
   among the favourite servers.
3. Choose **Registered User**, type your email as the name and the password of the device, tick **Remember this
   password in my keychain** and press **Connect**.
4. SavDrive appears in Finder, under **Locations**, and on the desktop if external disks are shown there.
5. To have it every time you sign in: **System Settings › General › Login Items**, press **+** under *Open at Login* and
   choose the SavDrive drive.

To disconnect, press the eject button next to SavDrive in the sidebar of Finder.

![SavDrive in Finder](img:savdrive/webdav-finder "Go › Connect to Server, with the address of SavDrive")

## Windows: File Explorer

1. Open **File Explorer** ([[key:Win+E]]) and choose **This PC** in the sidebar.
2. Windows 11: press **…** (See more) in the toolbar, then **Map network drive**. Windows 10: **Computer › Map network
   drive**.
3. Choose a letter for the drive (for example **S:**), paste the address `https://www.savoffice.eu/savdrive/dav/SavDrive/`
   as the folder, tick **Reconnect at sign-in** and **Connect using different credentials**, then press **Finish**.
4. Type your email as the user name and the password of the device, tick **Remember my credentials** and press **OK**.
5. SavDrive opens, and stays under **This PC** with its letter.

To disconnect, right-click the drive under This PC and choose **Disconnect**.

> [!warning]
> **Files larger than 50 MB:** Windows refuses them on any WebDAV drive unless you raise its limit. In **Registry
> Editor**, open `HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services\WebClient\Parameters`, set
> `FileSizeLimitInBytes` to `4294967295` (decimal, the largest allowed: about 4 GB), then restart the computer.

If the drive cannot be added at all, check in **Services** that **WebClient** is running and set to start
automatically.

## Linux: GNOME Files (Ubuntu, Fedora Workstation, Debian, Arch with GNOME)

1. Open **Files** (Nautilus).
2. Press [[key:Ctrl+L]] to type an address, paste `davs://www.savoffice.eu/savdrive/dav/SavDrive/` (with **davs://** in
   place of https://) and press [[key:Enter]]. The same field is under **Other Locations** (older versions) or
   **Network** (newer ones), at the bottom: **Connect to Server**.
3. Type your email as the user name and the password of the device, choose **Remember forever** and press **Connect**.
4. SavDrive opens and appears in the sidebar. To keep it there, press [[key:Ctrl+D]] (or drag it among the bookmarks).

If the address is not understood, the WebDAV part of GVfs is missing: `sudo apt install gvfs-backends` on Ubuntu and
Debian, `sudo dnf install gvfs` on Fedora, `sudo pacman -S gvfs` on Arch, then sign out and in again.

## Linux: KDE Plasma, Dolphin (Kubuntu, KDE neon, Fedora KDE, openSUSE, Arch with Plasma)

1. Open **Dolphin**.
2. Press [[key:Ctrl+L]], paste `webdavs://www.savoffice.eu/savdrive/dav/SavDrive/` (with **webdavs://** in place of
   https://) and press [[key:Enter]].
3. Type your email and the password of the device, tick **Remember password** (it goes into KWallet) and press **OK**.
4. To keep SavDrive in the sidebar: right-click an empty spot of the folder and choose **Add to Places**.

Or with the wizard: **Network › Add Network Folder**, choose **WebDAV**, then:

| Field | Value |
|---|---|
| Name | `SavDrive` |
| User | your email |
| Server | `www.savoffice.eu` |
| Port | `443` |
| Folder | `/savdrive/dav/SavDrive/` |
| **Use encryption** | ticked |

## Linux: Nemo (Linux Mint), Thunar (Xfce, Xubuntu), Caja (MATE)

1. Open the file manager and press [[key:Ctrl+L]].
2. Paste `davs://www.savoffice.eu/savdrive/dav/SavDrive/` and press [[key:Enter]]. In Nemo and Caja there is also
   **File › Connect to Server…**: type **Secure WebDAV (HTTPS)**, server `www.savoffice.eu`, folder
   `/savdrive/dav/SavDrive/`.
3. Type your email and the password of the device, choose to remember it and connect.
4. Add it to the bookmarks of the sidebar ([[key:Ctrl+D]]) to find it again.

These file managers use GVfs too: if **davs://** is not understood, install it as written for GNOME above (on Xfce also
`gvfs` itself).

## Linux: from the terminal, any distribution (davfs2)

To have SavDrive as a folder of the system, for every program and script:

```
sudo apt install davfs2          # Ubuntu, Debian, Mint  (Fedora: sudo dnf install davfs2 · Arch: sudo pacman -S davfs2)
mkdir -p ~/SavDrive
sudo mount -t davfs https://www.savoffice.eu/savdrive/dav/SavDrive/ ~/SavDrive -o uid=$(id -u),gid=$(id -g)
```

It asks for your email and the password of the device. To disconnect: `sudo umount ~/SavDrive`. To avoid typing them,
add the line `https://www.savoffice.eu/savdrive/dav/SavDrive/ your@email the-password` to `/etc/davfs2/secrets` (readable
only by root).

## Phones and tablets

- **Android**: file apps that support WebDAV can open SavDrive with the same address, email and password. For example
  **Material Files** (free and open source): **Add storage › WebDAV**, with `www.savoffice.eu` as the host, **HTTPS**, and
  `/savdrive/dav/SavDrive/` as the path.
- **iPhone and iPad**: the Files app does not speak WebDAV by itself: a file app that does can be added to it as a
  location.
- On any phone, SavDrive itself (installed from the browser) is always there too: see
  [SavDrive on the phone](help:savdrive/phone).

## Questions

### It says the password is wrong

The user name is your email, the password is one made in [Finder and other apps](app:savdrive#/settings/finder), never
the password of your account. A revoked password stops working at once. After too many wrong attempts SavDrive waits a
few minutes before accepting new ones.

### Is it a copy of my files?

No: it is SavDrive itself, through the internet. Nothing is kept on the computer, so it needs a connection, and a change
made there is in SavDrive at once (and the other way round). Large files take the time of the upload.

### Where are the hidden files of Finder (.DS_Store, ._name)?

Kept apart, for the computer that writes them: they never appear in SavDrive and do not count in your space.

### The drive is full

When there is no room left, copying stops with an error. Free some space in SavDrive (empty its trash too) or see the
space of your account in [[menu:Settings > Space]] ([Your space](help:savdrive/space)).

### Show in Finder does not finish (SavOffice for Mac)

Look for a window of macOS waiting for you (it may be behind SavOffice) and click **Connect**; if you cancelled it, press
**Try again**. If it still fails, connect by hand with **Go › Connect to Server**, as above. If it says *SavOffice is not
answering*, close SavDrive, open it again and try again.
