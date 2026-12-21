---
title: Privacy: your files stay on your device
summary: Files are compressed in the browser and never reach the server; what SavCompresser keeps, what leaves the device and how to download or delete your data.
category: account
order: 20
keywords: privacy, security, data, uploaded files, server, in the browser, gdpr, history, total, delete, confidential, private documents, metadata
---

SavCompresser reads and compresses the files **in your browser, on your device**. The files are never sent to the server of SavCompresser: you can compress confidential documents too.

## What leaves the device

- **Only if you choose so**: a result saved in SavDrive goes into the SavCompresser folder of your SavDrive, like any other file ([Privacy and security](help:savoffice/privacy-security)).
- **The engine**: the engine for videos and audio (FFmpeg, the same as SavConverter) is downloaded from the SavOffice site the first time it is needed, and stays in the browser. You remove it in [[menu:Settings > Engine]].

The files you take from SavDrive are read by your browser from SavDrive, as when you open them there.

## What SavCompresser keeps

With an account, SavCompresser keeps only:

- **the history**: for each compression the name of the file you started from and of the one you got, their formats and sizes, the level chosen, whether the original was kept, when it happened, how long it took, where the result went and, if it is in SavDrive, its identifier. It keeps the last 500 compressions; the content of the files is never recorded ([The history and the total compressed](help:savcompresser/history));
- **the total compressed**: three numbers shown only to you at the top of the history (how many files came out smaller, how much they took before and after, since when). It does not say which files nor when; it stays when you clear the history, and you set it to zero in [[menu:Settings > Compression]];
- **the settings**: the level of new files, where the results go and the look of the app.

No ads, no profiling, no third-party analytics. Without an account the server receives nothing but the pages of the app, and there is no history.

> [!tip]
> Compressing also removes from JPEG, PNG and WebP pictures the information inside them, such as the place where a photo was taken ([Remove the location and hidden data from files](help:savcompresser/remove-metadata)).

## Your data

- [[download-data]] in [[menu:Settings > Your data]]: the history, the total and the settings in one file.
- [[icon:trash|Remove from the history]] takes one compression away; [[icon:trash-2|Clear the history]] takes them all.
- [[delete-account]] deletes the account in every SavOffice app ([Delete the account](help:savoffice/delete-account)).

Every detail is in the [privacy notice of SavCompresser](https://www.savoffice.eu/savcompresser/privacy.html).
