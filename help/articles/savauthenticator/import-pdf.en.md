---
title: Import from a PDF
summary: Read the codes from a PDF report, like the “Data in iCloud” one of Step Two, or from a printout with the keys or the QR codes, and what to do with the PDF afterwards.
category: files
order: 20
keywords: pdf, step two, data in icloud, report, printout, printed, qr codes, keys, import, pdf export
---

Some apps export the codes in a PDF: for example the **Data in iCloud** report of Step Two, with one block for each account (name, email, key, algorithm, period, digits). A printout of the codes, with their keys or their QR codes, works too. SavAuthenticator reads the PDF in your browser: it is never sent.

## Read the PDF

1. Press [[new]] › [[import-app]] and drop the PDF in the window; or press [[new]] › [[from-picture]] and choose the PDF.
2. While it reads, a message says **Reading the PDF…**.
3. **Codes found** opens, with the warning **The PDF holds your keys in clear** at the top. Choose the codes and press **Add the codes chosen** ([Import from another app](help:savauthenticator/import#the-codes-found)).

![Codes found from a PDF](img:savauthenticator/import-review "Codes found from a PDF: the warning at the top and the list with the boxes")

## How it is read

- First the **text** of the pages: the `otpauth://` links and the blocks like “Account Name: …”, “Secret Key: …”, “Digits: …”, in Italian too (“Nome dell’account”, “Chiave segreta”…). A long key that wraps onto the next line is joined again.
- If the text holds no codes, SavAuthenticator looks at the **pages as pictures** and reads the QR codes on them (up to 40 pages).

> [!warning]
> The PDF holds your keys in clear: whoever opens it can make your codes. Once the codes are here and work, delete the PDF, empty the trash of the device and remove it from wherever you saved it (a shared folder, an email, iCloud…).

## If nothing is found

| Message | What to do |
|---|---|
| **No code found in this PDF: no key and no QR code.** | the PDF has neither the text nor the QR codes of the codes: export again from the other app, as a JSON or text file if you can |
| **This PDF is protected by a password: open it, save a copy without the password, then try again.** | open it with its password (in [SavPdfs](app:savpdfs) too), save a copy without the password and import that |
| **This PDF cannot be read: it may be damaged.** | export it again from the other app |
| **This file is too big for a list of codes.** | the PDF is over 30 MB: export only the codes |

If some keys were read badly, the code is counted among those that **could not be read**: add it by hand with [[type-key]] ([Add a code](help:savauthenticator/add-code)).
