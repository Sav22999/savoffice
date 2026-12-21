---
title: Scans and photos: read the text (OCR)
summary: A scanned PDF or a photo becomes a document to edit, or a PDF where you can search and copy the text, in Italian and English.
category: create
order: 60
keywords: ocr, scan, scanned pdf, text from image, text recognition, searchable pdf, photo of a document, tesseract, extract text
---

**OCR** (text recognition) reads the words inside pictures: the pages of a scan, the photo of a sheet, a screenshot. In SavConverter **Tesseract** does it in the browser, and the recognised text stays on the device too.

## The first time

The models for Italian and English are downloaded the first time they are needed (about 8 MB) and stay on the device. In [[menu:Settings > Engine]] you see which ones are kept and can take them away with **Remove it from this device** ([SavConverter settings](help:savconverter/settings)).

While it reads, the row of the file says **Reading the text…** with the percentage. The pages are read one at a time: a long PDF takes a while.

## A scanned PDF into a document

1. Add the PDF and choose a format of the **Documents** group: DOCX, ODT, DOC, `.savdoc`, EPUB, `.savboo`, Markdown, HTML or TXT.
2. If needed, press [[options]] and choose **Scanned pages (OCR)**:
   - **When there is no text** (at first): if the PDF has no text, the OCR reads it;
   - **Always**: the OCR reads every page, even when the PDF already has text;
   - **Never**: only the text the PDF already has.
3. Press [[convert]].

![The options of the OCR](img:savconverter/ocr-options "The Options window of a PDF into DOCX, with Scanned pages (OCR) and Language of the text")

The document has the text and the paragraphs, not the exact layout of the page. With **Never** and a PDF made only of pictures you read **There is no text in this PDF: it may be made only of scanned pictures (choose the OCR in the options).**

## A PDF where you can search the text

In the menu of a PDF, **PDF with searchable text** (group **Text read from the pictures (OCR)**) makes the same pages, with the text read by the OCR laid over them, invisible: now you can search and copy it, for example in [SavPdfs](help:savpdfs/find-and-copy). The result has the same name with **(OCR)**.

## Photos into a document

A picture becomes DOCX, ODT, TXT or Markdown with its text (group **Text read from the pictures (OCR)**). With several pictures and **Join the pictures into one file** on, the text of all of them goes into one document, in the order of the list ([Join several pictures into one file](help:savconverter/join-pictures)). The **Text from a photo** tool puts JPG, PNG, HEIC and WebP into the list already as DOCX ([Use the tools](help:savconverter/tools)).

## Photos into a searchable PDF

Pictures that become a PDF: in the [[options]] turn on **Searchable text (OCR)**. Each picture is a page, and the text can be searched and copied.

## The language of the text

In the [[options]], **Language of the text**: **Italian and English** (at first), **Italian** or **English**. The right one reads better. The starting choice is in [[menu:Settings > Conversions]].

## To read better

- Pages straight, in focus and well lit, with dark text on a light background.
- A good resolution: a small or blurred photo loses letters.
- Printed text reads well; handwriting usually does not.
- Always read the result again: the OCR can get a few letters wrong.

## If it does not work

| Message | What to do |
|---|---|
| **No text was recognised in these pictures.** | check that the pictures hold readable text, and the language |
| **The text could not be read.** | try again; if it happens again, reload the page |
| **This PDF has no text, and this browser cannot run the text recognition (OCR) to read it.** | use a recent browser: see [Browsers and what they can do](help:savconverter/browsers) |
