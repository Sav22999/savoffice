---
title: PDFs
summary: How a PDF gets smaller: what goes at every level, the pictures inside written again, what stays as it is, and PDFs protected by a password.
category: features
order: 20
keywords: pdf, compress pdf, reduce pdf, smaller pdf, pdf size, scan, scanned pdf, pictures in pdf, email attachment, password, protected pdf
---

A PDF is made smaller in the browser, without turning its pages into pictures: **the text stays text**, and the links, the forms, the fonts and the drawings stay as they are. What gets lighter is what nobody sees and, at the lower levels, the pictures inside.

## At every level

Even at **Original quality**, where nothing visible changes:

- the parts nothing points to any more go, such as old versions of pages that were removed or changed;
- the small previews of the pages go, and the private data that the program which made the PDF leaves inside;
- what was saved without compression is compressed, and the inner pieces of the file are packed together.

A PDF saved many times, or made by some programs, can lose a good part of its weight this way.

## The pictures inside

At **High quality**, **Medium quality** and **Low quality** every photo and picture of the PDF is written again as JPEG:

| Level | Longest side of a picture | JPEG quality |
|---|---|---|
| **High quality** | at most 3000 px | 80% |
| **Medium quality** | at most 2000 px | 65% |
| **Low quality** | at most 1300 px | 45% |

A picture changes only when the new one is clearly smaller. The pages of a scan are pictures too: a scanned PDF is the one that gets smaller the most.

![Compressed PDFs](img:savcompresser/pdf-done "Three PDFs at Medium quality: a scan and a guide full of photos become much lighter, a PDF of text only a little")

> [!tip]
> For a PDF to send by email, **Medium quality** is nearly always enough. For a PDF to print, choose **High quality**.

## What stays as it is

- The text, the fonts, the vector drawings, the links and the forms.
- Some pictures: the transparency masks, the pictures in CMYK colours (common in PDFs made for printing), those with a palette of colours and those in black and white only. The scans in black and white (CCITT or JBIG2) stay as they are too.

A PDF made only of text or of these pictures may have little to give away: if the result is not smaller you read **Original kept** ([The quality levels](help:savcompresser/levels)).

## PDFs with a password

A PDF protected by a password cannot be compressed: you read **This PDF is protected by a password: remove it in SavPdfs first.** Open it in [SavPdfs](app:savpdfs), remove the password, then compress it here.

A damaged PDF gives **This PDF is damaged or cannot be read.**: try **Repair PDF** among the [SavPdfs tools](help:savpdfs/pdf-tools).

## SavPdfs has a compress tool too

Among the [SavPdfs tools](help:savpdfs/pdf-tools) there is **Compress PDF**, which can also turn every page into a picture. SavCompresser never does that: the text of the PDF can still be selected and searched.

The result opens in SavPdfs with **Open in SavPdfs**, next to it ([Download the results or save them in SavDrive](help:savcompresser/results)).
