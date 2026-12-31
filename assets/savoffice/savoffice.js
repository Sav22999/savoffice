/*
 * SavOffice — the apps of the suite (SavBooks, SavCalendar, SavContacts, SavDiagrams, SavDocuments, SavDrive, SavForms, SavMail, SavNewsletters, SavNotebooks, SavPhotos, SavPodcasts, SavPresentations, SavReads, SavSchedules, SavSplits, SavSpreadsheets, SavTasks, SavWhiteboard) from inside each one:
 * <savoffice-apps current="savcalendar"></savoffice-apps> is a button with a grid that opens the list of the apps and the
 * page of SavOffice. Before it, the button that searches a command (⌘: SavOffice.palette(), as ⌘J / Ctrl+J), so every app has
 * one in its top bar (palette="off" leaves it out): not when the page shows one of its own (an editor's title bar: that
 * button carries data-so-palette), and not on phones, where the bar has no room (there the long press menu has it). The apps are in alphabetical order, or in the order chosen with the pencil of the panel (dragged like
 * icons, or Space and the arrows): the same in every app and in SavOffice for Mac, kept with the account
 * (SavOffice.appsOrdered() gives the apps in that order). Plain script, no build: it needs SavComponents (sav-button, sav-popover), which every app loads.
 * The apps live in folders next to each other (../savdocuments/ …): the links are relative, so it works anywhere.
 *
 * SavOffice.fromDrive(consumer): a file of SavDrive opened in an app (SavDrive opens ../<app>/?savdrive=<id>). The file is
 * read from ../savdrive/api/?r=file.get (same site: the cookie of SavDrive goes with it) and given to `consumer` as the
 * system gives a file opened from the device (launchQueue: {files: [{getFile}]}), so each app opens it its own way.
 *
 * SavOffice.exporter({key, make}) | exporter(null): an editor says which document is open (key: its id in the app) and
 * how to make its file (make: async () => ({blob, name}), the same file as its own "Download"). The file can be saved into
 * SavDrive: over the file it was opened from (remembered in this browser: localStorage savoffice-drive-links,
 * "<app>:<key>" -> {id, name, href, h}), or as a new file in My drive. A document that comes from SavDrive shows a cloud
 * button next to the grid of the apps (it says the document is linked, and saves now); any other document has «Save a copy
 * in SavDrive» in the ⋮ menu of its editor (SavOffice.driveItem()) and in ⌘J: a button always there said nothing about
 * what it was for. An app whose documents always live in SavDrive and say so themselves (SavPdfs: «Saved» under the
 * name) passes button: false, and has no cloud; the button of the format of its file (.PDF) shows all the same when it
 * gives formats.
 * A document linked to a file of SavDrive saves into it on its own (every 30 s, when the tab or window is left, when it closes:
 * only when it changed), and that file opened again from SavDrive opens the same document (href), not a new copy, as
 * long as the file has not changed in SavDrive meanwhile (h: its hash, the times inside the ZIP and the moment of the
 * export left out; next: the hash of a save still on its way; v: 2 for this hash). A file changed in SavDrive opens as
 * it is there now, and its document of before goes to the trash of the app: one document in the list for one file.
 * Nothing is written over a content the document has not seen: a link keeps rev, the revision of the content of the file
 * it last read or saved (SavDrive: file.get X-SavDrive-Rev, out_node rev), and every save sends it (upload.start base).
 * When somebody else saved the file meanwhile, SavDrive refuses; unless that content is this same document of the
 * account saved from another device (its hash, in the link of the account), the person chooses in the window of ./conflict.js: keep both (a copy next to it,
 * which the document then saves into), replace with mine (what it had stays as a version, keepver.js), or discard mine
 * (the file opened again as it is now: the document of before goes to the trash of the app). An editor can say which
 * revision it holds (exporter rev()), handle the conflict itself (conflict(data)) or get ready to be left (discard()).
 *
 * RULE FOR EVERY APP — files of other formats stay in their format. Every standard format an app opens and edits (an .xlsx
 * opened in SavSpreadsheets, a .docx in SavDocuments) must be saved back in that same format: the editor lists it in
 * exporter({formats}) and makes it in make(ext), and a new format an app learns to open comes with its writer. It is never
 * turned into the format of the app (.savdoc, .savspr…) on its own: only «Convert to <app>» makes a file of the app
 * (SavOffice.driveConvert). The format is shown right after the name of the file in the editor (the element marked with
 * data-so-name; next to the cloud where there is none) as «.DOCX»: pressed, it says the file is not one of SavOffice but of
 * that format, what the format does not keep (asked again before such a feature is used: SavOffice.driveNeeds), and
 * offers the conversion. A file with parts the editor does not read (formats[ext].unread) is not written over unless the
 * person chooses «Save as .<ext> anyway». The formats written back today:
 *   SavDocuments .docx .odt .doc .rtf · SavBooks .epub .fb2 .docx .odt · SavSpreadsheets .xlsx .xlsm .xls .ods .csv .tsv
 *   SavPresentations .pptx .ppt .odp · SavDiagrams .drawio .xml · SavScores .musicxml .xml .mxl · SavCalendar .ics .ical
 *   SavTasks .md .markdown .txt · SavPdfs .pdf (its own file is the .savpdf: the PDF with its bookmarks and page)
 * Apps that only take a file in (SavContacts, SavReads, SavPodcasts…: their contents join what the account has) have no
 * file to write back.
 * An app that shows many documents at once (SavCalendar: every calendar together) gives them with SavOffice.driveDocs([{key,
 * make, formats}]): each one linked to a file of SavDrive goes back into it the same way, in the background, after the app
 * says it changed (SavOffice.driveChanged(key)), with no cloud button.
 */

/*
 * Older browsers and Safari, for every app of the suite:
 * - focus({preventScroll: true}) is not known everywhere, and Safari ignores it for editable areas: focusing an editor scrolled it
 *   back to its top (in SavDocuments, pasting a picture jumped to the first page). There the places that scroll are put back.
 * - Safari moves with Tab only between fields, unless "Press Tab to highlight each item" is on: buttons and links of the page
 *   get tabindex="0" (what they already have elsewhere), so Tab and Shift+Tab walk the menus and the bars in their order.
 */
/*
 * One drawing per icon in every app: SavComponents carries its own drawings of some common icons (user, palette, trash…),
 * while the apps draw the others with the Lucide set of SavComponents (icons/1.0.0); some apps then registered Lucide
 * versions of those common names and others did not, so the same icon looked different from app to app. Here the common
 * names get the drawing of the icon set (Lucide, ISC licence), the same as every other icon of the suite.
 */
(() => {
  const ICONS = {"rainbow":"<path stroke=\"none\" fill=\"#e5484d\" d=\"M12 12L11.76 0.50A11.5 11.5 0 0 1 17.96 2.16z\"/><path stroke=\"none\" fill=\"#ee6f35\" d=\"M12 12L17.54 1.92A11.5 11.5 0 0 1 22.08 6.46z\"/><path stroke=\"none\" fill=\"#f5a524\" d=\"M12 12L21.84 6.04A11.5 11.5 0 0 1 23.50 12.24z\"/><path stroke=\"none\" fill=\"#c9b02f\" d=\"M12 12L23.50 11.76A11.5 11.5 0 0 1 21.84 17.96z\"/><path stroke=\"none\" fill=\"#7cb342\" d=\"M12 12L22.08 17.54A11.5 11.5 0 0 1 17.54 22.08z\"/><path stroke=\"none\" fill=\"#30a46c\" d=\"M12 12L17.96 21.84A11.5 11.5 0 0 1 11.76 23.50z\"/><path stroke=\"none\" fill=\"#12a594\" d=\"M12 12L12.24 23.50A11.5 11.5 0 0 1 6.04 21.84z\"/><path stroke=\"none\" fill=\"#0091ff\" d=\"M12 12L6.46 22.08A11.5 11.5 0 0 1 1.92 17.54z\"/><path stroke=\"none\" fill=\"#4f6bed\" d=\"M12 12L2.16 17.96A11.5 11.5 0 0 1 0.50 11.76z\"/><path stroke=\"none\" fill=\"#8e4ec6\" d=\"M12 12L0.50 12.24A11.5 11.5 0 0 1 2.16 6.04z\"/><path stroke=\"none\" fill=\"#c2449f\" d=\"M12 12L1.92 6.46A11.5 11.5 0 0 1 6.46 1.92z\"/><path stroke=\"none\" fill=\"#e0436f\" d=\"M12 12L6.04 2.16A11.5 11.5 0 0 1 12.24 0.50z\"/>","pipette":"<path d=\"m12 9-8.414 8.414A2 2 0 0 0 3 18.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 3.828 21h1.344a2 2 0 0 0 1.414-.586L15 12\"/><path d=\"m18 9 .4.4a1 1 0 1 1-3 3l-3.8-3.8a1 1 0 1 1 3-3l.4.4 3.4-3.4a1 1 0 1 1 3 3z\"/><path d=\"m2 22 .414-.414\"/>","check":"<path d=\"M20 6 9 17l-5-5\"/>","toggle-left":"<circle cx=\"9\" cy=\"12\" r=\"3\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"7\"/>","x":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","plus":"<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>","minus":"<path d=\"M5 12h14\"/>","rewind":"<path d=\"M12 6a2 2 0 0 0-3.414-1.414l-6 6a2 2 0 0 0 0 2.828l6 6A2 2 0 0 0 12 18z\"/><path d=\"M22 6a2 2 0 0 0-3.414-1.414l-6 6a2 2 0 0 0 0 2.828l6 6A2 2 0 0 0 22 18z\"/>","fast-forward":"<path d=\"M12 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 12 18z\"/><path d=\"M2 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 2 18z\"/>","grip-vertical":"<circle cx=\"9\" cy=\"12\" r=\"1\"/><circle cx=\"9\" cy=\"5\" r=\"1\"/><circle cx=\"9\" cy=\"19\" r=\"1\"/><circle cx=\"15\" cy=\"12\" r=\"1\"/><circle cx=\"15\" cy=\"5\" r=\"1\"/><circle cx=\"15\" cy=\"19\" r=\"1\"/>","info":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>","chevron-down":"<path d=\"m6 9 6 6 6-6\"/>","chevron-up":"<path d=\"m18 15-6-6-6 6\"/>","chevron-right":"<path d=\"m9 18 6-6-6-6\"/>","chevron-left":"<path d=\"m15 18-6-6 6-6\"/>","arrow-right":"<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>","arrow-left":"<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>","eye":"<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","eye-off":"<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49\"/><path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\"/><path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\"/><path d=\"m2 2 20 20\"/>","copy":"<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>","search":"<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>","star":"<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\"/>","heart":"<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/>","user":"<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>","mail":"<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\"/><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/>","bell":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>","settings":"<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","sun":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>","moon":"<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"/>","trash":"<path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>","download":"<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>","upload":"<path d=\"M12 3v12\"/><path d=\"m17 8-5-5-5 5\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/>","menu":"<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>","calendar":"<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/>","lock":"<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>","image":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>","link":"<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>","arrow-up":"<path d=\"m5 12 7-7 7 7\"/><path d=\"M12 19V5\"/>","arrow-down":"<path d=\"M12 5v14\"/><path d=\"m19 12-7 7-7-7\"/>","arrow-up-right":"<path d=\"M7 7h10v10\"/><path d=\"M7 17 17 7\"/>","chevrons-left":"<path d=\"m11 17-5-5 5-5\"/><path d=\"m18 17-5-5 5-5\"/>","chevrons-right":"<path d=\"m6 17 5-5-5-5\"/><path d=\"m13 17 5-5-5-5\"/>","log-in":"<path d=\"m10 17 5-5-5-5\"/><path d=\"M15 12H3\"/><path d=\"M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4\"/>","log-out":"<path d=\"m16 17 5-5-5-5\"/><path d=\"M21 12H9\"/><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/>","user-plus":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><line x1=\"19\" x2=\"19\" y1=\"8\" y2=\"14\"/><line x1=\"22\" x2=\"16\" y1=\"11\" y2=\"11\"/>","users":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>","phone":"<path d=\"M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384\"/>","message-circle":"<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/>","send":"<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>","paperclip":"<path d=\"m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551\"/>","file-text":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>","folder":"<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>","clipboard":"<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/>","save":"<path d=\"M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z\"/><path d=\"M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7\"/><path d=\"M7 3v4a1 1 0 0 0 1 1h7\"/>","share":"<path d=\"M12 2v13\"/><path d=\"m16 6-4-4-4 4\"/><path d=\"M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8\"/>","bookmark":"<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\"/>","tag":"<path d=\"M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\".5\"/>","flag":"<path d=\"M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>","globe":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>","map-pin":"<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>","camera":"<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>","video":"<path d=\"m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5\"/><rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\"/>","play":"<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>","pause":"<rect x=\"14\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/><rect x=\"5\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/>","volume":"<path d=\"M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z\"/>","mic":"<path d=\"M12 19v3\"/><path d=\"M19 10v2a7 7 0 0 1-14 0v-2\"/><rect x=\"9\" y=\"2\" width=\"6\" height=\"13\" rx=\"3\"/>","shopping-cart":"<path d=\"m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18\"/><path d=\"M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25\"/><circle cx=\"18\" cy=\"20\" r=\"2\"/><circle cx=\"8\" cy=\"20\" r=\"2\"/>","credit-card":"<rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\"/><line x1=\"2\" x2=\"22\" y1=\"10\" y2=\"10\"/><path d=\"M6 14h2\"/>","gift":"<path d=\"M12 7v14\"/><path d=\"M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8\"/><path d=\"M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5\"/><rect x=\"3\" y=\"7\" width=\"18\" height=\"4\" rx=\"1\"/>","thumbs-up":"<path d=\"M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z\"/><path d=\"M7 10v12\"/>","zap":"<path d=\"M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z\"/>","award":"<path d=\"m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526\"/><circle cx=\"12\" cy=\"8\" r=\"6\"/>","layers":"<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>","list":"<path d=\"M3 5h.01\"/><path d=\"M3 12h.01\"/><path d=\"M3 19h.01\"/><path d=\"M8 5h13\"/><path d=\"M8 12h13\"/><path d=\"M8 19h13\"/>","code":"<path d=\"m16 18 6-6-6-6\"/><path d=\"m8 6-6 6 6 6\"/>","terminal":"<path d=\"M12 19h8\"/><path d=\"m4 17 6-6-6-6\"/>","database":"<ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\"/><path d=\"M3 5V19A9 3 0 0 0 21 19V5\"/><path d=\"M3 12A9 3 0 0 0 21 12\"/>","cloud":"<path d=\"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z\"/>","wifi":"<path d=\"M12 20h.01\"/><path d=\"M2 8.82a15 15 0 0 1 20 0\"/><path d=\"M5 12.859a10 10 0 0 1 14 0\"/><path d=\"M8.5 16.429a5 5 0 0 1 7 0\"/>","battery":"<path d=\"M 22 14 L 22 10\"/><rect x=\"2\" y=\"6\" width=\"16\" height=\"12\" rx=\"2\"/>","shield":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/>","key":"<path d=\"m2 21 9.6-9.6\"/><path d=\"m7.5 15.5 2.3 2.3a1 1 0 0 1 0 1.4l-2.1 2.1a1 1 0 0 1-1.4 0L4 19\"/><circle cx=\"15.5\" cy=\"7.5\" r=\"5.5\"/>","maximize":"<path d=\"M8 3H5a2 2 0 0 0-2 2v3\"/><path d=\"M21 8V5a2 2 0 0 0-2-2h-3\"/><path d=\"M3 16v3a2 2 0 0 0 2 2h3\"/><path d=\"M16 21h3a2 2 0 0 0 2-2v-3\"/>","minimize":"<path d=\"M8 3v3a2 2 0 0 1-2 2H3\"/><path d=\"M21 8h-3a2 2 0 0 1-2-2V3\"/><path d=\"M3 16h3a2 2 0 0 1 2 2v3\"/><path d=\"M16 21v-3a2 2 0 0 1 2-2h3\"/>","zoom-in":"<circle cx=\"11\" cy=\"11\" r=\"8\"/><line x1=\"21\" x2=\"16.65\" y1=\"21\" y2=\"16.65\"/><line x1=\"11\" x2=\"11\" y1=\"8\" y2=\"14\"/><line x1=\"8\" x2=\"14\" y1=\"11\" y2=\"11\"/>","printer":"<path d=\"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2\"/><path d=\"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6\"/><rect x=\"6\" y=\"14\" width=\"12\" height=\"8\" rx=\"1\"/>","inbox":"<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/>","archive":"<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\"/><path d=\"M10 12h4\"/>","palette":"<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\"/><circle cx=\"13.5\" cy=\"6.5\" r=\".5\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\"/>","type":"<path d=\"M12 4v16\"/><path d=\"M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2\"/><path d=\"M9 20h6\"/>","hash":"<line x1=\"4\" x2=\"20\" y1=\"9\" y2=\"9\"/><line x1=\"4\" x2=\"20\" y1=\"15\" y2=\"15\"/><line x1=\"10\" x2=\"8\" y1=\"3\" y2=\"21\"/><line x1=\"16\" x2=\"14\" y1=\"3\" y2=\"21\"/>","at-sign":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8\"/>","activity":"<path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\"/>","trending-up":"<path d=\"M16 7h6v6\"/><path d=\"m22 7-8.5 8.5-5-5L2 17\"/>","target":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>","compass":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z\"/>","sparkles":"<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>","coffee":"<path d=\"M10 2v2\"/><path d=\"M14 2v2\"/><path d=\"M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1\"/><path d=\"M6 2v2\"/>"};
  const add = () => { if (!window.Sav?.registerIcon) return false; for (const [k, v] of Object.entries(ICONS)) window.Sav.registerIcon(k, v); return true; };
  if (!add()) document.addEventListener('DOMContentLoaded', add, { once: true });
})();
(() => {
  if (window.__savofficeCompat) return;
  window.__savofficeCompat = true;
  let knows = false;
  try { document.createElement('div').focus({ get preventScroll() { knows = true; return true; } }); } catch { /* old */ }
  const safari = /Apple/.test(navigator.vendor || '') && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
  // Safari also ignores it for an editable area (contenteditable) that gets the focus: it puts the caret at its start and
  // scrolls there, to the first page of a document. The places that scroll are put back; the app then sets its own caret.
  if (!knows || safari) {
    const focus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function (opt) {
      if (!opt?.preventScroll || (knows && !this.isContentEditable)) return focus.call(this, opt);
      const kept = [];
      for (let n = this.parentElement; n; n = n.parentElement) if (n.scrollHeight > n.clientHeight || n.scrollWidth > n.clientWidth) kept.push([n, n.scrollTop, n.scrollLeft]);
      const x = scrollX, y = scrollY;
      focus.call(this, opt);
      for (const [n, t, l] of kept) { n.scrollTop = t; n.scrollLeft = l; }
      if (scrollX !== x || scrollY !== y) scrollTo(x, y);
    };
  }
  if (!safari) return;
  const TAB = 'button:not([tabindex]), a[href]:not([tabindex]), summary:not([tabindex])';
  const fix = (root) => root.querySelectorAll(TAB).forEach((b) => b.setAttribute('tabindex', '0'));
  const watch = (root) => { fix(root); new MutationObserver(() => fix(root)).observe(root, { childList: true, subtree: true }); };
  // the components of SavComponents draw their buttons in their own shadow root: each one is watched as it is made
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (o) { const r = attach.call(this, o); if (o?.mode === 'open') queueMicrotask(() => watch(r)); return r; };
  if (document.body) watch(document.body); else addEventListener('DOMContentLoaded', () => watch(document.body));
})();

/* iPhone: a field with a text under 16px (most of ours, the cells of a sheet, the text of a document) enlarges the whole page
 * when it gets the focus, and the page stays enlarged. While someone writes, the page keeps its scale; out of the field it can
 * be enlarged with two fingers as before. Only there: the other systems never enlarge it by themselves. */
(() => {
  if (window.__savofficeScale || !window.CSS?.supports?.('-webkit-touch-callout', 'none')) return;
  window.__savofficeScale = true;
  const FIELD = 'input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=range], [type=file], [type=color]), textarea, select, [contenteditable]:not([contenteditable="false"])';
  const LIMIT = ', maximum-scale=1';
  const hold = (on) => {
    const m = document.querySelector('meta[name="viewport"]');
    if (m) m.content = m.content.replace(LIMIT, '') + (on ? LIMIT : '');
  };
  document.addEventListener('focusin', (e) => { if (e.composedPath()[0]?.matches?.(FIELD)) hold(true); }, true);
  document.addEventListener('focusout', () => hold(false), true);
})();

/* The initials of an account or of a contact: white on the colour of the person. The apps write both on sav-avatar itself
 * (style="background:hsl(…);color:#fff"), but the component gives its text a colour of its own: here it takes the one written. */
(() => {
  if (document.getElementById('so-avatar-css')) return;
  (document.head || document.documentElement).append(Object.assign(document.createElement('style'), { id: 'so-avatar-css', textContent: 'sav-avatar[style*="color:#fff"]::part(base){color:inherit}' }));
})();

(() => {
  if (customElements.get('savoffice-apps')) return;
  const APPS = [
    ['savauthenticator', 'SavAuthenticator', 'Codici di verifica', 'Verification codes'],
    ['savbooks', 'SavBooks', 'Libri ed e-book', 'Books and e-books'],
    ['savcalendar', 'SavCalendar', 'Calendario', 'Calendar'],
    ['savchats', 'SavChats', 'Messaggi', 'Messages'],
    ['savclasses', 'SavClasses', 'Classi', 'Classes'],
    ['savcompresser', 'SavCompresser', 'Comprimi i file', 'Compress files'],
    ['savcontacts', 'SavContacts', 'Contatti', 'Contacts'],
    ['savconverter', 'SavConverter', 'Converti i file', 'Convert files'],
    ['savdiagrams', 'SavDiagrams', 'Diagrammi', 'Diagrams'],
    ['savdiary', 'SavDiary', 'Diario', 'Diary'],
    ['savdocuments', 'SavDocuments', 'Documenti', 'Documents'],
    ['savdrive', 'SavDrive', 'File e cartelle', 'Files and folders'],
    ['savforms', 'SavForms', 'Moduli e sondaggi', 'Forms and surveys'],
    ['savinvites', 'SavInvites', 'Inviti', 'Invitations'],
    ['savmail', 'SavMail', 'Posta', 'Email'],
    ['savnewsletters', 'SavNewsletters', 'Newsletter', 'Newsletters'],
    ['savnotes', 'SavNotebooks', 'Quaderni', 'Notebooks'],
    ['savpdfs', 'SavPdfs', 'PDF', 'PDFs'],
    ['savphotos', 'SavPhotos', 'Foto e video', 'Photos and videos'],
    ['savpodcasts', 'SavPodcasts', 'Podcast', 'Podcasts'],
    ['savpresentations', 'SavPresentations', 'Presentazioni', 'Presentations'],
    ['savreads', 'SavReads', 'Da leggere e feed', 'Read later and feeds'],
    ['savschedules', 'SavSchedules', 'Sondaggi e posti', 'Polls and slots'],
    ['savscores', 'SavScores', 'Spartiti', 'Scores'],
    ['savsplits', 'SavSplits', 'Spese condivise', 'Shared expenses'],
    ['savspreadsheets', 'SavSpreadsheets', 'Fogli di calcolo', 'Spreadsheets'],
    ['savtasks', 'SavTasks', 'Attività', 'Tasks'],
    ['savtrackers', 'SavTrackers', 'Viaggi, ricette e altro', 'Trips, recipes and more'],
    ['savwhiteboard', 'SavWhiteboard', 'Lavagna', 'Whiteboard'],
  ];
  const GRIP = '<circle cx="12" cy="5" r="1"/><circle cx="19" cy="5" r="1"/><circle cx="5" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="12" cy="19" r="1"/><circle cx="19" cy="19" r="1"/><circle cx="5" cy="19" r="1"/>';
  const CMD = '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>'; // Lucide «command» (ISC licence)
  // Lucide «circle-help» (ISC licence): the icon of the guide in the whole suite (help/registry.php: help)
  const HELP_ICON = '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>';
  const IS_MAC_APPS = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const CSS = `
savoffice-apps { display: inline-flex; align-items: center; }
/* the search of the commands: not twice when the page shows its own (an editor's title bar), not on phones */
body:has([data-so-palette]) savoffice-apps > .so-cmd { display: none; }
@media (max-width: 600px) { savoffice-apps > .so-cmd { display: none; } }
/* the bar of the first page of every app on a phone: the name, the language, this button and "Sign in" on one line, also with
   the longest names (SavAuthenticator, SavSpreadsheets) on a screen of 375 px; on a smaller one, the icon without the name */
@media (max-width: 430px) { .ltop { gap: .1rem; padding-left: .8rem; padding-right: .8rem; } .ltop .brand { gap: .4rem; font-size: 1rem; } .ltop .brand img { width: 28px; height: 28px; } }
@media (max-width: 374px) { .ltop .brand :is(span, b):not(.exp) { display: none; } }
.so-pop { --width: min(25rem, calc(100vw - 1.5rem)); }
/* many apps: a field to find one, then a compact grid of four (the name without "Sav", what it does in the tooltip) that scrolls */
.so-find { display: block; margin: 0 0 .55rem; }
/* the field and the pencil that reorders the apps; while reordering, the tiles move like icons (sav-sortable, a grid of four) */
.so-top { display: flex; align-items: center; gap: .3rem; margin: 0 0 .55rem; } .so-top .so-find { flex: 1; min-width: 0; margin: 0; } .so-top[hidden], .so-edit[hidden] { display: none; }
.so-hint { margin: 0 0 .55rem; font-size: .8rem; line-height: 1.4; color: var(--sav-color-text-muted, #666); }
.so-sort { --gap: .15rem; min-width: min(22.5rem, calc(100vw - 3.5rem)); padding: .15rem; } /* no scrolling of its own: every tile takes the touch to drag it, so all of them are shown */
@media (max-width: 40rem), (max-height: 44rem) { .so-sort .so-app { padding: .4rem .1rem .35rem; gap: .2rem; } .so-sort .so-app img { width: 30px; height: 30px; border-radius: 8px; } }
.so-sort .so-app { background: var(--sav-color-surface-2, rgba(127,127,127,.09)); user-select: none; -webkit-user-select: none; }
.so-sort .so-app img { pointer-events: none; }
.so-edit-bar { display: flex; align-items: center; justify-content: space-between; gap: .5rem; margin-top: .6rem; }
.so-grid { max-height: min(25rem, 58vh); overflow-y: auto; overscroll-behavior: contain; margin: 0 -.2rem; padding: .1rem .2rem; }
.so-app { display: grid; justify-items: center; align-content: start; gap: .3rem; padding: .6rem .15rem .5rem; min-width: 0; border-radius: 12px; color: inherit; text-decoration: none; text-align: center; line-height: 1.2; }
.so-app:hover, .so-app:focus-visible { background: var(--sav-color-surface-2, rgba(127,127,127,.12)); outline: none; }
.so-app img { width: 38px; height: 38px; border-radius: 10px; }
.so-app b { font-size: .76rem; font-weight: 650; letter-spacing: -.01em; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.so-app[aria-current] { background: color-mix(in oklab, var(--sav-color-primary, #36c) 12%, transparent); }
.so-app[hidden] { display: none; }
.so-grid { min-width: min(22.5rem, calc(100vw - 3.5rem)); } /* the same width while filtering */
@media (max-width: 26rem) { .so-app b { font-size: .68rem; letter-spacing: -.02em; } }
.so-none { grid-column: 1 / -1; padding: 1rem .5rem; text-align: center; font-size: .85rem; color: var(--sav-color-text-muted, #777); }
.so-help { display: flex; align-items: center; gap: .6rem; margin-top: .6rem; padding: .5rem .6rem; border-radius: var(--sav-radius, 10px); color: inherit; text-decoration: none; background: color-mix(in srgb, var(--sav-color-primary, #6066ef) 7%, transparent); }
.so-help:hover { background: color-mix(in srgb, var(--sav-color-primary, #6066ef) 13%, transparent); } .so-help:focus-visible { outline: 2px solid var(--sav-color-primary, #6066ef); outline-offset: 2px; }
.so-help sav-icon { flex: none; font-size: 1.15rem; color: var(--sav-color-primary, #6066ef); } .so-help span { display: grid; min-width: 0; font-size: .8rem; line-height: 1.3; }
.so-help b { font-weight: 650; } .so-help small { color: var(--sav-color-text-muted, #777); font-size: .74rem; } .so-help i { margin-left: auto; font-style: normal; color: var(--sav-color-text-muted, #777); }
.so-foot { display: flex; align-items: center; justify-content: space-between; gap: .5rem; margin-top: .6rem; padding-top: .6rem; border-top: 1px solid var(--sav-color-border, rgba(127,127,127,.25)); font-size: .8rem; }
.so-foot a { color: inherit; font-weight: 600; text-decoration: none; } .so-foot a:hover { text-decoration: underline; }
.so-foot span { color: var(--sav-color-text-muted, #777); display: inline-flex; align-items: center; gap: .45rem; } .so-foot img { width: 20px; height: 20px; flex: none; }
.so-give { display: flex; align-items: center; gap: .4rem; margin-top: .5rem; font-size: .76rem; color: var(--sav-color-text-muted, #777); }
.so-give svg, .so-ask svg { width: 14px; height: 14px; flex: none; fill: #d6378a; } .so-give a { color: inherit; font-weight: 600; margin-left: auto; text-decoration: none; } .so-give a:hover { text-decoration: underline; }
.so-ask { position: fixed; left: max(1rem, env(safe-area-inset-left)); bottom: max(1rem, env(safe-area-inset-bottom)); z-index: 55; width: min(22rem, calc(100vw - 2rem)); padding: .9rem 1rem .8rem; border-radius: 16px;
  background: var(--sav-color-surface, #fff); color: var(--sav-color-text, #222); border: 1px solid var(--sav-color-border, rgba(127,127,127,.25)); box-shadow: 0 12px 34px rgb(0 0 0 / .16); font-size: .88rem; line-height: 1.45; }
.so-ask b { display: flex; align-items: center; gap: .4rem; font-size: .92rem; margin-bottom: .25rem; } .so-ask p { margin: 0 0 .7rem; color: var(--sav-color-text-muted, #666); }
.so-ask .so-row { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; } .so-ask .so-x { position: absolute; top: .35rem; right: .35rem; }
@media (prefers-reduced-motion: no-preference) { .so-ask { animation: so-in .35s ease-out; } @keyframes so-in { from { opacity: 0; transform: translateY(10px); } } }
.so-off { position: fixed; left: 50%; bottom: max(.9rem, env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 60; display: flex; align-items: center; gap: .6rem; max-width: calc(100vw - 1.5rem); padding: .5rem .55rem .5rem .85rem; border-radius: 999px; font: 500 .84rem/1.3 var(--sav-font, system-ui, sans-serif); color: var(--sav-color-text, #222); background: var(--sav-color-surface, #fff); border: 1px solid var(--sav-color-border, rgba(127,127,127,.25)); box-shadow: 0 8px 24px -10px rgb(0 0 0 / .3); }
.so-off svg { flex: none; width: 17px; height: 17px; color: var(--sav-color-warning, #b45309); } .so-off.on svg { color: var(--sav-color-success, #15803d); }
.so-off button { border: 0; border-radius: 999px; padding: .3rem .7rem; font: inherit; font-weight: 650; cursor: pointer; color: var(--sav-color-on-primary, #fff); background: var(--sav-color-primary, #36c); }
.so-space { position: fixed; left: 50%; bottom: max(.9rem, env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 61; display: flex; align-items: center; gap: .6rem; width: max-content; max-width: calc(100vw - 1.5rem); box-sizing: border-box; padding: .55rem .55rem .55rem .9rem; border-radius: 14px; font: 500 .88rem/1.35 system-ui, -apple-system, sans-serif; color: var(--sav-color-text, #1f1f1f); background: var(--sav-color-surface, #fff); border: 1px solid var(--sav-color-warning, #b45309); box-shadow: 0 6px 24px rgb(0 0 0 / .16); }
.so-space.full { border-color: var(--sav-color-danger, #b91c1c); }
.so-space > svg { flex: none; width: 18px; height: 18px; color: var(--sav-color-warning, #b45309); } .so-space.full > svg { color: var(--sav-color-danger, #b91c1c); }
.so-space a { flex: none; border-radius: 999px; padding: .3rem .75rem; font-weight: 650; text-decoration: none; color: var(--sav-color-on-primary, #fff); background: var(--sav-color-primary, #0a6fb0); }
.so-space button { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 50%; padding: 0; cursor: pointer; color: inherit; background: transparent; }
.so-space button:hover { background: rgb(127 127 127 / .15); } .so-space button svg { width: 16px; height: 16px; }
@media (max-width: 767px) { .so-space { bottom: calc(max(.6rem, env(safe-area-inset-bottom)) + 4.4rem); align-items: flex-start; flex-wrap: wrap; width: calc(100vw - 1.5rem); } .so-space span { flex: 1 1 60%; } }
    /* next to the panel of the uploads and downloads (uppanel.css), never over it; on a phone, where the panel is as wide as the page, once it is closed */
    @media (min-width: 768px) { body:has(> .upanels) .so-space { left: 1rem; right: calc(26rem + env(safe-area-inset-right)); width: fit-content; max-width: none; margin-inline: auto; transform: none; } }
    @media (max-width: 767px) { body:has(> .upanels) .so-space { display: none; } }`;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const root = () => new URL('../', location.href.split('#')[0]);
  const DONATE = 'https://www.saveriomorelli.com/donate/';
  // Installed apps. In SavOffice for Mac (../../desktop/: window.SavOfficeDesktop) the grid lists only the apps installed
  // on the Mac and opens each in its own window, "All the apps" opens the Toolbox. In an app installed from the browser
  // (standalone) there is no grid: another app could only open inside this window, or in the browser.
  const DESK = window.SavOfficeDesktop || null;
  const STANDALONE = !DESK && (['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true);
  // the apps installed on the Mac now (asked again every time: one may have been removed meanwhile); an older SavOffice for
  // Mac gives only the list of when the page opened
  const installedNow = () => (DESK ? (typeof DESK.installedNow === 'function' ? DESK.installedNow() : DESK.installed) || [] : []);
  const reachable = (id) => (DESK ? installedNow().includes(id) : !STANDALONE);

  // The order of the apps: alphabetical, or the one chosen with the pencil, the same for the whole account in every app and in
  // SavOffice for Mac (SavSchedules keeps it: suite.order, ../../identity/suite.php). It is kept in this browser too
  // (localStorage savoffice-app-order), to draw it at once and for whoever is not signed in; signed in, the account's wins.
  // An app missing from the list (a new one) comes after the others, in alphabetical order.
  const ORDER = 'savoffice-app-order';
  const IDS = APPS.map((a) => a[0]);
  const clean = (l) => (Array.isArray(l) ? l.filter((x, i) => IDS.includes(x) && l.indexOf(x) === i) : []);
  let order = (() => { try { return clean(JSON.parse(localStorage.getItem(ORDER) || '[]')); } catch { return []; } })();
  const sorted = () => [...order, ...IDS.filter((x) => !order.includes(x))];
  const keepHere = () => { try { if (order.length) localStorage.setItem(ORDER, JSON.stringify(order)); else localStorage.removeItem(ORDER); } catch { /* private mode */ } };
  const acc = (r) => new URL('savschedules/api/?r=' + r, root()).href;
  let csrf = null, signed = false, waiting = null;
  const watchers = new Set();
  const changed = () => { for (const f of watchers) f(); };
  /** the order of the account (when signed in), asked at every opening of the panel: another app or the Mac may have changed it */
  const pull = () => fetch(acc('suite.order'), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).then((d) => {
    signed = Array.isArray(d?.order); csrf = d?.csrf || null;
    if (signed && !waiting && clean(d.order).join() !== order.join()) { order = clean(d.order); keepHere(); changed(); }
  }).catch(() => {});
  const push = () => {
    clearTimeout(waiting); waiting = null;
    if (!signed || !csrf) return;
    fetch(acc('suite.order.set'), { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ order }) })
      .then(() => DESK?.orderChanged?.()).catch(() => {});
  };
  /** a new order (all the apps, or the ones shown: those go back to the places they had, the others stay where they were) */
  function setOrder(list) {
    const all = sorted(), shown = new Set(list), q = clean(list);
    order = q.length ? all.map((x) => (shown.has(x) ? q.shift() : x)) : [];
    if (order.join() === IDS.join()) order = []; // alphabetical: nothing to keep
    keepHere(); changed();
    clearTimeout(waiting); waiting = setTimeout(push, 600);
  }
  // another tab of this browser changed it
  addEventListener('storage', (e) => { if (e.key !== ORDER) return; try { order = clean(JSON.parse(e.newValue || '[]')); } catch { order = []; } changed(); });
  const appsOrdered = () => sorted().map((id) => APPS.find((a) => a[0] === id));

  /** The style above, in the page once: with the grid of the apps, or before a note shown where there is no grid (a page that did not load). */
  const styled = () => { if (!document.getElementById('savoffice-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'savoffice-css', textContent: CSS })); };

  class SavOfficeApps extends HTMLElement {
    connectedCallback() {
      setTimeout(() => { if (this.isConnected) window.SavOffice?.besideApps?.(this); }); // the rows of the footer in the menu of the account, on phones
      if (this.built) return;
      this.built = true;
      styled();
      window.Sav?.registerIcon?.('grip', GRIP);
      const cur = this.getAttribute('current') || '', lang = it(), base = root();
      // the search of the commands, also in an installed app and in SavOffice for Mac (there the grid is not shown)
      if (this.getAttribute('palette') !== 'off') {
        window.Sav?.registerIcon?.('so-cmd', CMD);
        const key = IS_MAC_APPS ? '⌘J' : 'Ctrl+J', text = (lang ? 'Cerca un comando' : 'Search a command') + ' (' + key + ')';
        const cmd = document.createElement('sav-button');
        cmd.className = 'so-cmd';
        Object.entries({ icon: 'so-cmd', label: text, title: text, appearance: 'ghost', variant: 'neutral', square: '', size: this.getAttribute('size') || 'sm' }).forEach(([k, v]) => cmd.setAttribute(k, v));
        cmd.addEventListener('click', () => window.SavOffice?.palette?.());
        this.append(cmd);
      }
      if (STANDALONE) { window.SavOffice?.paintDrive?.(this); return; } // the cloud button of SavDrive stays, the grid does not
      const label = 'SavOffice';
      const pop = document.createElement('sav-popover');
      pop.className = 'so-pop';
      pop.setAttribute('placement', this.getAttribute('placement') || 'bottom-end');
      pop.setAttribute('heading', label);
      pop.setAttribute('sheet-on-mobile', '');
      const btn = document.createElement('sav-button');
      Object.entries({ slot: 'trigger', icon: 'grip', label: lang ? 'App di SavOffice' : 'SavOffice apps', title: lang ? 'App di SavOffice' : 'SavOffice apps', appearance: 'ghost', variant: 'neutral', square: '', size: this.getAttribute('size') || 'sm' }).forEach(([k, v]) => btn.setAttribute(k, v));
      // a field to find an app by its name or by what it does ("calendario", "expenses"…); Enter opens the first one
      const fold = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      // the field of SavComponents: <sav-input type="search"> with its clear button and the search icon
      const q = document.createElement('sav-input');
      Object.entries({ type: 'search', size: 'sm', clearable: '', placeholder: lang ? 'Cerca un’app…' : 'Find an app…', autocomplete: 'off', enterkeyhint: 'go', 'aria-label': lang ? 'Cerca un’app di SavOffice' : 'Find a SavOffice app', class: 'so-find' }).forEach(([k, v]) => q.setAttribute(k, v));
      q.append(Object.assign(document.createElement('sav-icon'), { slot: 'prefix' }));
      q.lastChild.setAttribute('name', 'search');
      const find = document.createElement('div');
      find.className = 'so-top';
      // Registered here: an app's own set may not carry it (an unregistered name is fetched, and the CSP blocks that).
      window.Sav?.registerIcon?.('so-pencil', '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>');
      const pencil = document.createElement('sav-button');
      Object.entries({ icon: 'so-pencil', label: lang ? 'Riordina le app' : 'Reorder the apps', title: lang ? 'Riordina le app' : 'Reorder the apps', appearance: 'ghost', variant: 'neutral', square: '', size: 'sm' }).forEach(([k, v]) => pencil.setAttribute(k, v));
      find.append(q, pencil);
      // the apps in a <sav-grid> of four columns, also on phones (keep)
      const grid = document.createElement('sav-grid');
      grid.className = 'so-grid';
      Object.entries({ columns: '4', gap: '.15rem', keep: '' }).forEach(([k, v]) => grid.setAttribute(k, v));
      const items = [];
      for (const [id, name, itx, en] of appsOrdered()) { // on the Mac all of them, shown or not at every opening (shown(), below)
        const a = document.createElement('a');
        a.className = 'so-app';
        a.href = new URL(id + '/', base).href;
        if (DESK) a.addEventListener('click', (e) => { e.preventDefault(); pop.hide?.(); if (id !== cur) DESK.open(id); });
        a.title = name + ' · ' + (lang ? itx : en);
        a.setAttribute('aria-label', name + ': ' + (lang ? itx : en));
        if (id === cur) a.setAttribute('aria-current', 'page');
        const img = document.createElement('img');
        img.loading = 'lazy'; // before src, or all of them are asked for at once with the panel still closed
        img.src = new URL(id + '/icons/favicon.svg', base).href;
        img.alt = '';
        a.append(img, Object.assign(document.createElement('b'), { textContent: name.replace(/^Sav(?=[A-Z])/, '') }));
        grid.append(a);
        items.push([a, fold([name, itx, en].join(' ')), id]);
      }
      // SavOffice for Mac: only the apps installed when the panel opens (this one always)
      let shown = null;
      const refresh = () => { if (DESK) shown = new Set([cur, ...installedNow()]); };
      refresh();
      const none = Object.assign(document.createElement('p'), { className: 'so-none', hidden: true, textContent: lang ? 'Nessuna app con questo nome' : 'No app with this name' });
      grid.append(none);
      // the links in the order of now
      const place = () => { for (const id of sorted()) { const it2 = items.find((x) => x[2] === id); if (it2) grid.insertBefore(it2[0], none); } };
      // reordering: the same tiles, not links, in a grid that moves them (sav-sortable); on the Mac only the installed ones
      const ed = document.createElement('div');
      ed.className = 'so-edit';
      ed.hidden = true;
      const hint = Object.assign(document.createElement('p'), { className: 'so-hint' });
      const sort = document.createElement('sav-sortable');
      sort.className = 'so-sort';
      Object.entries({ direction: 'grid', columns: '4', 'aria-label': lang ? 'Ordine delle app' : 'Order of the apps' }).forEach(([k, v]) => sort.setAttribute(k, v));
      const bar = document.createElement('div');
      bar.className = 'so-edit-bar';
      const mk = (text, attrs) => { const b = document.createElement('sav-button'); Object.entries({ size: 'sm', ...attrs }).forEach(([k, v]) => b.setAttribute(k, v)); b.textContent = text; return b; };
      // its icon carried here: an app that does not register it would fetch it from savcomponents.com, which the CSP blocks
      window.Sav?.registerIcon?.('so-az', '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M20 8h-5"/><path d="M15 10V6.5a2.5 2.5 0 0 1 5 0V10"/><path d="M15 14h5l-5 6h5"/>');
      const reset = mk(lang ? 'Ordine alfabetico' : 'Alphabetical order', { appearance: 'ghost', variant: 'neutral', icon: 'so-az' });
      const done = mk(lang ? 'Fatto' : 'Done', { appearance: 'solid', variant: 'primary' });
      bar.append(reset, done);
      ed.append(hint, sort, bar);
      let editing = false, mine = false;
      const tiles = () => {
        sort.replaceChildren(...sorted().filter((id) => !shown || shown.has(id)).map((id) => {
          const [, name] = APPS.find((a) => a[0] === id);
          const t = document.createElement('div');
          t.className = 'so-app';
          t.dataset.id = id;
          t.setAttribute('aria-label', name);
          const img = Object.assign(document.createElement('img'), { src: new URL(id + '/icons/favicon.svg', base).href, alt: '', draggable: false });
          t.append(img, Object.assign(document.createElement('b'), { textContent: name.replace(/^Sav(?=[A-Z])/, '') }));
          return t;
        }));
      };
      const keys = () => matchMedia('(hover: hover) and (pointer: fine)').matches; // a keyboard is likely: Space and the arrows are said too
      const sayWhere = () => { hint.textContent = (lang ? (keys() ? 'Trascina le app nell’ordine che vuoi, o usa Spazio e le frecce. ' : 'Trascina le app nell’ordine che vuoi. ') : (keys() ? 'Drag the apps into the order you like, or use Space and the arrows. ' : 'Drag the apps into the order you like. ')) + (signed ? (lang ? 'Resta salvato nel tuo account, in tutte le app di SavOffice.' : 'It is kept with your account, in every SavOffice app.') : (lang ? 'Resta salvato in questo browser: accedi per averlo in tutte le app e su ogni dispositivo.' : 'It is kept in this browser: sign in to have it in every app and on every device.')); };
      const edit = (on) => {
        if (on === editing) return;
        editing = on;
        find.hidden = on; grid.hidden = on; ed.hidden = !on;
        if (on) { tiles(); sayWhere(); pull().then(() => { if (editing) sayWhere(); }); setTimeout(() => sort.firstElementChild?.focus({ preventScroll: true }), 60); }
        else { if (waiting) push(); setTimeout(() => pencil.focus?.({ preventScroll: true }), 30); }
      };
      // the order of the account asked as the pointer or the focus reaches the button: the panel opens already in that order
      for (const t of ['pointerenter', 'focusin']) btn.addEventListener(t, pull, { once: true });
      pencil.addEventListener('click', () => edit(true));
      done.addEventListener('click', () => edit(false));
      reset.addEventListener('click', () => { setOrder([]); tiles(); });
      sort.addEventListener('sav-sort', (e) => { mine = true; setOrder(e.detail.order); mine = false; });
      watchers.add(() => { place(); if (editing && !mine) tiles(); });
      const filter = () => {
        const w = fold(String(q.value || '').trim()).split(/\s+/).filter(Boolean);
        let n = 0;
        for (const [a, text, id] of items) { a.hidden = (shown && !shown.has(id)) || !w.every((x) => text.includes(x)); n += !a.hidden; }
        none.hidden = n > 0;
      };
      q.addEventListener('input', filter);
      q.addEventListener('sav-clear', () => setTimeout(filter));
      q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const first = items.find(([a]) => !a.hidden); if (first) { e.preventDefault(); if (DESK) first[0].click(); else location.href = first[0].href; } } });
      // every time it opens: the field empty, and focused only where a keyboard is likely (not to open the keyboard of a phone)
      pop.addEventListener('sav-show', () => { q.value = ''; refresh(); filter(); pull();
        if (matchMedia('(hover: hover) and (pointer: fine)').matches) { setTimeout(() => q.focus(), 60); return; }
        q.disabled = true; setTimeout(() => { q.disabled = false; }, 60); // the popover gives the focus to its first field: here it would open the keyboard
      });
      pop.addEventListener('sav-hide', () => { edit(false); });
      // the guide of this app (of SavOffice where no app is open), in a new tab: what is being done here stays as it is; in
      // SavOffice for Mac in the browser (the windows open there what is not an app of the suite)
      window.Sav?.registerIcon?.('so-help', HELP_ICON);
      const curName = (APPS.find((a) => a[0] === cur) || [, 'SavOffice'])[1];
      const help = Object.assign(document.createElement('a'), { className: 'so-help', href: new URL('help/' + (APPS.some((a) => a[0] === cur) ? cur + '/' : '') + '?lang=' + (lang ? 'it' : 'en'), base).href, target: '_blank', rel: 'noopener' });
      help.append(document.createElement('sav-icon'), document.createElement('span'), Object.assign(document.createElement('i'), { textContent: '↗' }));
      help.firstChild.setAttribute('name', 'so-help');
      help.firstChild.setAttribute('aria-hidden', 'true');
      help.lastChild.setAttribute('aria-hidden', 'true');
      help.children[1].append(Object.assign(document.createElement('b'), { textContent: (lang ? 'Guida di ' : '') + curName + (lang ? '' : ' help') }), Object.assign(document.createElement('small'), { textContent: lang ? 'Come si usa, passo per passo' : 'How to use it, step by step' }));
      help.addEventListener('click', () => pop.hide?.());
      const foot = document.createElement('div');
      foot.className = 'so-foot';
      const hub = Object.assign(document.createElement('a'), { href: base.href, textContent: lang ? 'Cos’è SavOffice →' : 'About SavOffice →' });
      if (DESK) {
        hub.textContent = lang ? 'Tutte le app →' : 'All the apps →';
        hub.addEventListener('click', (e) => { e.preventDefault(); pop.hide?.(); DESK.toolbox(); });
      }
      // the mark of SavOffice (icons/favicon.svg): three leaning bars in the colours of the apps
      const mark = Object.assign(document.createElement('img'), { src: new URL('icons/favicon.svg', base).href, alt: '' });
      const note = document.createElement('span');
      note.append(mark, lang ? 'Libere, aperte, senza pubblicità' : 'Free, open, no ads');
      foot.append(note, hub);
      // the invitation to support SavOffice: one quiet line, only in this panel
      const give = document.createElement('div');
      give.className = 'so-give';
      give.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4h2c.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.2C19.5 16.4 12 21 12 21z"/></svg>';
      give.append(lang ? 'Gratis per tutti, grazie a chi dona.' : 'Free for everyone, thanks to those who donate.', Object.assign(document.createElement('a'), { href: DONATE, target: '_blank', rel: 'noopener', textContent: lang ? 'Sostieni →' : 'Support →' }));
      pop.append(btn, find, grid, ed, help, foot, give);
      this.append(pop);
      window.SavOffice?.paintDrive?.(this);
    }
  }
  customElements.define('savoffice-apps', SavOfficeApps);

  // at most once a frame, however busy the page is (an editor changes it at every key)
  let queued = false;
  const soon = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; decorate(); }); };
  // The first page of every app, for whoever is not signed in. Each app writes only its own opening (.landing main.lmain
  // .hero: title, text, buttons, picture); here it becomes the same page everywhere:
  //   on the site   a web page, on a computer, a tablet and a phone: the opening, two features with their screenshots, the
  //                 others, files, privacy, questions
  //   in an app     (from a store, SavOffice for Mac, or installed from the browser) full screens to swipe (sav-carousel),
  //                 on a phone, a tablet and a computer: the opening, the features with their screenshots, the suite. "Sign
  //                 in", "Start for free" and "Use without an account" never leave the bottom of the screen, and the rest is
  //                 one tap away, in a sheet; nothing proposes to get the app
  // The features, the screenshots and the rest come from ../site/landing.php, the same data as the page of the app;
  // without a connection the features the app wrote are used.
  const LAND_CSS = `
[data-sol] .kicker, [data-sol] .lmain > .how, [data-sol="phone"] .hero, [data-sol="tablet"] .hero, [data-sol]:not(.sol-own) .lmain > .feats, [data-sol]:not([data-sol="web"]) .lmain > .feats { display: none; }
[data-sol="phone"] .ltop .sol-in, [data-sol="tablet"] .ltop .sol-in { display: none; }
.sol-ey { display: inline-flex; align-items: center; gap: .5rem; margin: 0 0 1rem; font-size: .84rem; font-weight: 650; color: var(--sav-color-text-muted, #666); } .sol-ey img { width: 20px; height: 20px; }
/* the steps: the whole screen, as an app */
[data-sol] { display: flex; flex-direction: column; min-height: 100dvh; }
.landing[data-sol="phone"], .landing[data-sol="tablet"] { position: relative; height: 100dvh; min-height: 0; overflow: hidden; background: linear-gradient(color-mix(in oklab, var(--sav-color-primary, #36c) 9%, var(--sol-bg, transparent)), var(--sol-bg, transparent) 62%); }
[data-sol="phone"] > .ltop, [data-sol="tablet"] > .ltop { flex: none; }
[data-sol="phone"] > .lmain, [data-sol="tablet"] > .lmain { flex: 1; min-height: 0; max-width: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.sop { flex: 1; min-height: 0; display: flex; flex-direction: column; } [data-sol="web"] .sop { display: none; }
.sop-car { flex: 1; min-height: 0; --gap: 0px; }
.sop-car::part(viewport) { height: calc(100% - 1.6rem); border-radius: 0; } .sop-car::part(dots) { margin-top: .6rem; }
.sop-car[data-wait]::part(dots) { visibility: hidden; }
.sop-s { height: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 1.1rem; padding: .4rem 1.4rem .6rem; overflow: hidden auto; overscroll-behavior-y: contain; scrollbar-width: none; } .sop-s::-webkit-scrollbar { display: none; }
.sop-art { flex: 1 1 0; min-height: 9.5rem; container-type: size; display: grid; place-items: center; }
.sop-art { position: relative; } .sop-stage { position: absolute; left: 50%; top: 50%; width: min(92cqw, 28rem); translate: -50% -50%; } .sop-stage > * { width: 100% !important; max-width: none !important; margin: 0 !important; }
.sop-s.sop-shot .sop-art { margin: 0 -1.4rem; } .sop-cut { display: grid; place-items: center; width: 100%; height: 100%; }
/* a phone taller than its place: its lower part fades away */
@container (max-height: 30rem) { .sop-s:not(.sop-wide) .sop-cut { place-items: start center; overflow: hidden; padding-top: 3px; -webkit-mask-image: linear-gradient(#000 82%, transparent); mask-image: linear-gradient(#000 82%, transparent); } }
.sof { display: block; box-sizing: border-box; overflow: hidden; background: #1d1d22; box-shadow: 0 26px 50px -24px rgb(0 0 0 / .5), 0 0 0 1px rgb(127 127 127 / .28); }
.sof img { display: block; width: 100%; height: auto; }
.sof-phone { width: min(17rem, 72cqw); padding: 6px; border-radius: 34px; } .sof-phone img { border-radius: 28px; }
.sof-tablet { width: min(92cqw, 138cqh); padding: clamp(5px, 1.2cqw, 13px); border-radius: clamp(14px, 2.6cqw, 28px); } .sof-tablet img { border-radius: clamp(9px, 1.6cqw, 17px); }
.sof-desk { width: min(92cqw, 152cqh); padding: clamp(3px, .8cqw, 8px); border-radius: clamp(8px, 1.4cqw, 16px); } .sof-desk img { border-radius: clamp(5px, .8cqw, 9px); }
.sop-t { flex: none; text-align: center; max-width: 34rem; margin: 0 auto; }
.sop-t h1, .sop-t h2 { margin: 0; font-size: clamp(1.55rem, 7.2vw, 2rem); line-height: 1.1; letter-spacing: -.03em; font-weight: 700; text-wrap: balance; }
.sop-t p { margin: .6rem 0 0; color: var(--sav-color-text-muted, #666); font-size: 1rem; line-height: 1.45; text-wrap: pretty; }
.sop-s.sop-list { justify-content: safe center; gap: 1.4rem; }
.sop-l { display: grid; gap: 1.05rem; width: 100%; max-width: 34rem; margin: 0 auto; padding: 0; list-style: none; }
.sop-l li { display: grid; grid-template-columns: 2.7rem minmax(0, 1fr); grid-template-rows: auto 1fr; gap: .1rem .85rem; align-items: start; }
.sol-ic { display: grid; place-items: center; width: 2.7rem; height: 2.7rem; border-radius: 13px; font-size: 1.3rem; background: color-mix(in oklab, var(--sav-color-primary, #36c) 14%, var(--sav-color-surface, #fff)); color: color-mix(in oklab, var(--sav-color-primary, #36c) var(--sav-tint, 100%), var(--sav-color-text, #000)); }
.sop-l .sol-ic { grid-row: span 2; } .sop-l b { font-size: 1rem; } .sop-l span:not(.sol-ic) { font-size: .9rem; line-height: 1.4; color: var(--sav-color-text-muted, #666); }
.sop-apps { display: flex; flex-wrap: wrap; justify-content: center; gap: .6rem; max-width: 22rem; margin: 0 auto; } .sop-apps img { width: 34px; height: 34px; }
.sop-ck { display: grid; gap: .7rem; width: fit-content; max-width: 100%; margin: 0 auto; padding: 0; list-style: none; font-size: .96rem; } .sop-ck li { display: flex; gap: .6rem; align-items: center; } .sop-ck svg { flex: none; width: 1.2rem; height: 1.2rem; color: color-mix(in oklab, var(--sav-color-primary, #36c) var(--sav-tint, 100%), var(--sav-color-text, #000)); }
/* the commands, always there */
.sop-dock { flex: none; display: grid; gap: .35rem; padding: .9rem 1.2rem max(.7rem, env(safe-area-inset-bottom)); }
.sop-acts { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: .6rem; } .sop-acts sav-button { width: 100%; }
.sop-more { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 .2rem; }
.sop-sheet { --width: 46rem; } .sop-sheet .credit { padding: 1.2rem 0 .4rem; }
.sop-sheet .sol-sec { padding: 1.5rem 0; } .sop-sheet .sol-sec:first-child { border-top: 0; padding-top: .3rem; } .sop-sheet .sol-end > :not(.sol-suite) { display: none; } .sop-sheet .sol-suite { margin-top: 0; padding-top: 0; border-top: 0; }
/* a small phone */
@media (max-height: 640px) and (orientation: portrait) { [data-sol="phone"] .sop-t h1, [data-sol="phone"] .sop-t h2 { font-size: 1.4rem; } [data-sol="phone"] .sop-t p { font-size: .9rem; line-height: 1.4; } [data-sol="phone"] .sop-dock { padding-top: .5rem; } [data-sol="phone"] .sop-l { gap: .8rem; } [data-sol="phone"] .sop-l span:not(.sol-ic) { font-size: .84rem; } }
/* a phone on its side */
@media (max-height: 500px) and (orientation: landscape) {
  .landing[data-sol="phone"] > .ltop { padding-top: .5rem; padding-bottom: .3rem; }
  [data-sol="phone"] .sop-s:not(.sop-list) { flex-direction: row; align-items: center; gap: 1.6rem; padding-inline: 2rem; } [data-sol="phone"] .sop-s:not(.sop-list) > * { flex: 1 1 0; } [data-sol="phone"] .sop-s:not(.sop-list) .sop-t { text-align: left; }
  [data-sol="phone"] .sop-s .sop-art { align-self: stretch; min-height: 0; margin: 0; } [data-sol="phone"] .sop-t h1, [data-sol="phone"] .sop-t h2 { font-size: 1.45rem; } [data-sol="phone"] .sop-t p { font-size: .92rem; }
  [data-sol="phone"] .sop-s.sop-list { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); align-items: center; align-content: center; gap: .7rem 1.8rem; padding: 0 2rem; } [data-sol="phone"] .sop-list > .sop-t { text-align: left; margin: 0; } [data-sol="phone"] .sop-list:has(> .sop-l) > .sop-t { grid-row: 1 / span 3; } [data-sol="phone"] .sop-s:not(.sop-list) { overflow: hidden; }
  [data-sol="phone"] .sop-list > .sop-l { grid-column: 2; grid-row: 1 / span 3; gap: .5rem; max-width: none; } [data-sol="phone"] .sop-l li { grid-template-columns: 2rem minmax(0, 1fr); gap: 0 .7rem; } [data-sol="phone"] .sop-l .sol-ic { width: 1.8rem; height: 1.8rem; font-size: .9rem; } [data-sol="phone"] .sop-l b { font-size: .88rem; } [data-sol="phone"] .sop-l span:not(.sol-ic) { font-size: .78rem; line-height: 1.3; }
  [data-sol="phone"] .sop-list > .sop-apps { grid-column: 2; grid-row: 1 / span 2; max-width: none; gap: .45rem; } [data-sol="phone"] .sop-apps img { width: 30px; height: 30px; } [data-sol="phone"] .sop-list > .sop-ck { grid-column: 1; margin: 0; gap: .35rem; font-size: .84rem; }
  [data-sol="phone"] .sop-dock { grid-template-columns: auto minmax(16rem, 24rem); justify-content: center; align-items: center; padding-top: .4rem; } [data-sol="phone"] .sop-more { order: -1; flex-wrap: nowrap; } [data-sol="phone"] .sop-more > *::part(base) { padding-inline: .5rem; font-size: .86rem; }
  [data-sol="phone"] .sop-list:has(> .sop-l > li:nth-child(4)) { grid-template-columns: minmax(0, 1fr) minmax(0, 4fr); } [data-sol="phone"] .sop-l:has(> li:nth-child(4)) { grid-template-columns: 1fr 1fr; gap: .8rem 1.2rem; }
}
/* a tablet: larger, the commands on one line; on its side the words stand next to the picture */
[data-sol="tablet"] .sop-s { gap: 2rem; padding: 1rem 4rem 1rem; } [data-sol="tablet"] .sop-t h1, [data-sol="tablet"] .sop-t h2 { font-size: clamp(2.2rem, 4.6vw, 3.1rem); } [data-sol="tablet"] .sop-t p { font-size: 1.15rem; margin-top: .9rem; }
[data-sol="tablet"] .sop-stage { width: min(88cqw, 36rem); }
[data-sol="tablet"] .sop-l { grid-template-columns: 1fr 1fr; max-width: 52rem; gap: 1.2rem; } [data-sol="tablet"] .sop-l li { padding: 1.2rem; border-radius: 18px; background: var(--sav-color-surface, #fff); box-shadow: 0 0 0 1px var(--sav-color-border, rgba(127,127,127,.2)); } [data-sol="tablet"] .sop-l b { font-size: 1.08rem; } [data-sol="tablet"] .sop-l span:not(.sol-ic) { font-size: .98rem; }
[data-sol="tablet"] .sop-s.sop-list { gap: 2.2rem; } [data-sol="tablet"] .sop-apps { max-width: 41rem; gap: .9rem; } [data-sol="tablet"] .sop-apps img { width: 50px; height: 50px; } [data-sol="tablet"] .sop-ck { font-size: 1.1rem; }
[data-sol="tablet"] .sop-dock { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.1rem 2.4rem max(1.2rem, env(safe-area-inset-bottom)); } [data-sol="tablet"] .sop-acts { flex: 0 1 23rem; } [data-sol="tablet"] .sop-more { order: -1; flex: 1 0 auto; justify-content: flex-start; margin-left: -.8rem; }
@media (orientation: landscape) {
  [data-sol="tablet"] .sop-s:not(.sop-list) { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 8fr); align-items: center; gap: 3rem; padding: .5rem 3rem; } [data-sol="tablet"] .sop-s:not(.sop-list) .sop-t { order: -1; text-align: left; margin: 0; } [data-sol="tablet"] .sop-s .sop-art { height: 100%; margin: 0; }
  [data-sol="tablet"] .sop-l { max-width: 60rem; }
}
/* the app on a computer: wider, with the arrows at the sides */
@media (min-width: 1101px) { [data-sol="tablet"] .sop-s:not(.sop-list) { padding-inline: max(5rem, calc((100% - 84rem) / 2)); } [data-sol="tablet"] .sop-s.sop-list { padding-inline: 5rem; } [data-sol="tablet"] .sop-dock { padding-inline: max(2.4rem, calc((100% - 84rem) / 2)); } }
@media (max-height: 640px) { [data-sol="tablet"] .sop-s { padding-top: 0; padding-bottom: .4rem; } [data-sol="tablet"] .sop-s.sop-list { gap: 1.2rem; } [data-sol="tablet"] .sop-t h1, [data-sol="tablet"] .sop-t h2 { font-size: 2rem; } }
/* the page of the site */
[data-sol="web"] > .ltop { position: sticky; top: 0; z-index: 20; background: color-mix(in oklab, var(--sol-bg, #fff) 86%, transparent); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }
@media (min-width: 901px) { [data-sol="web"] .hero { min-height: min(calc(100vh - 11rem), 46rem); padding-bottom: 3.5rem; } }
[data-sol="web"] .hero .prow, [data-sol="web"] .hero .row { display: flex; flex-wrap: wrap; gap: .6rem; } [data-sol="web"] .hero .lguest { gap: .3rem 1rem; }
.sod { display: grid; gap: clamp(3rem, 7vw, 6rem); padding: clamp(2.5rem, 5vw, 4.5rem) 0; border-top: 1px solid var(--sav-color-border, rgba(127,127,127,.22)); } [data-sol="phone"] .sod, [data-sol="tablet"] .sod { display: none; }
.sod-row { display: grid; grid-template-columns: minmax(0, 8fr) minmax(0, 5fr); gap: clamp(2rem, 4.5vw, 4.5rem); align-items: center; } .sod-row:nth-child(even) { grid-template-columns: minmax(0, 5fr) minmax(0, 8fr); } .sod-row:nth-child(even) .sod-pic { order: 2; }
.sod-pic { container-type: inline-size; } .sod-pic .sof { width: 100%; } .sod-pic sav-image { display: block; --sav-radius-lg: 9px; --sav-shadow-sm: none; }
.sod-row h2 { margin: 1rem 0 .7rem; font-size: clamp(1.7rem, 2.7vw, 2.4rem); line-height: 1.1; letter-spacing: -.03em; text-wrap: balance; } .sod-row p { margin: 0; font-size: 1.1rem; line-height: 1.55; color: var(--sav-color-text-muted, #666); text-wrap: pretty; }
.sod-more { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 1rem; } .sod-more > div { padding: 1.4rem; border-radius: 18px; background: var(--sav-color-surface, #fff); box-shadow: 0 0 0 1px var(--sav-color-border, rgba(127,127,127,.2)); } .sod-more h3 { margin: .9rem 0 .3rem; font-size: 1.05rem; } .sod-more p { margin: 0; font-size: .95rem; line-height: 1.5; color: var(--sav-color-text-muted, #666); }
@media (max-width: 900px) {
  .sod-row, .sod-row:nth-child(even) { grid-template-columns: minmax(0, 1fr); gap: 1.6rem; } .sod-row > .sod-pic, .sod-row:nth-child(even) .sod-pic { order: 2; } .sod-row h2 { font-size: clamp(1.6rem, 6vw, 2.2rem); }
  .sod-pic .sof-phone { width: min(17rem, 78cqw); margin: 0 auto; } .sod-pic .sof-phone sav-image { --sav-radius-lg: 28px; }
  .sod-more { gap: .8rem; }
}
@media (max-width: 600px) { .sod-more > div { display: grid; grid-template-columns: 2.7rem minmax(0, 1fr); grid-template-rows: auto 1fr; gap: .1rem .9rem; padding: 1.1rem; } .sod-more .sol-ic { grid-row: span 2; } .sod-more h3 { margin: 0; } .lmain > .sol .sol-end .sol-row sav-button[size="lg"] { flex: 1 1 100%; } }
/* the rest: at the end of the page of the site, in the sheet of the app */
.sol { --sol-c: var(--sav-color-primary, #36c); padding-bottom: 1rem; } [data-sol="phone"] .lmain > .sol, [data-sol="tablet"] .lmain > .sol { display: none; }
.sol-sec { padding: clamp(2.2rem, 5vw, 3.6rem) 0; border-top: 1px solid var(--sav-color-border, rgba(127,127,127,.22)); }
.sol-sec > sav-heading { display: block; margin-bottom: 1.5rem; max-width: 46rem; }
@media (min-width: 701px) { .lmain > .sol > .sol-sec { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: 1.5rem clamp(2rem, 4.5vw, 4.5rem); align-items: start; } .lmain > .sol > .sol-sec > sav-heading { margin: 0; } .lmain > .sol > .sol-sec > :only-child { grid-column: 1 / -1; } }
.sol-works { display: block; }
.sol-works img { width: 36px; height: 36px; }
.sol-box { display: block; height: 100%; }
.sol-box p { margin: 0 0 1rem; color: var(--sav-color-text-muted, #666); line-height: 1.5; }
.sol-tags { display: flex; flex-wrap: wrap; gap: .4rem; }
.sol-box sav-icon { color: var(--sol-c); }
.sol-faq { display: block; }
.sol-get { display: flex; flex-wrap: wrap; gap: .6rem; }
.sol-end { display: block; margin: clamp(1.5rem, 4vw, 2.5rem) 0 1rem; text-align: center; --sav-card-padding: clamp(1.6rem, 4vw, 2.8rem); }
.sol-center { display: flex; justify-content: center; margin-bottom: .4rem; } .sol-center sav-heading { display: inline-block; } .sol-end p { margin: 0 auto 1.3rem; max-width: 36rem; color: var(--sav-color-text-muted, #666); line-height: 1.55; }
.sol-row { display: flex; flex-wrap: wrap; justify-content: center; gap: .6rem; }
.sol-suite { margin-top: 1.8rem; padding-top: 1.4rem; border-top: 1px dashed var(--sav-color-border, rgba(127,127,127,.3)); }
.sol-suite p { display: inline-flex; align-items: center; gap: .5rem; margin: 0 0 .9rem; font-size: .9rem; font-weight: 650; color: var(--sav-color-text, #222); }
.sol-suite p img { width: 20px; height: 20px; }
.sol-icons { display: flex; flex-wrap: wrap; justify-content: center; gap: .45rem; margin-bottom: .6rem; }`;
  const LAND_WORDS = {
    part: ['Parte di SavOffice · libera e aperta', 'Part of SavOffice · free and open'],
    start: ['Inizia gratis', 'Start for free'], signin: ['Accedi', 'Sign in'], guest: ['Usa senza account', 'Use without an account'], info: ['Altre informazioni', 'More information'],
    small: ['Gratis e open source, senza pubblicità né tracciamenti. Un solo account per tutte le app di SavOffice.', 'Free and open source, no ads, no trackers. One account for every app of SavOffice.'],
    and: ['E non finisce qui', 'And there is more'], steps: ['Presentazione di {n}', 'Introducing {n}'],
    one_h: ['Fa parte di SavOffice', 'Part of SavOffice'], one_p: ['{c} app che lavorano insieme, con un solo account.', '{c} apps that work together, with one account.'],
    c1: ['Gratis e open source', 'Free and open source'], c2: ['Niente pubblicità né tracciamenti', 'No ads and no tracking'], c3: ['I dati restano nell’Unione europea', 'Your data stays in the European Union'],
    works_h: ['Lavora con le altre app di SavOffice', 'Works with the other SavOffice apps'], works_p: ['Lo stesso stile, e i dati che passano da un’app all’altra quando serve.', 'The same style, and data that moves from one app to another when it helps.'],
    files_h: ['I tuoi file, i formati di sempre', 'Your files, the usual formats'], files_p: ['Apri e salvi quello che usano tutti; il file di {n} conserva tutto ed è aperto.', 'Open and save what everybody uses; the file of {n} keeps everything and is open.'],
    privacy_h: ['I tuoi dati restano tuoi', 'Your data stays yours'],
    p1: ['Niente pubblicità', 'No ads'], p1t: ['Nessun banner, nessuna profilazione.', 'No banners, no profiling.'],
    p2: ['Server nell’Unione europea', 'Servers in the European Union'], p2t: ['Sotto il GDPR, senza statistiche di terzi.', 'Under the GDPR, with no third-party analytics.'],
    p3: ['Open source', 'Open source'], p3t: ['Il codice è pubblico: chiunque può controllarlo.', 'The code is public: anyone can check it.'],
    p4: ['Tuoi, sempre', 'Yours, always'], p4t: ['Elimini l’account quando vuoi, e i dati con lui.', 'Delete the account whenever you like, and the data with it.'],
    get_h: ['Anche come app', 'As an app too'], get_p: ['Funziona nel browser, senza installare nulla. Se preferisci, puoi averla come app.', 'It works in the browser, with nothing to install. If you prefer, you can have it as an app.'], get_play: ['Scarica da Google Play', 'Get it on Google Play'], get_desk: ['SavOffice per Mac, Windows e Linux', 'SavOffice for Mac, Windows and Linux'],
    faq: ['Domande frequenti', 'Frequent questions'], every: ['Tutte le funzionalità di {n}', 'All the features of {n}'],
    end_h: ['Comincia con {n}', 'Start with {n}'], end_p: ['Gratis, senza pubblicità e senza installare nulla.', 'Free, with no ads and nothing to install.'],
    suite: ['{n} fa parte di SavOffice: {c} app che lavorano insieme', '{n} is part of SavOffice: {c} apps that work together'], all: ['Scopri tutte le app di SavOffice →', 'Discover all the SavOffice apps →'],
  };
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const landData = {};
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); if (props.loading) e.loading = props.loading; /* before src */ for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } e.append(...kids.filter((x) => x != null && x !== false)); return e; };
  const thisApp = () => location.pathname.split('/').filter(Boolean).find((p) => APPS.some((a) => a[0] === p)) || '';
  // already an app (from a store, SavOffice for Mac, or installed from the browser): nothing proposes to get it
  const IN_APP = !!DESK || STANDALONE || / SavOffice\//.test(navigator.userAgent);
  const PHONE = matchMedia('(max-width: 700px), (max-height: 500px) and (pointer: coarse)'), TABLET = matchMedia('(max-width: 1100px), (pointer: coarse) and (max-width: 1400px)');
  const landSize = () => (PHONE.matches ? 'phone' : TABLET.matches ? 'tablet' : 'desktop');
  let landApply = null; // the page on the screen now, laid out again when the window changes
  for (const m of [PHONE, TABLET]) m.addEventListener('change', () => landApply?.());
  async function landing(main) {
    const app = thisApp(), land = main.parentElement; if (!app || !land) return;
    main.dataset.soLand = '';
    const l = it(), lang = l ? 'it' : 'en', W = (k, n = '', c = '') => LAND_WORDS[k][l ? 0 : 1].replace('{n}', n).replace('{c}', c);
    const base = root(), name = APPS.find((a) => a[0] === app)[1], fav = (a, size, more = {}) => el('img', { src: new URL((a ? a + '/' : '') + 'icons/favicon.svg', base).href, alt: '', width: size, height: size, ...more });
    if (!document.getElementById('savoffice-land-css')) document.head.append(el('style', { id: 'savoffice-land-css' }, LAND_CSS));

    // ---- what the app wrote: the title, the text, its buttons (sign up, sign in, without an account, others) and its picture
    const hero = main.querySelector('.hero'), words = hero.querySelector('.hero-t'), stage = [...hero.children].find((x) => x !== words);
    const row = words.querySelector('.prow, .row'), [bStart, bIn] = [...(row?.querySelectorAll('sav-button') || [])];
    const rest = [...words.querySelectorAll('.lguest sav-button')], bGuest = rest.find((b) => b.getAttribute('icon') === 'user'), others = rest.filter((b) => b !== bGuest);
    const title = words.querySelector('h1').textContent, lead = words.querySelector('p')?.textContent || '';
    for (const [b, k] of [[bStart, 'start'], [bIn, 'signin'], [bGuest, 'guest']]) if (b) { b.textContent = W(k); if (b !== bGuest) b.removeAttribute('icon'); }
    const small = [...words.children].find((x) => x.localName === 'small'); if (small) small.textContent = W('small');
    words.prepend(el('div', { class: 'sol-ey' }, fav('', 20), W('part')));
    const last = land.querySelector('.ltop')?.lastElementChild; if (last?.localName === 'sav-button') last.classList.add('sol-in');
    const as = (b, label, attrs = {}) => (b ? el('sav-button', { ...attrs, onclick: () => b.click() }, label || b.textContent.trim()) : null);

    // ---- the steps of the app
    const shortLead = (() => { let s = ''; for (const x of lead.split(/(?<=[.!?])\s+/)) { if (s && (s + ' ' + x).length > 170) break; s = s ? s + ' ' + x : x; } return s; })();
    const text = (h, t, p) => el('div', { class: 'sop-t' }, el(h, {}, t), p ? el('p', {}, p) : null);
    const spot = el('div', { class: 'sop-stage' }), slide = (cls, ...k) => el('div', { class: 'sop-s ' + cls }, ...k);
    const first = slide('sop-first', el('div', { class: 'sop-art' }, spot), text('h1', title, shortLead));
    const suite = slide('sop-list', text('h2', W('one_h'), W('one_p', '', APPS.length)), el('div', { class: 'sop-apps', 'aria-hidden': 'true' }, ...APPS.map((a) => fav(a[0], 38, { loading: 'lazy' }))),
      el('ul', { class: 'sop-ck' }, ...['c1', 'c2', 'c3'].map((k) => el('li', { html: CHECK }, W(k)))));
    const car = el('sav-carousel', { class: 'sop-car', label: W('steps', name), 'data-wait': '' }, first, suite);
    // the dots go with the finger: by itself the carousel looks where it is only when the scrolling has stopped
    let ahead = 0;
    const follow = (e) => { if (e.target !== car.vp || ahead) return; ahead = requestAnimationFrame(() => { ahead = 0; car.syncIndex(); }); };
    customElements.whenDefined('sav-carousel').then(() => car.shadowRoot.addEventListener('scroll', follow, { capture: true, passive: true }));
    const sheet = el('sav-action-sheet', { class: 'sop-sheet', label: name, 'no-cancel': '', size: 'full' });
    const dock = el('div', { class: 'sop-dock' }, el('div', { class: 'sop-acts' }, as(bIn, '', { size: 'lg', appearance: 'outline' }), as(bStart, '', { size: 'lg' })),
      el('div', { class: 'sop-more' }, as(bGuest, '', { appearance: 'ghost' }), ...others.map((b) => as(b, '', { appearance: 'ghost', variant: 'neutral' })), el('sav-button', { appearance: 'ghost', variant: 'neutral', onclick: () => sheet.show() }, W('info'))));
    const steps = el('div', { class: 'sop' }, car, dock, sheet);
    if (IN_APP) {
      main.append(steps);
      // the picture of the app never covers the words: one taller than its place is drawn smaller
      const fit = new ResizeObserver(() => { const r = spot.parentElement.clientHeight / (spot.offsetHeight || 1); spot.style.transform = r < 1 ? `scale(${(r * .97).toFixed(3)})` : ''; });
      fit.observe(spot); fit.observe(spot.parentElement);
    }
    let box = null, tour = null; const credit = land.querySelector(':scope > .credit');
    const apply = () => {
      if (!main.isConnected) { if (landApply === apply) landApply = null; return; }
      const size = landSize(), page = !IN_APP;
      land.style.setProperty('--sol-bg', [land, document.body, document.documentElement].map((x) => getComputedStyle(x).backgroundColor).find((c) => c && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(c)) || '#fff');
      land.dataset.sol = page ? 'web' : size === 'phone' ? 'phone' : 'tablet';
      box?.querySelectorAll('.sol-sec > sav-heading').forEach((h) => h.setAttribute('size', page && size !== 'phone' ? '2' : page ? '3' : '4'));
      if (stage && stage.parentElement !== (page ? hero : spot)) (page ? hero : spot).append(stage);
      if (box) (page ? main : sheet).append(box);
      if (credit) (page ? land : sheet).append(credit);
      if (page) show(size); else fill(size);
    };
    landApply = apply;

    // ---- the features: in the app one step each when a screenshot shows them, the others in a list
    let feats = null, pics = {}, filled = '';
    const ficon = (f) => { if (f.svg && window.Sav?.registerIcon) window.Sav.registerIcon('so-land-' + f.icon, f.svg); return el('span', { class: 'sol-ic', 'aria-hidden': 'true' }, el('sav-icon', { name: f.svg ? 'so-land-' + f.icon : f.icon })); };
    const list = (fs) => el('ul', { class: 'sop-l' }, ...fs.map((f) => el('li', {}, ficon(f), el('b', {}, f.title), el('span', {}, f.text))));
    function fill(mode) {
      if (!feats || filled === mode) return;
      filled = mode;
      car.querySelectorAll('[data-feat]').forEach((x) => x.remove());
      const shown = (pics[mode] || []).filter((p) => feats[p.feat]), left = feats.filter((f, i) => !shown.some((p) => p.feat === i)), made = [];
      for (const p of shown) {
        const f = feats[p.feat], s = slide('sop-shot' + (p.kind === 'phone' ? '' : ' sop-wide'), el('div', { class: 'sop-art' }, el('div', { class: 'sop-cut' }, el('div', { class: 'sof sof-' + p.kind }, el('img', { src: new URL(p.src.replace(/^\//, ''), base).href, alt: f.title, width: p.kind === 'phone' ? 562 : p.kind === 'tablet' ? 1180 : 1440, height: p.kind === 'phone' ? 1000 : p.kind === 'tablet' ? 820 : 900, onerror: (e) => { e.target.closest('.sop-art').replaceChildren(ficon(f)); } })))), text('h2', f.title, f.text));
        made.push(s);
      }
      for (let i = 0; i < left.length; i += 4) made.push(slide('sop-list', text('h2', W('and')), list(left.slice(i, i + 4))));
      made.forEach((s) => { s.dataset.feat = ''; suite.before(s); });
      car.removeAttribute('data-wait');
    }
    // on the site two features with their screenshots, then the others
    function show(size) {
      if (!feats?.length || !Object.keys(pics).length || filled === size) return;
      filled = size;
      const ps = (pics[size] || []).filter((p) => feats[p.feat]), left = feats.filter((f, i) => !ps.some((p) => p.feat === i)), old = tour;
      tour = el('section', { class: 'sod' }, ...ps.map((p) => { const f = feats[p.feat]; return el('div', { class: 'sod-row' }, el('div', { class: 'sod-pic' }, el('div', { class: 'sof sof-' + p.kind }, el('sav-image', { zoom: '', src: new URL(p.src.replace(/^\//, ''), base).href, alt: f.title, ratio: { phone: '562:1000', tablet: '1180:820', desk: '1440:900' }[p.kind] }))), el('div', {}, ficon(f), el('h2', {}, f.title), el('p', {}, f.text))); }),
        el('div', { class: 'sod-more' }, ...left.map((f) => el('div', {}, ficon(f), el('h3', {}, f.title), el('p', {}, f.text)))));
      if (old) old.replaceWith(tour); else hero.after(tour);
    }
    apply();

    let d = landData[app + lang];
    if (!d) { try { const r = await fetch(new URL(`site/landing.php?app=${app}&lang=${lang}`, base), { credentials: 'omit' }); if (r.ok) d = await r.json(); if (d?.feats?.length) landData[app + lang] = d; else d = null; } catch { d = null; } }
    if (!main.isConnected) return;
    if (!d) { // no connection: what the app wrote
      feats = [...main.querySelectorAll('.feats .feat')].map((f) => ({ icon: f.querySelector('sav-icon')?.getAttribute('name') || 'check', title: f.querySelector('h3')?.textContent || '', text: f.querySelector('p')?.textContent || '' }));
      land.classList.add('sol-own'); apply(); return;
    }
    feats = d.feats; pics = d.pics || {};
    const sec = (title2, subtitle, ...kids) => el('section', { class: 'sol-sec' }, el('sav-heading', { level: '2', size: '2', ...(subtitle ? { subtitle } : {}) }, title2), ...kids);

    // ---- the rest
    box = el('div', { class: 'sol', style: `--sol-c:${d.color}` });
    // the apps it works with: a list of SavComponents, each row a link to the app
    if (d.works?.length) box.append(sec(W('works_h'), W('works_p'),
      el('sav-list', { appearance: 'card', class: 'sol-works' }, ...d.works.map((w) => el('sav-list-item', { href: new URL(w.app + '/', base).href, description: w.text }, el('img', { slot: 'prefix', src: new URL(w.app + '/icons/favicon.svg', base).href, alt: '', width: 36, height: 36, loading: 'lazy' }), w.name)))));
    const files = (d.own?.length || d.files?.length) ? el('sav-card', { class: 'sol-box' }, el('strong', { slot: 'header' }, W('files_h')), el('p', {}, W('files_p', d.name)),
      el('div', { class: 'sol-tags' }, ...(d.own || []).map((f) => el('sav-tag', { variant: 'primary' }, f)), ...(d.files || []).map((f) => el('sav-tag', {}, f)))) : null;
    const privacy = el('sav-card', { class: 'sol-box' }, el('strong', { slot: 'header' }, W('privacy_h')),
      el('sav-list', { appearance: 'plain' }, ...['p1', 'p2', 'p3', 'p4'].map((k) => el('sav-list-item', { description: W(k + 't') }, el('sav-icon', { slot: 'prefix', name: 'check' }), W(k)))));
    box.append(el('section', { class: 'sol-sec' }, el('sav-grid', { columns: files ? '2' : '1', 'mobile-columns': '1', gap: '1.2rem', class: 'sol-two' }, files, privacy)));
    // where to get it as an app: never inside an app
    if (!IN_APP) {
      const android = /Android/.test(navigator.userAgent), touch = android || /iPhone|iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
      const gets = [d.play && (android || !touch) ? el('sav-button', { href: d.play, icon: 'download', ...(android ? {} : { appearance: 'outline', variant: 'neutral' }) }, W('get_play')) : null, touch ? null : el('sav-button', { href: new URL(`?lang=${lang}#desk`, base).href, icon: 'download', appearance: 'outline', variant: 'neutral' }, W('get_desk'))].filter(Boolean);
      if (gets.length) box[android ? 'prepend' : 'append'](sec(W('get_h'), W('get_p'), el('div', { class: 'sol-get' }, ...gets)));
    }
    // frequent questions: the accordion of SavComponents, one open at a time
    if (d.faq?.length) box.append(sec(W('faq'), '', el('sav-accordion', { exclusive: '', class: 'sol-faq' }, ...d.faq.map(([q, a]) => el('sav-details', { summary: q }, a)))));
    box.append(el('sav-card', { appearance: 'flat', class: 'sol-end' },
      el('div', { class: 'sol-center' }, el('sav-heading', { level: '2', size: '2' }, W('end_h', d.name))), el('p', {}, W('end_p')),
      el('div', { class: 'sol-row' }, as(bStart, '', { size: 'lg' }), as(bIn, '', { size: 'lg', appearance: 'outline', variant: 'neutral' }), as(bGuest, '', { size: 'lg', appearance: 'ghost', variant: 'neutral' })),
      el('div', { class: 'sol-suite' }, el('p', {}, fav('', 20), W('suite', d.name, d.count)),
        el('div', { class: 'sol-icons' }, ...(d.apps || []).map((a) => el('sav-avatar', { 'data-image': new URL(a.app + '/icons/favicon.svg', base).href, label: a.name, title: a.name + ' · ' + a.what, href: new URL(a.app + '/', base).href, shape: 'rounded', size: 'md' }))),
        el('div', { class: 'sol-row' }, el('sav-button', { appearance: 'link', href: new URL(d.page.replace(/^\//, ''), base).href }, W('every', d.name)), el('sav-button', { appearance: 'link', href: new URL(d.suite.replace(/^\//, ''), base).href }, W('all'))))));
    apply();
    // the icons of all the apps, at the end: asked for when that part comes near
    const near = new IntersectionObserver((all) => { if (!all.some((x) => x.isIntersecting)) return; near.disconnect(); box.querySelectorAll('[data-image]').forEach((a) => { a.setAttribute('image', a.dataset.image); a.removeAttribute('data-image'); }); }, { rootMargin: '500px' });
    near.observe(box.querySelector('.sol-icons'));
  }
  // The opening picture of the apps that do not make pages (a calendar, a list, a poll, balances, mail, contacts): instead of
  // the fan of pages, a small window of the app at work, where one thing happens after the other and then starts again.
  // SavOffice.scene(kind) gives it to the app; whoever asked for less motion sees it finished and still.
  const SCENE_CSS = `
.sos { position: absolute; inset: 0; display: grid; place-items: center; }
.sos::before { content: ""; position: absolute; width: 78%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle, color-mix(in oklab, var(--sav-color-primary, #36c) 16%, transparent), transparent 68%); }
.sos::after { content: ""; position: absolute; width: min(86%, 27rem); height: 62%; border-radius: 22px; background: color-mix(in oklab, var(--sav-color-primary, #36c) 12%, var(--sav-color-surface, #fff)); rotate: 4deg; translate: 4% 3%; }
.sos-win { position: relative; z-index: 1; rotate: -1.2deg; width: min(100%, 31rem); border-radius: 18px; background: var(--sav-color-surface, #fff); color: var(--sav-color-text, #222); box-shadow: 0 34px 70px -34px rgb(0 0 0 / .42), 0 0 0 1px var(--sav-color-border, rgba(127,127,127,.2)); overflow: hidden; font-size: 13px; line-height: 1.35; }
.sos-bar { display: flex; align-items: center; gap: 6px; padding: 11px 14px; border-bottom: 1px solid var(--sav-color-border, rgba(127,127,127,.18)); font-weight: 650; }
.sos-bar i { width: 9px; height: 9px; border-radius: 50%; background: var(--sav-color-border, #ddd); } .sos-bar span { margin-left: 6px; } .sos-bar em { margin-left: auto; font-style: normal; font-weight: 600; font-size: 11px; color: var(--sav-color-text-muted, #777); }
.sos-body { padding: 14px; display: grid; gap: 8px; }
.sos .st { transition: opacity .45s ease, transform .45s cubic-bezier(.3,1.4,.5,1), background-color .3s, color .3s; }
.sos .st:not(.on) { opacity: 0; transform: translateY(8px) scale(.96); }
.sos .pop:not(.on) { transform: scale(.4); }
.sos-c { --k: var(--sav-color-primary, #36c); }
/* calendar */
.sos-month { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
.sos-month b { font-size: 10px; text-align: center; color: var(--sav-color-text-muted, #888); font-weight: 650; }
.sos-day { position: relative; min-height: 46px; padding: 4px; border-radius: 8px; background: var(--sav-color-surface-2, rgba(127,127,127,.07)); font-size: 10px; color: var(--sav-color-text-muted, #888); display: flex; flex-direction: column; gap: 3px; }
.sos-day.today > span { align-self: flex-start; padding: 1px 5px; border-radius: 99px; background: var(--k); color: var(--sav-color-on-primary, #fff); font-weight: 700; }
.sos-ev { height: 7px; border-radius: 4px; background: var(--e, var(--k)); }
.sos-toast { justify-self: end; display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 12px; background: var(--sav-color-text, #222); color: var(--sav-color-surface, #fff); font-size: 12px; font-weight: 600; }
.sos-toast img { width: 18px; height: 18px; }
/* tasks */
.sos-task { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 10px; background: var(--sav-color-surface-2, rgba(127,127,127,.06)); }
.sos-ck { width: 18px; height: 18px; flex: none; border-radius: 50%; border: 2px solid var(--sav-color-border-strong, #aaa); display: grid; place-items: center; transition: background .3s, border-color .3s; }
.sos-ck svg { width: 11px; height: 11px; opacity: 0; transition: opacity .2s; color: var(--sav-color-on-primary, #fff); }
.sos-task.done .sos-ck { background: var(--k); border-color: var(--k); } .sos-task.done .sos-ck svg { opacity: 1; }
.sos-task > span:not(.sos-ck) { flex: 1; transition: color .3s; } .sos-task.done > span:not(.sos-ck) { color: color-mix(in oklab, var(--sav-color-text-muted, #777) 80%, var(--sav-color-text, #222)); text-decoration: line-through; }
.sos-task small { font-size: 11px; color: var(--sav-color-text-muted, #888); } .sos-task small.late { color: color-mix(in oklab, var(--sav-color-danger, #c2410c) var(--sav-tint, 100%), var(--sav-color-text, #000)); font-weight: 650; }
/* poll */
.sos-poll { display: grid; grid-template-columns: 74px repeat(4, 1fr); gap: 5px; align-items: center; text-align: center; }
.sos-poll .hd { font-size: 11px; font-weight: 700; padding: 6px 0; border-radius: 8px; transition: background .3s, color .3s; } .sos-poll .hd small { display: block; font-weight: 500; color: var(--sav-color-text-muted, #888); }
.sos-poll .who { display: flex; align-items: center; gap: 6px; --size: 24px; text-align: left; font-size: 12px; font-weight: 600; }
.sos-vote { height: 26px; border-radius: 7px; display: grid; place-items: center; background: var(--sav-color-surface-2, rgba(127,127,127,.07)); font-weight: 800; }
.sos-vote.y { background: color-mix(in oklab, var(--sav-color-success, #16a34a) 18%, transparent); color: color-mix(in oklab, var(--sav-color-success, #15803d) var(--sav-tint, 100%), var(--sav-color-text, #000)); } .sos-vote.n { color: var(--sav-color-text-muted, #aaa); }
.sos-poll .best { background: var(--k); color: var(--sav-color-on-primary, #fff); } .sos-poll .best small { color: color-mix(in srgb, var(--sav-color-on-primary, #fff) 85%, transparent); }
/* balances */
.sos-exp { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; background: var(--sav-color-surface-2, rgba(127,127,127,.06)); }
.sos-exp span { flex: 1; } .sos-exp b { font-variant-numeric: tabular-nums; }
.sos-bal { display: grid; grid-template-columns: 54px 1fr 54px; gap: 8px; align-items: center; font-size: 12px; }
.sos-bal .bar { height: 8px; border-radius: 99px; background: var(--sav-color-surface-2, rgba(127,127,127,.1)); position: relative; }
.sos-bal .bar i { position: absolute; top: 0; bottom: 0; left: 50%; width: calc(var(--w) * 1%); border-radius: 99px; background: #16a34a; transition: width .6s ease, left .6s ease; }
.sos-bal .bar i.neg { left: auto; right: 50%; background: #dc2626; }
.sos-win.settled .sos-bal .bar i { width: 0; }
.sos-bal em { font-style: normal; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
.sos-pay { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border-radius: 12px; border: 1.5px dashed var(--k); font-weight: 650; }
.sos-pay svg { width: 16px; height: 16px; color: var(--k); } .sos-pay span { margin-left: auto; color: color-mix(in oklab, var(--sav-color-success, #15803d) var(--sav-tint, 100%), var(--sav-color-text, #000)); }
/* mail */
.sos-mail { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 10px; }
.sos-mail.unread { background: color-mix(in oklab, var(--k) 8%, transparent); } .sos-mail.unread b::after { content: ""; display: inline-block; width: 7px; height: 7px; margin-left: 6px; border-radius: 50%; background: var(--k); vertical-align: 1px; }
.sos-mail div { flex: 1; min-width: 0; } .sos-mail b { display: block; font-size: 12.5px; } .sos-mail small { display: block; color: var(--sav-color-text-muted, #888); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* contacts */
.sos-cards { position: relative; height: 150px; }
.sos-card { position: absolute; top: 0; width: 62%; padding: 12px; border-radius: 14px; background: var(--sav-color-surface, #fff); box-shadow: 0 10px 24px -14px rgb(0 0 0 / .35), 0 0 0 1px var(--sav-color-border, rgba(127,127,127,.2)); display: grid; gap: 4px; transition: left .7s cubic-bezier(.6,0,.3,1), opacity .5s, transform .7s; }
.sos-card .nm { display: flex; align-items: center; gap: 8px; font-weight: 700; } .sos-card small { color: var(--sav-color-text-muted, #777); }
.sos-card.a { left: 0; } .sos-card.b { left: 38%; }
.sos-win.merged .sos-card.a, .sos-win.merged .sos-card.b { left: 19%; opacity: 0; transform: scale(.9); }
.sos-card.m { left: 19%; opacity: 0; transform: scale(.9); } .sos-win.merged .sos-card.m { opacity: 1; transform: none; }
.sos-card.m .ok { justify-self: start; margin-top: 4px; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 99px; background: color-mix(in oklab, var(--sav-color-success, #16a34a) 16%, transparent); color: color-mix(in oklab, var(--sav-color-success, #15803d) var(--sav-tint, 100%), var(--sav-color-text, #000)); }
@media (prefers-reduced-motion: reduce) { .sos .st, .sos-card, .sos-bal .bar i { transition: none !important; } }`;
  const CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  /** Runs the steps one after the other (each turns a class on), keeps the last state for a while, then starts again. */
  function play(win, steps, gap = 850, hold = 2600) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) { steps.forEach((f) => f(true)); return; }
    let i = 0;
    const tick = () => {
      if (!win.isConnected) return; // the page changed: nothing more to do
      if (i < steps.length) { steps[i++](true); setTimeout(tick, gap); }
      else setTimeout(() => { if (!win.isConnected) return; steps.slice().reverse().forEach((f) => f(false)); i = 0; setTimeout(tick, 700); }, hold);
    };
    setTimeout(tick, 600);
  }
  const on = (node, cls = 'on') => (v) => node.classList.toggle(cls, v);
  function scene(kind) {
    if (!document.getElementById('savoffice-scene-css')) document.head.append(el('style', { id: 'savoffice-scene-css' }, SCENE_CSS));
    const l = it(), T = (i, e) => (l ? i : e), base = root();
    const app = APPS.find((a) => a[0] === 'sav' + kind) || ['', 'Sav' + kind];
    const body = el('div', { class: 'sos-body' });
    const win = el('div', { class: 'sos-win sos-c' }, el('div', { class: 'sos-bar' }, el('i'), el('i'), el('i'), el('span', {}, app[1])), body);
    const bar = win.firstChild, steps = [];
    if (kind === 'calendar') {
      bar.append(el('em', {}, T('Novembre 2026', 'November 2026')));
      const grid = el('div', { class: 'sos-month' }, ...(l ? ['L', 'M', 'M', 'G', 'V', 'S', 'D'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S']).map((x) => el('b', {}, x)));
      const days = [];
      for (let d = 1; d <= 28; d++) { const c = el('div', { class: 'sos-day' + (d === 12 ? ' today' : '') }, el('span', {}, String(d))); days.push(c); grid.append(c); }
      // where the events land: [day, colour] — the event of SavSchedules is the last, with its note
      for (const [d, c] of [[3, ''], [6, '#2563eb'], [10, '#16a34a'], [12, ''], [12, '#9333ea'], [17, '#d97706'], [20, '#2563eb'], [24, '#16a34a']]) { const e = el('i', { class: 'sos-ev st', style: c ? `--e:${c}` : '' }); days[d - 1].append(e); steps.push(on(e)); }
      const toast = el('div', { class: 'sos-toast st' }, el('img', { src: new URL('savschedules/icons/favicon.svg', base).href, alt: '' }), T('Data scelta: venerdì 27', 'Date chosen: Friday 27'));
      const ev = el('i', { class: 'sos-ev st', style: '--e:#1f56d1' }); days[26 > days.length ? days.length - 1 : 26].append(ev);
      body.append(grid, toast); steps.push(on(toast), on(ev));
    } else if (kind === 'tasks') {
      bar.append(el('em', {}, T('Oggi', 'Today')));
      const items = [[T('Rispondere a Giulia', 'Reply to Giulia'), T('ieri', 'yesterday'), true], [T('Prenotare il dentista', 'Book the dentist'), '10:00'], [T('Bozza della relazione', 'Report draft'), '#' + T('lavoro', 'work')], [T('Spesa per la cena', 'Shopping for dinner'), '18:30'], [T('Chiamare la banca', 'Call the bank'), T('domani', 'tomorrow')]];
      const prog = el('sav-progress-bar', { value: '0', max: '100', label: T('Fatte oggi', 'Done today'), style: '--height: 6px' });
      const rows = items.map(([txt, when, late]) => el('div', { class: 'sos-task' }, el('span', { class: 'sos-ck', html: CK }), el('span', {}, txt), el('small', { class: late ? 'late' : '' }, when)));
      const fresh = el('div', { class: 'sos-task st' }, el('span', { class: 'sos-ck', html: CK }), el('span', {}, T('Regalo per Marco', 'Gift for Marco')), el('small', {}, '!' + T('alta', 'high')));
      body.append(...rows, fresh, prog);
      [0, 2, 1, 3].forEach((n, k) => steps.push((v) => { rows[n].classList.toggle('done', v); prog.setAttribute('value', String(v ? (k + 1) * 20 : k * 20)); }));
      steps.push(on(fresh));
    } else if (kind === 'schedules') {
      bar.append(el('em', {}, T('Cena di classe', 'Class dinner')));
      const dates = l ? [['Gio', '12'], ['Ven', '13'], ['Sab', '14'], ['Dom', '15']] : [['Thu', '12'], ['Fri', '13'], ['Sat', '14'], ['Sun', '15']];
      const people = [['Anna', '#e11d48'], ['Bruno', '#2563eb'], ['Carla', '#16a34a'], ['Dario', '#d97706']];
      const votes = [['y', 'n', 'y', 'y'], ['n', 'y', 'y', 'n'], ['y', 'y', 'y', 'n'], ['n', 'y', 'y', 'y']];
      const poll = el('div', { class: 'sos-poll' }, el('span'));
      const heads = dates.map(([d, n]) => el('div', { class: 'hd' }, d, el('small', {}, n)));
      poll.append(...heads);
      people.forEach(([nm, c], r) => { poll.append(el('div', { class: 'who' }, el('sav-avatar', { label: nm, size: 'sm' }), nm)); votes[r].forEach((v) => { const x = el('div', { class: 'sos-vote st pop ' + v }, v === 'y' ? '✓' : '–'); poll.append(x); steps.push(on(x)); }); });
      const done = el('div', { class: 'sos-toast st' }, CKspan(), T('Sabato 14: ci sono tutti', 'Saturday 14: everyone can'));
      body.append(poll, done);
      steps.push(on(heads[2], 'best'), on(done));
    } else if (kind === 'splits') {
      bar.append(el('em', {}, T('Viaggio a Lisbona', 'Lisbon trip')));
      const exp = [[T('Cena', 'Dinner'), 'Anna', '60 €'], ['Taxi', 'Bruno', '24 €'], [T('Museo', 'Museum'), 'Carla', '36 €']].map(([w, who, eur]) => el('div', { class: 'sos-exp st' }, el('span', {}, w, el('small', {}, '  · ' + who)), el('b', {}, eur)));
      const bal = el('div', { class: 'sos-bal st' }, ...[['Anna', 28, '+20 €'], ['Bruno', -22, '−16 €'], ['Carla', -6, '−4 €']].flatMap(([n, w, eur]) => [el('span', {}, n), el('div', { class: 'bar' }, el('i', { class: w < 0 ? 'neg' : '', style: `--w:${Math.abs(w)}` })), el('em', {}, eur)]));
      const pays = [['Bruno', 'Anna', '16 €'], ['Carla', 'Anna', '4 €']].map(([a, b, eur]) => el('div', { class: 'sos-pay st', html: '' }, a, el('span', { html: ARROW, style: 'margin:0;color:inherit' }), b + ' · ' + eur, el('span', {}, T('saldato', 'settled'))));
      body.append(...exp, bal, ...pays);
      exp.forEach((e) => steps.push(on(e)));
      steps.push(on(bal), on(pays[0]), on(pays[1]), on(win, 'settled'));
    } else if (kind === 'mail') {
      bar.append(el('em', {}, T('Posta in arrivo', 'Inbox')));
      const mails = [['Giulia', T('Le foto di sabato', 'Saturday’s photos'), 'Gmail', '#e11d48'], ['Aruba', T('Fattura di novembre', 'November invoice'), 'Aruba', '#d97706'], [T('Club di lettura', 'Book club'), T('Il libro del mese', 'Book of the month'), 'Outlook', '#16a34a'], ['Marco', T('Ci vediamo domani?', 'See you tomorrow?'), 'iCloud', '#2563eb']];
      const old = el('div', { class: 'sos-mail' }, el('sav-avatar', { label: 'SavCalendar', size: 'sm' }), el('div', {}, el('b', {}, 'SavCalendar'), el('small', {}, T('Promemoria: riunione alle 15', 'Reminder: meeting at 3 pm'))), el('sav-badge', { variant: 'neutral', appearance: 'soft', pill: '' }, 'Aruba'));
      const rows = mails.map(([who, subj, src, c]) => el('div', { class: 'sos-mail unread st' }, el('sav-avatar', { label: who, size: 'sm' }), el('div', {}, el('b', {}, who), el('small', {}, subj)), el('sav-badge', { variant: 'neutral', appearance: 'soft', pill: '' }, src)));
      body.append(...rows.slice().reverse(), old); // the newest on top
      rows.forEach((r) => steps.push(on(r)));
      steps.push((v) => rows[0].classList.toggle('unread', !v));
    } else if (kind === 'contacts') {
      bar.append(el('em', {}, T('Contatti doppi', 'Duplicates')));
      const card = (cls, lines, extra) => el('div', { class: 'sos-card ' + cls }, el('div', { class: 'nm' }, el('sav-avatar', { label: 'Anna Verdi', size: 'sm', variant: 'primary' }), 'Anna Verdi'), ...lines.map((x) => el('small', {}, x)), extra || null);
      const cards = el('div', { class: 'sos-cards' }, card('a', ['+39 347 000 1234', T('Compleanno: 3 maggio', 'Birthday: 3 May')]), card('b', ['anna@verdi.eu', 'Verdi Studio']),
        card('m', ['+39 347 000 1234', 'anna@verdi.eu', 'Verdi Studio · ' + T('3 maggio', '3 May')], el('span', { class: 'ok' }, T('Uniti, senza perdere nulla', 'Merged, nothing lost'))));
      const list = ['Bruno Neri', 'Carla Rossi', 'Dario Bianchi'].map((n, i) => el('div', { class: 'sos-mail st' }, el('sav-avatar', { label: n, size: 'sm' }), el('div', {}, el('b', {}, n), el('small', {}, ['vCard', 'CSV · Google', 'CSV · Outlook'][i]))));
      body.append(cards, ...list);
      steps.push(on(win, 'merged'), ...list.map((x) => on(x)));
    } else return null;
    function CKspan() { return el('span', { html: CK, style: 'display:grid;place-items:center;width:18px;height:18px;border-radius:50%;background:#16a34a;color:#fff' }); }
    play(win, steps);
    return el('div', { class: 'sos', 'aria-hidden': 'true' }, win);
  }
  window.SavOffice = Object.assign(window.SavOffice || {}, { scene });
  const decorate = () => { for (const m of document.querySelectorAll('.landing main.lmain:not([data-so-land]), main.lmain:not([data-so-land])')) if (m.querySelector('.hero')) landing(m); };
  const watchPage = () => { decorate(); new MutationObserver(() => { if (document.querySelector('main.lmain:not([data-so-land]) > .hero')) decorate(); else soon(); }).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) watchPage(); else addEventListener('DOMContentLoaded', watchPage);
  // the same list for the search of actions below
  window.SavOffice = Object.assign(window.SavOffice || {}, { apps: APPS, appsOrdered });

  // ---------------------------------------------------------------- loading a file into the app, with its bar
  /*
   * SavOffice.loadPanel(): the card at the top of the page that says a file is coming into the app (a file of SavDrive opened
   * here, or several sent by «Convert with…» / «Compress with…»), with a bar and how much has arrived. It shows only after a
   * moment, so a small file does not flash it.
   *   const p = SavOffice.loadPanel();  p.set({ name, got, total, index, count });  p.close()
   * SavOffice.readBody(response, onProgress(got, total)) -> Blob: a fetch answer read piece by piece (total: Content-Length).
   */
  const LOAD_CSS = `.so-load{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);z-index:950;box-sizing:border-box;width:min(26rem,calc(100vw - 1.5rem));display:grid;gap:.45rem;padding:.75rem .95rem .8rem;border:1px solid var(--sav-color-border,rgba(128,128,128,.3));border-radius:14px;background:color-mix(in srgb,var(--sav-color-surface,#fff) 94%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 10px 30px rgb(0 0 0 / .18);font-size:.86rem;animation:so-load-in .18s ease-out}
.so-load b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--sav-color-text)}.so-load small{color:var(--sav-color-text-muted);font-variant-numeric:tabular-nums}
@keyframes so-load-in{from{opacity:0;transform:translate(-50%,-6px)}}@media (prefers-reduced-motion:reduce){.so-load{animation:none}}`;
  const mb = (n) => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; n = +n || 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } const x = (i ? n.toFixed(n < 10 ? 1 : 0) : String(Math.round(n))) + ' ' + u[i]; return it() ? x.replace('.', ',') : x; };
  function loadPanel() {
    let card = null, bar = null, title = null, line = null, last = {}, gone = false;
    const make = () => {
      if (gone || card) return;
      if (!document.getElementById('so-load-css')) document.head.append(el('style', { id: 'so-load-css' }, LOAD_CSS));
      title = el('b'); line = el('small');
      bar = el('sav-progress-bar', { indeterminate: '', style: '--height:6px', 'aria-label': it() ? 'Caricamento del file' : 'Loading the file' }); // the title says it: no label shown
      card = el('div', { class: 'so-load', role: 'status', 'aria-live': 'polite' }, title, bar, line);
      document.body.append(card);
      draw();
    };
    const draw = () => {
      if (!card) return;
      const { name = '', got = 0, total = 0, index = 0, count = 1 } = last;
      title.textContent = count > 1 ? (it() ? `Apro ${count} file da SavDrive…` : `Opening ${count} files from SavDrive…`) : (it() ? `Apro «${name || 'il file'}» da SavDrive…` : `Opening “${name || 'the file'}” from SavDrive…`);
      const sure = total > 0 && got <= total;
      if (sure) { bar.removeAttribute('indeterminate'); bar.setAttribute('value', String(Math.round((got / total) * 100))); } else bar.setAttribute('indeterminate', '');
      const amount = sure ? (it() ? `${mb(got)} di ${mb(total)}` : `${mb(got)} of ${mb(total)}`) : got ? mb(got) : (it() ? 'Un momento…' : 'One moment…');
      line.textContent = count > 1 ? `${it() ? 'File' : 'File'} ${index + 1}/${count}${name ? ' · ' + name : ''} · ${amount}` : amount;
    };
    const timer = setTimeout(make, 350);
    return {
      set(x) { last = { ...last, ...x }; draw(); },
      close() { gone = true; clearTimeout(timer); card?.remove(); card = null; },
    };
  }
  async function readBody(r, on) {
    const total = +(r.headers.get('Content-Length') || 0), type = r.headers.get('Content-Type') || '';
    if (!r.body?.getReader) return r.blob();
    const reader = r.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      on?.(got, total);
    }
    return new Blob(parts, { type });
  }
  window.SavOffice = Object.assign(window.SavOffice || {}, { loadPanel, readBody });

  // ---------------------------------------------------------------- files of SavDrive opened in an app
  const params = new URLSearchParams(location.search);
  const driveId = params.get('savdrive');
  if (driveId) { // the address goes back to the app's own at once: a reload does not open the file a second time
    params.delete('savdrive');
    history.replaceState(history.state, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
  }
  let drive = null;
  // a big file takes a while: the card at the top says it is coming, with its bar (loadPanel)
  let panel = null;
  const driveFile = () => (drive ||= !/^[A-Za-z0-9]{16}$/.test(driveId || '') ? Promise.resolve(null) : (panel = loadPanel(), fetch(new URL('savdrive/api/?r=file.get&open=1&id=' + driveId, root()), { credentials: 'same-origin', cache: 'no-store' }))
    .then(async (r) => {
      if (!r.ok) throw new Error('not found');
      const name = decodeURIComponent((/filename\*=UTF-8''([^;]+)/.exec(r.headers.get('Content-Disposition') || '') || [])[1] || 'file');
      panel.set({ name, total: +(r.headers.get('Content-Length') || 0) });
      const blob = await readBody(r, (got, total) => panel.set({ got, total }));
      panel.close();
      // soRev: the revision of this content (SavDrive), kept in the link: a save over the file sends it back
      return Object.assign(new File([blob], name, { type: r.headers.get('Content-Type') || '' }), { soRev: r.headers.get('X-SavDrive-Rev') || '' });
    })
    .catch(() => { panel?.close(); window.Sav?.toast?.(it() ? 'Il file di SavDrive non si è aperto: accedi a SavDrive e riprova.' : 'The SavDrive file did not open: sign in to SavDrive and try again.', { variant: 'danger', placement: 'bottom-start' }); return null; }));
  window.SavOffice = Object.assign(window.SavOffice || {}, {
    // a file opened again: the document it became the first time, if the file has not changed since (otherwise a new copy)
    fromDrive(consumer) {
      // a file handed over by another app of the suite (SavOffice.handTo: ?handoff=<key>), given the same way
      const hand = new URLSearchParams(location.search).get('handoff');
      if (hand && appId !== 'savpdfs') {
        const u = new URL(location.href); u.searchParams.delete('handoff'); history.replaceState(history.state, '', u.href);
        Promise.resolve(window.SavOffice?.takeHandoff?.(hand)).then((x) => {
          if (!x?.blob) return say(it() ? 'Quel file non c’è più: aprilo di nuovo dall’app da cui arrivava.' : 'That file is no longer here: open it again from the app it came from.', 'neutral');
          const f = new File([x.blob], x.name || 'file', { type: x.blob.type || '' });
          consumer({ files: [{ kind: 'file', name: f.name, getFile: async () => f }] });
        }).catch(() => {});
      }
      driveFile().then(async (f) => {
        if (!f) return;
        const [h, acc] = await Promise.all([fileHash(f), accountLink(driveId)]);
        let [key, link] = Object.entries(links()).find(([k, v]) => k.startsWith(appId + ':') && v.id === driveId) || [];
        // the account knows which document the file became (also in another browser or on another device): that one
        const sameSite = (u) => { try { return new URL(u, location.href).origin === location.origin; } catch { return false; } };
        if (acc && sameSite(acc.href)) {
          const k = appId + ':' + acc.key, mine = links()[k];
          if (key && key !== k) setLink(key, null, false); // this browser had another document for it: no longer its own
          key = k;
          link = { id: driveId, name: f.name, href: acc.href, h: acc.h, v: 2, only: acc.only ? 1 : undefined, next: mine?.next, also: mine?.v === 2 ? mine.h : undefined,
            ...(mine?.id === driveId ? { orig: mine.orig, unread: mine.unread, force: mine.force, base: mine.base } : {}) }; // what this browser knows of a file of another format
          setLink(key, link, false);
        }
        // the document is gone from the app, or in its trash: the file opens as a new document (nothing else to move)
        if (key && link && await alive(key) === false) { setLink(key, null); key = undefined; link = undefined; }
        if (link?.href && sameSite(link.href) && await sameFile(link, f, h)) {
          // the hash of now (a save that had not said it was done, a link made before, one the account did not know yet)
          if (link.v !== 2 || link.next || link.also || acc === null || acc?.h !== h || (f.soRev && link.rev !== f.soRev)) setLink(key, { ...link, h, v: 2, next: undefined, also: undefined, rev: f.soRev || link.rev }, acc === null || (!!acc && acc.h !== h));
          say(it() ? 'Aperto il documento collegato al file di SavDrive.' : 'Opened the document linked to the SavDrive file.', 'neutral');
          if (link.href !== location.pathname + location.search + location.hash) location.assign(link.href);
          return;
        }
        // not linked yet, or the file changed in SavDrive since this document last saw it: the file opens as it is now
        // there; its document of before (was) leaves the list of the app when the new one is open (exporter, below)
        pending = { id: driveId, name: f.name, at: Date.now(), h, was: key || null, file: f, rev: f.soRev || undefined };
        consumer({ files: [{ kind: 'file', name: f.name, getFile: async () => f }] });
      });
    },
  });

  // ---------------------------------------------------------------- saving back into SavDrive
  const CLOUD = '<path d="M12 13v8"/><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="m8 17 4-4 4 4"/>';
  const LINKS = 'savoffice-drive-links';
  const appId = location.pathname.split('/').filter(Boolean).find((x) => APPS.some((a) => a[0] === x)) || '';
  const links = () => { try { return JSON.parse(localStorage.getItem(LINKS) || '{}') || {}; } catch { return {}; } };
  // sync: false for what matters only to this browser (a save on its way) or was just read from the account
  const setLink = (key, v, sync = true) => { const l = links(), old = l[key]; if (v) l[key] = v; else delete l[key]; try { localStorage.setItem(LINKS, JSON.stringify(l)); } catch { /* private mode */ } if (sync) syncLink(key, v, old); };
  /**
   * The links are kept with the account too (SavDrive: link.get, link.set, link.drop), so the same file opened from another
   * browser or device opens the same document. Not for SavPdfs (its server finds a PDF by its file of SavDrive) and not
   * for the documents that live only in one browser (local-…, guest-…, the presentations kept on the device: l…).
   */
  const ownOnly = (app, k) => app === 'savpdfs' || /^(local-|guest-)/.test(k) || (app === 'savpresentations' && /^l[a-z0-9]{12}$/.test(k));
  function syncLink(key, v, old) {
    const i = key.indexOf(':'), app = key.slice(0, i), k = key.slice(i + 1), id = (v || old)?.id;
    if (!id || ownOnly(app, k)) return;
    const body = v ? { id, app, key: k, href: v.href, h: v.v === 2 ? v.h || '' : '', only: !!v.only } : { id, app, key: k };
    driveMe().then((d) => d && post(v ? 'link.set' : 'link.drop', body, d.csrf)).catch(() => { /* this browser still knows it */ });
  }
  /** The link of the account for a file of SavDrive in this app: {key, href, h, only}, null (none), undefined (not reachable). */
  const accountLink = (id) => (ownOnly(appId, '') ? Promise.resolve(undefined)
    : fetch(api('link.get') + '&id=' + encodeURIComponent(id) + '&app=' + appId, { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null)).then((d) => (d?.ok ? d.link : undefined)).catch(() => undefined));
  const linkKey = () => (exp ? appId + ':' + exp.key : '');
  /** The extension of the files each app writes as its own. */
  const OWN_EXT = { savdocuments: 'savdoc', savspreadsheets: 'savspr', savpresentations: 'savpre', savbooks: 'savboo', savwhiteboard: 'savwhi', savnotes: 'savnot', savdiagrams: 'savdia', savscores: 'savsco', savpdfs: 'savpdf', savtasks: 'savtas', savcalendar: 'savcal', savsplits: 'savspl', savforms: 'savfor', savschedules: 'savsch' };
  const extOf = (n) => (/\.([a-z0-9]+)$/i.exec(n || '')?.[1] || '').toLowerCase();
  const appName = () => APPS.find((a) => a[0] === appId)?.[1] || 'SavOffice';
  /**
   * The format of the file of SavDrive the open document is linked to, when it is not the app's own: {ext, f, link, ok}.
   * f: what the editor says of that format (exporter: formats[ext]: {name, lost: {what: [en, it]}, unread: RegExp of the
   * entries of the ZIP or (names, read) -> boolean, why: [en, it]}), null when it cannot write it; ok: the changes go back into the file (written in its format). A file with
   * parts the editor does not read (link.unread) is written only when the person chose so (link.force).
   */
  // cur: the open document (exp), or one of the documents an app shows together (driveDocs)
  function fmtNow(cur = exp) {
    const link = cur && links()[appId + ':' + cur.key], ext = extOf(link?.name);
    if (!link || link.only || !ext || ext === OWN_EXT[appId]) return null;
    const f = cur.formats?.[ext] || null;
    // link.unread: 1 parts the editor does not read, 0 none, undefined not looked at yet in this browser (checkUnread)
    return { ext, f, link, ok: !!f && (!f.unread || link.unread === 0 || !!link.force) };
  }
  /** The entries of a ZIP (an .xlsx, a .docx…): {names, read(name) -> its text}; no names for any other file. */
  async function zipEntries(blob) {
    const at = new Map(), dec = new TextDecoder();
    try {
      const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer);
      let e = b.length - 22;
      while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
      for (let i = 0, n = e < 0 ? 0 : v.getUint16(e + 10, true), p = e < 0 ? 0 : v.getUint32(e + 16, true); i < n && p + 46 <= b.length && v.getUint32(p, true) === 0x02014b50; i++) {
        const nl = v.getUint16(p + 28, true), off = v.getUint32(p + 42, true), method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
        at.set(dec.decode(b.subarray(p + 46, p + 46 + nl)), async () => {
          const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = b.subarray(start, start + size);
          return dec.decode(method === 0 ? raw : new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
        });
        p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      }
    } catch { /* not a ZIP */ }
    return { names: [...at.keys()], read: (n) => (at.get(n)?.() || Promise.resolve('')).catch(() => '') };
  }
  /**
   * Whether a file of another format has parts the editor does not read (f.unread: a RegExp of the names of its entries, or
   * (names, read, file) -> boolean). A file that is not a ZIP (an .ics, an .md): the RegExp is tried on its text, and the
   * function has no names and read() gives its text; file is the file itself, for a binary format (a .ppt).
   */
  async function unreadIn(f, file) {
    if (!f?.unread || !file) return false;
    try {
      const z = await zipEntries(file);
      if (!z.names.length) { const txt = await file.text(); return f.unread instanceof RegExp ? f.unread.test(txt) : !!(await f.unread([], async () => txt, file)); }
      return f.unread instanceof RegExp ? z.names.some((n) => f.unread.test(n)) : !!(await f.unread(z.names, z.read, file));
    } catch { return true; } // it cannot be told: not written over
  }
  let exp = null, pending = null, me = null, busy = false, driveOk = null; // driveOk: this account can use SavDrive (null: not asked yet)
  /** The documents an app shows together (driveDocs), by key: {key, make, formats, base, dirty, button: false}. */
  const docs = new Map();
  /** Whether a document is still the one open (exp) or still one of those shown (docs). */
  const still = (cur) => !!cur && (cur === exp || docs.get(cur.key) === cur);
  /**
   * What a file holds, as a hash (links of version 2): the files of SavOffice are ZIPs whose entries carry the time they
   * were made, and some of them the moment of the export inside their JSON ("exported": SavWhiteboard, SavNotebooks,
   * SavDiagrams), so the hash is of the entries as they read, without that moment: the same document makes the same hash,
   * and a document saved again without changes is not sent again (nor seen as changed in SavDrive). A file that is JSON
   * alone (SavSplits: .savspl) with that moment in it: its JSON without it ('z…' as well: the only mark the links kept with
   * the account take, link.set). Any other file: its bytes. '' when the browser cannot hash.
   */
  async function fileHash(blob) {
    try {
      const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer), hex = async (x) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', x))].map((y) => y.toString(16).padStart(2, '0')).join('');
      let e = b.length - 22;
      while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
      if (e < 0 || !(b[0] === 0x50 && b[1] === 0x4b)) {
        // an iCalendar file (.ics) carries the moment it was written on every event (DTSTAMP): left out
        const head = new TextDecoder().decode(b.subarray(0, 64));
        if (/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(head)) return 'c' + await hex(new TextEncoder().encode(new TextDecoder().decode(b).replace(/^DTSTAMP[:;][^\r\n]*(\r?\n[ \t][^\r\n]*)*\r?\n/gim, '')));
        // an XML file (MusicXML, FictionBook, draw.io…): the moments it was written left out, as inside the ZIPs
        if (/^\uFEFF?\s*</.test(head) && b.length < 40e6) return 'x' + await hex(new TextEncoder().encode(stamps(new TextDecoder().decode(b))));
        // a file that is JSON alone with the moment of its export in it (SavSplits: .savspl): left out, as inside the ZIPs
        if (/^\uFEFF?\s*\{/.test(head) && b.length < 20e6) {
          let j = null;
          try { j = JSON.parse(new TextDecoder().decode(b).replace(/^\uFEFF/, '')); } catch { /* not JSON: its bytes */ }
          if (j && typeof j === 'object' && !Array.isArray(j) && 'exported' in j) { delete j.exported; return 'z' + await hex(new TextEncoder().encode(JSON.stringify(j))); }
        }
        return await hex(b);
      }
      const parts = [], dec = new TextDecoder(), enc = new TextEncoder();
      const n = v.getUint16(e + 10, true);
      for (let i = 0, p = v.getUint32(e + 16, true); i < n; i++) {
        if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) return await hex(b);
        const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), off = v.getUint32(p + 42, true);
        const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
        if (off + 30 > b.length || v.getUint32(off, true) !== 0x04034b50) return await hex(b);
        const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = b.subarray(start, start + size);
        let data = method === 0 ? raw : method === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : null;
        if (!data) return await hex(b);
        if (/\.json$/i.test(name)) { try { const j = JSON.parse(dec.decode(data)); if (j && typeof j === 'object' && 'exported' in j) { delete j.exported; data = enc.encode(JSON.stringify(j)); } } catch { /* as it is */ } }
        // the files of other formats (.xlsx, .docx, .pptx, .ods, .epub…) carry the moment they were written and, an EPUB,
        // an id of its own every time: left out, so the same document written twice makes the same hash
        else if (/\.(xml|rels|opf|ncx|musicxml)$/i.test(name)) data = enc.encode(stamps(dec.decode(data)));
        parts.push([name, await hex(data)]);
        p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      }
      return 'z' + await hex(enc.encode(parts.sort((x, y) => (x[0] < y[0] ? -1 : 1)).map((x) => x.join(':')).join('\n')));
    } catch { return oldHash(blob); }
  }
  /**
   * An XML text without the moments it was written and the ids made anew each time: dates and times (ISO), the uuid of an
   * EPUB, the day of a MusicXML (encoding-date), the day and id of a FictionBook (document-info), and the dc:date of an
   * EPUB when it is only the day it was written (the day of dcterms:modified: a book without a date of its own).
   */
  const stamps = (s) => s.replace(/<dc:date>(\d{4}-\d\d-\d\d)<\/dc:date>(?=[\s\S]*dcterms:modified">\1T)/, '')
    .replace(/<encoding-date>[^<]*<\/encoding-date>/g, '')
    .replace(/<document-info>[\s\S]*?<\/document-info>/, (d) => d.replace(/<date\b[^>]*>[^<]*<\/date>|<id>[^<]*<\/id>/g, ''))
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)?/g, '').replace(/urn:uuid:[0-9a-f-]{36}/gi, '');
  /** Whether the file of SavDrive is the one this link last knew: what it saved (h), or a save of it not yet said done (next). */
  async function sameFile(link, blob, h) {
    if (!link || !h) return false;
    if ((link.next && link.next === h) || (link.also && link.also === h)) return true;
    // a hash of another kind than the one made now (a JSON or XML file linked before its hash left the moments out): its bytes
    const kind = (x) => (/^[zx]/.test(x) ? x[0] : '');
    if (link.v === 2) return link.h === h || (!!link.h && kind(link.h) !== kind(h) && link.h === await oldHash(blob));
    return !!link.h && link.h === await oldHash(blob); // a link made before version 2: the hash of the ZIP as it is
  }
  /** The hash of the links made before version 2: the bytes, the times of the ZIP entries left out. */
  async function oldHash(blob) {
    try {
      const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer);
      let e = b.length - 22;
      while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
      if (e >= 0) {
        const n = v.getUint16(e + 10, true);
        for (let i = 0, p = v.getUint32(e + 16, true); i < n && p + 46 <= b.length && v.getUint32(p, true) === 0x02014b50; i++) {
          const off = v.getUint32(p + 42, true);
          v.setUint32(p + 12, 0, true); // time and date in the central directory
          if (off + 30 <= b.length && v.getUint32(off, true) === 0x04034b50) v.setUint32(off + 10, 0, true); // and in the local header
          p += 46 + v.getUint16(p + 28, true) + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
        }
      }
      return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
    } catch { return ''; }
  }
  const say = (msg, variant = 'success') => window.Sav?.toast?.(msg, { variant, placement: 'bottom-start' });
  const api = (r) => new URL('savdrive/api/?r=' + r, root()).href;
  /** The account of SavDrive in this browser (its cookie), when it can use the drive: {csrf} */
  const driveMe = (fresh) => ((fresh || !me) ? (me = fetch(api('auth.me'), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).then((d) => (d.user?.activated ? d : null)).catch(() => null)) : me);
  async function post(r, body, csrf, query = '') {
    const raw = body instanceof Blob;
    const res = await fetch(api(r) + query, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', 'X-CSRF-Token': csrf }, body: raw ? body : JSON.stringify(body) });
    const d = await res.json().catch(() => ({ ok: false, error: 'server' }));
    if (!res.ok && d.error !== 'offset') throw Object.assign(new Error(d.error || 'server'), { code: d.error || 'server', data: d });
    return d;
  }
  /** One file into SavDrive, in pieces; replace: the id of the file it becomes the new content of. */
  // onProgress(bytes sent), signal: for the panel of the uploads of the app (keepInDrive)
  // version 'new': what the file had stays as a version whatever the time (the original of a file of another format)
  // base: the revision of the content it replaces (SavDrive answers 409 changed when another one came meanwhile)
  async function send(blob, name, replace, csrf, folder = null, { onProgress, signal, version, base } = {}) {
    const st = await post('upload.start', { name, size: blob.size, mime: blob.type, folder: folder || null, replace: replace || null, conflict: 'rename', ...(version ? { version } : {}), ...(replace && base ? { base } : {}) }, csrf); // a copy never stops on a name already there
    if (st.done) { onProgress?.(blob.size); return st; }
    let off = 0;
    try {
      for (;;) {
        if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted', silent: true });
        const d = await post('upload.chunk', blob.slice(off, off + (st.chunk || 4194304)), csrf, `&id=${st.upload}&offset=${off}`);
        if (d.done) { onProgress?.(blob.size); return d; }
        off = d.received;
        onProgress?.(off);
      }
    } catch (e) { if (signal?.aborted) post('upload.cancel', { id: st.upload }, csrf).catch(() => {}); throw e; }
  }
  /** The documents whose keeping in SavDrive the person declined (a file with the same name was there): not asked again. */
  const DECLINED = 'savoffice-drive-declined';
  const declined = () => { try { return JSON.parse(localStorage.getItem(DECLINED) || '{}') || {}; } catch { return {}; } };
  const setDeclined = (key, on) => { try { const all = declined(); if (on) all[key] = 1; else delete all[key]; localStorage.setItem(DECLINED, JSON.stringify(all)); } catch { /* private mode */ } };
  /**
   * Saves the open document into SavDrive: over the file it is linked to, or as a new file. auto: the saving done on its
   * own for a linked document (every little while, when the tab is left, when the editor closes): silent, and only when
   * something changed.
   */
  async function saveToDrive(auto, doc) {
    const r = await saveOnce(auto, doc);
    return r && typeof r === 'object' ? onClash(auto === true, r) : r;
  }
  async function saveOnce(auto, doc) {
    auto = auto === true;
    // as a guest nothing goes to SavDrive: the window that says an account is needed (SavOffice.guest)
    if (window.SavOffice?.guest?.on?.()) return auto ? false : window.SavOffice.guest.need(it() ? 'Salvare in SavDrive' : 'Saving in SavDrive');
    const cur = doc && docs.get(doc.key) === doc ? doc : exp; // one of the documents shown together (driveDocs), or the open one
    if (!cur) return false;
    if (busy) return 'busy'; // another save is running: the app may try again a moment later
    const key = appId + ':' + cur.key, link = links()[key];
    if (auto && !link) return false;
    // a file of another format: written in its format, or never (its changes stay in the app: the window of the format)
    const fmt = link ? fmtNow(cur) : null;
    if (fmt && !fmt.ok) { if (!auto) formatDialog(cur); return false; }
    const l = it(), d = await driveMe(!auto);
    if (!d) { if (!auto) { say(l ? 'Accedi a SavDrive (in un’altra scheda) per salvare qui i tuoi file.' : 'Sign in to SavDrive (in another tab) to save your files there.', 'neutral'); window.open(new URL('savdrive/', root()).href, '_blank', 'noopener'); } return false; }
    busy = true; if (!auto) paintAll();
    try {
      const { blob, name } = await cur.make(fmt ? fmt.ext : undefined);
      if (fmt && extOf(name) !== fmt.ext) return false; // the editor did not make that format: never over the file
      const h = await fileHash(blob);
      if (auto && h && await sameFile(link, blob, h)) { try { cur.saved?.(); } catch { /* the editor's */ } return true; } // nothing changed since the last time: SavDrive has this version already
      // a file of another format as it was opened: written again only once something changed (a file written by Excel
      // never comes out byte for byte the same from the editor)
      if (fmt && h && cur.base && h === await cur.base) { try { cur.saved?.(); } catch { /* the editor's */ } if (!auto) say(l ? 'Nessuna modifica da salvare.' : 'Nothing to save.', 'neutral'); return true; }
      let r, over = null;
      if (!auto) setDeclined(key, false); // saved by hand: kept from now on
      // a copy saved by hand into My drive, where a file has the same name: asked first (replace it or keep both), as every
      // upload of SavOffice asks (../../assets/savoffice/upask.js); Cancel saves nothing
      if (!link) {
        const there = (await post('upload.check', { folder: null, dirs: [], files: [name] }, d.csrf).catch(() => null))?.files?.[name];
        if (there) {
          const what = await askCopy(name);
          if (!what) return false;
          if (what === 'replace') over = there;
        }
      }
      // a save on its way: the file opened again from SavDrive meanwhile (in another tab) is still this document, not a change
      if (link && h) setLink(key, { ...link, next: h }, false);
      // the first time a file of another format is written: what it had (the original) stays as a version
      const version = fmt && link.orig && link.h === link.orig ? 'new' : undefined;
      // the revision of the content the document holds: the editor's own, or the one of the link (nothing to send for a
      // link made before revisions: then it is saved as before, and the link has one from this save on)
      let base;
      try { base = link ? (cur.rev ? cur.rev() : undefined) || link.rev || undefined : undefined; } catch { base = link?.rev; }
      try { r = await send(blob, name, link?.id || over, d.csrf, null, { version, base }); } catch (e) {
        // somebody saved the file meanwhile: nothing written; what to do is decided once this save is over (onClash)
        if (e.code === 'changed' && link) { const k = links()[key]; if (k) setLink(key, { ...k, next: undefined }, false); return { clash: e.data || {}, cur, key, link, h, fmt, doc }; }
        if (!link || !['not_found', 'in_trash'].includes(e.code)) throw e;
        if (auto) { setLink(key, null); return false; } // the file of the drive is gone: no new one without asking
        r = await send(blob, name, null, d.csrf); // the file of the drive is gone (or in the trash): a new one
      }
      setLink(key, { id: r.item.id, name: r.item.name, href: link?.href || here(), h, v: 2, rev: r.item.rev, ...(fmt ? { orig: link.orig, unread: link.unread, force: link.force } : {}) });
      cur.base = null; // saved: from now on what SavDrive has is the measure
      try { cur.saved?.(r.item); } catch { /* the editor's */ } // the file as SavDrive has it now (its rev)
      if (!auto) say((l ? (r.replaced ? 'Salvato in SavDrive: ' : 'Salvato in SavDrive come ') : (r.replaced ? 'Saved in SavDrive: ' : 'Saved in SavDrive as ')) + r.item.name);
      return true;
    } catch (e) {
      if (!auto || e.code === 'quota') say(e.code === 'quota' ? (l ? 'Non c’è abbastanza spazio in SavDrive.' : 'There is not enough space in SavDrive.') : (l ? 'Non è stato possibile salvare in SavDrive.' : 'It could not be saved in SavDrive.'), 'danger');
      return false;
    } finally { busy = false; paintAll(); }
  }
  /**
   * A save refused because the file of SavDrive got another content meanwhile (x: what saveOnce knew; x.clash: rev, by,
   * at, mine of now). The same document of the account saved from another device is no conflict: saved again over it. Any
   * other: the editor's own handling (exporter conflict), or the window of ./conflict.js. Returns true once saved, false
   * otherwise (decided later: the automatic saves of that content do not ask again; a save by hand does).
   */
  const asking = new Set(), held = {};
  async function onClash(auto, x, depth = 0) {
    const { cur, key, link, fmt } = x, data = x.clash || {}, l = it();
    // the window already open for it, or decided later while neither the file nor the document changed: nothing more
    if (asking.has(key) || (auto && held[key] && held[key] === data.rev + '|' + x.h)) return false;
    // what the file holds now: this document as it was saved elsewhere (or as it is here), or somebody else's work
    try {
      const res = await fetch(api('file.get') + '&inline=1&id=' + encodeURIComponent(link.id), { credentials: 'same-origin', cache: 'no-store' });
      if (res.ok) {
        const h2 = await fileHash(await res.blob()), k = links()[key] || link, rev = res.headers.get('X-SavDrive-Rev') || data.rev;
        if (h2 && h2 === x.h) { setLink(key, { ...k, h: h2, v: 2, rev, next: undefined }, false); try { cur.saved?.({ ...link, id: link.id, rev }); } catch { /* the editor's */ } return true; }
        const acc = h2 ? await accountLink(link.id) : undefined;
        // the content of now was saved by this same document of the account (a document kept by the app on its server,
        // the same on every device: the link of the account says so): no conflict, saved again over it. A document kept
        // only in a browser (a PDF, a presentation on the device) is asked about, even from another window of this one
        if (h2 && depth < 2 && acc && acc.key === cur.key && acc.h === h2) {
          setLink(key, { ...k, rev }, false);
          return saveToDrive(auto, x.doc);
        }
      }
    } catch { /* asked */ }
    if (cur.conflict) { try { cur.conflict(data); } catch { /* the editor's */ } return false; }
    if (asking.has(key)) return false;
    asking.add(key);
    let ans = null;
    try {
      const { askConflict } = await import(new URL('assets/savoffice/conflict.js', root()).href);
      ans = await askConflict({ name: link.name || '', by: data.by, at: data.at, mine: !!data.mine, version: { on: true } });
    } catch { /* not shown: nothing is written */ } finally { asking.delete(key); }
    if (!ans) { held[key] = data.rev + '|' + x.h; paintAll(); return false; }
    delete held[key];
    if (ans.choice === 'discard') {
      // the file opened again as it is now in SavDrive: the document of before goes to the trash of the app (fromDrive)
      try { await cur.discard?.(); } catch { /* the editor's */ }
      location.assign(new URL(appId + '/?savdrive=' + encodeURIComponent(link.id), root()).href);
      return false;
    }
    const d = await driveMe(true);
    if (!d || busy) return false;
    busy = true; paintAll();
    let again = null;
    try {
      const { blob, name } = await cur.make(fmt ? fmt.ext : undefined); // the document as it is now
      const h = await fileHash(blob);
      if (ans.choice === 'replace') {
        let r;
        try { r = await send(blob, name, link.id, d.csrf, null, { version: ans.version ? 'new' : 'none', base: data.rev }); } catch (e) { if (e.code !== 'changed') throw e; again = e.data || {}; }
        if (r) {
          setLink(key, { ...(links()[key] || link), id: r.item.id, name: r.item.name, h, v: 2, rev: r.item.rev, next: undefined });
          cur.base = null;
          try { cur.saved?.(r.item); } catch { /* the editor's */ }
          say((l ? 'Salvato in SavDrive: ' : 'Saved in SavDrive: ') + r.item.name);
          return true;
        }
      } else {
        // keep both: a copy next to it (in My drive where that folder cannot be reached), which the document saves into from now on
        let folder = null, r;
        try { const i = await fetch(api('node.info') + '&id=' + encodeURIComponent(link.id), { credentials: 'same-origin', cache: 'no-store' }).then((y) => y.json()); folder = i?.info?.path?.at?.(-1)?.id || null; } catch { /* My drive then */ }
        try { r = await send(blob, name, null, d.csrf, folder); } catch (e) { if (!folder || e.code === 'quota') throw e; r = await send(blob, name, null, d.csrf, null); }
        syncLink(key, null, link); // the file of before is no longer this document
        setLink(key, { id: r.item.id, name: r.item.name, href: link.href || here(), h, v: 2, rev: r.item.rev });
        cur.base = null;
        try { cur.saved?.(r.item); } catch { /* the editor's */ }
        say(l ? `Salvato come copia: «${r.item.name}». Da ora questo documento si salva lì.` : `Saved as a copy: “${r.item.name}”. This document now saves into it.`);
        return true;
      }
    } catch (e) {
      say(e.code === 'quota' ? (l ? 'Non c’è abbastanza spazio in SavDrive.' : 'There is not enough space in SavDrive.') : (l ? 'Non è stato possibile salvare in SavDrive.' : 'It could not be saved in SavDrive.'), 'danger');
      return false;
    } finally { busy = false; paintAll(); }
    // changed once more while the person was choosing: asked again, with who saved now
    return again && depth < 3 ? onClash(auto, { ...x, clash: again }, depth + 1) : false;
  }
  const here = () => location.pathname + location.search + location.hash;
  /** The words of the question before a copy goes over a file with the same name (the keys of upask.js). */
  const COPY_W = {
    clash_title_one: ['A file with this name is already in SavDrive', 'In SavDrive c’è già un file con questo nome'],
    clash_text_one: ['The copy goes into My drive, where a file with the same name is already there.', 'La copia va in Il mio drive, dove c’è già un file con lo stesso nome.'],
    clash_file_q: ['This file', 'Questo file'],
    conflict_keep: ['Keep both', 'Mantieni entrambi'], clash_keep_t: ['The copy gets a number, for example “{name}”', 'La copia riceve un numero, per esempio «{name}»'],
    conflict_replace: ['Replace', 'Sostituisci'], clash_replace_t: ['The copy takes the place of the file there; its name, its star and its links stay', 'La copia prende il posto del file presente; nome, stella e link restano'],
    cancel: ['Cancel', 'Annulla'], clash_go: ['Save', 'Salva'],
  };
  /** Asks what to do with a copy whose name is already in My drive: 'replace' | 'keep', or null (Cancel). */
  async function askCopy(name) {
    const { askClash } = await import(new URL('assets/savoffice/upask.js', root()).href);
    const dot = name.lastIndexOf('.'), num = dot > 0 ? name.slice(0, dot) + ' (2)' + name.slice(dot) : name + ' (2)';
    const t = (k) => (COPY_W[k] ? COPY_W[k][it() ? 1 : 0] : k).replace('{name}', num);
    // the small helpers upask.js expects from an app (an element "tag.class" with its attributes and children; a dialog)
    const h = (sel, ...kids) => {
      const [tag, ...cls] = sel.split('.');
      const props = kids[0] && typeof kids[0] === 'object' && !(kids[0] instanceof Node) && !Array.isArray(kids[0]) ? kids.shift() : {};
      const e = document.createElement(tag);
      if (cls.length) e.className = cls.join(' ');
      for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; e.setAttribute(k, v === true ? '' : v); if (k === 'value') e.value = v; }
      e.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
      return e;
    };
    const put = (box, ...kids) => box.replaceChildren(...kids.flat(Infinity).filter((x) => x != null && x !== false));
    const dialog = ({ title, body, actions, width, cls, onclose }) => {
      const d = h('sav-dialog' + (cls ? '.' + cls : ''), { label: title, style: `--width:min(${width}, calc(100vw - 2rem))`, 'sheet-on-mobile': true }, body);
      for (const a of actions) {
        const b = h('sav-button', { slot: 'footer', variant: a.primary ? 'primary' : 'neutral', appearance: a.primary ? 'solid' : 'outline' }, a.label);
        b.addEventListener('click', () => { a.run?.(); d.hide(); });
        d.append(b);
      }
      d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); onclose?.(); });
      document.body.append(d);
      customElements.whenDefined('sav-dialog').then(() => d.show());
    };
    return (await askClash({ h, put, dialog, t }, [], () => [name], { single: true, only: ['keep', 'replace'] }))?.files || null;
  }
  /**
   * A document opened from the device kept in SavDrive at once, in a folder of the app (made the first time, then the same
   * one), and linked to it: from then on it saves there on its own. Silent when SavDrive is not reachable or this account
   * cannot use it (nothing is asked); nothing when the document is already linked. Returns the file of SavDrive, or null.
   * ask(name): a file with the same name is already in that folder: the app asks what to do ('replace' | 'keep' | 'skip';
   * skip: not kept, and not asked again for this document). progress: { start({name, size, cancel}), sent(n), end(ok,
   * error, item) } for the panel of the uploads of the app (../../assets/savoffice/uppanel.js); its cancel stops the upload.
   */
  async function keepInDrive({ folder, ask, progress } = {}) {
    const cur = exp;
    if (!cur || busy) return null;
    const key = appId + ':' + cur.key;
    if (links()[key] || declined()[key]) return null;
    const d = await driveMe(false);
    if (!d || exp !== cur) return null;
    busy = true;
    let shown = false;
    try {
      let fid = null;
      if (folder) { const f = await post('folder.create', { name: folder, parent: null, reuse: true }, d.csrf); fid = f.item?.id || null; }
      const { blob, name } = await cur.make();
      let replace = null;
      if (ask) {
        const c = await post('upload.check', { folder: fid, dirs: [], files: [name] }, d.csrf).catch(() => null);
        const there = c && !c.addOnly && c.files?.[name];
        if (there) {
          const what = await ask(name);
          if (!what) return null; // closed: asked again the next time
          if (what === 'skip') { setDeclined(key, true); return null; }
          if (what === 'replace') replace = there;
        }
      }
      const stop = new AbortController();
      if (progress) { progress.start({ name, size: blob.size, cancel: () => stop.abort() }); shown = true; }
      const h = await fileHash(blob), r = await send(blob, name, replace, d.csrf, fid, { onProgress: progress ? (n) => progress.sent(n) : null, signal: stop.signal });
      if (shown) progress.end(true, null, r.item);
      setLink(key, { id: r.item.id, name: r.item.name, href: here(), h, v: 2, rev: r.item.rev });
      try { cur.saved?.(); } catch { /* the editor's */ }
      const l = it();
      say((l ? 'Salvato in SavDrive' : 'Saved in SavDrive') + (folder ? (l ? ', nella cartella ' : ', in the folder ') + folder : '') + (l ? ': le modifiche ci tornano da sole.' : ': your changes go back there on their own.'), 'neutral');
      return r.item;
    } catch (e) {
      if (shown) progress.end(false, e);
      if (e.code === 'quota') say(it() ? 'Non c’è abbastanza spazio in SavDrive.' : 'There is not enough space in SavDrive.', 'warning');
      return null;
    } finally { busy = false; paintAll(); }
  }
  // a document linked to a file of SavDrive goes back there on its own: every 30 seconds while it is open, when the tab
  // or the window is left and when the editor closes (only what changed is sent)
  /** The documents shown together that changed (driveChanged), each into its file, one after the other. */
  async function saveDocs() {
    for (const d of [...docs.values()]) {
      if (!d.dirty || !still(d)) continue;
      d.dirty = false;
      if (await saveToDrive(true, d) === 'busy') { d.dirty = true; setTimeout(saveDocs, 3000); return; }
    }
  }
  setInterval(() => { if (exp && document.visibilityState === 'visible') saveToDrive(true); saveDocs(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (exp) saveToDrive(true); saveDocs(); } });
  addEventListener('blur', () => { if (exp) saveToDrive(true); saveDocs(); }); // another tab or window (SavDrive, to look at the file)
  addEventListener('pagehide', () => { if (exp) saveToDrive(true); saveDocs(); });

  /** The cloud button next to the grid: only in an editor whose document comes from a file of SavDrive (it is linked to it). */
  async function paintDrive(el) {
    let b = el.querySelector(':scope > .so-save');
    const link = exp && links()[linkKey()];
    const show = !!exp && !!link && exp.button !== false;
    if (exp && driveOk === null) driveMe().then((d) => { driveOk = !!d; });
    if (!show) { b?.remove(); return; }
    if (!b) {
      window.Sav?.registerIcon?.('so-cloud-up', CLOUD);
      b = document.createElement('sav-button');
      b.className = 'so-save';
      Object.entries({ icon: 'so-cloud-up', appearance: 'ghost', variant: 'neutral', square: '', size: el.getAttribute('size') || 'sm' }).forEach(([k, v]) => b.setAttribute(k, v));
      b.addEventListener('click', () => saveToDrive());
      el.prepend(b);
    }
    const l = it(), fmt = fmtNow();
    const text = fmt && !fmt.ok ? (l ? 'Collegato a SavDrive, ma le modifiche non tornano nel file · ' : 'Linked to SavDrive, but the changes do not go back into the file · ') + link.name
      : link ? (l ? 'Collegato a SavDrive (si salva da solo) · ' : 'Linked to SavDrive (saves on its own) · ') + link.name : (l ? 'Salva una copia in SavDrive' : 'Save a copy in SavDrive');
    b.setAttribute('label', text); b.setAttribute('title', text);
    b.loading = busy;
  }
  /**
   * A file of another format (a .docx in SavDocuments): its button, «.DOCX», right after the name of the file in the
   * editor (the element the editor marks with data-so-name), or next to the cloud where the editor has no name on
   * screen. It says that the file is not one of SavOffice but of that standard format, which it keeps; pressed, it says
   * what that format keeps (formatDialog) and offers «Convert to <app>».
   */
  let fmtWatch = null;
  function paintFormat() {
    const fmt = exp?.badge ? fmtNow() : null; // (an editor without the cloud, as SavPdfs, still shows the format it writes)
    let f = document.querySelector('.so-fmt');
    // an editor that lays its bar out again takes the button away with it: it comes back (once the page is still again)
    if (fmt && !fmtWatch) { let q = 0; fmtWatch = new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; const g = document.querySelector('.so-fmt'), at = g?.previousElementSibling; if (!g || !at?.matches('[data-so-name], savoffice-apps > .so-save') || !at.getClientRects().length) paintFormat(); }); }); fmtWatch.observe(document.body, { childList: true, subtree: true }); }
    if (!fmt) { fmtWatch?.disconnect(); fmtWatch = null; f?.remove(); return; }
    const name = [...document.querySelectorAll('[data-so-name]')].find((n) => n.getClientRects().length);
    const cloud = [...document.querySelectorAll('savoffice-apps > .so-save')].find((n) => n.getClientRects().length) || document.querySelector('savoffice-apps > .so-save');
    const at = name || cloud;
    if (!at) { f?.remove(); return; }
    const l = it();
    if (!f) {
      f = document.createElement('sav-button');
      f.className = 'so-fmt';
      f.setAttribute('appearance', 'outline');
      f.addEventListener('click', () => formatDialog());
    }
    f.setAttribute('size', at.closest('savoffice-apps')?.getAttribute('size') || 'sm');
    f.classList.toggle('so-fmt-name', !!name);
    if (at.nextElementSibling !== f) at.after(f);
    f.setAttribute('variant', fmt.ok ? 'neutral' : 'warning');
    f.textContent = '.' + fmt.ext.toUpperCase();
    const ft = (l ? `Non è un file di ${appName()}: è un file ${fmt.f?.name || ''} (.${fmt.ext})` : `Not a file of ${appName()}: its format is ${fmt.f?.name ? fmt.f.name + ' ' : ''}(.${fmt.ext})`).replace(/  +/g, ' ')
      + (fmt.ok ? (l ? ', e si salva in quel formato' : ', and it is saved in it') : l ? ' · le modifiche ora non tornano nel file' : ' · your changes do not go back into the file now');
    f.setAttribute('label', ft); f.setAttribute('title', ft);
    if (!document.getElementById('so-fmt-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'so-fmt-css', textContent: '.so-fmt.so-fmt-name{flex:none;margin-inline:.1rem .15rem;align-self:center;font-variant-numeric:tabular-nums;letter-spacing:.02em}' }));
  }
  /** A window of SavOffice (sav-dialog): title, the body (nodes), the buttons [{label, primary, variant, run}] (run: false keeps it open). */
  function soDialog(title, body, buttons, width = '30rem') {
    const d = document.createElement('sav-dialog');
    d.setAttribute('label', title);
    d.setAttribute('sheet-on-mobile', '');
    d.style.setProperty('--width', `min(${width}, calc(100vw - 2rem))`);
    d.append(...body.filter(Boolean));
    for (const x of buttons) {
      const btn = document.createElement('sav-button');
      btn.slot = 'footer';
      btn.setAttribute('variant', x.variant || (x.primary ? 'primary' : 'neutral'));
      btn.setAttribute('appearance', x.primary ? 'solid' : 'outline');
      btn.textContent = x.label;
      btn.addEventListener('click', async () => { if ((await x.run?.()) !== false) d.hide(); });
      d.append(btn);
    }
    d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
    return d;
  }
  const para = (text, muted) => { const p = document.createElement('p'); p.textContent = text; p.style.margin = '0 0 .8rem'; p.style.lineHeight = '1.45'; if (muted) p.style.color = 'var(--sav-color-text-muted, #666)'; return p; };
  /** What a file of another format keeps, and «Convert to <app>»: the window of the button of the format. cur: as fmtNow. */
  function formatDialog(cur = exp) {
    const fmt = fmtNow(cur);
    if (!fmt) return;
    const l = it(), I = l ? 1 : 0, app = appName(), own = fmt.link.name.replace(/\.[^.]+$/, '') + '.' + OWN_EXT[appId];
    const fname = fmt.f?.name ? `${fmt.f.name} (.${fmt.ext})` : '.' + fmt.ext;
    const body = [];
    // first what the file is: not a file of the app, but of a format every program uses, which stays as it is
    body.push(para((l ? `Stai modificando un file ${fname}, non un file di ${app} (.${OWN_EXT[appId]}).` : `This is a file in the ${fname} format, not a file of ${app} (.${OWN_EXT[appId]}).`)
      + (!fmt.ok ? '' : l ? ` ${app} lo salva in quel formato: resta un file .${fmt.ext}, che si apre con gli altri programmi come prima, e non nasce nessun file .${OWN_EXT[appId]}.`
        : ` ${app} saves it in that format: it stays a .${fmt.ext} file that other programs open as before, and no .${OWN_EXT[appId]} file is made.`)));
    if (fmt.ok) {
      body.push(para(l ? `Le modifiche tornano da sole in «${fmt.link.name}», in formato ${fname}.` : `Your changes go back into “${fmt.link.name}” on their own, as ${fname}.`));
      const lost = Object.values(fmt.f.lost || {});
      if (lost.length) {
        body.push(para(l ? 'In questo formato non si salvano:' : 'This format does not keep:'));
        const ul = document.createElement('ul');
        ul.style.margin = '-.4rem 0 .8rem'; ul.style.paddingLeft = '1.2rem';
        for (const x of lost) { const li = document.createElement('li'); li.textContent = x[I]; ul.append(li); }
        body.push(ul);
      }
      body.push(para(l ? 'Il contenuto che il file aveva prima resta tra le sue versioni in SavDrive.' : 'What the file had before stays among its versions in SavDrive.', true));
    } else if (fmt.f) {
      body.push(para(l ? `«${fmt.link.name}» contiene parti che ${app} non legge (${fmt.f.why?.[I] || 'altri contenuti'}): salvandolo in .${fmt.ext} andrebbero perse. Per questo le modifiche restano in ${app} e il file in SavDrive non cambia.`
        : `“${fmt.link.name}” has parts ${app} does not read (${fmt.f.why?.[I] || 'other content'}): saving it as .${fmt.ext} would lose them. So your changes stay in ${app} and the file in SavDrive does not change.`));
    } else {
      body.push(para(l ? `${app} non sa scrivere i file .${fmt.ext}: le modifiche restano in ${app} e «${fmt.link.name}» in SavDrive non cambia.` : `${app} cannot write .${fmt.ext} files: your changes stay in ${app} and “${fmt.link.name}” in SavDrive does not change.`));
    }
    body.push(para(l ? `Convertendolo in ${app} hai tutte le sue funzioni: nella stessa cartella nasce «${own}», dove il documento si salva da quel momento; «${fmt.link.name}» resta com’è.`
      : `Converted to ${app} it has all its features: “${own}” is made in the same folder, and the document saves there from then on; “${fmt.link.name}” stays as it is.`, true));
    const buttons = [{ label: l ? 'Chiudi' : 'Close' }];
    // from now on its changes go back into it (written at the next save, only if something changed since it was opened)
    if (fmt.f && !fmt.ok) buttons.push({ label: l ? `Salva comunque in .${fmt.ext}` : `Save as .${fmt.ext} anyway`, variant: 'warning', run: () => { setLink(appId + ':' + cur.key, { ...fmt.link, force: 1 }, false); paintAll(); say(l ? `Da ora le modifiche tornano in «${fmt.link.name}».` : `From now on your changes go back into “${fmt.link.name}”.`, 'neutral'); } });
    buttons.push({ label: l ? `Converti in ${app}` : `Convert to ${app}`, primary: true, run: () => convertInDrive(cur) });
    soDialog(`${fmt.link.name}`, body, buttons);
  }
  /**
   * «Convert to <app>»: the open document becomes a file of the app (made from it, in the folder of the file it came from,
   * or in My drive) and is linked to that one; the file of the other format stays as it is, and is no longer this document.
   */
  async function convertInDrive(cur = exp) {
    const key = cur ? appId + ':' + cur.key : '', link = links()[key], l = it();
    if (!cur || !link || busy) return false;
    const d = await driveMe(true);
    if (!d) { say(l ? 'Accedi a SavDrive (in un’altra scheda) per convertirlo.' : 'Sign in to SavDrive (in another tab) to convert it.', 'neutral'); return false; }
    busy = true; paintAll();
    try {
      let folder = null;
      try { const i = await fetch(api('node.info') + '&id=' + encodeURIComponent(link.id), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()); folder = i?.info?.path?.at?.(-1)?.id || null; } catch { /* My drive then */ }
      const { blob, name } = await cur.make();
      let r;
      try { r = await send(blob, name, null, d.csrf, folder); } catch (e) { if (!folder || e.code === 'quota') throw e; r = await send(blob, name, null, d.csrf, null); } // a folder of somebody else, no longer reachable: My drive
      syncLink(key, null, link); // the file of the other format is no longer this document (opened again, it comes in anew)
      setLink(key, { id: r.item.id, name: r.item.name, href: link.href || here(), h: await fileHash(blob), v: 2, rev: r.item.rev });
      cur.base = null;
      try { cur.saved?.(); } catch { /* the editor's */ }
      document.dispatchEvent(new CustomEvent('savoffice-format', { detail: null }));
      say(l ? `Convertito: ora si salva in «${r.item.name}»; «${link.name}» resta com’è.` : `Converted: it now saves into “${r.item.name}”; “${link.name}” stays as it is.`);
      return true;
    } catch (e) {
      say(e.code === 'quota' ? (l ? 'Non c’è abbastanza spazio in SavDrive.' : 'There is not enough space in SavDrive.') : (l ? 'Non è stato possibile convertirlo.' : 'It could not be converted.'), 'danger');
      return false;
    } finally { busy = false; paintAll(); }
  }
  const paintAll = () => { document.querySelectorAll('savoffice-apps').forEach((el) => paintDrive(el)); paintFormat(); paintDocFormats(); };
  /**
   * The button of the format of one of the documents an app shows together (driveDocs: a calendar of SavCalendar made from
   * an .ics of SavDrive), in the place the app gives for it (SavOffice.formatButton(key)): «.ICS», and its window.
   */
  function docFormat(el) {
    const cur = docs.get(el.dataset.soDoc), fmt = cur ? fmtNow(cur) : null;
    if (!fmt) return void el.replaceChildren();
    let b = el.firstElementChild;
    if (!b) {
      b = document.createElement('sav-button');
      b.className = 'so-fmt so-fmt-doc';
      Object.entries({ appearance: 'outline', size: 'sm' }).forEach(([k, v]) => b.setAttribute(k, v));
      b.addEventListener('click', (e) => { e.stopPropagation(); formatDialog(docs.get(el.dataset.soDoc)); });
      el.replaceChildren(b);
    }
    const l = it(), ft = l ? `Non è un file di ${appName()}: è un file .${fmt.ext}` + (fmt.ok ? ', e si salva in quel formato' : ' · le modifiche ora non tornano nel file') : `Not a file of ${appName()}: a .${fmt.ext} file` + (fmt.ok ? ', and it is saved in it' : ' · your changes do not go back into the file now');
    b.setAttribute('variant', fmt.ok ? 'neutral' : 'warning');
    b.textContent = '.' + fmt.ext.toUpperCase();
    b.setAttribute('label', ft); b.setAttribute('title', ft);
  }
  const paintDocFormats = () => document.querySelectorAll('[data-so-doc]').forEach(docFormat);
  /**
   * The file of SavDrive handed over just now (pending) became the document `now` ("<app>:<key>"), at href: linked to it.
   * The document it had become before (the file changed in SavDrive since) is no longer its document: with trash, it goes
   * to the trash of the app (it can come back from there), so the list keeps one document for one file. only: the app
   * takes the file in and never saves back into it (SavOffice.driveOpened).
   */
  function takePending(now, href, trash, only, cur = exp) {
    const was = pending.was, l = it(), file = pending.file, ext = extOf(pending.name), foreign = !only && ext && ext !== OWN_EXT[appId];
    // a file of another format: its hash of now is the original (written over the first time, it stays as a version)
    setLink(now, { id: pending.id, name: pending.name, href, h: pending.h, v: 2, rev: pending.rev, only: only ? 1 : undefined, ...(foreign ? { orig: pending.h } : {}) });
    pending = null;
    if (foreign) return foreignOpened(now, file, was, trash, cur);
    const changed = l ? 'Il file era cambiato in SavDrive: aperta la sua versione aggiornata.' : 'The file had changed in SavDrive: its updated version is open.';
    if (was && was !== now) {
      setLink(was, null);
      const i = was.indexOf(':');
      if (!trash) return say(changed, 'neutral');
      appTrash(was.slice(0, i), was.slice(i + 1), true).then((ok) => say(ok ? changed + (l ? ' Il documento di prima è nel cestino.' : ' The document of before is in the trash.') : changed, 'neutral'));
    } else if (was) say(changed, 'neutral');
    else if (!only) say(l ? 'Aperto da SavDrive: le modifiche tornano da sole nel file del drive.' : 'Opened from SavDrive: your changes go back into the drive file on their own.', 'neutral');
  }
  /**
   * A file of another format just became the document `now`: whether it has parts the editor does not read (then it is
   * never written over unless the person says so), the document of before to the trash, and what happens to the changes.
   */
  async function foreignOpened(now, file, was, trash, cur = exp) {
    const l = it(), app = appName(), f = cur?.formats?.[extOf(links()[now]?.name)] || null;
    if (f?.unread) { const bad = await unreadIn(f, file), k = links()[now]; if (k) setLink(now, { ...k, unread: bad ? 1 : 0 }, false); }
    paintAll();
    startBase(cur, true);
    if (was && was !== now) { setLink(was, null); if (trash) await appTrash(was.slice(0, was.indexOf(':')), was.slice(was.indexOf(':') + 1), true); }
    const fmt = fmtNow(cur);
    if (!fmt) return;
    // a document with no button of its format (driveDocs): said here in words
    if (cur && cur.button === false && !cur.badge) {
      const lost = fmt.ok ? Object.values(fmt.f.lost || {}).map((x) => x[l ? 1 : 0].toLowerCase()) : [];
      return say(fmt.ok ? (l ? `Aperto da SavDrive: le modifiche tornano da sole nel file, in formato .${fmt.ext}.` : `Opened from SavDrive: your changes go back into the file on their own, as .${fmt.ext}.`) + (lost.length ? (l ? ` Non si salvano nel file: ${lost.join(', ')}.` : ` Not kept in the file: ${lost.join(', ')}.`) : '')
        : (l ? `Questo file .${fmt.ext} ha parti che ${app} non legge: non viene sovrascritto, le modifiche restano in ${app}.` : `This .${fmt.ext} file has parts ${app} does not read: it is not written over, your changes stay in ${app}.`), 'neutral');
    }
    const lost = fmt.ok && Object.keys(fmt.f.lost || {}).length;
    say(fmt.ok ? (l ? `Aperto da SavDrive: le modifiche tornano da sole nel file, in formato .${fmt.ext}.` : `Opened from SavDrive: your changes go back into the file on their own, as .${fmt.ext}.`) + (lost ? (l ? ` Alcune funzioni di ${app} non si salvano in questo formato: il pulsante .${fmt.ext.toUpperCase()} dice quali.` : ` Some features of ${app} are not kept in this format: the .${fmt.ext.toUpperCase()} button says which.`) : '')
      : (l ? `Le modifiche a questo file .${fmt.ext} restano in ${app}: il pulsante .${fmt.ext.toUpperCase()} dice perché, e lo converte.` : `The changes to this .${fmt.ext} file stay in ${app}: the .${fmt.ext.toUpperCase()} button says why, and converts it.`), 'neutral');
  }
  /**
   * A document linked to a file of another format in another browser or on another device: whether that file has parts
   * the editor does not read is looked at here once (until then nothing is written over it).
   */
  async function checkUnread(cur = exp) {
    const key = cur ? appId + ':' + cur.key : '', fmt = fmtNow(cur);
    if (!fmt?.f?.unread || fmt.link.unread !== undefined || fmt.link.force) return;
    try {
      const r = await fetch(api('file.get') + '&id=' + encodeURIComponent(fmt.link.id), { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok || !still(cur)) return;
      const bad = await unreadIn(fmt.f, await r.blob()), k = links()[key];
      if (k && k.id === fmt.link.id) setLink(key, { ...k, unread: bad ? 1 : 0 }, false);
      paintAll();
      startBase(cur);
    } catch { /* looked at the next time */ }
  }
  /**
   * The hash of the open document of another format as SavDrive has it (exp.base): a save that makes the same has nothing
   * new. fresh: the file was just read from SavDrive, so the document is the file: its hash is kept in the link (base). Opened
   * again later, the document of the app may have changes that never reached the file (the page closed before they were
   * sent): then the measure is what SavDrive has, the base kept or the last file written (h), never the document as it is now.
   */
  function startBase(cur = exp, fresh = false) {
    const fmt = fmtNow(cur);
    if (!cur || !fmt?.f || cur.base) return; // also a file not written yet (parts not read): «Save anyway» compares with it as opened
    const key = appId + ':' + cur.key, link = links()[key];
    const known = fresh ? null : link?.base || (link?.v === 2 && link.h && link.orig && link.h !== link.orig ? link.h : null);
    if (known) { cur.base = Promise.resolve(known); return; }
    // a moment later: what the editor works out when it opens (the results of the formulas…) is part of the file as opened
    cur.base = new Promise((res) => setTimeout(res, 800)).then(() => (still(cur) ? cur.make(fmt.ext) : null)).then((x) => (x ? fileHash(x.blob) : null)).catch(() => null);
    if (fresh) cur.base.then((h) => { const k = links()[key]; if (h && k && k.id === link?.id && k.h === link.h) setLink(key, { ...k, base: h }, false); });
  }
  /**
   * How to ask an app for one of its documents (k: its key), to know whether it is still there and out of its trash: a
   * document deleted or thrown away there is no longer the one of its file. The apps not listed are taken at their word.
   */
  const ALIVE = {
    savdocuments: (k) => `doc.get&doc=${k}&quiet=1`, savspreadsheets: (k) => `doc.get&doc=${k}&quiet=1`, savbooks: (k) => `doc.get&doc=${k}&quiet=1`,
    savpresentations: (k) => (/^l[a-z0-9]{12}$/.test(k) ? null : `deck.get&d=${k}`),
    savwhiteboard: (k) => `wb.get&id=${k}&quiet=1`, savnotes: (k) => `nb.get&id=${k}&quiet=1`, savdiagrams: (k) => `dg.get&id=${k}&quiet=1`, savscores: (k) => `sc.get&id=${k}&quiet=1`,
    savforms: (k) => `forms.get&id=${k}`, savschedules: (k) => `sch.get&id=${k}`, savsplits: (k) => `splits.group&id=${k}`,
    savcalendar: (k) => ['cal.init', (d) => (d.calendars || []).some((c) => c.id === k)], // [what to ask, whether the answer has it]
    savtasks: (k) => ['tasks.all', (d) => (d.lists || []).some((l) => String(l.id) === k)],
  };
  /** false: that document ("<app>:<key>") is gone or in the trash of its app; true, or null when it cannot be told. */
  async function alive(key) {
    const i = key.indexOf(':'), app = key.slice(0, i), k = key.slice(i + 1), a = /^[A-Za-z0-9_-]{1,80}$/.test(k) ? ALIVE[app]?.(k) : null;
    if (!a) return null;
    const [q, has] = Array.isArray(a) ? a : [a, null];
    try {
      const r = await fetch(new URL(app + '/api/?r=' + q, root()).href, { credentials: 'same-origin', cache: 'no-store' });
      if (r.status === 404) return false;
      if (!r.ok) return null; // not signed in there, no connection: as before
      const d = await r.json();
      if (has) return d?.ok ? has(d) : null;
      const o = Object.entries(d || {}).find(([n, v]) => n !== 'me' && v && typeof v === 'object' && !Array.isArray(v))?.[1];
      return !(o && (o.deleted || o.trashed || o.trash === true || o.status === 'trashed'));
    } catch { return null; }
  }
  /** How each app moves one of its documents (k: its key, as in the links) to its trash (gone) or back. */
  const TRASH = {
    savdocuments: (k, gone) => ['doc.' + (gone ? 'trash' : 'restore'), { doc: k }],
    savspreadsheets: (k, gone) => ['doc.' + (gone ? 'trash' : 'restore'), { doc: k }],
    savbooks: (k, gone) => ['doc.' + (gone ? 'trash' : 'restore'), { doc: k }],
    savpresentations: (k, gone) => (/^l[a-z0-9]{12}$/.test(k) ? null : ['deck.' + (gone ? 'trash' : 'restore'), { d: k }]), // "l…": only in that browser
    savwhiteboard: (k, gone) => ['wb.' + (gone ? 'trash' : 'restore'), { ids: [k] }],
    savnotes: (k, gone) => ['nb.' + (gone ? 'trash' : 'restore'), { ids: [k] }],
    savdiagrams: (k, gone) => ['dg.' + (gone ? 'trash' : 'restore'), { ids: [k] }],
    savscores: (k, gone) => ['sc.' + (gone ? 'trash' : 'restore'), { ids: [k] }],
    savschedules: (k, gone) => ['sch.' + (gone ? 'trash' : 'restore'), { id: k }],
    savpdfs: (k, gone, drives) => ['pdf.trash', drives ? { drives, on: !!gone } : { key: k, on: !!gone }], // a PDF: out of «I miei PDF» into the trash of SavPdfs (back with it)
  };
  /** A document of an app to its trash or back, through the API of that app (csrf: the tokens already asked, by app). True when done. */
  async function appTrash(app, k, gone, csrf = {}, drives = null) {
    const call = TRASH[app]?.(k, gone, drives);
    if (!call) return false;
    try {
      const url = (r) => new URL(app + '/api/?r=' + r, root()).href;
      csrf[app] ??= await fetch(url('auth.me'), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).then((d) => d.csrf || '').catch(() => '');
      if (!csrf[app]) return false; // not signed in to that app here
      const r = await fetch(url(call[0]), { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf[app] }, body: JSON.stringify(call[1]) });
      return r.ok;
    } catch { return false; } // the document stays: never in the way of SavDrive
  }
  const COPY_ASK = (() => { try { return window.parent !== window && window.parent.location.origin === location.origin ? (/^[a-z0-9]{8,40}$/.exec(new URLSearchParams(location.search).get('so-copy') || '') || [])[0] || '' : ''; } catch { return ''; } })();
  let copyGiven = false;
  window.SavOffice = Object.assign(window.SavOffice || {}, {
    paintDrive,
    exporter(x) {
      // the editor that closes saves its last changes into its file of SavDrive (it can still make its file now)
      if (exp && (!x || String(x.key) !== exp.key)) saveToDrive(true);
      // formats: the other formats it writes, {ext: {name, lost, unread, why}} (fmtNow); make(ext) makes the file in one of them
      // rev(): the revision of the file the document holds, when the editor knows it better than the link (it read the file
      // itself); conflict(data): the editor handles a refused save itself; discard(): called before the file is opened
      // again as it is now (the person discarded their changes): the editor stops asking to save them
      exp = x && x.key != null && typeof x.make === 'function' ? { key: String(x.key), make: x.make, saved: typeof x.saved === 'function' ? x.saved : null, button: x.button !== false, badge: x.button !== false || !!x.formats, formats: x.formats || null, base: null,
        rev: typeof x.rev === 'function' ? x.rev : null, conflict: typeof x.conflict === 'function' ? x.conflict : null, discard: typeof x.discard === 'function' ? x.discard : null } : null;
      // back: an app that used to take its files in only (driveOpened) and now writes them back: its documents of before
      // that were only taken in from a file go back into it from now on
      if (exp && x.back) { const k = linkKey(), l = links()[k], ext = extOf(l?.name); if (l?.only) setLink(k, { ...l, only: undefined, ...(ext && ext !== OWN_EXT[appId] ? { orig: l.h } : {}) }); }
      // opened by another page of the suite only to make its file (SavChats «Copy» of a document: ?so-copy=… in a frame
      // of that page, same site): the file in its own format goes back to that page, once
      if (exp && COPY_ASK && !copyGiven) {
        copyGiven = true;
        const cur = exp;
        setTimeout(async () => {
          try { const r = await cur.make(); window.parent.postMessage({ soCopy: COPY_ASK, blob: r?.blob || null, name: r?.name || 'file' }, location.origin); }
          catch (e) { window.parent.postMessage({ soCopy: COPY_ASK, error: String(e?.message || e || 'failed') }, location.origin); }
        }, 800);
      }
      // the first document opened after a file of SavDrive was handed over is that file
      // (file: an editor that says which file its document came from takes only that one)
      if (exp && pending && Date.now() - pending.at < 120000 && (!('file' in x) || x.file === pending.file)) takePending(linkKey(), here(), true);
      else if (exp) { const k = linkKey(), l = links()[k]; if (l && l.href !== here()) setLink(k, { ...l, href: here() }); startBase(); checkUnread(); } // where it is opened now
      paintAll();
    },
    saveToDrive,
    keepInDrive,
    /**
     * An app that takes a file of SavDrive in and never saves back into it (SavClasses, SavNewsletters)
     * says which of its documents the file just handed over became (key) and where it opens (hash, as #/e/12): opened again
     * from SavDrive, the same file opens that document instead of making another; a file changed in SavDrive meanwhile is
     * taken in again (the document of before stays, with what was done in it).
     */
    // file: the one handed over (the app may first ask the person what to do with it, for as long as it takes)
    // back: the document is the file (one of the documents shown together, driveDocs): its changes go back into it
    driveOpened(key, hash, file, back) {
      if (key == null || !pending || (file ? file !== pending.file : Date.now() - pending.at > 120000)) return;
      // back 'was': only when the file goes again into the document it went back into before
      if (back === 'was') { const w = pending.was && links()[pending.was]; back = pending.was === appId + ':' + key && !!w && !w.only; }
      const d = back ? docs.get(String(key)) : null;
      takePending(appId + ':' + key, location.pathname + location.search + (hash || location.hash), false, !d, d || undefined);
    },
    /**
     * The documents an app shows together (SavCalendar: its calendars), [{key, make(ext), formats}]: those linked to a file
     * of SavDrive go back into it after SavOffice.driveChanged(key), as the open document of an editor does (exporter).
     */
    driveDocs(list) {
      const keep = new Map();
      for (const x of Array.isArray(list) ? list : []) {
        if (!x || x.key == null || typeof x.make !== 'function') continue;
        const k = String(x.key), old = docs.get(k);
        keep.set(k, old ? Object.assign(old, { make: x.make, formats: x.formats || null }) : { key: k, make: x.make, formats: x.formats || null, saved: null, button: false, base: null, dirty: false });
      }
      for (const [k, d] of docs) if (!keep.has(k) && d.dirty) saveToDrive(true, d); // a document no longer shown: its last change
      docs.clear();
      for (const [k, d] of keep) { docs.set(k, d); const l = links()[appId + ':' + k]; if (l && !l.only) { startBase(d); checkUnread(d); } }
      paintDocFormats();
    },
    /** A document shown together with others (driveDocs) changed: into its file a moment later, when it is linked to one. */
    driveChanged(key) {
      const d = docs.get(String(key)), l = d && links()[appId + ':' + d.key];
      if (!d || !l || l.only) return;
      d.dirty = true;
      clearTimeout(d.timer);
      d.timer = setTimeout(saveDocs, 2500);
    },
    /**
     * For the ⋮ menu of an editor: {label, run} to save the open document into SavDrive, or null. On a small screen always
     * (small: the bar has no room for the cloud button); elsewhere only for a document that is not linked to a file of the
     * drive (a linked one has the button). Never when this account cannot use SavDrive.
     */
    driveItem(small) {
      // a guest sees it too: pressed, it says that an account is needed
      if (window.SavOffice?.guest?.on?.()) return { label: it() ? 'Salva in SavDrive' : 'Save in SavDrive', run: () => saveToDrive() };
      if (!exp) return null;
      const link = links()[linkKey()], l = it();
      if (link ? !small : driveOk === false) return null;
      return { label: link ? (l ? 'Salva in SavDrive' : 'Save in SavDrive') : (l ? 'Salva una copia in SavDrive' : 'Save a copy in SavDrive'), run: () => saveToDrive() };
    },
    /**
     * SavDrive moved files to its trash (gone) or back: the documents of the apps linked to them in this browser go to
     * the trash of their app too, or come back from it. uids: the files of SavDrive (node.trash / node.restore say which).
     */
    // acc: the documents these files became that the account knows ([{id, app, key}], node.trash / node.restore), so
    // the ones made in another browser or on another device go too
    async driveFiles(uids, gone, acc) {
      const want = new Set(uids || []), csrf = {}, keys = new Set();
      for (const [key, v] of Object.entries(links())) if (want.has(v.id) && !v.only) keys.add(key); // a document only taken in from the file (driveOpened) is not the file
      for (const l of Array.isArray(acc) ? acc : []) if (l && typeof l.app === 'string' && typeof l.key === 'string') keys.add(l.app + ':' + l.key);
      for (const key of keys) {
        const i = key.indexOf(':'), app = key.slice(0, i);
        if (app !== 'savpdfs') await appTrash(app, key.slice(i + 1), gone, csrf);
      }
      // SavPdfs finds its PDFs by their file of SavDrive, whatever browser opened them
      if (want.size) await appTrash('savpdfs', '', gone, csrf, [...want]);
    },
    /**
     * For an app that takes a file in (SavCalendar): the key of the document the file of SavDrive just handed over became
     * the time before, when it is still there; null otherwise. The app can take the file into that same document.
     */
    driveBefore() {
      const w = pending && Date.now() - pending.at < 120000 ? pending.was : null;
      return w && w.startsWith(appId + ':') ? w.slice(appId.length + 1) : null;
    },
    /** The format of the file of SavDrive the open document goes back into, when it is not the app's own: {ext, name, ok}, or null. */
    // key: one of the documents shown together (driveDocs) instead of the open one
    driveFormat(key) { const f = fmtNow(key != null ? docs.get(String(key)) : exp); return f && { ext: f.ext, name: f.f?.name || f.ext.toUpperCase(), ok: f.ok, lost: f.ok ? f.f.lost || {} : {}, file: f.link.name }; },
    /**
     * Before a feature the format of the linked file does not keep (what: a key of formats[ext].lost): true to go on. It
     * asks: convert the document to the app first, use it anyway (kept in the app, not in the file) or not.
     */
    driveNeeds(what) {
      const fmt = fmtNow(), x = fmt?.ok && fmt.f.lost?.[what];
      if (!x) return Promise.resolve(true);
      const l = it(), app = appName();
      return new Promise((res) => {
        let out = false;
        const d = soDialog(x[l ? 1 : 0], [para(l ? `Questo non si salva nei file .${fmt.ext} come «${fmt.link.name}». Convertendo il documento in ${app} si salva tutto (il file .${fmt.ext} resta com’è).` : `This is not kept in .${fmt.ext} files like “${fmt.link.name}”. Converted to ${app}, the document keeps everything (the .${fmt.ext} file stays as it is).`),
          para(l ? `Usato comunque, resta nel documento di ${app} ma non arriva nel file .${fmt.ext}.` : `Used anyway, it stays in the document of ${app} but does not reach the .${fmt.ext} file.`, true)],
        [{ label: l ? 'Annulla' : 'Cancel' }, { label: l ? 'Usa comunque' : 'Use it anyway', run: () => { out = true; } }, { label: l ? `Converti in ${app}` : `Convert to ${app}`, primary: true, run: async () => { out = await convertInDrive(); return true; } }]);
        d.addEventListener('sav-after-hide', (e) => { if (e.target === d) res(out); });
      });
    },
    driveConvert: () => convertInDrive(),
    /** The place of the button of the format of a document shown together with others (driveDocs), kept up to date. */
    formatButton(key) { const el = document.createElement('span'); el.className = 'so-fmt-at'; el.dataset.soDoc = String(key); docFormat(el); return el; },
    /** for the search of actions */
    driveCommands() {
      if (!exp) return [];
      window.Sav?.registerIcon?.('so-cloud-up', CLOUD); // its drawing here too: not yet registered when no cloud button was shown (else fetched from the icon set, which the CSP blocks)
      const l = it(), link = links()[linkKey()];
      const fmt = fmtNow(), app = appName();
      return [{ label: 'SavDrive', items: [{ icon: 'so-cloud-up', label: link ? (l ? 'Salva in SavDrive' : 'Save in SavDrive') : (l ? 'Salva una copia in SavDrive' : 'Save a copy in SavDrive'), description: link?.name || '', keywords: 'drive cloud save salva', run: saveToDrive },
        ...(fmt ? [{ icon: 'so-cloud-up', label: l ? `Converti in ${app}` : `Convert to ${app}`, description: link.name, keywords: 'convert converti format formato ' + fmt.ext, run: convertInDrive }, { icon: 'so-cloud-up', label: (l ? 'Formato del file: .' : 'File format: .') + fmt.ext, description: link.name, keywords: 'format formato ' + fmt.ext, run: formatDialog }] : [])] },
        // the document sent in a chat of SavChats, in the format it is saved in (a .docx stays a .docx)
        ...(window.SavOffice?.chatsCommands?.(() => { const cur = exp, f = fmtNow(); return cur ? cur.make(f?.ok ? f.ext : undefined) : null; }) || [])];
    },
  });
  paintAll();

  // ---------------------------------------------------------------- choosing files of SavDrive from an app
  /*
   * SavOffice.pickDrive({kind, ext, multiple, title}) -> Promise<File[]>: a window that walks the drive of this account
   * (folders, search, recent files) and gives back the chosen files as the device's own picker would ([] when closed).
   * kind: 'image' | 'video' | 'media' (pictures and videos); ext: ['savspr', …] the file endings wanted. The files are
   * read from ../savdrive/api/ (same site, the cookie of SavDrive): an app needs nothing but this call.
   * SavOffice.drivePanel({kind, ext, multiple}, give) -> the same thing as an element, for a tab of a window of the app
   * («Choose a picture» has a tab for each place pictures come from): give(files) each time some are chosen.
   */
  const P_FOLDER = '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>';
  const P_FILE = '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>';
  const P_FILM = '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>';
  const P_CSS = `.so-pick-bar{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin-bottom:.6rem}.so-pick-q{flex:1 1 12rem;min-width:0}
.so-pick-path{display:flex;gap:.15rem;align-items:center;flex-wrap:wrap;font-size:.85rem;margin-bottom:.5rem;min-height:1.6rem}
.so-pick-path button{all:unset;cursor:pointer;padding:.15rem .4rem;border-radius:.4rem;color:var(--sav-color-text-muted,#667)}.so-pick-path button:hover,.so-pick-path button:focus-visible{background:var(--sav-color-surface-2,rgba(128,128,128,.14));color:inherit}.so-pick-path button:last-child{color:inherit;font-weight:600}
.so-pick-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(7rem,1fr));gap:.5rem;min-height:14rem;max-height:min(52vh,26rem);overflow:auto;align-content:start;padding:2px}
.so-pick-t{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:.3rem;padding:.4rem;border-radius:.7rem;border:1px solid var(--sav-color-border,rgba(128,128,128,.25));min-width:0;position:relative}
.so-pick-t:hover,.so-pick-t:focus-visible{border-color:var(--sav-color-primary,#36c)}.so-pick-t[aria-pressed=true]{border-color:var(--sav-color-primary,#36c);box-shadow:0 0 0 2px var(--sav-color-primary,#36c) inset}
.so-pick-t.busy{opacity:.5;pointer-events:none}.so-pick-i{aspect-ratio:4/3;border-radius:.45rem;background:var(--sav-color-surface-2,rgba(128,128,128,.12));display:grid;place-items:center;overflow:hidden;font-size:1.6rem;color:var(--sav-color-text-muted,#667)}
.so-pick-i img{width:100%;height:100%;object-fit:cover;display:block}.so-pick-n{font-size:.78rem;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.so-pick-msg{grid-column:1/-1;align-self:center;text-align:center;color:var(--sav-color-text-muted,#667);padding:2rem 1rem;line-height:1.5}.so-pick-msg a{color:var(--sav-color-primary,#36c)}`;
  function drivePanel(opt = {}, give) {
    const l = it(), T = (a, b) => (l ? a : b);
    const exts = (opt.ext || []).map((x) => String(x).toLowerCase());
    const ending = (name) => ((/\.([^.]+)$/.exec(name || '') || [])[1] || '').toLowerCase();
    const wanted = (n) => (opt.kind === 'image' ? /^image\//.test(n.mime || '') : opt.kind === 'video' ? /^video\//.test(n.mime || '') : opt.kind === 'media' ? /^(image|video)\//.test(n.mime || '') : true) && (!exts.length || exts.includes(ending(n.name)));
    {
      if (!document.getElementById('so-pick-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'so-pick-css', textContent: P_CSS }));
      for (const [k, v] of [['so-folder', P_FOLDER], ['so-file', P_FILE], ['so-film', P_FILM]]) window.Sav?.registerIcon?.(k, v);
      const chosen = new Map();
      let where = 'root', seq = 0, timer = 0, csrfOk = false;
      const q = el('sav-input', { type: 'search', size: 'sm', clearable: '', placeholder: T('Cerca in SavDrive…', 'Search SavDrive…'), autocomplete: 'off', class: 'so-pick-q', 'aria-label': T('Cerca in SavDrive', 'Search SavDrive') });
      const recent = el('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral' }, T('Recenti', 'Recent'));
      const crumbs = el('div', { class: 'so-pick-path' }), grid = el('div', { class: 'so-pick-grid' });
      const ok = el('sav-button', { size: 'sm', variant: 'primary', appearance: 'solid' }, T('Inserisci', 'Insert'));
      const box = el('div', { class: 'so-pick-panel' }, el('div', { class: 'so-pick-bar' }, q, recent, opt.multiple ? ok : null), crumbs, grid);
      const msg = (...kids) => { grid.replaceChildren(el('p', { class: 'so-pick-msg' }, ...kids)); };
      const paintOk = () => { ok.disabled = !chosen.size; ok.textContent = T('Inserisci', 'Insert') + (chosen.size ? ' (' + chosen.size + ')' : ''); };
      const read = async (n) => {
        const r = await fetch(api('file.get') + '&inline=1&id=' + encodeURIComponent(n.id), { credentials: 'same-origin', cache: 'no-store' });
        if (!r.ok) throw new Error('not found');
        return new File([await r.blob()], n.name, { type: n.mime || r.headers.get('Content-Type') || '' });
      };
      const done = async (list, tile) => {
        tile?.classList.add('busy'); ok.loading = true;
        try { const files = await Promise.all(list.map(read)); chosen.clear(); paintOk(); for (const x of grid.querySelectorAll('[aria-pressed=true]')) x.setAttribute('aria-pressed', 'false'); give(files); }
        catch { say(T('Il file di SavDrive non si è aperto.', 'The SavDrive file did not open.'), 'danger'); }
        finally { tile?.classList.remove('busy'); ok.loading = false; }
      };
      const thumbs = async (ids, mine) => {
        for (let round = 0; ids.length && round < 6 && mine === seq; round++) {
          const d2 = await fetch(api('file.thumbs') + '&ids=' + ids.slice(0, 40).join(','), { credentials: 'same-origin' }).then((r) => r.json()).catch(() => null);
          if (!d2 || mine !== seq) return;
          for (const [id, b64] of Object.entries(d2.thumbs || {})) { const box = b64 && grid.querySelector('[data-id="' + id + '"] .so-pick-i'); if (box) box.replaceChildren(el('img', { src: 'data:image/jpeg;base64,' + b64, alt: '', loading: 'lazy' })); }
          ids = [...ids.slice(40), ...(d2.later || [])];
          if (d2.later?.length) await new Promise((r) => setTimeout(r, 700));
        }
      };
      const tileOf = (n) => {
        const folder = n.kind === 'folder', pic = /^image\//.test(n.mime || '');
        const b = el('button', { type: 'button', class: 'so-pick-t', 'data-id': n.id, title: n.name }, el('span', { class: 'so-pick-i' }, el('sav-icon', { name: folder ? 'so-folder' : /^video\//.test(n.mime || '') ? 'so-film' : 'so-file' })), el('span', { class: 'so-pick-n' }, n.name));
        if (!folder && opt.multiple) b.setAttribute('aria-pressed', chosen.has(n.id) ? 'true' : 'false');
        b.addEventListener('click', () => {
          if (folder) { q.value = ''; load(n.id); return; }
          if (!opt.multiple) { done([n], b); return; }
          if (chosen.has(n.id)) chosen.delete(n.id); else chosen.set(n.id, n);
          b.setAttribute('aria-pressed', chosen.has(n.id) ? 'true' : 'false'); paintOk();
        });
        return [b, pic];
      };
      async function load(place, find = '') {
        const mine = ++seq; where = place;
        recent.setAttribute('appearance', place === 'recent' && !find ? 'solid' : 'outline');
        msg(el('sav-spinner', {}));
        const me2 = csrfOk || await driveMe(true);
        if (mine !== seq) return;
        if (!me2) { crumbs.replaceChildren(); msg(T('Per scegliere i tuoi file accedi a ', 'To choose your files sign in to '), el('a', { href: new URL('savdrive/', root()).href, target: '_blank', rel: 'noopener' }, 'SavDrive'), T(' (si apre in un’altra scheda), poi riprova.', ' (it opens in another tab), then try again.')); return; }
        csrfOk = true;
        const d2 = await fetch(api('drive.list') + (find ? '&q=' + encodeURIComponent(find) : '&in=' + encodeURIComponent(place)), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).catch(() => null);
        if (mine !== seq) return;
        if (!d2?.ok) { msg(T('SavDrive non risponde: riprova tra poco.', 'SavDrive does not answer: try again in a moment.')); return; }
        const home = el('button', { type: 'button' }, T('Il mio drive', 'My drive'));
        home.addEventListener('click', () => { q.value = ''; load('root'); });
        crumbs.replaceChildren(home, ...(find ? [el('span', {}, '›'), el('button', { type: 'button' }, T('Risultati per «', 'Results for “') + find + T('»', '”'))] : place === 'recent' ? [el('span', {}, '›'), el('button', { type: 'button' }, T('Recenti', 'Recent'))] : (d2.path || []).flatMap((p) => { const b = el('button', { type: 'button' }, p.name); b.addEventListener('click', () => { q.value = ''; load(p.id); }); return [el('span', {}, '›'), b]; })));
        const items = (d2.items || []).filter((n) => !n.trashed && (n.kind === 'folder' ? !find && place !== 'recent' : wanted(n)));
        if (!items.length) { msg(find ? T('Nessun file adatto con questo nome.', 'No suitable file with this name.') : T('Qui non ci sono file adatti.', 'There are no suitable files here.')); return; }
        const pics = [];
        grid.replaceChildren(...items.map((n) => { const [b, pic] = tileOf(n); if (pic) pics.push(n.id); return b; }));
        thumbs(pics, mine);
      }
      const search = () => { clearTimeout(timer); timer = setTimeout(() => { const v = String(q.value || '').trim(); load(v ? where : (where === 'recent' ? 'recent' : where), v); }, 250); };
      q.addEventListener('input', search);
      q.addEventListener('sav-clear', () => setTimeout(search));
      recent.addEventListener('click', () => { q.value = ''; load(where === 'recent' ? 'root' : 'recent'); });
      ok.addEventListener('click', () => { if (chosen.size && !ok.loading) done([...chosen.values()]); });
      paintOk();
      load('root');
      box.stop = () => { seq++; clearTimeout(timer); }; // the window it was in is closed
      return box;
    }
  }
  function pickDrive(opt = {}) {
    return new Promise((res) => {
      let out = [];
      const d = el('sav-dialog', { class: 'so-pick', label: opt.title || (it() ? 'Scegli da SavDrive' : 'Choose from SavDrive'), style: '--width:min(46rem, calc(100vw - 2rem))', 'sheet-on-mobile': '' });
      const panel = drivePanel(opt, (files) => { out = files; d.hide(); });
      d.append(panel);
      d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; panel.stop(); d.remove(); res(out); });
      document.body.append(d);
      customElements.whenDefined('sav-dialog').then(() => d.show());
    });
  }
  /** The words of the button that opens it: driveLabel() «From SavDrive», driveLabel('image' | 'video' | 'sheet'). */
  const driveLabel = (what) => { const l = it(); return what === 'image' ? (l ? 'Immagine da SavDrive' : 'Picture from SavDrive') : what === 'video' ? (l ? 'Video da SavDrive' : 'Video from SavDrive') : what === 'sheet' ? (l ? 'Foglio da SavDrive' : 'Sheet from SavDrive') : (l ? 'Da SavDrive' : 'From SavDrive'); };
  window.SavOffice = Object.assign(window.SavOffice || {}, { pickDrive, drivePanel, driveLabel });

  // ---------------------------------------------------------------- without a connection
  // The service worker gives back the last answers of the API (../assets/savoffice/offline-sw.js) and says so: a note at the
  // bottom tells what is shown and, for the apps that edit offline, that the changes will leave later; when the network is
  // back, one press reloads what changed meanwhile. The four editors have their own notes. An app that queues its changes
  // offline says so with SavOffice.offlineEdit = true.
  const OWN = ['savdocuments', 'savspreadsheets', 'savbooks', 'savpresentations'];
  let off = null, wasOff = false;
  const WIFI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h.01"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.8"/><path d="M19 12.9a10 10 0 0 0-2-1.5"/><path d="M2 8.8a15 15 0 0 1 4.2-2.7"/><path d="M22 8.8a15 15 0 0 0-11.3-3.8"/><path d="m2 2 20 20"/></svg>';
  function offNote(state) {
    if (OWN.includes(appId)) return;
    const l = it();
    if (state === 'off') {
      wasOff = true;
      styled();
      off ||= Object.assign(document.createElement('div'), { className: 'so-off', role: 'status' });
      off.className = 'so-off';
      off.innerHTML = WIFI + '<span></span>';
      off.querySelector('span').textContent = window.SavOffice?.offlineEdit
        ? (l ? 'Sei offline: vedi i dati dell’ultima visita, e le modifiche partiranno al ritorno della rete.' : 'You are offline: you see the data of your last visit, and changes will go out when the network is back.')
        : (l ? 'Sei offline: vedi i dati dell’ultima visita, in sola lettura.' : 'You are offline: you see the data of your last visit, read only.');
      if (!off.isConnected) document.body.append(off);
    } else if (state === 'on' && off?.isConnected && wasOff) {
      off.className = 'so-off on';
      off.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span></span><button type="button"></button>';
      off.querySelector('span').textContent = l ? 'Di nuovo online.' : 'Back online.';
      const b = off.querySelector('button');
      b.textContent = l ? 'Aggiorna' : 'Refresh';
      b.addEventListener('click', () => location.reload());
      setTimeout(() => { if (off?.classList.contains('on')) off.remove(); }, 12000);
    }
  }
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.savoffice === 'offline') offNote('off'); });
  addEventListener('offline', () => offNote('off'));
  addEventListener('online', () => offNote('on'));
  if (navigator.onLine === false) addEventListener('DOMContentLoaded', () => offNote('off'));

  // ---------------------------------------------------------------- the space running out
  // The space is one for each person, for every app (SavDrive counts it). When little is left (5% of it, at least 50 MB) or
  // none, a note at the bottom says so in every app, with the way to SavDrive to free some: once a day for each of the two
  // levels (closed, it waits until the next day, or until the space is full). The apps that know the space has changed (an
  // upload, a file deleted) say so: dispatchEvent(new CustomEvent('savoffice-space', {detail: {used, quota}})).
  const SPACE_KEY = 'savoffice-space-note';
  const spaceLevel = (used, quota) => {
    if (!(quota > 0) || quota >= 1e18 || !(used >= 0)) return '';
    if (used >= quota) return 'full';
    return quota - used <= Math.max(quota * 0.05, 50 * 1048576) ? 'low' : '';
  };
  const gb = (b) => { const l = it(); const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1024 && i < 4) { b /= 1024; i++; } return (i ? b.toFixed(b < 10 ? 1 : 0) : String(b)).replace('.', l ? ',' : '.') + ' ' + u[i]; };
  let spaceNote = null;
  function spaceShow(used, quota) {
    const level = spaceLevel(used, quota);
    if (!level) { spaceNote?.remove(); return; }
    const day = new Date().toISOString().slice(0, 10);
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem(SPACE_KEY) || '{}') || {}; } catch { /* no storage: shown each time */ }
    if (seen[level] === day) return;
    const l = it(), full = level === 'full', inDrive = appId === 'savdrive';
    spaceNote ||= Object.assign(document.createElement('div'), { className: 'so-space', role: 'status' });
    spaceNote.className = 'so-space' + (full ? ' full' : '');
    spaceNote.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg><span></span>';
    const used_ = gb(used), quota_ = gb(quota), left = gb(Math.max(0, quota - used));
    spaceNote.querySelector('span').textContent = full
      ? (l ? `Il tuo spazio di SavOffice è pieno (${used_} di ${quota_}): libera spazio per salvare altro, in tutte le app.` : `Your SavOffice space is full (${used_} of ${quota_}): free some to save more, in every app.`)
      : (l ? `Il tuo spazio di SavOffice sta per finire: restano ${left} di ${quota_}.` : `Your SavOffice space is running out: ${left} of ${quota_} left.`);
    // the way to free some: SavDrive (what each app keeps is in its space panel), unless already there
    if (!inDrive) spaceNote.append(Object.assign(document.createElement('a'), { href: new URL('savdrive/#/', root()).href, textContent: l ? 'Libera spazio' : 'Free space' }));
    const x = Object.assign(document.createElement('button'), { type: 'button', title: l ? 'Chiudi' : 'Close', innerHTML: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>' });
    x.setAttribute('aria-label', x.title);
    x.addEventListener('click', () => { seen[level] = day; try { localStorage.setItem(SPACE_KEY, JSON.stringify(seen)); } catch { /* */ } spaceNote.remove(); });
    spaceNote.append(x);
    if (!spaceNote.isConnected) document.body.append(spaceNote);
  }
  addEventListener('savoffice-space', (e) => spaceShow(Number(e.detail?.used), Number(e.detail?.quota)));
  // the same rule for the bars of the space of the apps: SavOffice.spaceLevel(used, quota) → 'full' | 'low' | ''
  window.SavOffice = Object.assign(window.SavOffice || {}, { spaceLevel });
  // at the start of each app: the space of the account of SavDrive in this browser (none: not signed in, nothing said)
  const spaceFirst = () => setTimeout(() => {
    if (DESK && !appId) return;
    fetch(new URL('savdrive/api/?r=auth.me', root()), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json())
      .then((d) => { if (d?.user?.activated) spaceShow(Number(d.user.used), Number(d.user.quota)); }).catch(() => {});
  }, 4000);
  if (appId) { if (document.readyState === 'loading') addEventListener('DOMContentLoaded', spaceFirst); else spaceFirst(); }

  // ---------------------------------------------------------------- a rare invitation to support SavOffice
  // Shown at most once every 4 months (one year after "I already donated" or a press on "Support"), only to whoever has
  // used the apps of SavOffice on at least 10 different days (in this browser, all the apps together), never while a
  // document is open, a dialog is open or something is being typed, never on the first pages. A small note in a corner,
  // nothing to close before going on.
  const DAY = 86400000, store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } return null; };
  (() => {
    const today = new Date().toISOString().slice(0, 10);
    let days = [];
    try { days = JSON.parse(store('savoffice-days') || '[]'); } catch { days = []; }
    if (!days.includes(today)) { days = [...days, today].slice(-30); store('savoffice-days', JSON.stringify(days)); }
    const next = +store('savoffice-give-next') || 0;
    if (days.length < 10 || Date.now() < next) return;
    const later = (ms) => store('savoffice-give-next', String(Date.now() + ms));
    setTimeout(function ask() {
      const busy = exp || document.querySelector('sav-dialog[open], .landing, .authp, .so-ask') || document.visibilityState !== 'visible'
        || (document.activeElement && (/^(input|textarea|select)$/i.test(document.activeElement.localName) || document.activeElement.isContentEditable || /^sav-(input|textarea|select)$/.test(document.activeElement.localName)));
      if (busy) return;
      later(120 * DAY); // seen: not again for 4 months, whatever is pressed
      const l = it(), box = document.createElement('aside');
      box.className = 'so-ask';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-label', l ? 'Sostieni SavOffice' : 'Support SavOffice');
      box.innerHTML = '<b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4h2c.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.2C19.5 16.4 12 21 12 21z"/></svg></b><p></p><div class="so-row"></div>';
      box.querySelector('b').append(l ? 'Ti è utile SavOffice?' : 'Is SavOffice useful to you?');
      box.querySelector('p').textContent = l ? 'È gratis e senza pubblicità per tutti grazie a chi dona. Se puoi, anche un piccolo contributo aiuta; se no, va benissimo così.' : 'It is free and without ads for everyone thanks to those who donate. If you can, even a small contribution helps; if not, that is perfectly fine.';
      const mk = (label, attrs, run) => { const b = document.createElement('sav-button'); Object.entries({ size: 'sm', ...attrs }).forEach(([k, v]) => b.setAttribute(k, v)); b.textContent = label; b.addEventListener('click', () => { run?.(); box.remove(); }); return b; };
      const x = mk('', { icon: 'x', appearance: 'ghost', variant: 'neutral', square: '', label: l ? 'Chiudi' : 'Close', class: 'so-x' });
      box.querySelector('.so-row').append(
        mk(l ? 'Sostieni' : 'Support', { variant: 'primary', appearance: 'solid' }, () => { window.open(DONATE, '_blank', 'noopener'); later(365 * DAY); }),
        mk(l ? 'Non ora' : 'Not now', { appearance: 'ghost', variant: 'neutral' }),
        mk(l ? 'Ho già donato' : 'I already donated', { appearance: 'ghost', variant: 'neutral' }, () => later(365 * DAY)));
      box.append(x);
      document.body.append(box);
    }, 25000);
  })();
})();

/*
 * SavOffice — the search of actions, the same in every app of the suite: ⌘J on a Mac, Ctrl+J elsewhere (the "mod+j" of
 * SavDocuments and SavPresentations). It is the <sav-command> of SavComponents; each screen tells what it can do with
 * SavOffice.commands([{label, items: [{icon, label, run | href, shortcut, description, keywords}]}]) and the other apps of
 * SavOffice are always there. The items may be a function: it is asked each time the search opens (what depends on the
 * selection, a panel that is closed: SavOffice.buttonsOf). An editor with a palette of its own (SavDocuments, SavPresentations) opens that one.
 * SavOffice.palette() opens it from a button; SavOffice.paletteKey is how the shortcut is written ("⌘J" / "Ctrl+J").
 */
(() => {
  if (window.SavOffice?.commands) return;
  const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  // the other apps: as in the grid above (only the installed ones in SavOffice for Mac, none in an installed web app)
  const DESK = window.SavOfficeDesktop || null;
  const STANDALONE = !DESK && (['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true);
  // the apps installed on the Mac now (asked again every time: one may have been removed meanwhile); an older SavOffice for
  // Mac gives only the list of when the page opened
  const installedNow = () => (DESK ? (typeof DESK.installedNow === 'function' ? DESK.installedNow() : DESK.installed) || [] : []);
  const reachable = (id) => (DESK ? installedNow().includes(id) : !STANDALONE);
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const APPS = [['savauthenticator', 'SavAuthenticator', 'Codici di verifica', 'Verification codes'], ['savbooks', 'SavBooks', 'Libri ed e-book', 'Books and e-books'], ['savcalendar', 'SavCalendar', 'Calendario', 'Calendar'],
    ['savchats', 'SavChats', 'Messaggi', 'Messages'], ['savclasses', 'SavClasses', 'Classi', 'Classes'], ['savcompresser', 'SavCompresser', 'Comprimi i file', 'Compress files'], ['savcontacts', 'SavContacts', 'Contatti', 'Contacts'],
    ['savconverter', 'SavConverter', 'Converti i file', 'Convert files'], ['savdiagrams', 'SavDiagrams', 'Diagrammi', 'Diagrams'], ['savdiary', 'SavDiary', 'Diario', 'Diary'], ['savdocuments', 'SavDocuments', 'Documenti', 'Documents'],
    ['savdrive', 'SavDrive', 'File e cartelle', 'Files and folders'], ['savforms', 'SavForms', 'Moduli e sondaggi', 'Forms and surveys'], ['savinvites', 'SavInvites', 'Inviti', 'Invitations'], ['savmail', 'SavMail', 'Posta', 'Email'],
    ['savnewsletters', 'SavNewsletters', 'Newsletter', 'Newsletters'], ['savnotes', 'SavNotebooks', 'Quaderni', 'Notebooks'], ['savpdfs', 'SavPdfs', 'PDF', 'PDFs'], ['savphotos', 'SavPhotos', 'Foto e video', 'Photos and videos'],
    ['savpodcasts', 'SavPodcasts', 'Podcast', 'Podcasts'], ['savpresentations', 'SavPresentations', 'Presentazioni', 'Presentations'], ['savreads', 'SavReads', 'Da leggere e feed', 'Read later and feeds'],
    ['savschedules', 'SavSchedules', 'Sondaggi e posti', 'Polls and slots'], ['savscores', 'SavScores', 'Spartiti', 'Scores'], ['savsplits', 'SavSplits', 'Spese condivise', 'Shared expenses'],
    ['savspreadsheets', 'SavSpreadsheets', 'Fogli di calcolo', 'Spreadsheets'], ['savtasks', 'SavTasks', 'Attività', 'Tasks'], ['savtrackers', 'SavTrackers', 'Viaggi, ricette e altro', 'Trips, recipes and more'],
    ['savwhiteboard', 'SavWhiteboard', 'Lavagna', 'Whiteboard']];
  const GRIP = '<circle cx="12" cy="5" r="1"/><circle cx="19" cy="5" r="1"/><circle cx="5" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="12" cy="19" r="1"/><circle cx="19" cy="19" r="1"/><circle cx="5" cy="19" r="1"/>';
  let groups = [], pal = null;
  const fns = new Map();
  /*
   * Words that mean the same thing, in Italian and English: an action is found by any of them ("link" finds "Condividi",
   * "scarica" finds "Download", "settings" finds "Impostazioni"). Each line is a group; an action whose name, description
   * or keywords hold a word of a group gets all the words of that group as keywords. The palettes of the editors too.
   */
  const SYN = [
    'condividi condivisione share sharing link collegamento url invita invite persone people accesso access pubblica publish',
    'link collegamento collegamenti url hyperlink indirizzo',
    'scarica download esporta export pdf docx pptx xlsx odt epub',
    'stampa print stampante printer pdf',
    'elimina delete cancella rimuovi remove cestino trash butta',
    'impostazioni settings opzioni options preferenze preferences configura',
    'impostazioni settings tema theme', // the theme and the language are in the settings of every app
    'impostazioni settings lingua language',
    'tema theme stile style aspetto appearance',
    'nuovo nuova new crea create aggiungi add',
    'inserisci insert aggiungi add',
    'cerca search trova find sostituisci replace',
    'tema theme aspetto appearance colori colors scuro dark chiaro light',
    'copia copy duplica duplicate clona clone',
    'rinomina rename',
    'immagine immagini image images foto photo photos picture',
    'tabella table tabelle tables',
    'grafico chart grafici charts diagramma diagram',
    'commenti commento comment comments',
    'note nota notes appunti',
    'versioni versione versions version cronologia history ripristina restore',
    'esci logout disconnetti signout',
    'accedi login signin',
    'aiuto help scorciatoie shortcuts tasti keys tastiera keyboard guida',
    'annulla undo',
    'ripeti redo',
    'presenta present presentazione slideshow proietta avvia',
    'importa import apri open carica upload',
    'cartella cartelle folder folders',
    'preferiti favorites favourite speciali starred stella star',
    'account profilo profile',
    'lingua language',
    'amministrazione admin amministratore',
    'video filmato movie',
    'elenco lista list puntato bullet',
    'pagina pagine page pages',
    'diapositiva diapositive slide slides',
    'carattere caratteri font fonts typeface',
    'archivio archivia archive',
    'spazio space quota memoria storage',
    'email mail posta messaggio messages',
    'calendario calendar evento event',
    'attivita task tasks todo',
    'home inizio principale',
    'novita changelog aggiornamenti updates',
    'esci chiudi close',
  ].map((g) => g.split(' '));
  const fold = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  /** The keywords an action gets from the groups above (plus its own). */
  function synonyms(text, own = '') {
    const words = new Set(fold(text + ' ' + own).split(/[^a-z0-9]+/).filter(Boolean)), add = new Set();
    for (const g of SYN) if (g.some((w) => words.has(w))) g.forEach((w) => add.add(w));
    return [own, ...add].filter(Boolean).join(' ');
  }
  const base = () => new URL('../', location.href.split('#')[0].split('?')[0]);
  const current = () => location.pathname.split('/').filter(Boolean).find((p) => APPS.some((a) => a[0] === p)) || '';
  function build() {
    window.Sav?.registerIcon?.('grip', GRIP);
    window.Sav?.registerIcon?.('so-help', '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'); // circle-help: the guide
    const p = document.createElement('sav-command'), l = it();
    p.setAttribute('placeholder', l ? 'Cerca un’azione o una pagina…' : 'Search an action or a page…');
    p.setAttribute('empty-label', l ? 'Nessuna azione trovata' : 'No action found');
    p.setAttribute('label', l ? 'Cerca azioni' : 'Search actions');
    p.dataset.savoffice = '';
    p.addEventListener('sav-select', (e) => { const fn = fns.get(e.detail.value); if (fn) setTimeout(() => { try { const r = fn(); if (r?.catch) r.catch((x) => console.error(x)); } catch (x) { console.error(x); } }, 60); });
    document.body.append(p);
    return p;
  }
  /** A command that opens another app: its address, or its own window in SavOffice for Mac. */
  const appCommand = (l) => ([id, name, itx, en]) => ({ icon: 'grip', label: name, description: l ? itx : en, keywords: 'app savoffice', ...(DESK ? { run: () => DESK.open(id) } : { href: new URL(id + '/', base()).href }) });
  /** A group whose items are a function: asked now. */
  const asked = (g) => { if (typeof g.items !== 'function') return g; try { return { ...g, items: g.items() || [] }; } catch (e) { console.error(e); return { ...g, items: [] }; } };
  /**
   * The buttons of a panel that is not on the page (built for this, never shown), as actions [icon, name, run]: "Dynamics ›
   * Forte" with the title of the fold they are in, and the items of its menus. Only the enabled ones with a name.
   */
  function buttonsOf(el, icon = '') {
    const out = [], inside = (sel) => (el ? [...(el.matches?.(sel) ? [el] : []), ...el.querySelectorAll(sel)] : []);
    const away = (b) => { const x = b.closest('[hidden]'); return !!x && x !== el && el.contains(x); };
    for (const d of inside('sav-dropdown')) {
      const trig = d.querySelector(':scope > [slot="trigger"]'), head = nameOf(trig || d);
      trig?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
      for (const m of d.querySelectorAll(':scope > sav-menu-item')) if (!m.hasAttribute('disabled') && itemName(m)) out.push([m.querySelector('[slot="prefix"]')?.getAttribute('name') || icon, (head ? head + ' › ' : '') + itemName(m), () => d.choose(m), keyOf(m)]);
    }
    for (const b of inside('sav-button, button')) {
      if (b.hasAttribute('disabled') || b.slot === 'trigger' || away(b)) continue;
      const name = nameOf(b), head = b.closest('sav-details')?.getAttribute('summary') || '';
      if (name.length > (head ? 0 : 1) && name.length <= 60) out.push([b.getAttribute('icon') || icon, head && fold(head) !== fold(name) ? head + ' › ' + name : name, () => b.click(), keyOf(b)]);
    }
    return out;
  }
  /**
   * The sections of the settings of an app, as actions ("Settings › Reminders"), found also by the names of the settings in
   * them: list is [[key of the address, icon, name, 'names of its settings']…], names being keys of the texts of the app
   * (t), "@key" of the sign-in window (Identity), "~key" of the sections of the home,
   * "=Name" as it is written.
   */
  function settingsPages(list, t) {
    const name = (k) => (k[0] === '=' ? k.slice(1) : k[0] === '@' ? window.Identity?.text?.(k.slice(1)) : k[0] === '~' ? window.SavOffice?.home?.text?.(k.slice(1)) : t(k));
    return list.map(([key, icon, label, rows]) => [icon, t('settings') + ' › ' + t(label), '#/settings/' + key, null, rows.split(' ').map(name).filter(Boolean).join(', ')]);
  }
  // a shortcut is shown only with a modifier when it is a letter or a figure: a letter alone is never a shortcut of SavOffice
  // (it would fire while typing, or by mistake), so one written that way by an app is left out rather than shown
  const okKey = (k) => { k = String(k || '').trim(); return /^[a-z0-9]$/i.test(k) ? '' : k; };
  function fill() {
    fns.clear();
    const l = it(), cur = current(), list = [];
    const apps = { label: 'SavOffice', items: (window.SavOffice?.appsOrdered?.() || window.SavOffice?.apps || APPS).filter((a) => a[0] !== cur && reachable(a[0])).map(appCommand(l)) };
    // the guide of this app (or of SavOffice), in a new tab, or in the browser from SavOffice for Mac and an installed app
    const curName = (APPS.find((a) => a[0] === cur) || [, 'SavOffice'])[1];
    const helpUrl = new URL('help/' + (cur ? cur + '/' : '') + '?lang=' + (l ? 'it' : 'en'), base()).href;
    const help = { label: l ? 'Aiuto' : 'Help', items: [{ icon: 'so-help', label: l ? 'Guida di ' + curName : curName + ' help', description: l ? 'Come si usa, passo per passo, con le icone e i nomi che vedi' : 'How to use it, step by step, with the icons and names you see', keywords: 'guida help manuale manual aiuto documentazione documentation come how', run: () => window.open(helpUrl, '_blank', 'noopener') }] };
    let n = 0;
    // what the screen tells, what the selection can do, the page, the options on it, the other apps
    const drive = window.SavOffice?.driveCommands?.() || [], inDrive = new Set(drive.flatMap((g) => (g.items || []).filter(Boolean).map((c) => fold(c.label)))); // (the menu ⋮ of an app has them too: once)
    const told = [...drive, ...groups.map(asked).map((g) => (inDrive.size && g?.items ? { ...g, items: g.items.filter((c) => c && !inDrive.has(fold(c.label))) } : g))], pc = pageCommands();
    const smart = smartCommands([...told, ...pc].flatMap((g) => (g?.items || []).filter(Boolean).map((c) => fold(c.label))));
    for (const g of [...told, smart.sel, ...pc, smart.page, help, apps]) for (const c of (g?.items || []).filter(Boolean)) {
      const id = 'c' + n++;
      fns.set(id, c.run || (() => { if (c.href) location.href = c.href; }));
      list.push({ label: c.label, value: id, icon: c.icon || '', shortcut: okKey(c.shortcut), description: c.description || '', keywords: synonyms(c.label + ' ' + (c.description || ''), c.keywords || ''), group: g.label || '', disabled: !!c.disabled });
    }
    pal.commands = list;
  }
  /*
   * The smart part of the search: besides what each screen tells, what the thing last clicked or chosen can do (the same as its
   * right click, SavOffice.context) and every option on the page — the buttons of its bars, the items of its menus ("Freeze ›
   * 2 rows"), its switches, the choices of its lists, its tabs. What the app already lists is not repeated.
   */
  let lastTarget = null;
  const outside = (t) => t instanceof Element && !t.closest('sav-command, .so-ctx');
  addEventListener('pointerdown', (e) => { const t = e.composedPath()[0]; if (e.isTrusted && outside(t)) lastTarget = t; }, true); // not the presses made to build the menus
  addEventListener('focusin', (e) => { const t = e.composedPath()[0]; if (e.isTrusted && outside(t) && t !== document.body) lastTarget = t; }, true);
  const visible = (x) => x.isConnected && x.offsetParent !== null && !x.closest('sav-command, .so-ctx, [hidden], sav-dialog:not([open]), sav-drawer:not([open])') && !x.hasAttribute('disabled');
  const nameOf = (x) => (x.getAttribute('label') || x.getAttribute('aria-label') || x.getAttribute('title') || (x.parentElement?.localName === 'sav-tooltip' ? x.parentElement.getAttribute('content') : '') || x.textContent || '').replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+/g, ' ').trim();
  // a button that every card or row has (⋮, Remove): the name of the card or row it is in, so that it is clear what it acts on
  const ROW = 'sav-card, li, tr, article, [role="listitem"], [role="row"]';
  // the shortcut written beside a button (in its tooltip or title: "Bold (⌘B)") or an item of a menu (<kbd slot="suffix">)
  const KEYS = /\(((?:[⌘⌥⇧⌃]|(?:Ctrl|Alt|Shift|Maiusc)\+)[^()]*|F\d+|Esc|Del|Canc)\)\s*$/;
  const keyOf = (x) => x.querySelector?.(':scope > kbd[slot="suffix"]')?.textContent.trim() || ((x.parentElement?.localName === 'sav-tooltip' ? x.parentElement.getAttribute('content') : '') || x.getAttribute('title') || '').match(KEYS)?.[1] || '';
  // the name of an item of a menu, without the shortcut written beside it
  const itemName = (m) => [...m.childNodes].filter((n) => !(n instanceof Element && n.slot)).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
  // (its title: a heading, or what is called a name or a title; else the longest of its bold words, not a number or a month)
  const itemOf = (x) => {
    const c = x.closest(ROW), text = (n) => (n?.textContent || '').replace(/\s+/g, ' ').trim();
    return (text(c?.querySelector('h2, h3, h4, [class*="name"], [class*="title"]')) || [...(c?.querySelectorAll('b, strong') || [])].map(text).sort((a, b) => b.length - a.length)[0] || c?.getAttribute('aria-label') || '').slice(0, 48);
  };
  /** What a list (sav-select) or a segmented control (sav-radio-group) can become: "Style: Title". */
  function choices(se, head = '', skip = null) {
    const name = nameOf(se.querySelector('[slot="label"]') || (se.localName === 'sav-select' || se.getAttribute('label') || se.getAttribute('aria-label') ? se : document.createElement('i')));
    if (!name || name.length > 60) return [];
    // a long list (time zones, currencies) is one action that goes to it: its choices would bury all the rest
    if (se.querySelectorAll('option').length > MANY) return [{ icon: 'list', label: (head ? head + ' › ' : '') + name, run: () => { se.scrollIntoView({ block: 'center' }); se.focus?.(); } }];
    return [...se.querySelectorAll('option, sav-radio')].filter((op) => (op.value ?? op.getAttribute('value')) !== se.value && !op.hasAttribute('disabled')).map((op) => [op, op.localName === 'option' ? op.textContent.trim() : nameOf(op)]).filter(([, l]) => l && !/^#[0-9a-f]{3,8}$/i.test(l) && !(se.localName === 'sav-radio-group' && skip?.has(plain(l)))).map(([op, l]) => ({ // (not a colour without a name, nor what the app lists by itself)
      icon: 'list', label: (head ? head + ' › ' : '') + name + ': ' + l,
      run: () => { se.value = op.localName === 'option' ? op.value : op.getAttribute('value'); se.dispatchEvent(new Event('change', { bubbles: true })); se.dispatchEvent(new Event('input', { bubbles: true })); },
    }));
  }
  const MANY = 40;
  const PER_NAME = 12; // of the same button, the first cards only: the others with their right click, or when they are chosen
  const tally = (names) => { const m = new Map(); for (const n of names) m.set(n, (m.get(n) || 0) + 1); return m; };
  // the same words with another sign between them ("New: Document", "New › Document") are the same action
  const plain = (x) => fold(x).replace(/\s*[›:…]\s*/g, ' ').trim();
  function smartCommands(known) {
    const l = it(), seen = new Set(known.map(plain)), sel = [], page = [];
    const push = (list, c) => { const k = plain(c.label); if (!c.label || seen.has(k)) return; seen.add(k); list.push(c); };
    // what is chosen: the item under the last click or focus (a message, a task, a card…), as its right click
    // (not the undo of the browser: after typing in the search it would undo those words)
    const t = lastTarget?.isConnected ? lastTarget : null;
    if (t && window.SavOffice?.context?.items) {
      for (const x of window.SavOffice.context.items(t, null, { general: false })) if (Array.isArray(x) && x[2] && !x[3]?.disabled && !/^so-(undo|redo)-2$/.test(x[0])) push(sel, { icon: x[0] || '', label: x[1], run: x[2] });
    }
    // the menus of the page: their items, made when they open (drop() of the apps), are asked as a press on their button would
    const menus = [...document.querySelectorAll('sav-dropdown')].filter((d) => !d.classList.contains('so-ctx') && !d.closest('sav-command')).map((d) => [d, d.querySelector(':scope > [slot="trigger"]')]).filter(([, trig]) => trig && visible(trig));
    const many = tally(menus.map(([, trig]) => nameOf(trig))), done = new Map();
    for (const [d, trig] of menus) {
      const own = nameOf(trig);
      const row = d.closest(ROW), dots = /^ellipsis/.test(trig.getAttribute('icon') || ''), label = (d.getAttribute('label') || '').trim();
      let head = own, item = '';
      if (many.get(own) > 1 || dots) { // a ⋮ says what it is of, even when it is the only one
        const n = (done.get(own) || 0) + 1;
        done.set(own, n);
        item = (row || dots) && label && label !== own ? label : row ? itemOf(d) : '';
        if (n > PER_NAME) continue;
        head = item || own;
      }
      if (!d.open) trig.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
      for (const m of d.querySelectorAll(':scope > sav-menu-item')) {
        if (m.hasAttribute('disabled')) continue;
        const name = itemName(m); // not again what the app lists already
        if (!name || (!(item && row) && seen.has(plain(name)))) continue;
        push(page, { icon: m.querySelector('[slot="prefix"]')?.getAttribute('name') || '', label: head && head !== name ? head + ' › ' + name : name, shortcut: keyOf(m), run: () => (d.choose ? d.choose(m) : m.click()) });
      }
    }
    // the small windows of a button (the look, the paper, the filters): opening them, and the buttons and switches inside
    for (const d of document.querySelectorAll('sav-popover')) {
      const trig = d.querySelector(':scope > [slot="trigger"]');
      if (!trig || !visible(trig) || d.closest('sav-command')) continue;
      const head = nameOf(trig) || d.getAttribute('heading') || '';
      if (head.length < 2 || head.length > 60) continue;
      push(page, { icon: trig.getAttribute('icon') || '', label: head, run: () => (d.show ? d.show() : trig.click()) });
      if (d.open) continue; // its buttons are in sight
      for (const b of d.querySelectorAll('sav-button, sav-switch, [role="button"][aria-label]')) { // (the last ones: the tiles of a choice, as the papers)
        const name = trig.contains(b) || b.hasAttribute('disabled') || b.closest('[hidden]') || b.closest('sav-popover') !== d ? '' : nameOf(b);
        if (name.length > 1 && name.length <= 60 && !seen.has(plain(name))) push(page, { icon: b.getAttribute('icon') || (b.localName === 'sav-switch' ? 'toggle-left' : ''), label: head + ' › ' + name, run: () => b.click() });
      }
      for (const se of d.querySelectorAll('sav-select, sav-radio-group')) if (!se.hasAttribute('disabled') && !se.closest('[hidden]')) choices(se, head).slice(0, 12).forEach((c) => push(page, c));
    }
    // the buttons of the bars and of the panels
    const buttons = [...document.querySelectorAll('sav-button, button[aria-label], button[title]')].filter((b) => !(b.slot === 'trigger' || b.closest('sav-dropdown > [slot="trigger"], sav-popover > [slot="trigger"]') || !visible(b))
      && !b.closest('.so-cmd, [data-so-palette]')).map((b) => [b, nameOf(b)]).filter(([, name]) => name.length > 1 && name.length <= 60); // not the button that opens this very search (an editor's: in its tooltip)
    const same = tally(buttons.map(([, name]) => name)), had = new Map();
    for (const [b, name] of buttons) {
      const item = same.get(name) > 1 ? itemOf(b) : '';
      if (item) { const n = (had.get(name) || 0) + 1; had.set(name, n); if (n > PER_NAME) continue; }
      push(page, { icon: b.getAttribute('icon') || '', label: item && item !== name ? item + ' › ' + name : name, shortcut: keyOf(b), run: () => b.click() });
    }
    // the star (or the bookmark) of the thing open: only one on the page, and not on yet (those of the cards are in their menus)
    const stars = [...document.querySelectorAll('sav-favourite-button')].filter((b) => visible(b) && !b.closest(ROW));
    if (stars.length === 1 && !stars[0].hasAttribute('pressed') && nameOf(stars[0]).length > 1) push(page, { icon: stars[0].getAttribute('icon') || 'star', label: nameOf(stars[0]), run: () => (stars[0].toggle ? stars[0].toggle() : stars[0].click()) });
    // switches and checkboxes: on or off
    for (const sw of document.querySelectorAll('sav-switch, sav-checkbox')) {
      if (!visible(sw)) continue;
      const name = nameOf(sw);
      if (!name || name.length > 70) continue;
      push(page, { icon: 'toggle-left', label: (sw.checked ? (l ? 'Disattiva: ' : 'Turn off: ') : (l ? 'Attiva: ' : 'Turn on: ')) + name, run: () => sw.click() });
    }
    // the choices of the lists and of the segmented controls (those with a name)
    for (const se of document.querySelectorAll('sav-select, sav-radio-group')) if (visible(se)) choices(se, '', seen).forEach((c) => push(page, c));
    // the tabs (of a panel, of a page)
    for (const tb of document.querySelectorAll('sav-tab[label], sav-bottom-nav-item[label]')) {
      if (!tb.isConnected || tb.closest('sav-command, sav-dialog:not([open])')) continue;
      push(page, { icon: tb.getAttribute('icon') || 'panel-top', label: (l ? 'Vai a: ' : 'Go to: ') + tb.getAttribute('label'), run: () => { const g = tb.closest('sav-tabs'); if (g && tb.getAttribute('name')) g.active = tb.getAttribute('name'); tb.click(); } });
    }
    return { sel: sel.length ? { label: l ? 'Per la selezione' : 'For the selection', items: sel } : null, page: page.length ? { label: l ? 'Su questa pagina' : 'On this page', items: page.slice(0, 400) } : null };
  }

  /** What every page offers: the home of the app, and its search field when there is one. */
  function pageCommands() {
    const l = it(), cur = current(), app = (window.SavOffice?.apps || APPS).find((a) => a[0] === cur), items = [];
    if (app) items.push({ icon: 'home', label: l ? 'Home di ' + app[1] : app[1] + ' home', keywords: 'home inizio principale', href: new URL(cur + '/', base()).href });
    const field = [...document.querySelectorAll('sav-search, input[type="search"], sav-input[type="search"]')].find((x) => x.offsetParent !== null && !x.closest('sav-command, sav-dialog'));
    if (field) items.push({ icon: 'search', label: l ? 'Cerca in questa pagina' : 'Search this page', keywords: 'cerca search trova find', run: () => { field.focus(); field.shadowRoot?.querySelector('input')?.focus(); } });
    if (document.querySelector('[contenteditable="true"]') && window.SavOffice?.spell) items.push({ icon: 'pencil', label: window.SavOffice.spell.label(), keywords: 'correttore errori dizionario spell checker grammar mistakes', run: () => window.SavOffice.spell.settings() });
    if (window.SavOffice?.ai?.can()) items.push({ icon: 'so-sparkles', label: window.SavOffice.ai.label(), keywords: 'ai ia ollama migliora riformula espandi riduci improve rephrase expand shorten', run: () => window.SavOffice.ai.open() });
    return items.length ? [{ label: l ? 'Questa pagina' : 'This page', items }] : [];
  }
  /** The caret or the selection of the text being written, put back when the search closes: the browser gives the focus back to
   *  the text with the caret at its beginning, and the action chosen worked there instead of where the person was. */
  function keepPlace(p) {
    const a = document.activeElement, s = getSelection(), r = a?.isContentEditable && s.rangeCount && a.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
    if (r) p.addEventListener('sav-hide', () => { if (document.activeElement === a && a.contains(r.startContainer) && a.contains(r.endContainer)) { const x = getSelection(); x.removeAllRanges(); x.addRange(r); } }, { once: true });
  }
  /** the palette of an editor (SavDocuments, SavPresentations), when there is one on the page */
  const own = () => [...document.querySelectorAll('sav-command')].find((x) => !('savoffice' in x.dataset));
  /**
   * The palette of an editor gets what the palette of SavOffice has: the synonyms on its actions, saving into SavDrive
   * and the other apps of the suite (each time it opens: the editor may change its actions).
   */
  function dress(o) {
    if (!o || o._soDressed) return;
    o._soDressed = true;
    const show = o.show.bind(o);
    o.show = (...a) => { if (!o.open) { extend(o); keepPlace(o); } return show(...a); };
    o.addEventListener('sav-select', (e) => { const fn = fns.get(e.detail?.value); if (fn) setTimeout(() => { try { const r = fn(); if (r?.catch) r.catch((x) => console.error(x)); } catch (x) { console.error(x); } }, 60); });
  }
  function extend(o) {
    o.querySelectorAll('optgroup[data-savoffice]').forEach((g) => g.remove());
    for (const op of o.querySelectorAll('option')) {
      op.dataset.ownKeywords ??= op.dataset.keywords || '';
      op.dataset.keywords = synonyms(op.textContent + ' ' + (op.dataset.description || ''), op.dataset.ownKeywords);
    }
    const l = it(), cur = current();
    const add = (label, items) => {
      if (!items.length) return;
      const g = document.createElement('optgroup');
      g.label = label; g.dataset.savoffice = '';
      for (const c of items) {
        const op = document.createElement('option'), id = 'so' + fns.size + '-' + Math.random().toString(36).slice(2, 6);
        op.value = id; op.textContent = c.label;
        if (c.icon) op.dataset.icon = c.icon;
        if (c.description) op.dataset.description = c.description;
        if (okKey(c.shortcut)) op.dataset.shortcut = okKey(c.shortcut);
        if (c.href) op.dataset.href = c.href; else fns.set(id, c.run);
        op.dataset.keywords = synonyms(c.label + ' ' + (c.description || ''), c.keywords || '');
        g.append(op);
      }
      o.append(g);
    };
    const known = [...o.querySelectorAll('option')].map((op) => fold(op.textContent));
    const smart = smartCommands([...known, ...groups.map(asked).flatMap((g) => (g.items || []).filter(Boolean).map((c) => fold(c.label)))]);
    // what the app tells with SavOffice.commands too (its pages, the sections of its settings), if the editor has not got it
    const fresh = (g) => ({ label: g.label, items: (g.items || []).filter((c) => c && !c.disabled && !known.includes(fold(c.label))) });
    const told = groups.map(asked).map(fresh);
    for (const g of [...(window.SavOffice?.driveCommands?.() || []).map(fresh), smart.sel, ...pageCommands(), smart.page, ...told].filter(Boolean)) add(g.label, g.items || []);
    add('SavOffice', (window.SavOffice?.appsOrdered?.() || window.SavOffice?.apps || APPS).filter((a) => a[0] !== cur && reachable(a[0])).map(appCommand(l)));
  }
  // the palettes of the editors, as soon as they are on the page
  const seen = () => document.querySelectorAll('sav-command:not([data-savoffice])').forEach(dress);
  new MutationObserver(seen).observe(document.body || document.documentElement, { childList: true }); // they are added to <body>
  seen();
  function open() {
    if (!customElements.get('sav-command')) return;
    const o = own();
    if (o) { dress(o); return o.show(); }
    pal ||= build();
    fill();
    if (!pal.open) keepPlace(pal);
    pal.show();
  }
  // heard before the page (capture): many fields keep their keys for themselves, and the search has to open from them too; the
  // palette of an editor that has the same shortcut then finds the key already answered
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.shiftKey || !(IS_MAC ? e.metaKey : e.ctrlKey) || e.key.toLowerCase() !== 'j') return;
    e.preventDefault();
    if (e.repeat) return;
    const o = own() || pal;
    if (o?.open) return o.hide();
    open();
  }, true);
  // the keys typed in the search stay in it: the page behind hears them as coming from <sav-command>, not from a field, and
  // Delete or Backspace would have acted on what is selected there (its own keys are answered inside it, before)
  const held = new WeakSet(), hold = (e) => e.stopPropagation();
  addEventListener('keydown', (e) => {
    const o = e.target instanceof Element && e.target.localName === 'sav-command' ? e.target : null;
    if (o && !held.has(o)) { held.add(o); for (const k of ['keydown', 'keypress', 'keyup']) o.addEventListener(k, hold); }
  }, true);
  window.SavOffice = Object.assign(window.SavOffice || {}, {
    commands(list) { groups = (list || []).filter(Boolean); if (pal?.open) fill(); },
    buttonsOf,
    settingsPages,
    palette: open,
    paletteKey: IS_MAC ? '⌘J' : 'Ctrl+J',
  });
})();

/*
 * SavOffice — ⌘F on a Mac, Ctrl+F elsewhere: the search of the screen, in every app of the suite. The first search field in
 * sight (the one of an open window, else the one of the header) takes the focus, with its words selected. A screen with a
 * search of its own (the find and replace of an editor, the find of a PDF) answers the keys itself and stops them. With the
 * field already focused, while writing in another one that keeps its keys, or where there is nothing to search in, the keys stay the browser's.
 * SavOffice.find() does the same from elsewhere (the frame of a message, whose keys do not reach the page): true when it found a field.
 */
(() => {
  if (window.SavOffice?.find) return;
  const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const FIELD = 'sav-input[type="search"]';
  // in sight: drawn, usable and not covered by something else (a viewer, a panel over the page)
  const reachable = (n) => {
    if (n.hasAttribute('disabled') || n.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) === false) return false;
    const r = n.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true; // scrolled away: the focus brings it back
    const at = document.elementFromPoint(x, y);
    return !at || n.contains(at);
  };
  function find() {
    const open = [...document.querySelectorAll('sav-dialog[open], sav-drawer[open]')].pop();
    const all = open ? [...open.querySelectorAll(FIELD)] : [...document.querySelectorAll(`header ${FIELD}`), ...document.querySelectorAll(FIELD)];
    const n = all.find(reachable);
    if (!n || n.contains(document.activeElement)) return false;
    n.focus();
    n.select?.();
    return true;
  }
  const onKey = (e) => {
    if (e.defaultPrevented || e.altKey || e.shiftKey || !(IS_MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) || e.key.toLowerCase() !== 'f') return;
    if (find()) e.preventDefault();
  };
  // put again at each key, so it is the last listener of the window: the apps that have a find of their own come first
  addEventListener('keydown', () => { removeEventListener('keydown', onKey); addEventListener('keydown', onKey); }, true);
  window.SavOffice = Object.assign(window.SavOffice || {}, { find });
})();

/*
 * SavOffice.bars — customising the bars of an app, the same window in every app of the suite (⋮ → Customise the bars).
 * An app describes the bars it has (the title bar, the toolbar, the status bar…: only those that exist) and what each can
 * hold; the person chooses the buttons of each bar, their order and the spaces between them, seeing the bar as it will be;
 * the app keeps the choice with the account (prefs().bars = {title: [...], tools: [...], status: [...]}) and lays out its
 * bars again, in the order of the list. Besides the ids of its buttons a list holds '|' (a separator), '_' (a fixed space)
 * and '~' (an adaptive space: it takes the room left, so what follows goes to the end).
 *
 *   SavOffice.bars.dialog({ bars: [{ id: 'tools', items: [[id, icon, label, {lock}], …], def: [id | '|' | '_' | '~', …],
 *                                    before: [[icon, label], …], after: [[icon, label], …] }, …], value: {tools: [...]}, save: async (value) => {…} })
 *     lock: always in the bar (it can be moved, not taken away); before / after: what the bar always has at its ends (the logo,
 *     the title, the ⋮ menu that opens this window, the account), drawn greyed in the preview, not in the list.
 *   SavOffice.bars.pick(saved, def, items) -> the list to show, the ids not available any more left out, the locked ones put back
 *   SavOffice.bars.layout(list) -> the same with no separator or fixed space at the ends and no two in a row (an adaptive space stays)
 *   bar ids: 'title', 'tools', 'status', 'insert', 'format' (their names come from here, in the language of the page)
 *   SavOffice.bars.attach({ title: el, tools: el, … }, open): the bars the app has laid out and its function that opens this
 *     window; the right click (a long press on phones and tablets) on one of them, or on a button of it, offers «Customise bar»
 *     in SavOffice.context, and the window opens on that bar's tab. dialog({ at }) opens it on a tab by itself.
 *   SavOffice.bars.at(target) -> { id, open } of the bar that holds target (null when none): what that menu item opens
 */
(() => {
  if (window.SavOffice?.bars) return;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const W = {
    title: ['Customise the bars', 'Personalizza le barre'], hint: ['Choose the buttons of each bar, drag them in the order you like and add spaces. It is kept with your account.', 'Scegli i pulsanti di ogni barra, trascinali nell’ordine che vuoi e aggiungi degli spazi. Resta salvato nel tuo account.'],
    bar_title: ['Title bar', 'Barra del titolo'], bar_tools: ['Toolbar', 'Barra degli strumenti'], bar_status: ['Status bar', 'Barra di stato'], bar_insert: ['Insert bar', 'Barra Inserisci'], bar_format: ['Text bar', 'Barra del testo'],
    preview: ['Preview', 'Anteprima'], title_ph: ['Title', 'Titolo'], always: ['Always in the bar', 'Sempre nella barra'],
    sep: ['Separator', 'Separatore'], gap: ['Fixed space', 'Spazio fisso'], flex: ['Adaptive space', 'Spazio adattivo'],
    add_sep: ['Separator', 'Separatore'], add_gap: ['Fixed space', 'Spazio fisso'], add_flex: ['Adaptive space', 'Spazio adattivo'], add: ['Add', 'Aggiungi'],
    flex_t: ['It takes the room left: what follows goes to the end of the bar.', 'Prende lo spazio libero: quello che segue va in fondo alla barra.'],
    reset: ['Reset', 'Ripristina'], cancel: ['Cancel', 'Annulla'], save: ['Save', 'Salva'],
    tab_file: ['File', 'File'], tab_edit: ['Edit', 'Modifica'], tab_insert: ['Insert', 'Inserisci'], tab_format: ['Format', 'Formato'], tab_view: ['View', 'Visualizza'], tab_data: ['Data', 'Dati'], tab_more: ['More', 'Altro'],
    to_grouped: ['Bars: grouped view (File, Edit, Insert…)', 'Barre: vista raggruppata (File, Modifica, Inserisci…)'], to_classic: ['Bars: classic view', 'Barre: vista classica'], tabs_l: ['Groups of tools', 'Gruppi di strumenti'],
    m_classic: ['Classic view', 'Vista classica'], m_grouped: ['Grouped view', 'Vista raggruppata'],
    view_all: ['The bars of every app of SavOffice', 'Le barre di tutte le app di SavOffice'], view_all_t: ['The view on screen: the same in every app (the editors with the File, Edit, Insert… tabs). On phones the bars stay classic.', 'La vista sullo schermo: la stessa in tutte le app (negli editor con le schede File, Modifica, Inserisci…). Sui telefoni le barre restano classiche.'], m_label: ['The buttons of this bar in', 'I pulsanti di questa barra nella'],
    m_classic_t: ['The bar under the title: short, with what you use most. What does not fit is in «…».', 'La barra sotto il titolo: breve, con quello che usi di più. Quello che non entra è in «…».'],
    m_grouped_t: ['The strip with the tabs File, Edit, Insert…: more room, so more buttons. What does not fit is in «…».', 'La fascia con le schede File, Modifica, Inserisci…: più spazio, quindi più pulsanti. Quello che non entra è in «…».'],
    more: ['More', 'Altro'],
  };
  const w = (k) => W[k][it() ? 1 : 0];
  const SPECIAL = { '|': 'sep', _: 'gap', '~': 'flex' };
  // the separators that the bars of the apps draw from these lists (class so-sep): a short line in the middle of the bar,
  // whatever the bar's padding, the height of its buttons or the place (title bar, toolbar, status bar)
  if (!document.getElementById('so-sep-css')) (document.head || document.documentElement).append(Object.assign(document.createElement('style'), { id: 'so-sep-css', textContent: '.so-sep{align-self:center!important;height:1.25rem!important;min-height:0!important;margin-top:0!important;margin-bottom:0!important;flex:none}' }));
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter((x) => x != null && x !== false)); return e; };
  const svg = (inner, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v); s.innerHTML = inner; if (cls) s.classList.add(cls); return s; };
  const GRIP = '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>';
  const MARK = { sep: '<path d="M12 4v16"/>', gap: '<path d="M4 12h16"/><path d="M4 8v8"/><path d="M20 8v8"/>', flex: '<path d="M3 12h18"/><path d="m7 8-4 4 4 4"/><path d="m17 8 4 4-4 4"/>' };
  const CSS = `.so-bars-list{--gap:.3rem}.so-bars-row{display:flex;align-items:center;gap:.7rem;padding:.45rem .6rem;border:1px solid var(--sav-color-border);border-radius:10px;background:var(--sav-color-surface)}
.so-bars-list,.so-bars-row,.so-bars-row *,.so-bars-strip,.so-bars-strip *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.so-bars-list>.so-bars-row{touch-action:pan-y!important}.so-bars-row .so-grip{touch-action:none!important;width:18px;height:18px;flex:none;cursor:grab;color:var(--sav-color-text-muted)}.so-bars-row>sav-icon,.so-bars-row>.so-mark{flex:none;width:18px;height:18px;font-size:18px;color:var(--sav-color-text-muted)}
.so-bars-row .so-name{flex:1;min-width:0}.so-bars-row .so-name small{display:block;color:var(--sav-color-text-muted);font-size:.78em}.so-bars-row.so-special{border-style:dashed;background:transparent}
.so-bars-pane{display:grid;gap:.6rem;padding-top:.6rem}.so-bars-view{display:grid;gap:.35rem;padding:.7rem .8rem;margin-bottom:.7rem;border:1px solid var(--sav-color-border);border-radius:12px;background:var(--sav-color-surface-2,transparent)}.so-bars-hint{margin:0;color:var(--sav-color-text-muted);font-size:var(--sav-font-size-sm,.85rem)}
.so-bars-adds{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem}.so-bars-adds>span{color:var(--sav-color-text-muted);font-size:.85rem;margin-right:.2rem}
.so-bars-pv{display:grid;gap:.3rem}.so-bars-pv>span{color:var(--sav-color-text-muted);font-size:.78rem;text-transform:uppercase;letter-spacing:.04em}
.so-bars-strip{display:flex;align-items:center;gap:2px;min-height:40px;padding:4px 8px;border:1px solid var(--sav-color-border);border-radius:10px;background:var(--sav-color-surface-2,var(--sav-color-surface));overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:thin;user-select:none}.so-bars-strip>*{pointer-events:none}
.so-bars-strip>.so-pi{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:7px;color:var(--sav-color-text)}.so-bars-strip>.so-pi sav-icon{font-size:17px}
.so-bars-strip>.so-pi.so-fixed{color:var(--sav-color-text-muted);opacity:.55}.so-bars-strip>.so-pt{flex:none;font-size:.78rem;font-weight:600;color:var(--sav-color-text-muted);opacity:.7;padding:0 .3rem;white-space:nowrap}
.so-bars-strip>.so-ps{flex:none;width:1px;height:20px;margin:0 4px;background:var(--sav-color-border-strong,#b9c2ad)}.so-bars-strip>.so-pg{flex:none;width:14px}.so-bars-strip>.so-pf{flex:1;min-width:14px;height:2px;margin:0 4px;background:repeating-linear-gradient(90deg,var(--sav-color-border) 0 4px,transparent 4px 8px)}`;
  const isSpecial = (k) => k in SPECIAL;
  /** The list chosen, or what the bar has at first: ids no longer there left out, the locked ones put back at their place of the default. */
  const pick = (saved, def, items) => {
    const has = new Set(items.map((i) => i[0])), list = (Array.isArray(saved) ? saved : def).filter((k) => isSpecial(k) || has.has(k));
    for (const i of items) if (i[3]?.lock && !list.includes(i[0])) { const at = def.indexOf(i[0]); list.splice(at < 0 ? list.length : Math.min(at, list.length), 0, i[0]); }
    return list;
  };
  /** No separator or space at the ends, none twice in a row (an adaptive space wins over a fixed one next to it). */
  const layout = (list) => {
    const out = [];
    for (const k of list) {
      if (isSpecial(k)) { const last = out[out.length - 1]; if (!out.length) { if (k === '~') out.push(k); continue; } /* at the start only an adaptive space means something: it pushes the bar to the end */ if (isSpecial(last)) { if (k === '~' || (k === '|' && last === '_')) out[out.length - 1] = k; continue; } out.push(k); } else if (!out.includes(k)) out.push(k);
    }
    while (out.length && isSpecial(out[out.length - 1]) && out[out.length - 1] !== '~') out.pop();
    return out;
  };
  // the bars laid out by the apps (attach): an element -> its id and the app's function that opens the window
  const reg = new WeakMap();
  /*
   * Two lists for a bar that goes into the grouped view (a «node» of SavOffice.bars.ribbon: the toolbar, the insert bar…):
   * the classic one (short: what is used most) and the grouped one (more room: at first every button of the bar). They
   * are kept side by side: prefs().bars = { tools: [...], …, ribbon: { tools: [...] } }.
   *   An item marked {more: true} ([id, icon, label, {more: true}]) is in the grouped list at first, not in the classic one.
 *   SavOffice.bars.choose(all, id, def, items, old) -> the list of that bar for the view on screen now (all: prefs().bars;
   *     old: what an older version kept, for the classic list)
   *   SavOffice.bars.grouped() -> whether the grouped view is on screen now (never on small screens)
   * When the view changes (or the strip appears) the window gets the event «savoffice-bars-mode»: the apps lay their
   * bars out again (choose gives the other list).
   */
  const rbNodes = new Set(), regEls = new Map(); let lastAll = null; // regEls: id of a bar -> its elements (attach)
  const moded = (id) => [...(regEls.get(id) || [])].some((e) => e.isConnected && [...rbNodes].some((n) => n === e || n.contains(e)));
  const ribbonDef = (def, items) => { const rest = items.map((i) => i[0]).filter((k) => !def.includes(k)); return rest.length ? [...def, '|', ...rest] : [...def]; };
  // the classic list is shorter at first: the buttons an app marks {more: true} are only in the grouped one (and in «…»)
  const classicDef = (def, items) => layout(def.filter((k) => !items.find((i) => i[0] === k)?.[3]?.more));
  const grouped = () => [...ribbons].some((r) => r.on());
  const choose = (all, id, def, items, old) => {
    lastAll = all || {};
    if (grouped() && moded(id)) return pick(all?.ribbon?.[id], ribbonDef(def, items), items);
    return pick(all?.[id] ?? old, moded(id) ? classicDef(def, items) : def, items);
  };
  const modeChanged = () => dispatchEvent(new CustomEvent('savoffice-bars-mode', { detail: { grouped: grouped() } }));
  let opening = null;
  const attach = (map, open) => { for (const [id, e] of Object.entries(map || {})) if (e && typeof open === 'function') { reg.set(e, { id, open }); if (!regEls.has(id)) regEls.set(id, new Set()); regEls.get(id).add(e); for (const x of regEls.get(id)) if (!x.isConnected && x !== e) regEls.get(id).delete(x); if (id !== 'title' && id !== 'status') overflow(e); } };

  /*
   * «…» at the end of a bar whose buttons do not all fit: what is out of sight goes into a small panel under it (the very
   * buttons, moved there while it is open, so every control works as in the bar), and the bar can still be scrolled.
   *   SavOffice.bars.overflow(el): done by attach() for every bar but the title and the status bars, and by the strip of
   *   the grouped view; the app lays its bar out as usual (the button comes back by itself).
   */
  const OV_CSS = `.so-ov-more{position:sticky!important;right:0;z-index:2;flex:none!important;margin-left:auto!important;background:var(--so-ov-bg,var(--sav-color-surface,#fff));box-shadow:-8px 0 8px -6px rgb(0 0 0 / .18),1.1rem 0 0 3px var(--so-ov-bg,var(--sav-color-surface,#fff));border-radius:8px}.so-ov-more[hidden]{display:none!important}
.so-ov-pane{position:fixed;z-index:1000;display:flex;flex-wrap:wrap;align-items:center;gap:.25rem;max-width:min(26rem,calc(100vw - 1rem));padding:.45rem;border:1px solid var(--sav-color-border,rgba(128,128,128,.3));border-radius:12px;background:var(--sav-color-surface,#fff);box-shadow:0 10px 30px rgb(0 0 0 / .22)}
.so-ov-pane>*{flex:none}.so-ov-pane>.so-sep,.so-ov-pane>.spacer,.so-ov-pane>.bgap,.so-ov-pane>.vsep{display:none!important}`;
  const ovs = new WeakSet();
  function overflow(bar) {
    if (!bar || ovs.has(bar)) return;
    ovs.add(bar);
    if (!document.getElementById('so-ov-css')) (document.head || document.documentElement).append(el('style', { id: 'so-ov-css' }, OV_CSS));
    window.Sav?.registerIcon?.('so-more-h', '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>');
    const more = el('sav-button', { class: 'so-ov-more', icon: 'so-more-h', appearance: 'ghost', variant: 'neutral', square: '', size: 'sm', label: w('more'), title: w('more'), hidden: true });
    let pane = null, moved = [], busy = false;
    const visible = () => {
      if (pane) return;
      const over = bar.scrollWidth > bar.clientWidth + 4 && bar.clientWidth > 0;
      if (more.hidden === over) more.hidden = !over;
    };
    const place = () => { if (busy) return; busy = true; if (more.parentNode !== bar || bar.lastElementChild !== more) bar.append(more); busy = false; visible(); };
    const close = () => {
      if (!pane) return;
      for (const [n, mark] of moved) if (mark.isConnected) mark.replaceWith(n); else n.remove();
      moved = []; pane.remove(); pane = null; removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc, true); removeEventListener('resize', close);
      place();
    };
    const away = (e) => { if (pane && !e.composedPath().some((x) => x === pane || x === more)) close(); };
    const esc = (e) => { if (e.key === 'Escape' && pane) { e.stopPropagation(); close(); more.focus?.(); } };
    more.addEventListener('click', () => {
      if (pane) return close();
      const box = bar.getBoundingClientRect(), mw = more.getBoundingClientRect().width + 4;
      // what is out of sight: past the button «…» on the right, or scrolled away on the left
      const out = [...bar.children].filter((n) => n !== more && n.getClientRects().length && getComputedStyle(n).display !== 'none' && (() => { const r = n.getBoundingClientRect(); return r.right > box.right - mw + 1 || r.left < box.left - 1; })());
      if (!out.length) return;
      busy = true;
      pane = el('div', { class: 'so-ov-pane', role: 'toolbar', 'aria-label': w('more') });
      for (const n of out) { const mark = document.createComment('so-ov'); n.replaceWith(mark); moved.push([n, mark]); pane.append(n); }
      document.body.append(pane);
      const r = more.getBoundingClientRect(), pw = pane.getBoundingClientRect().width;
      pane.style.top = Math.round(r.bottom + 4) + 'px';
      pane.style.left = Math.round(Math.max(8, Math.min(innerWidth - pw - 8, r.right - pw))) + 'px';
      busy = false;
      addEventListener('pointerdown', away, true); addEventListener('keydown', esc, true); addEventListener('resize', close);
    });
    // the app lays the bar out again (or scrolls it): the button stays last, shown only when something does not fit
    new MutationObserver(() => { if (!busy && !pane) place(); }).observe(bar, { childList: true });
    if ('ResizeObserver' in window) new ResizeObserver(visible).observe(bar);
    bar.addEventListener('scroll', visible, { passive: true });
    place();
    requestAnimationFrame(visible);
  }
  const at = (target) => {
    for (let n = target; n; n = n.parentElement || n.getRootNode?.().host) {
      const r = reg.get(n);
      if (r) return { id: r.id, open: () => { opening = r.id; try { r.open(r.id); } finally { opening = null; } } };
    }
    return null;
  };
  function dialog({ bars, value = {}, save, at: start = opening }) {
    if (!document.getElementById('so-bars-css')) document.head.append(el('style', { id: 'so-bars-css' }, CSS));
    const lists = {}, strips = {};
    // a bar of the grouped view has two lists (classic, grouped): each bar of the window becomes one list (key) or two
    const g0 = grouped(), all = lastAll || {};
    for (const bar of bars) {
      bar.key = bar.id;
      if (!moded(bar.id)) continue;
      const rdef = ribbonDef(bar.def, bar.items);
      bar.twin = { ...bar, key: bar.id + '@r', def: rdef, twin: null, isRibbon: true };
      bar.def = classicDef(bar.def, bar.items);
      bar.cls = g0 ? pick(all[bar.id], bar.def, bar.items) : value[bar.id];
      bar.twin.cls = g0 ? value[bar.id] : pick(all.ribbon?.[bar.id], rdef, bar.items);
      bar.showing = g0 ? 'r' : 'c';
    }
    const row = (bar, k, on) => {
      const sp = SPECIAL[k], it0 = sp ? null : bar.items.find((x) => x[0] === k), lock = !!it0?.[3]?.lock, name = sp ? w(sp) : it0[2];
      const sw = el('sav-switch', { size: 'sm', checked: on || lock || null, disabled: lock || null, 'aria-label': name });
      sw.addEventListener('change', () => draw(bar));
      return el('div', { class: 'so-bars-row' + (sp ? ' so-special' : ''), 'data-id': k }, svg(GRIP, 'so-grip'), sp ? svg(MARK[sp], 'so-mark') : el('sav-icon', { name: it0[1] }),
        el('span', { class: 'so-name' }, name, sp === 'flex' ? el('small', {}, w('flex_t')) : lock ? el('small', {}, w('always')) : null), sw);
    };
    const chosen = (bar) => [...lists[bar.key].querySelectorAll('.so-bars-row')].filter((r) => r.querySelector('sav-switch').checked).map((r) => r.dataset.id);
    /** The bar as it will be: its buttons in order, the spaces, and greyed what it always has at its ends. */
    const draw = (bar) => {
      // what the bar always has (the logo, the title, ⋮, the account), greyed; the title as a word, not the name of this file
      const fixed = (x) => (x[0] ? el('span', { class: 'so-pi so-fixed', title: x[1] }, el('sav-icon', { name: x[0] })) : el('span', { class: 'so-pt' }, w('title_ph')));
      strips[bar.key].replaceChildren(...(bar.before || []).map(fixed), ...layout(chosen(bar)).map((k) => {
        if (k === '|') return el('span', { class: 'so-ps' });
        if (k === '_') return el('span', { class: 'so-pg' });
        if (k === '~') return el('span', { class: 'so-pf' });
        const x = bar.items.find((i) => i[0] === k); return el('span', { class: 'so-pi', title: x[2] }, el('sav-icon', { name: x[1] }));
      }), ...(bar.after || []).map(fixed));
    };
    const paint = (bar, order) => { lists[bar.key].replaceChildren(...order.map((k) => row(bar, k, true)), ...bar.items.filter((x) => !order.includes(x[0])).map((x) => row(bar, x[0], false))); draw(bar); };
    const paneOf = (bar) => {
      const list = (lists[bar.key] = el('sav-sortable', { class: 'so-bars-list', handle: '.so-grip', 'aria-label': w('bar_' + bar.id) }));
      strips[bar.key] = el('div', { class: 'so-bars-strip', role: 'img', 'aria-label': w('preview') + ' · ' + w('bar_' + bar.id) });
      new MutationObserver(() => draw(bar)).observe(list, { childList: true }); // dragged: the preview follows
      paint(bar, pick(bar.cls !== undefined ? bar.cls : value[bar.id], bar.def, bar.items));
      const add = (k, label) => { const b = el('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral' }, label); b.addEventListener('click', () => { const on = [...list.querySelectorAll('.so-bars-row')].filter((r) => r.querySelector('sav-switch').checked).pop(), r = row(bar, k, true); if (on) on.after(r); else list.prepend(r); r.scrollIntoView({ block: 'nearest' }); }); return b; }; // after the last button shown: there it is seen, and dragged from there
      return el('div', { class: 'so-bars-pane' + (bar.twin !== undefined ? ' so-bars-mode' : '') }, el('div', { class: 'so-bars-pv' }, el('span', {}, w('preview')), strips[bar.key]), list,
        el('div', { class: 'so-bars-adds' }, el('span', {}, w('add')), add('|', w('add_sep')), add('_', w('add_gap')), add('~', w('add_flex'))));
    };
    const panes = bars.map((bar) => {
      if (!bar.twin) return paneOf(bar);
      // the two views of this bar, chosen with a switch: each with its own buttons
      const pc = paneOf(bar), pr = paneOf(bar.twin), note = el('p', { class: 'so-bars-hint' });
      const show = (m) => { bar.showing = m; pc.hidden = m !== 'c'; pr.hidden = m !== 'r'; note.textContent = w(m === 'r' ? 'm_grouped_t' : 'm_classic_t'); };
      const sw = el('sav-radio-group', { appearance: 'buttons', size: 'sm', value: bar.showing, label: w('m_label'), 'aria-label': w('m_label') },
        el('sav-radio', { value: 'c' }, w('m_classic')), el('sav-radio', { value: 'r' }, w('m_grouped')));
      sw.addEventListener('change', () => show(sw.value === 'r' ? 'r' : 'c'));
      bar.sw = sw;
      show(bar.showing);
      return el('div', { class: 'so-bars-pane' }, sw, note, pc, pr);
    });
    const tabs = bars.length > 1 ? el('sav-tabs', { active: bars.some((b) => b.id === start) ? start : null }, bars.map((bar, i) => el('sav-tab', { name: bar.id, label: w('bar_' + bar.id) }, panes[i]))) : panes[0];
    const err = el('sav-alert', { variant: 'danger', hidden: true });
    const current = () => (bars.length > 1 ? bars.find((b) => b.id === tabs.active) || bars[0] : bars[0]);
    const btn = (label, o, run) => { const b = el('sav-button', { slot: 'footer', ...o }, label); b.addEventListener('click', run); return b; };
    // the view of the bars, one choice for every app of the suite (localStorage savoffice-bars-mode: the same site)
    const view = el('sav-radio-group', { appearance: 'buttons', size: 'sm', value: mode(), label: w('view_all'), 'aria-label': w('view_all') },
      el('sav-radio', { value: 'classic' }, w('m_classic')), el('sav-radio', { value: 'grouped' }, w('m_grouped')));
    view.addEventListener('change', () => { setMode(view.value === 'grouped' ? 'grouped' : 'classic'); for (const bar of bars) if (bar.twin && bar.sw) bar.sw.value = grouped() ? 'r' : 'c', bar.sw.dispatchEvent(new Event('change')); });
    const viewBox = el('div', { class: 'so-bars-view' }, view, el('p', { class: 'so-bars-hint' }, w('view_all_t')));
    const d = el('sav-dialog', { label: w('title'), 'sheet-on-mobile': true, style: '--width:min(34rem, calc(100vw - 2rem))' }, viewBox, el('p', { class: 'so-bars-hint' }, w('hint')), tabs, err,
      btn(w('reset'), { appearance: 'outline', variant: 'neutral' }, () => { let b = current(); if (b.twin && b.showing === 'r') b = b.twin; paint(b, pick(null, b.def, b.items)); }),
      btn(w('cancel'), { appearance: 'outline', variant: 'neutral' }, () => d.hide()),
      btn(w('save'), { appearance: 'solid', variant: 'primary' }, async (e) => {
        const b = e.currentTarget; if (b.loading) return; b.loading = true; err.hidden = true;
        const out = {};
        for (const bar of bars) {
          out[bar.id] = chosen(bar);
          if (bar.twin) out.ribbon = { ...(out.ribbon || all.ribbon || {}), [bar.id]: chosen(bar.twin) };
        }
        try { await save(out); d.hide(); } catch (x) { err.textContent = x?.message || String(x); err.hidden = false; } finally { b.loading = false; }
      }));
    d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
    return d;
  }

  // ---------------------------------------------------------------- the grouped view of the bars
  /*
   * Two ways of seeing the bars of an editor, the same choice for every app of the suite in this browser (localStorage
   * savoffice-bars-mode): «classic» (the bars where each app has them) and «grouped»: one strip under the title bar with
   * the tabs File · Edit · Insert · Format · View · More, each showing its tools. A tab holds a bar the app already has
   * (node: it moves into the strip while its tab is open and goes back to its place in the classic view) or a list of
   * actions (items: () => [[icon, label, run, {disabled}] | '-']), drawn as buttons with their names.
   *   SavOffice.bars.ribbon({ before: el, tabs: [{id, label?, node} | {id, label?, items}], start: id }) -> { apply(), show(id), refresh(), remove() }
   *     before: the strip is put right before this element; ids with a name of their own: file, edit, insert, format, view, data, more
   *   SavOffice.bars.mode() -> 'classic' | 'grouped'; setMode(m); modeItem() -> {icon, label, run} for the ⋮ menu of the app
   * Small screens keep the classic view (their bars are already short, and the tools live in the bottom bar).
   */
  const MODE = 'savoffice-bars-mode', ribbons = new Set();
  const RB_CSS = `.so-rb{display:flex;flex-direction:column;background:var(--sav-color-surface,#fff);border-bottom:1px solid var(--sav-color-border,rgba(128,128,128,.25));min-width:0}.so-rb[hidden]{display:none}
.so-rb-tabs{display:flex;gap:.1rem;padding:.2rem .6rem 0;overflow-x:auto;scrollbar-width:none}.so-rb-tabs button{all:unset;cursor:pointer;padding:.28rem .8rem;font-size:.84rem;white-space:nowrap;border-radius:.5rem .5rem 0 0;color:var(--sav-color-text-muted,#667);border-bottom:2px solid transparent}
.so-rb-tabs button:hover,.so-rb-tabs button:focus-visible{color:inherit;background:var(--sav-color-surface-2,rgba(128,128,128,.12))}.so-rb-tabs button[aria-selected=true]{color:inherit;font-weight:600;border-bottom-color:var(--sav-color-primary,#36c)}
.so-rb-body{display:flex;align-items:center;gap:.15rem;padding:.25rem .6rem;min-height:2.6rem;overflow-x:auto;scrollbar-width:thin;min-width:0}.so-rb-body>*{flex:none}.so-rb-body>.so-rb-node{flex:1 1 auto;min-width:0;border:0!important;padding-left:0!important;padding-right:0!important;background:none!important;box-shadow:none!important;position:static!important}`;
  const mode = () => { try { return localStorage.getItem(MODE) === 'grouped' ? 'grouped' : 'classic'; } catch { return 'classic'; } };
  function setMode(m) { try { localStorage.setItem(MODE, m === 'grouped' ? 'grouped' : 'classic'); } catch { /* private mode: for this page only */ } for (const r of ribbons) r.apply(m === 'grouped' ? 'grouped' : 'classic'); }
  let wasGrouped = null; // the apps lay their bars out again when the view on screen changes (choose gives the other list)
  const told = () => { const g = grouped(); if (g !== wasGrouped) { wasGrouped = g; modeChanged(); } };
  // the icon of the grouped view (Lucide «layout-panel-top»-like, ISC licence): registered by whichever asks first, the item of
  // the ⋮ menu or the ribbon, so no app asks savcomponents.com for icons/so-rb.svg
  const rbIcon = () => window.Sav?.registerIcon?.('so-rb', '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 3v6"/><path d="M15 3v6"/>');
  const modeItem = () => { rbIcon(); return { icon: 'so-rb', label: w(mode() === 'grouped' ? 'to_classic' : 'to_grouped'), run: () => setMode(mode() === 'grouped' ? 'classic' : 'grouped') }; };
  function ribbon({ before, tabs, start }) {
    if (!document.getElementById('so-rb-css')) document.head.append(el('style', { id: 'so-rb-css' }, RB_CSS));
    rbIcon();
    tabs = tabs.filter(Boolean);
    const head = el('div', { class: 'so-rb-tabs', role: 'tablist', 'aria-label': w('tabs_l') }), body = el('div', { class: 'so-rb-body', role: 'toolbar' }), keep = el('div', { hidden: true });
    const root = el('div', { class: 'so-rb', hidden: true }, head, body, keep);
    before.parentNode.insertBefore(root, before);
    const homes = new Map(); // a bar of the app -> where it lives in the classic view
    for (const t of tabs) if (t.node) { homes.set(t.node, { parent: t.node.parentNode, next: t.node.nextSibling }); rbNodes.add(t.node); }
    overflow(body); // a tab of actions too long for the strip: «…»
    let cur = tabs.some((t) => t.id === start) ? start : tabs[0].id, forced = null, busy = false;
    const small = matchMedia('(max-width: 760px)');
    const on = () => (forced || mode()) === 'grouped' && !small.matches;
    const home = (n) => { const h = homes.get(n); n.classList.remove('so-rb-node'); if (h.parent && n.parentNode !== h.parent) h.parent.insertBefore(n, h.next && h.next.parentNode === h.parent ? h.next : null); };
    const buttons = (list) => (list || []).filter(Boolean).map((x) => {
      if (x === '-') return el('i', { class: 'so-sep', style: 'width:1px;background:var(--sav-color-border,rgba(128,128,128,.3));margin:0 .3rem' });
      if (x instanceof Node) return x;
      const [icon, label, run, o] = x, b = el('sav-button', { size: 'sm', appearance: 'ghost', variant: o?.danger ? 'danger' : 'neutral', icon: icon || null, disabled: o?.disabled || null, title: label }, label);
      b.addEventListener('click', () => { const r = run?.(); if (r?.catch) r.catch(() => {}); });
      return b;
    });
    function apply(m) {
      if (m) forced = null;
      busy = true;
      const grouped = on();
      root.hidden = !grouped;
      document.documentElement.classList.toggle('so-bars-grouped', grouped);
      if (!grouped) { for (const n of homes.keys()) home(n); body.replaceChildren(); busy = false; queueMicrotask(told); return; }
      const t = tabs.find((x) => x.id === cur) || tabs[0];
      head.replaceChildren(...tabs.map((x) => { const b = el('button', { type: 'button', role: 'tab', 'aria-selected': x === t ? 'true' : 'false' }, x.label || w('tab_' + x.id)); b.addEventListener('click', () => show(x.id)); return b; }));
      for (const n of homes.keys()) if (n !== t.node) { n.classList.remove('so-rb-node'); keep.append(n); }
      if (t.node) { t.node.classList.add('so-rb-node'); body.replaceChildren(t.node); } else body.replaceChildren(...buttons(t.items?.()));
      busy = false;
      queueMicrotask(told);
    }
    function show(id) { cur = id; apply(); }
    // the app laid its bars out again and put one back in its place: into the strip again
    const mo = new MutationObserver(() => { if (!busy && on() && [...homes].some(([n, h]) => n.parentNode === h.parent)) apply(); });
    for (const p of new Set([...homes.values()].map((h) => h.parent).filter(Boolean))) mo.observe(p, { childList: true });
    const again = () => apply();
    small.addEventListener?.('change', again);
    const api = { apply, show, on, refresh: () => { if (on() && !(tabs.find((x) => x.id === cur) || tabs[0]).node) apply(); }, el: root, remove() { mo.disconnect(); small.removeEventListener?.('change', again); for (const n of homes.keys()) { rbNodes.delete(n); if (n.isConnected || homes.get(n).parent?.isConnected) home(n); } root.remove(); ribbons.delete(api); document.documentElement.classList.remove('so-bars-grouped'); wasGrouped = null; } };
    ribbons.add(api);
    apply();
    return api;
  }
  window.SavOffice = Object.assign(window.SavOffice || {}, { bars: { dialog, pick, layout, attach, at, name: (id) => w('bar_' + id), menuLabel: () => w('title'), ribbon, mode, setMode, modeItem, choose, grouped, overflow } });
})();

/*
 * SavOffice.home — the sections of the home of an app (its side menu and, on phones and tablets, the bar at the bottom):
 * which ones are pinned and in which order, chosen in the settings of the app (the same window in every app of the suite).
 * The sections not pinned are still there: under «More sections» at the end of the side menu (folded, open only while one
 * of them is the place on screen) and under «More» of the bar at the bottom.
 * It is kept with the SavOffice account (users.home_layout, ../../identity/suite.php; read and written through suite.home and
 * suite.home.set, which live next to suite.order in savschedules/api) and in this browser (localStorage savoffice-home), to draw at once and for whoever is not signed in; signed in, the account's wins.
 *   defs, the sections an app has, in its own order: [{ id, icon, label, off: true (not pinned until chosen: Recent, in every
 *   app but SavDrive), keep: true (always pinned: the main place of the app; it can still be moved) }]
 *   SavOffice.home.split(app, defs) -> { pinned, other }: the defs in the order chosen (a section new to the app goes at its place of defs);
 *     an app that draws its side by itself sets el.soHome = {app, defs, id} on each section (id null on its «More sections»)
 *     for the right click
 *   SavOffice.home.menu(app, defs, make, current) -> the items of the side menu: make(def) -> a sav-menu-item for each pinned
 *     section, then «More sections» with the others in its submenu (sav-select reaches the menu as from any other item)
 *     The right click (a long press) on one of them opens it, pins it or moves it to «More sections», or opens the window;
 *     on «More sections» it expands or collapses it (SavOffice.context). The order is changed in the window. An app with a right click of its own on the side menu adds
 *     SavOffice.home.context(target, {open: false}) -> those items (without «Open» when it has its own), or null when
 *     target is not a section.
 *   SavOffice.home.bar(app, defs) -> { defs, max }: what bottomNav gets (items in this order, max): the pinned in the bar, the others under «More»
 *   SavOffice.home.dialog(app, defs) -> the window. Any change (here, in another tab, from the account) reaches the window as
 *     the event «savoffice-home» ({detail: {app}}): the app draws its home again.
 *   SavOffice.home.text(k) -> 'title' | 'label' | 'help' | 'customise' | 'more', in the language of the page, and
 *   SavOffice.home.icon() -> the name of its icon: the row of the settings that opens the window
 * Kept per app: {o: [ids in order], h: [ids not pinned], s: [ids pinned that are off at first]}; nothing kept: the app's own.
 */
(() => {
  if (window.SavOffice?.home) return;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const W = {
    title: ['Customise the home', 'Personalizza la home'], customise: ['Customise', 'Personalizza'],
    label: ['Sections of the home', 'Sezioni della home'], more: ['More sections', 'Altre sezioni'],
    help: ['Which sections are pinned in the side menu (and in the bar at the bottom on phones), and in which order: Recent, Favourites, Shared… The others are under «More sections».', 'Quali sezioni sono fissate nel menu laterale (e nella barra in basso sui telefoni), e in che ordine: Recenti, Speciali, Condivisi… Le altre sono in «Altre sezioni».'],
    hint: ['Pin the sections you use and drag them in the order you like; the others stay under «More sections», at the end of the menu. It is kept with your account.', 'Fissa le sezioni che usi e trascinale nell’ordine che preferisci; le altre restano in «Altre sezioni», in fondo al menu. Resta salvato nel tuo account.'],
    settings: ['Settings', 'Impostazioni'], always: ['Always pinned', 'Sempre fissata'], pin: ['Pinned', 'Fissata'], reset: ['Reset', 'Ripristina'], cancel: ['Cancel', 'Annulla'], save: ['Save', 'Salva'], order: ['Sections of the home', 'Sezioni della home'],
    open: ['Open', 'Apri'], new_tab: ['Open in a new tab', 'Apri in una nuova scheda'], expand: ['Expand', 'Espandi'], collapse: ['Collapse', 'Comprimi'], pin_it: ['Pin to the menu', 'Fissa nel menu'], unpin_it: ['Move to «More sections»', 'Sposta in «Altre sezioni»'], customise_more: ['Customise the home…', 'Personalizza la home…'],
  };
  const w = (k) => W[k][it() ? 1 : 0];
  const KEY = 'savoffice-home';
  const ID = /^[a-z0-9_-]{1,24}$/;
  const ids = (l) => (Array.isArray(l) ? l.filter((x, i) => typeof x === 'string' && ID.test(x) && l.indexOf(x) === i).slice(0, 40) : []);
  const clean = (x) => (x && typeof x === 'object' ? { o: ids(x.o), h: ids(x.h), s: ids(x.s) } : null);
  let all = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } })();
  const keepHere = () => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode: for this page only */ } };
  const told = (app) => dispatchEvent(new CustomEvent('savoffice-home', { detail: { app } }));
  const base = () => new URL('../', location.href.split('#')[0]);
  const acc = (r) => new URL('savschedules/api/?r=' + r, base()).href;
  let csrf = null, signed = false, pulled = null;
  const same = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
  /** the choice of the account, once a page: what differs from this browser's is drawn again */
  const pull = () => pulled || (pulled = fetch(acc('suite.home'), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).then((d) => {
    signed = !!d && d.layout !== null && d.layout !== undefined; csrf = d?.csrf || null;
    if (!signed) return;
    const got = d.layout && typeof d.layout === 'object' ? d.layout : {};
    const apps = new Set([...Object.keys(all), ...Object.keys(got)]);
    const changed = [...apps].filter((a) => !same(clean(all[a]), clean(got[a])));
    if (!changed.length) return;
    all = {}; for (const [a, x] of Object.entries(got)) { const c = clean(x); if (c) all[a] = c; }
    keepHere();
    changed.forEach(told);
  }).catch(() => {}));
  const push = (app) => {
    if (!signed || !csrf) return Promise.resolve();
    return fetch(acc('suite.home.set'), { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ app, home: all[app] || null }) }).catch(() => {});
  };
  // another tab of this browser chose
  addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    let now = {}; try { now = JSON.parse(e.newValue || '{}') || {}; } catch { /* */ }
    const apps = new Set([...Object.keys(all), ...Object.keys(now)]), changed = [...apps].filter((a) => !same(all[a], now[a]));
    all = now; changed.forEach(told);
  });

  /** every section of the app in the order chosen, each with whether it is shown */
  function layout(app, defs) {
    const k = clean(all[app]) || { o: [], h: [], s: [] }, has = new Set(defs.map((d) => d.id));
    const order = k.o.filter((x) => has.has(x));
    // a section not in the order kept (new to the app): right after the one before it in the app's own order
    defs.forEach((d, i) => {
      if (order.includes(d.id)) return;
      let at = 0;
      for (let j = i - 1; j >= 0; j--) { const p = order.indexOf(defs[j].id); if (p >= 0) { at = p + 1; break; } }
      order.splice(at, 0, d.id);
    });
    return order.map((x) => { const d = defs.find((y) => y.id === x); return { ...d, on: !!d.keep || (d.off ? k.s.includes(x) : !k.h.includes(x)) }; });
  }
  /*
   * «Settings» is a section of every app, as in SavChats: not pinned at first, so it waits under «More sections» (and under
   * «More» of the bar at the bottom) until it is pinned. It opens the settings of the app, #/settings in every app; an app
   * with a section «settings» of its own keeps it. Its item in the side menu is made here and opened here: the app never
   * hears it chosen. The apps that make their links from a section build #/settings from it (id, v, to, href).
   */
  const SET = 'settings', SET_URL = '#/settings';
  const withSettings = (defs) => (!Array.isArray(defs) || defs.some((d) => d.id === SET) ? defs
    : [...defs, { id: SET, v: SET, to: SET_URL, href: SET_URL, icon: 'settings', label: w('settings'), off: true, soSettings: true }]);
  const openSettings = () => { location.hash = SET_URL; };
  // «More sections» only opens its submenu: it is not a place, the app never hears it chosen; neither does it hear «Settings»
  addEventListener('sav-select', (e) => {
    if (e.detail?.value === 'so-hm-more') { e.stopImmediatePropagation(); return; }
    if (e.detail?.value !== SET) return;
    const mine = e.composedPath().some((n) => n?.soSettings) || !!e.target?.querySelector?.('sav-menu-item[value="settings"]')?.soSettings;
    if (mine) { e.stopImmediatePropagation(); openSettings(); }
  }, true);
  const split = (app, defs) => { pull(); ctx(); const l = layout(app, withSettings(defs)); return { pinned: l.filter((d) => d.on), other: l.filter((d) => !d.on) }; };
  /** the side menu: the pinned sections, then «More sections» (folded unless the place on screen is one of them) */
  function menu(app, defs, make, current) {
    ctx();
    defs = withSettings(defs);
    // «Settings» added here: its item is made here too (the app's make knows only its own sections)
    const own = (d) => { const x = el('sav-menu-item', { value: SET, current: current === SET || null }, el('sav-icon', { slot: 'prefix', name: d.icon }), d.label); x.soSettings = true; return x; };
    const tag = (d) => { const x = d.soSettings ? own(d) : make(d); if (x) x.soHome = { app, defs, id: d.id }; return x; };
    const { pinned, other } = split(app, defs), out = pinned.map(tag);
    if (other.length) { // nothing left out: no «More sections»
      const sub = el('sav-menu', { slot: 'submenu', label: w('more') }, other.map(tag));
      // its arrow says what a press does: down while folded (it opens below), up while open (it folds back)
      const more = el('sav-menu-item', { class: 'so-hm-more', value: 'so-hm-more', 'icon-collapsed': 'chevron-down', 'icon-expanded': 'chevron-up', open: other.some((d) => d.id === current) || null }, el('sav-icon', { slot: 'prefix', name: 'so-hm-more' }), w('more'), sub);
      more.soHome = { app, defs, id: null };
      out.push(more);
      window.Sav?.registerIcon?.('so-hm-more', '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>');
    }
    return out;
  }
  /** the bar at the bottom: the pinned sections in it (four and «More» at most), the others under «More» */
  const bar = (app, defs) => { const { pinned, other } = split(app, defs); return { defs: [...pinned, ...other], max: other.length ? Math.min(5, pinned.length + 1) : 5 }; };

  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter((x) => x != null && x !== false)); return e; };
  const GRIP = '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>';
  const grip = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'so-hm-grip' })) s.setAttribute(k, v); s.innerHTML = GRIP; return s; };
  const CSS = `.so-hm-list{--gap:.3rem}.so-hm-row{display:flex;align-items:center;gap:.7rem;padding:.45rem .6rem;border:1px solid var(--sav-color-border);border-radius:10px;background:var(--sav-color-surface)}
.so-hm-list,.so-hm-row,.so-hm-row *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.so-hm-list>.so-hm-row{touch-action:pan-y!important}.so-hm-row .so-hm-grip{touch-action:none!important;width:18px;height:18px;flex:none;cursor:grab;color:var(--sav-color-text-muted)}
.so-hm-row>sav-icon{flex:none;font-size:18px;color:var(--sav-color-text-muted)}.so-hm-row .so-hm-name{flex:1;min-width:0}.so-hm-row .so-hm-name small{display:block;color:var(--sav-color-text-muted);font-size:.78em}
.so-hm-row:not(.on) .so-hm-name,.so-hm-row:not(.on)>sav-icon{opacity:.55}.so-hm-hint{margin:0 0 .7rem;color:var(--sav-color-text-muted);font-size:var(--sav-font-size-sm,.85rem)}`;

  /** keeps a layout ([{id, on}] in order) for the app, here and with the account, and tells the window */
  async function keep(app, defs, rows) {
    const o = rows.map((r) => r.id), def = (x) => defs.find((y) => y.id === x);
    const k = { o, h: rows.filter((r) => !r.on && !def(r.id)?.off && !def(r.id)?.keep).map((r) => r.id), s: rows.filter((r) => r.on && def(r.id)?.off).map((r) => r.id) };
    // the app's own order and choice: nothing to keep
    if (!k.h.length && !k.s.length && o.join() === defs.map((x) => x.id).join()) delete all[app]; else all[app] = k;
    keepHere();
    told(app);
    await pull(); await push(app);
  }
  /*
   * The right click (a long press) on a section of the side menu: open it, pin it or move it to «More sections», or open
   * the window (where the order is changed); on «More sections», expand or collapse it. The items made by menu() carry what they belong to (soHome).
   */
  let ctxOn = false;
  const ctx = () => {
    if (ctxOn) return;
    ctxOn = true;
    window.Sav?.registerIcon?.('so-hm-pin', '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>');
    window.Sav?.registerIcon?.('so-hm-pin-off', '<path d="M12 17v5"/><path d="M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89"/><path d="m2 2 20 20"/><path d="M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11"/>');
    window.Sav?.registerIcon?.('so-hm-up', '<path d="m18 15-6-6-6 6"/>');
    window.Sav?.registerIcon?.('so-hm-down', '<path d="m6 9 6 6 6-6"/>');
    window.Sav?.registerIcon?.('so-hm-open', '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>');
    window.SavOffice?.context?.add?.(forTarget);
  };
  /** what the right click on a section offers (null: not a section of a home) */
  function forTarget(target, { open: withOpen = true } = {}) {
    let n = target;
    while (n && !n.soHome) n = n.parentElement || n.getRootNode?.().host;
    if (!n) return null;
    const { app, id } = n.soHome, defs = withSettings(n.soHome.defs), open = [icon(), w('customise_more'), () => dialog(app, defs)];
    // «More sections» itself: open or fold it
    if (!id) return [n.open ? ['so-hm-up', w('collapse'), () => { n.open = false; }] : ['so-hm-down', w('expand'), () => { n.open = true; }], '-', open];
    const l = layout(app, defs), me = l.find((d) => d.id === id);
    if (!me) return [open];
    // a section with a menu of its own (el.soMenu: the app says how it is opened) keeps it; the others are opened here, as
    // when they are chosen, and a section that is a link also in a new tab
    for (let x = target; x && withOpen; x = x.parentElement || x.getRootNode?.().host) { if (typeof x.soMenu === 'function') withOpen = false; if (x === n) break; }
    const href = withOpen && (n.getAttribute('href') || n.closest?.('a[href]')?.getAttribute('href'));
    // after the section's own menu, if it has one (SavOffice.context: x.after)
    return Object.assign([
      withOpen ? ['so-hm-open', w('open'), () => n.click()] : null,
      href ? ['so-app-window', w('new_tab'), () => window.open(new URL(href, location.href).href, '_blank', 'noopener')] : null, withOpen ? '-' : null,
      me.keep ? null : me.on ? ['so-hm-pin-off', w('unpin_it'), () => { me.on = false; keep(app, defs, l); }] : ['so-hm-pin', w('pin_it'), () => { me.on = true; keep(app, defs, l); }],
      open,
    ].filter(Boolean), { after: true });
  }

  function dialog(app, defs) {
    defs = withSettings(defs);
    if (!document.getElementById('so-hm-css')) document.head.append(el('style', { id: 'so-hm-css' }, CSS));
    const list = el('sav-sortable', { class: 'so-hm-list', handle: '.so-hm-grip', 'aria-label': w('order') });
    const row = (d) => {
      const sw = el('sav-switch', { size: 'sm', checked: d.on || d.keep || null, disabled: d.keep || null, 'aria-label': w('pin') + ': ' + d.label, title: w('pin') });
      const r = el('div', { class: 'so-hm-row' + (d.on || d.keep ? ' on' : ''), 'data-id': d.id }, grip(), el('sav-icon', { name: d.icon || 'circle' }),
        el('span', { class: 'so-hm-name' }, d.label, d.keep ? el('small', {}, w('always')) : null), sw);
      sw.addEventListener('change', () => r.classList.toggle('on', !!sw.checked));
      // without dragging (keyboard, a screen reader): Alt + the arrows move the row
      r.tabIndex = 0;
      r.setAttribute('aria-label', d.label);
      r.addEventListener('keydown', (e) => {
        if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        e.preventDefault();
        const to = e.key === 'ArrowUp' ? r.previousElementSibling : r.nextElementSibling?.nextElementSibling;
        if (e.key === 'ArrowUp' && !to) return;
        list.insertBefore(r, to || null); r.focus();
      });
      return r;
    };
    const paint = (l) => list.replaceChildren(...l.map(row));
    paint(layout(app, defs));
    const btn = (label, o, run) => { const b = el('sav-button', { slot: 'footer', ...o }, label); b.addEventListener('click', run); return b; };
    const d = el('sav-dialog', { label: w('title'), 'sheet-on-mobile': true, style: '--width:min(30rem, calc(100vw - 2rem))' }, el('p', { class: 'so-hm-hint' }, w('hint')), list,
      btn(w('reset'), { appearance: 'outline', variant: 'neutral' }, () => paint(defs.map((x) => ({ ...x, on: !!x.keep || !x.off })))),
      btn(w('cancel'), { appearance: 'outline', variant: 'neutral' }, () => d.hide()),
      btn(w('save'), { appearance: 'solid', variant: 'primary' }, async (e) => {
        const b = e.currentTarget; if (b.loading) return; b.loading = true;
        const rows = [...list.querySelectorAll('.so-hm-row')].map((r) => ({ ...defs.find((y) => y.id === r.dataset.id), on: !!r.querySelector('sav-switch').checked }));
        await keep(app, defs, rows);
        b.loading = false; d.hide();
      }));
    d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
    return d;
  }
  /** the icon of the row in the settings (registered on first use: SavComponents may come after this script) */
  const icon = () => { window.Sav?.registerIcon?.('so-hm-list', '<path d="M10 12h11"/><path d="M10 18h11"/><path d="M10 6h11"/><path d="M4 10h2"/><path d="M4 6h1v4"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>'); return 'so-hm-list'; };
  window.SavOffice = Object.assign(window.SavOffice || {}, { home: { split, menu, bar, dialog, icon, text: w, context: forTarget } });
})();

/*
 * SavOffice.lists — what the person took out of the lists of an app (My documents, My PDFs, My notebooks…) without deleting it.
 *   Remove from the list: out until it is opened again, from wherever (its link, SavDrive, «Hidden»…)
 *   Always hide this item: out for good, opened or not
 * Both are found again under «Hidden (n)», in the title of the list, and can be put back from there. Nothing happens to the item.
 * Kept with the SavOffice account (hidden_items, ../../identity/suite.php; suite.hidden and suite.hidden.set in savschedules/api)
 * and in this browser (localStorage savoffice-hidden: to draw at once; what could not be sent, offline, goes the next time).
 *   const LS = SavOffice.lists(app, draw)  draw: the list again, when something changes (here, in another tab, from the account)
 *   LS.pick(list, on = true, id = (x) => x.id) -> the items to show now: without the hidden ones, or only those («Hidden»
 *     pressed). on: false for the lists where everything shows (the favourites, the trash, the archive)
 *   LS.button() -> «Hidden (n)» or «Back to the list» for the title of the list just picked; null when there is nothing
 *   LS.only() -> «Hidden» is pressed: the home shows only those, under LS.title()
 *   LS.out(list, id) -> the items without the hidden ones (the search of the commands)
 *   LS.into(menu, id, name) -> the menu of an item with its entries, before the last group (Move to trash)
 *   LS.stop() -> the home is left
 * An item opened (OPENS: the address of each app) that was only removed is back in the list.
 */
(() => {
  if (window.SavOffice?.lists) return;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const W = {
    once: ['Remove from the list', 'Rimuovi dalla lista'], always: ['Always hide this item', 'Nascondi sempre questo elemento'], show: ['Show in the list again', 'Mostra di nuovo nella lista'],
    hidden: ['Hidden ({n})', 'Nascosti ({n})'], title: ['Hidden', 'Nascosti'], back: ['Back to the list', 'Torna alla lista'], undo: ['Undo', 'Annulla'],
    once_t: ['“{x}” is out of the list until you open it again. It was not deleted.', '«{x}» non è più nella lista finché non lo riapri. Non è stato eliminato.'],
    always_t: ['“{x}” will stay hidden. You find it under «Hidden».', '«{x}» resterà nascosto. Lo ritrovi in «Nascosti».'], show_t: ['“{x}” is in the list again.', '«{x}» è di nuovo nella lista.'],
  };
  const w = (k, v = {}) => W[k][it() ? 1 : 0].replace(/\{(\w)\}/g, (_, x) => v[x] ?? '');
  const KEY = 'savoffice-hidden';
  const OPENS = { savpdfs: /^#\/v\/(\w+)/, savdocuments: /^#\/d\/([\w-]+)/, savspreadsheets: /^#\/d\/([\w-]+)/, savbooks: /^#\/[dr]\/([\w-]+)/, savnotes: /^#\/n\/([\w-]+)/, savwhiteboard: /^#\/b\/([\w-]+)/, savdiagrams: /^#\/d\/([\w-]+)/, savscores: /^#\/s\/([\w-]+)/, savforms: /^#\/[er]\/([\w-]+)/, savinvites: /^#\/[eg]\/([\w-]+)/, savtrackers: /^#\/t\/([\w-]+)/, savschedules: /^#\/[er]\/([\w-]+)/, savsplits: /^#\/g\/([\w-]+)/, savpresentations: /^\?(?:.*&)?d=([\w-]+)/ };
  // who: the account it belongs to; v: {app: {id: 0 removed | 1 always}}; p: the changes not sent yet {app: {id: 0 | 1 | null}}
  const read = (s) => { try { const x = JSON.parse(s || 'null'); return { who: x?.who ?? null, v: x?.v || {}, p: x?.p || {} }; } catch { return { who: null, v: {}, p: {} }; } };
  let st = read((() => { try { return localStorage.getItem(KEY); } catch { return null; } })());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* private mode: for this page only */ } };
  const told = () => dispatchEvent(new CustomEvent('savoffice-lists'));
  const state = (app, id) => st.v[app]?.[String(id)];
  const acc = (r) => new URL('../savschedules/api/?r=' + r, location.href.split(/[?#]/)[0]).href;
  let csrf = null, pulled = null, sending = null;
  /** what the account keeps, once a page, with what this browser still has to send on top */
  const pull = () => pulled || (pulled = fetch(acc('suite.hidden'), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).then((d) => {
    if (!d?.ok || d.hidden === null || d.hidden === undefined) return;
    csrf = d.csrf;
    const was = JSON.stringify(st.v);
    if (st.who !== d.who) st.p = st.who === null ? st.p : {}; // another account: nothing of the one before
    const v = {};
    for (const [app, l] of Object.entries(d.hidden)) v[app] = { ...l };
    st = { who: d.who, v, p: st.p };
    for (const [app, l] of Object.entries(st.p)) for (const [id, x] of Object.entries(l)) put(app, id, x);
    save();
    if (JSON.stringify(st.v) !== was) told();
    return push();
  }).catch(() => { pulled = null; }));
  const put = (app, id, x) => { const l = (st.v[app] ||= {}); if (x === null || x === undefined) delete l[id]; else l[id] = x; };
  const push = () => sending || (sending = (async () => {
    await null; // (with nothing to send it would end before `sending` is set, and stay set)
    try {
      while (csrf) {
        const [app, l] = Object.entries(st.p)[0] || [];
        if (!app) return;
        const r = await fetch(acc('suite.hidden.set'), { method: 'POST', credentials: 'same-origin', cache: 'no-store', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ app, items: l }) });
        if (!r.ok) return;
        // sent: what changed meanwhile goes with the next round
        const now = st.p[app] || {};
        for (const [id, x] of Object.entries(l)) if (now[id] === x) delete now[id];
        if (!Object.keys(now).length) delete st.p[app]; else st.p[app] = { ...now };
        save();
      }
    } catch { /* no connection: the next page */ } finally { sending = null; }
  })());
  function set(app, id, x) {
    id = String(id);
    if ((state(app, id) ?? null) === (x ?? null)) return;
    put(app, id, x);
    st.p[app] = { ...(st.p[app] || {}), [id]: x ?? null };
    save();
    told();
    pull().then(push);
  }
  addEventListener('storage', (e) => { if (e.key === KEY) { st = read(e.newValue); told(); } });

  // an item opened again is in the list again, when it was only removed
  const here = (/\/(sav[a-z]+)\//.exec(location.pathname) || [])[1];
  const opened = () => {
    const id = OPENS[here]?.exec(here === 'savpresentations' ? location.search : location.hash)?.[1];
    if (!id) return;
    const back = () => { if (state(here, id) === 0) set(here, id, null); };
    back();
    pull().then(back);
  };
  if (OPENS[here]) { addEventListener('hashchange', opened); addEventListener('popstate', opened); opened(); }

  const icons = () => {
    if (icons.done || !window.Sav?.registerIcon) return;
    icons.done = true;
    const eye = '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>';
    for (const [k, v] of Object.entries({
      'so-ls-x': '<path d="M11 12H3"/><path d="M16 6H3"/><path d="M16 18H3"/><path d="m19 10-4 4"/><path d="m15 10 4 4"/>', 'so-ls-eye': eye, 'so-ls-back': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
      'so-ls-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
    })) window.Sav.registerIcon(k, v);
  };
  /** Said, with the way to take it back. */
  function say(text, undo) {
    const n = window.Sav?.toast?.(text, { variant: 'neutral', placement: 'bottom-start', duration: 7000 });
    if (!n || !undo) return;
    const b = document.createElement('sav-button');
    for (const [k, v] of Object.entries({ size: 'sm', appearance: 'ghost' })) b.setAttribute(k, v);
    b.className = 'tact';
    b.textContent = w('undo');
    b.addEventListener('click', () => { undo(); if (n.hide) n.hide(); else n.remove(); });
    n.append(' ', b);
  }

  const lists = (app, draw) => {
    icons();
    let only = false, n = 0, live = false;
    const gone = (id) => state(app, id) !== undefined;
    const onChange = () => draw();
    addEventListener('savoffice-lists', onChange);
    pull();
    const move = (id, name, x) => { const was = state(app, id); set(app, id, x); say(w(x === null ? 'show_t' : x ? 'always_t' : 'once_t', { x: name }), () => set(app, id, was ?? null)); };
    return {
      pick(list, on = true, id = (x) => x.id) {
        live = on;
        if (!on) { n = 0; only = false; return list; }
        const out = list.filter((x) => gone(id(x)));
        n = out.length;
        if (!n) only = false;
        return only ? out : list.filter((x) => !gone(id(x)));
      },
      out: (list, id = (x) => x.id) => list.filter((x) => !gone(id(x))),
      only: () => only,
      title: () => (only ? w('title') : ''),
      button() {
        if (!n) return null;
        const b = document.createElement('sav-button');
        for (const [k, v] of Object.entries({ size: 'sm', variant: 'neutral', appearance: only ? 'outline' : 'ghost', icon: only ? 'so-ls-back' : 'so-ls-off' })) b.setAttribute(k, v);
        b.textContent = w(only ? 'back' : 'hidden', { n });
        b.addEventListener('click', () => { only = !only; draw(); });
        return b;
      },
      into(menu, id, name) {
        if (!live) return menu;
        const s = state(app, id), l = menu.filter(Boolean);
        const mine = s === undefined ? [['so-ls-x', w('once'), () => move(id, name, 0)], ['so-ls-off', w('always'), () => move(id, name, 1)]]
          : [['so-ls-eye', w('show'), () => move(id, name, null)], s ? null : ['so-ls-off', w('always'), () => move(id, name, 1)]].filter(Boolean);
        const at = l.lastIndexOf('-');
        l.splice(at < 0 ? l.length : at, 0, '-', ...mine);
        return l;
      },
      stop() { removeEventListener('savoffice-lists', onChange); },
    };
  };
  window.SavOffice = Object.assign(window.SavOffice || {}, { lists });
})();

/*
 * SavOffice.context — the right click is the app's, never the generic menu of the browser (Shift + right click still opens it).
 * The menu is sav-context-menu of SavComponents: also a long press on phones and tablets, the menu key and Shift F10, and it
 * leaves the focus where it was (a text field keeps its caret and its selection).
 * In order: what the app shows by itself (an app that handles the right click on something calls preventDefault: nothing here);
 * then, on something that has its own ⋮ menu (a card, a row of a list…), the actions of that menu, opened where the pointer is;
 * then what fits what is under the pointer (a link, a picture, the text selected, a field to write in), and what any page of
 * the suite can do (the search of the commands, back, reload).
 *   SavOffice.context.add(fn): fn(target, event) -> [[icon, label, run, {danger, disabled}] | '-' | {head}] | null: more items
 *   of an app for what is under the pointer, at the top of the menu.
 *   el.soMenu = (event) => items: the same, on one thing of the app (a message, a task…): its right click, and "For the selection"
 *   in the search of actions (⌘J) when it is the thing last clicked.
 */
(() => {
  if (window.SavOffice?.context) return;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const W = {
    open_link: ['Open the link', 'Apri il collegamento'], new_tab: ['Open in a new tab', 'Apri in una nuova scheda'], copy_link: ['Copy the address', 'Copia l’indirizzo'],
    open_image: ['Open the picture in a new tab', 'Apri l’immagine in una nuova scheda'], copy: ['Copy', 'Copia'], cut: ['Cut', 'Taglia'], paste: ['Paste', 'Incolla'], copy_plain: ['Copy without formatting', 'Copia senza formattazione'], paste_plain: ['Paste without formatting', 'Incolla senza formattazione'], select_all: ['Select all', 'Seleziona tutto'],
    customize: ['Customise bar', 'Personalizza barra'], undo: ['Undo', 'Annulla'], redo: ['Redo', 'Ripeti'], palette: ['Search a command', 'Cerca un comando'], back: ['Back', 'Indietro'], reload: ['Reload the page', 'Ricarica la pagina'], refresh: ['Refresh', 'Aggiorna'],
  };
  const w = (k) => W[k][it() ? 1 : 0];
  const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  // the icons of this menu (Lucide, ISC licence), so it looks the same in every app, whatever icons the app carries
  const ICONS = {"sparkles": "<path d=\"M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5A2 2 0 0 0 15.5 9.94l6.14 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z\"/><path d=\"M20 3v4\"/><path d=\"M22 5h-4\"/>", "external-link": "<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>", "app-window": "<rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/><path d=\"M10 4v4\"/><path d=\"M2 8h20\"/><path d=\"M6 4v4\"/>", "link": "<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>", "image": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>", "undo-2": "<path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11\"/>", "redo-2": "<path d=\"m15 14 5-5-5-5\"/><path d=\"M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13\"/>", "scissors": "<circle cx=\"6\" cy=\"6\" r=\"3\"/><path d=\"M8.12 8.12 12 12\"/><path d=\"M20 4 8.12 15.88\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><path d=\"M14.8 14.8 20 20\"/>", "copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>", "clipboard-paste": "<path d=\"M11 14h10\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v1.344\"/><path d=\"m17 18 4-4-4-4\"/><path d=\"M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 1.793-1.113\"/><rect x=\"8\" y=\"2\" width=\"8\" height=\"4\" rx=\"1\"/>", "command": "<path d=\"M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3\"/>", "arrow-left": "<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>", "settings-2": "<path d=\"M14 17H5\"/><path d=\"M19 7h-9\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/><circle cx=\"7\" cy=\"7\" r=\"3\"/>", "refresh-cw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>", "square-check": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"m16 9-5.5 5.5L8 12\"/>", "letter-text": "<path d=\"M15 5h6\"/><path d=\"M15 12h6\"/><path d=\"M3 19h18\"/><path d=\"m3 12 3.553-7.724a.5.5 0 0 1 .894 0L11 12\"/><path d=\"M3.92 10h6.16\"/>", "clipboard-type": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"M9 12v-1h6v1\"/><path d=\"M11 17h2\"/><path d=\"M12 11v6\"/>"};
  const icons = () => { if (icons.done || !window.Sav?.registerIcon) return; icons.done = true; for (const [k, v] of Object.entries(ICONS)) window.Sav.registerIcon('so-' + k, v); };
  const extra = [];
  let refreshFn = null; // an app that reloads its contents by itself (SavPhotos): "Refresh" in place of reloading the page
  const MORE = ['ellipsis-vertical', 'more-vertical', 'ellipsis', 'more-horizontal'];
  /** The ⋮ menu of the thing under the pointer: the nearest card or row that holds one (not a bar of the page). */
  function ownMenu(target) {
    const ITEM = 'sav-card, .card, .tile, .row, li, tr, .item, [data-id], [role="row"], [role="listitem"], article';
    for (let n = target, depth = 0; n && n !== document.body && depth < 8; n = n.parentElement, depth++) {
      if (n.matches?.('header, nav, [role="toolbar"], sav-dialog, sav-drawer, .etop, .wtop, .htop, .ltop, .ctop, .rtop, .fmt, .ins')) return null;
      const mine = [...(n.querySelectorAll?.('sav-dropdown') || [])].filter((x) => MORE.includes(x.querySelector(':scope > [slot="trigger"]')?.getAttribute('icon')));
      if (mine.length > 1) return null; // a list of many things: the pointer is on none of them
      if (mine.length === 1 && n.matches?.(ITEM)) return mine[0];
    }
    return null;
  }

  const editable = (t) => t.closest?.('input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, [contenteditable=""], [contenteditable="true"], sav-input, sav-textarea');
  const fieldOf = (t) => { const e = editable(t); if (!e) return null; return e.localName === 'sav-input' || e.localName === 'sav-textarea' ? e.shadowRoot?.querySelector('input, textarea') || e : e; };
  /**
   * What is selected in a text field when the menu opens, kept until an item is chosen: by then the field may have lost it
   * (on phones and tablets the menu is a sheet, which takes the focus; some browsers drop the selection at the click), and
   * cut, copy and paste did nothing. put() gives the focus and the selection back.
   */
  function grab(field) {
    let a = null, b = null;
    try { a = field.selectionStart; b = field.selectionEnd; } catch { /* a field without a selection to read (email, number) */ }
    if (typeof a === 'number' && typeof b === 'number') return { text: String(field.value ?? '').slice(a, b), put() { field.focus({ preventScroll: true }); try { field.setSelectionRange(a, b); } catch { /* as above */ } } };
    const s = getSelection(), r = s && s.rangeCount && field.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
    return { text: r ? String(s) : '', put() { field.focus({ preventScroll: true }); if (r && r.startContainer.isConnected && r.endContainer.isConnected) { const x = getSelection(); x.removeAllRanges(); x.addRange(r); } } };
  }
  const keysNote = (k) => window.Sav?.toast?.((it() ? 'Il browser non ha lasciato usare gli appunti da qui: premi ' : 'The browser did not allow the clipboard from here: press ') + (IS_MAC ? '⌘' : 'Ctrl+') + k + '.', { variant: 'neutral', placement: 'bottom-start' });
  /** Cut or copy from the menu: the browser's own command on the selection put back (the app's handlers run, the format is kept); if it is refused, the text through the Clipboard API. */
  async function copyOut(g, cut) {
    g.put();
    let done = false;
    try { done = document.execCommand(cut ? 'cut' : 'copy'); } catch { /* refused */ }
    if (done || !g.text) return;
    window.SavOffice?.clipboard?.keep({ text: g.text }); // no copy event on this way: kept by the page all the same, for «Paste» of the menus
    try { await navigator.clipboard.writeText(g.text); g.put(); if (cut) document.execCommand('delete'); } catch { keysNote(cut ? 'X' : 'C'); }
  }
  /** Paste from the menu: the clipboard is read (the browser may ask), then written where the selection was. */
  async function pasteIn(g) {
    g.put();
    const c = await window.SavOffice.clipboard.read({ plain: true });
    g.put();
    if (c) { document.execCommand('insertText', false, c.text); return; }
    let done = false;
    try { done = document.execCommand('paste'); } catch { /* refused */ }
    if (!done) keysNote('V');
  }
  /**
   * Paste with its format, in a text that has one (contenteditable): what the clipboard holds is handed to the field as a
   * paste of the keys would be, so the app's own handler cleans it as usual; the plain text when nobody handles it.
   */
  async function pasteRich(g, field) {
    g.put();
    const c = await window.SavOffice.clipboard.read();
    g.put();
    if (!c) { let done = false; try { done = document.execCommand('paste'); } catch { /* refused */ } if (!done) keysNote('V'); return; }
    let handled = false;
    try {
      const dt = new DataTransfer();
      if (c.html) dt.setData('text/html', c.html);
      dt.setData('text/plain', c.text);
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true, composed: true });
      // Firefox makes the event with an empty clipboard of its own (what was given is dropped): the app pasted the words
      // alone, without their format. There the data is put on the event itself
      if (ev.clipboardData?.getData('text/plain') !== c.text) try { Object.defineProperty(ev, 'clipboardData', { value: dt }); } catch { /* read-only: the words below */ }
      // a browser that makes the event without what it carries: the app would «paste» nothing, so the words go in below
      if (ev.clipboardData && ev.clipboardData.getData('text/plain') === c.text) {
        const a = getSelection()?.anchorNode, at = (a && (a.nodeType === 1 ? a : a.parentElement)) || field;
        handled = !(field.contains(at) ? at : field).dispatchEvent(ev);
      }
    } catch { /* a browser that cannot make the event */ }
    if (!handled && c.text) document.execCommand('insertText', false, c.text);
  }
  function items(target, e, o = {}) {
    const out = [], late = [], wrong = e && window.SavOffice?.spell?.at?.(e.clientX, e.clientY); // a word marked by the checker: its suggestions first
    if (wrong) out.push(...wrong);
    out.push(...(window.SavOffice?.ai?.items?.() || []));
    // an app's items (SavOffice.context.add); those marked after (x.after = true) go after the thing's own menu
    for (const fn of extra) { try { const x = fn(target, e); if (x?.length) (x.after ? late : out).push(...x, '-'); } catch { /* an app's items, not this menu */ } }
    // a thing of the app that says what can be done with it (el.soMenu = () => items): a message, a task, a cell…
    let mine = false;
    for (let n = target; n && n !== document.body; n = n.parentElement || n.getRootNode?.().host) if (typeof n.soMenu === 'function') { try { const x = n.soMenu(e); if (x?.length) { out.push(...x.filter(Boolean), '-'); mine = true; } } catch { /* not this menu */ } break; }
    const own = mine ? null : ownMenu(target);
    if (own) {
      const trig = own.querySelector(':scope > [slot="trigger"]');
      // a menu made when it opens (drop() of the apps): its items are asked as a press on its button would
      trig?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
      const list = [...own.querySelectorAll(':scope > sav-menu-item, :scope > sav-divider, :scope > sav-menu-label')];
      for (const x of list) {
        if (x.localName === 'sav-divider') out.push('-');
        else if (x.localName === 'sav-menu-label') out.push({ head: x.textContent.trim() });
        else out.push([x.querySelector('[slot="prefix"]')?.getAttribute('name') || null, x.textContent.trim(), () => own.choose ? own.choose(x) : x.click(), { danger: x.getAttribute('variant') === 'danger', disabled: x.hasAttribute('disabled') }]);
      }
      if (list.length) out.push('-');
    }
    out.push(...late);
    const field = fieldOf(target);
    // a bar that can be customised (SavOffice.bars.attach), or a button of it: the window of the bars, on that bar. Not in a
    // text field of the bar (the name of the file, the font: there cut, copy and paste), nor on a thing with its own menu
    const bar = mine || field ? null : window.SavOffice?.bars?.at?.(target);
    if (bar) out.push(['so-settings-2', w('customize'), bar.open], '-');
    const link = target.closest?.('a[href]'), img = target.closest?.('img'), sel = String(getSelection() || '');
    // installed on a phone or a tablet, what is of a browser (tabs, addresses, the page to load again) is not offered
    const app = !!document.documentElement.dataset.installed, away = link && link.host !== location.host;
    if (app) { if (away) out.push(['so-external-link', w('open_link'), () => link.click()], ['so-link', w('copy_link'), () => navigator.clipboard?.writeText(link.href)], '-'); }
    else if (link && !link.getAttribute('href').startsWith('#')) out.push(['so-external-link', w('open_link'), () => link.click()], ['so-app-window', w('new_tab'), () => window.open(link.href, '_blank', 'noopener')], ['so-link', w('copy_link'), () => navigator.clipboard?.writeText(link.href)], '-');
    else if (link) out.push(['so-link', w('copy_link'), () => navigator.clipboard?.writeText(link.href)], '-');
    // not on a thing of the app with its own menu (a tile of SavPhotos says by itself how to open its photo or video)
    if (img && !mine && !app && img.src && !img.src.startsWith('data:')) out.push(['so-image', w('open_image'), () => window.open(img.src, '_blank', 'noopener')], '-');
    if (field) {
      const g = grab(field), has = !!g.text || !!sel;
      // a field that cannot be changed (read-only, disabled, a board seen as a viewer): copy and select only
      const ro = field.readOnly || field.disabled || field.hasAttribute?.('readonly') || field.getAttribute?.('contenteditable') === 'false' || field.getAttribute?.('aria-readonly') === 'true';
      if (ro) out.push(['so-copy', w('copy'), () => copyOut(g, false), { disabled: !has }], ['so-square-check', w('select_all'), () => { field.focus(); field.select ? field.select() : document.execCommand('selectAll'); }], '-');
      else out.push(['so-undo-2', w('undo'), () => { field.focus(); document.execCommand('undo'); }], ['so-redo-2', w('redo'), () => { field.focus(); document.execCommand('redo'); }], '-',
        ['so-scissors', w('cut'), () => copyOut(g, true), { disabled: !has }], ['so-copy', w('copy'), () => copyOut(g, false), { disabled: !has }],
        // a text with a format (contenteditable): with it, or the words alone
        ...(field.isContentEditable ? [['so-letter-text', w('copy_plain'), async () => { try { await navigator.clipboard.writeText(g.text); } catch { keysNote('C'); } }, { disabled: !g.text }], ['so-clipboard-paste', w('paste'), () => pasteRich(g, field)], ['so-clipboard-type', w('paste_plain'), () => pasteIn(g)]] : [['so-clipboard-paste', w('paste'), () => pasteIn(g)]]),
        ['so-square-check', w('select_all'), () => { field.focus(); field.select ? field.select() : document.execCommand('selectAll'); }], '-');
    } else if (sel.trim()) out.push(['so-copy', w('copy'), () => navigator.clipboard?.writeText(sel)], '-');
    if (app) { if (o.general !== false && refreshFn) out.push(['so-refresh-cw', w('refresh'), () => refreshFn()]); }
    else if (o.general !== false) {
      if (window.SavOffice?.palette) out.push(['so-command', w('palette') + ' (' + (window.SavOffice.paletteKey || (IS_MAC ? '⌘J' : 'Ctrl+J')) + ')', () => window.SavOffice.palette()]);
      if (history.length > 1) out.push(['so-arrow-left', w('back'), () => history.back()]);
      out.push(refreshFn ? ['so-refresh-cw', w('refresh'), () => refreshFn()] : ['so-refresh-cw', w('reload'), () => location.reload()]);
    }
    return tidy(out);
  }
  /** no line at the ends or twice (whatever the lists given, e.g. «x, -, -» at the end) */
  function tidy(l) {
    const out = [];
    for (const x of (l || []).filter(Boolean)) if (x !== '-' || (out.length && out[out.length - 1] !== '-')) out.push(x);
    while (out[out.length - 1] === '-') out.pop();
    return out;
  }
  // ---- the menu: sav-context-menu of SavComponents (1.2.1+) on the whole page. It opens with the right click, a long press on
  // touch screens, the menu key and Shift F10, and never takes the focus from a text field (its caret and selection stay)
  const installedApp = document.documentElement.dataset.installed;
  let cm = null, list = [], pending = null, lastTouch = false, viaClick = null, lastDown = null;
  const make = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...kids.filter(Boolean)); return e; };
  const keys = (k) => (IS_MAC ? k.replace(/Mod\+?|Ctrl\+/g, '⌘').replace(/Shift\+?/g, '⇧').replace(/Alt\+?/g, '⌥') : k.replace(/Mod/g, 'Ctrl'));
  /** items: [icon, label, run, {danger, disabled, kbd, check}] | '-' | {head} | a node (put as it is) */
  function fill(l) {
    list = l = l.filter(Boolean);
    cm.replaceChildren(...l.map((i, n) => (i === '-' ? make('sav-divider') : i instanceof Node ? i : i.head ? make('sav-menu-label', {}, i.head)
      : make('sav-menu-item', { value: String(n), variant: i[3]?.danger ? 'danger' : null, disabled: i[3]?.disabled || null, type: i[3]?.check !== undefined ? 'checkbox' : null, checked: !!i[3]?.check },
        i[0] ? make('sav-icon', { slot: 'prefix', name: i[0] }) : null, i[1], i[3]?.kbd && !/^[a-z0-9]$/i.test(i[3].kbd) ? make('kbd', { slot: 'suffix', class: 'so-kbd' }, keys(i[3].kbd)) : null))));
  }
  /** A surface that draws with a finger (a board, the sheet of a notebook with a pen) says so with data-so-draw: there a
   *  finger held still is the start of a stroke, not a long press. */
  const drawing = (t) => !!t.closest?.('[data-so-draw]');
  /** Where the menu lives: inside the open modal dialog on top (a photo viewer, a sheet), since the browser leaves out of
   *  the pointer and the wheel everything outside a modal dialog (the menu could not be scrolled), otherwise the page */
  const home = () => [...document.querySelectorAll('sav-dialog[open], sav-drawer[open]')].filter((d) => !cm?.contains(d) && d.shadowRoot?.querySelector('dialog')?.matches(':modal')).pop() || document.body;
  function mount() {
    if (cm) { const at = document.body && home(); if (at && cm.parentNode !== at && !cm.open) at.append(cm); return; }
    if (!document.body) return;
    icons();
    cm = make('sav-context-menu', { class: 'so-ctx', 'sheet-on-mobile': true });
    document.body.append(cm);
    customElements.whenDefined('sav-context-menu').then(() => { cm.target = document.body; });
    cm.addEventListener('sav-show', (e) => {
      cm.toggleAttribute('label', false);
      if (pending) { fill(pending.list); if (pending.label) cm.setAttribute('label', pending.label); pending = null; return; } // SavOffice.context.show(x, y, list)
      const t = e.detail?.target instanceof Element ? e.detail.target : document.body;
      // inside a menu or a popover that is open: the browser's menu, as before
      if (t.closest?.('sav-dropdown[open], sav-popover[open], sav-command')) { e.preventDefault(); return; }
      // (a long press, or the contextmenu event that Android sends for it)
      if (lastTouch && drawing(t)) { e.preventDefault(); return; }
      // installed, words that are read (data-select): the system chooses them, with its handles, and this menu would cover them
      if (lastTouch && installedApp && t.closest?.('[data-select]')) { e.preventDefault(); return; }
      // a long press (no contextmenu event, as on iPhone and iPad): the app hears it as a right click, so the menus it shows
      // for one (a file, a cell, a slide) come with a long press too; the menu of the app fills this one (ctxAt → show)
      if (!viaClick && lastTouch) {
        const ce = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true, button: 2, clientX: e.detail.x, clientY: e.detail.y });
        ce.__savContext = true; // not this menu again
        // to what the finger touched, also inside a component (a tab of sav-tabs): the app finds it as with a right click
        let deep = lastDown;
        for (let n = deep; n && n !== t; n = n.parentElement || n.getRootNode?.().host) if (n === document.documentElement) deep = null;
        (deep || t).dispatchEvent(ce);
        if (ce.defaultPrevented) { if (!cm.open) e.preventDefault(); return; }
      }
      const l = items(t, { type: 'contextmenu', target: t, clientX: e.detail.x, clientY: e.detail.y, preventDefault() {} });
      if (!l.length) { e.preventDefault(); return; }
      fill(l);
    });
    cm.addEventListener('sav-select', (e) => {
      e.stopPropagation();
      const i = list[+e.detail.value];
      // the menu has already closed: an action that opens a dialog or moves the focus keeps it
      // an item that fails says so (the apps' own menus do the same), instead of doing nothing in silence
      const oops = (err) => { console.error(err); if (err?.name !== 'AbortError') window.Sav?.toast?.(err?.message || (it() ? 'Non è andata: riprova.' : 'That did not work: try again.'), { variant: 'danger', placement: 'bottom-start' }); };
      if (i?.[2]) { try { const r = i[2](); if (r?.catch) r.catch(oops); } catch (err) { oops(err); } }
    });
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount, { once: true });
  // before the menu sees it: Shift + right click opens the browser's menu (spelling, inspect…); the menu is put back if a page
  // replaced the whole body
  addEventListener('contextmenu', (e) => {
    mount();
    if (e.shiftKey) e.__savContext = true;
    if (!e.__savContext || e.isTrusted) { viaClick = e; setTimeout(() => { if (viaClick === e) viaClick = null; }, 0); }
  }, true);
  addEventListener('pointerdown', (e) => { lastTouch = e.pointerType === 'touch'; lastDown = e.composedPath()[0] instanceof Element ? e.composedPath()[0] : null; mount(); }, true);
  // Firefox leaves the caret and the selection where they were at a right click in a text with a format: the menu's paste
  // went over the words selected before (often the ones just copied), not where the person clicked. As Chrome and Safari do,
  // a right click outside the selection puts the caret there first (on a Mac, on a word: the word, as there). Before the
  // menus of the apps, which read the selection.
  addEventListener('contextmenu', (e) => {
    if (!e.isTrusted || e.shiftKey || e.button !== 2) return;
    const t = e.composedPath()[0] instanceof Element ? e.composedPath()[0] : e.target;
    const host = t.closest?.('[contenteditable=""], [contenteditable="true"]');
    if (!host || t.closest('[contenteditable="false"], figure, hr, img, video, svg, canvas, .sel, .csel, .toc, .pb')) return;
    const s = getSelection();
    if (s.rangeCount) for (const q of s.getRangeAt(0).getClientRects()) if (e.clientX >= q.left - 1 && e.clientX <= q.right + 1 && e.clientY >= q.top - 1 && e.clientY <= q.bottom + 1) return;
    const c = document.caretPositionFromPoint?.(e.clientX, e.clientY), r = c ? null : document.caretRangeFromPoint?.(e.clientX, e.clientY);
    const [node, off] = c ? [c.offsetNode, c.offset] : r ? [r.startContainer, r.startOffset] : [];
    if (!node || !host.contains(node)) return;
    if (s.rangeCount && s.isCollapsed && s.anchorNode === node && s.anchorOffset === off) return;
    s.collapse(node, off);
    if (IS_MAC && node.nodeType === 3) {
      const w = /[\p{L}\p{N}_]/u, v = node.data;
      if (w.test(v[off - 1] || '') || w.test(v[off] || '')) {
        let a = off, b = off;
        while (a > 0 && w.test(v[a - 1])) a--;
        while (b < v.length && w.test(v[b])) b++;
        if (b > a) s.setBaseAndExtent(node, a, node, b);
      }
    }
  }, true);
  // a text field: the menu leaves it to the browser, but here it is the app's too (cut, copy, paste, select all, and what the
  // app adds); the focus and the selection stay in the field
  addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented || e.shiftKey || e.__savContext || !cm?.show) return;
    const t = e.composedPath()[0] instanceof Element ? e.composedPath()[0] : e.target;
    if (!editable(t) || t.closest?.('sav-dropdown[open], sav-popover[open], sav-command')) return;
    if (e.pointerType === 'touch' || (lastTouch && installedApp)) return; // a long press in a field, or two taps (Chromium calls them a mouse): the system's handles to select and paste
    if (cm.show(e.clientX, e.clientY, t)) e.preventDefault();
  });
  /** A menu of the app's own items at a point of the window (items as in fill), as the right click shows it: the apps'
   *  menus of a right click (a cell, a file, a slide…) come here, so every one looks and works the same. o: {label}.
   *  False when the menu is not there (SavComponents older than 1.2): then the app shows its own. */
  function show(x, y, l, o = {}) {
    mount();
    if (!cm || typeof cm.show !== 'function') return false;
    l = tidy([...(window.SavOffice?.spell?.at?.(x, y) || []), ...(window.SavOffice?.ai?.items?.() || []), ...l]); // no line at the ends or twice, as in items(); a word marked by the checker: its suggestions first
    pending = { list: l, label: o.label };
    if (!cm.show(x, y, null)) { pending = null; return false; }
    return true;
  }
  window.SavOffice = Object.assign(window.SavOffice || {}, { context: { items, refresh: (fn) => { refreshFn = typeof fn === 'function' ? fn : null; }, add: (fn) => { extra.push(fn); return () => { const i = extra.indexOf(fn); if (i >= 0) extra.splice(i, 1); }; }, show } });
})();

/*
 * SavOffice.bottomNav / SavOffice.actionSheet — on phones and tablets (up to 900px) every app moves between its places with the
 * bar at the bottom (sav-bottom-nav), never with tabs or a menu at the top. With more places than fit (5), the bar shows the
 * first four and "More", which opens an action sheet with the others (sav-action-sheet of SavComponents). On larger screens the bar is not there: the apps keep their side menu.
 *   SavOffice.bottomNav({ label, items: [{ value, icon, label, short, href | run, badge }], current, more: [extra rows of the sheet], max })
 *     -> <sav-bottom-nav>; el.setCurrent(value) marks the place shown (More when it is one of those in the sheet).
 *     short: a shorter name of the place («Shared» for «Shared with me»), shown in the bar only when the whole name does not
 *     fit (measured on the bar, so on any width); the sheet of More always has the whole name.
 *   SavOffice.actionSheet({ title, items: [[icon, label, run, { current, danger, disabled }] | '-'] }): sav-action-sheet of SavComponents
 *   SavOffice.footer(name, credit, setLang): an app gives its footer (credit(), its element) and how it changes language. On phones
 *   its pages have no footer: the language and «About» (what's new, privacy, terms, SavOffice, who makes it) are rows of the menu
 *   of the account, or of a button ⋮ in the bar for who has not signed in. The first page and the pages to sign in keep the footer.
 *   On phones (up to 760px) the button that makes something new floats at the bottom right, above the bar, with its icon alone (its
 *   text stays for screen readers): the big button of the side (.newbtn, .newb) by itself, a button of a page with the class
 *   so-fabm; so-fab is a button that is there only on phones (an app with no big button on tablets shows it up to 900px).
 */
(() => {
  if (window.SavOffice?.bottomNav) return;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const W = { more: ['More', 'Altro'], cancel: ['Cancel', 'Annulla'] };
  const w = (k) => W[k][it() ? 1 : 0];
  const make = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...kids.filter((x) => x != null && x !== false)); return e; };
  const CSS = `.so-bnav{display:none}
@media (max-width:900px){.so-bnav{display:block}body:has(.so-bnav){padding-bottom:calc(4.6rem + env(safe-area-inset-bottom))}}
.so-bnav sav-bottom-nav-item::part(base){padding-inline:.1rem}
@media (max-width:640px){.grid .card>.cinfo{align-items:flex-start}.grid .card>.cinfo b,.grid .card>.cinfo small{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow-wrap:anywhere}}
@media (max-width:900px){body:has(.so-bnav) .home{min-height:calc(100dvh - 4.6rem - env(safe-area-inset-bottom))}}
.so-rmore{display:none!important}@media (max-width:900px){.so-rmore{display:flex!important}.so-rover{display:none!important}}
.so-fab{display:none;position:fixed;inset:auto max(1rem,env(safe-area-inset-right)) max(1rem,env(safe-area-inset-bottom)) auto;z-index:30}
@media (max-width:900px){body:has(sav-bottom-nav) .so-fab{bottom:calc(5.4rem + env(safe-area-inset-bottom))}}
.so-fab::part(base){width:3.5rem;height:3.5rem;min-width:0;padding:0;justify-content:center;font-size:1.25rem;border-radius:18px;box-shadow:0 8px 24px rgb(0 0 0 / .2)}
@media (max-width:760px){:is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb){display:block;position:fixed;inset:auto max(1rem,env(safe-area-inset-right)) max(1rem,env(safe-area-inset-bottom)) auto;z-index:30;width:3.5rem;min-width:0;margin:0}
body:has(sav-bottom-nav) :is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb){bottom:calc(5.4rem + env(safe-area-inset-bottom))}
:is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb)::part(base){width:3.5rem;height:3.5rem;min-width:0;padding:0;justify-content:center;font-size:1.25rem;border-radius:18px;box-shadow:0 8px 24px rgb(0 0 0 / .2)}
:is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb)::part(label){position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.hside .newd{position:absolute}.hside:not(:has(>:not(.newbtn,.newb,.newd,sav-menu,sav-tree,.navh,.side-more,.vstate,.quota))){margin-bottom:var(--so-side-gap,-.75rem)}}
/* installed on a phone or a tablet (boot.js): the home of every app is a screen of an app. One bar with the search in it and the list at once:
   the numbers are on the cards already, the models are behind the button + (they stay while there is nothing), the button + floats on tablets too */
@media (max-width:900px){
:root[data-installed] .htop{flex-wrap:nowrap;gap:.5rem}:root[data-installed] .htop>.hsearch{order:0;flex:1 1 0;min-width:0;margin:0}:root[data-installed] .htop:has(>.hsearch)>.spacer{display:none}
:root[data-installed] .hside .sidebox{display:none}
/* the address of a link is for copying it: its button, as wide as the row */
:root[data-installed] .linkrow>code{display:none}:root[data-installed] .linkrow>code~sav-button{flex:1}:root[data-installed] .linkrow>code~sav-button::part(base){width:100%}:root[data-installed] .hbody{row-gap:.2rem}
/* the last row of a list goes above the + */
:root[data-installed] body:has(:is(.so-fab,.so-fabm,.newbtn,.newb)) .hbody:has(.grid,.rows,.dgrid,.dlist,.cgrid,.crows):not(:has(sav-empty-state)){padding-bottom:5rem}
:root[data-installed] :is(.hhead,.dhead){flex-wrap:nowrap;gap:.25rem;margin-bottom:.8rem}:root[data-installed] :is(.hhead,.dhead) h1{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:root[data-installed] .hmain:has(.grid,.rows,.shelf) .quick,:root[data-installed] .hmain:has(.quick) .quick~h2,:root[data-installed] .hmain:has(.quick) sav-empty-state{display:none}
:root[data-installed] :is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb){display:block;position:fixed;inset:auto max(1rem,env(safe-area-inset-right)) max(1rem,env(safe-area-inset-bottom)) auto;z-index:30;width:3.5rem;min-width:0;margin:0}
:root[data-installed] body:has(sav-bottom-nav) :is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb){bottom:calc(5.4rem + env(safe-area-inset-bottom))}
:root[data-installed] :is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb)::part(base){width:3.5rem;height:3.5rem;min-width:0;padding:0;justify-content:center;font-size:1.25rem;border-radius:18px;box-shadow:0 8px 24px rgb(0 0 0 / .2)}
:root[data-installed] :is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb)::part(label){position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}
@media (max-width:900px) and (max-height:500px){:root[data-installed] .so-bnav sav-bottom-nav-item::part(base){grid-auto-flow:column;align-items:center;justify-content:center;gap:.35rem;min-height:36px;padding-block:0}
:root[data-installed] body:has(.so-bnav){padding-bottom:calc(3rem + env(safe-area-inset-bottom))}:root[data-installed] body:has(.so-bnav) .home{min-height:calc(100dvh - 3rem - env(safe-area-inset-bottom))}
:root[data-installed] body:has(sav-bottom-nav) :is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb){bottom:calc(3.8rem + env(safe-area-inset-bottom))}}
/* installed on a phone: the buttons of a sheet side by side, the main one last on the right, as the sheets of the system: one under the other they took a third of the screen */
@media (max-width:640px){:root[data-installed] sav-dialog::part(footer){flex-flow:row wrap;padding-block:.7rem max(.7rem,env(safe-area-inset-bottom))}
:root[data-installed] sav-dialog>[slot="footer"]{width:auto;flex:1 1 auto}:root[data-installed] sav-dialog>[slot="footer"]::part(base){padding-inline:.6rem}}
/* the notices are over the bar at the bottom, beside the button + */
@media (max-width:900px){:root[data-installed] sav-toast-stack[placement^="bottom"]{inset:auto .75rem calc(.75rem + env(safe-area-inset-bottom));width:auto;max-width:28rem}
:root[data-installed] body:has(sav-bottom-nav) sav-toast-stack[placement^="bottom"]{bottom:calc(5.4rem + env(safe-area-inset-bottom))}
:root[data-installed] body:has(.so-fab,.so-fabm,.hside .newbtn,.hside .newb) sav-toast-stack[placement^="bottom"]{right:5.4rem}
:root[data-installed][data-keyboard] sav-toast-stack[placement^="bottom"]{bottom:.75rem}}
@media (hover:none){:root[data-installed] :is(savoffice-apps>.so-cmd,sav-menu-item>kbd){display:none}
/* the notes of a mouse: with a finger they open after the tap, over what it opened */
:root[data-installed] sav-tooltip::part(body){display:none!important}
:root[data-installed] .umenu sav-menu-label{text-transform:none;letter-spacing:0;font-weight:400;font-size:.875rem}
/* the shortcuts of a keyboard are not on a phone */
@media (max-width:640px),(max-height:500px){:root[data-installed] .umenu sav-menu-item:has(>sav-icon:is([name=keyboard],[name=so-keyboard])){display:none}}
/* the cross of a window: as big as a finger, in the same place */
:root[data-installed] :is(sav-dialog,sav-drawer)::part(close-button){width:2.75rem;height:2.75rem;margin:-.45rem -.45rem -.45rem 0}}
:root[data-installed][data-keyboard] :is(.so-bnav,.so-fab,.so-fabm,.hside .newbtn,.hside .newb){display:none!important}:root[data-installed][data-keyboard] body:has(.so-bnav){padding-bottom:0}
@media (max-width:640px){:root[data-installed] .htop .brand span{display:none}
:root[data-installed] :is(.hhead,.dhead) sav-button[icon]::part(label){position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
:root[data-installed] :is(.hhead,.dhead) sav-button[icon]::part(base){width:2.25rem;min-width:0;padding:0;justify-content:center;border-color:transparent}
:root[data-installed] .grid .card .starb:not(.on):not([pressed]){display:none}}
@media print{:is(.so-fab,.so-fabm,.hside .newbtn,.hside .newb){display:none!important}}
.so-fmore{display:none}
@media (max-width:760px){.so-fmore{display:inline-flex}:root.so-nofoot body:has(sav-dropdown>sav-avatar[slot="trigger"],.so-fmore) .credit{display:block;box-sizing:border-box;height:1rem;min-height:0;padding:0;margin-block:0;border:0}:root.so-nofoot body:has(sav-dropdown>sav-avatar[slot="trigger"],.so-fmore) .credit>*{display:none}
:root.so-nofoot body:has(.so-fab,.so-fabm,.hside .newbtn,.hside .newb):has(sav-dropdown>sav-avatar[slot="trigger"],.so-fmore) .credit{height:5rem}}
.so-made{padding:.9rem 1rem .3rem;display:flex;justify-content:center}
/* installed: no footers; signing in is a screen of the app, all in sight, with its logo (never in the square of the icon) */
:root.so-nofoot[data-installed] body:has(sav-dropdown>sav-avatar[slot="trigger"],.so-fmore) .credit{display:block;box-sizing:border-box;height:1rem;min-height:0;padding:0;margin-block:0;border:0}
:root.so-nofoot[data-installed] body:has(sav-dropdown>sav-avatar[slot="trigger"],.so-fmore) .credit>*,:root[data-installed] .authp>.credit{display:none}
:root[data-installed] .so-fmore{display:inline-flex}:root[data-installed] .authp :is(.brand,savoffice-apps,[data-so-palette]){display:none}
:root[data-installed] .authp .amain{place-items:safe center;padding:0 1.25rem calc(.9rem + env(safe-area-inset-bottom))}
:root[data-installed] .authp .auth .segm.wide{display:block}:root[data-installed] .authp .auth .segm.wide::part(base){display:flex;width:100%;box-sizing:border-box}
:root[data-installed] .authp .auth .segm.wide>sav-radio{flex:1;display:grid;text-align:center}:root[data-installed] .authp .auth .segm.wide>sav-radio::part(base){justify-content:center}
:root[data-installed] .authp .auth .form{gap:.7rem}:root[data-installed] .authp .auth sav-divider{margin-block:.35rem}
:root[data-installed] .authp .aw::before{content:"";width:6rem;height:6rem;margin:0 auto .5rem;background:url(icons/favicon.svg) center/contain no-repeat;filter:drop-shadow(0 8px 12px rgb(0 0 0 / .16))}
:root[data-installed] .authp .aw:has(.auth sav-checkbox)::before{width:4.25rem;height:4.25rem;margin-bottom:0}
:root[data-installed] .authp .amain:has(>.acard){align-content:center;gap:1.4rem}:root[data-installed] .authp .amain:has(>.acard)::before{content:"";width:6rem;height:6rem;background:url(icons/favicon.svg) center/contain no-repeat;filter:drop-shadow(0 8px 12px rgb(0 0 0 / .16))}
:root[data-installed][data-keyboard] .authp .amain:has(>.acard)::before{display:none}
@media (min-width:641px) and (max-height:880px){:root[data-installed] .authp .aw:has(.auth sav-checkbox)::before{display:none}:root[data-installed] .authp .auth{--sav-card-padding:1.4rem}}
:root[data-installed][data-keyboard] .authp .aw::before{display:none}:root[data-installed][data-keyboard] .authp .amain{padding-bottom:1rem}
@media (max-width:640px){:root[data-installed] .authp :is(.auth,.acard){--sav-card-padding:3px;margin:0 -3px;border:0;box-shadow:none;background:none}:root[data-installed] .authp :is(.auth,.acard)::part(base){border:0;box-shadow:none;background:none}}
@media (max-height:520px){:root[data-installed] .authp .aw::before{display:none}:root[data-installed] .authp .amain{padding-bottom:1rem}}
.so-sheet sav-menu-item[aria-current]{font-weight:600}.so-sheet sav-menu-item[aria-current]>sav-icon{color:var(--sav-color-primary)}`;
  // its two icons (Lucide, ISC licence), so it looks the same in every app whatever icons the app carries
  const ICONS = { ellipsis: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>', check: '<path d="M20 6 9 17l-5-5"/>', languages: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>', dots: '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>', left: '<path d="m15 18-6-6 6-6"/>', sort: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>' };
  const icons = () => { if (icons.done || !window.Sav?.registerIcon) return; icons.done = true; for (const [k, v] of Object.entries(ICONS)) window.Sav.registerIcon('so-' + k, v); };
  const css = () => { icons(); if (!document.getElementById('so-bnav-css')) (document.head || document.documentElement).append(make('style', { id: 'so-bnav-css' }, CSS)); };
  css();

  /** An action sheet: sav-action-sheet of SavComponents (1.3+) — its rows, Cancel at the bottom, the handle to drag it down; the
   *  place shown marked with a tick. Choosing a row closes it, then runs it. */
  function actionSheet({ title = '', items = [] } = {}) {
    css();
    // one way to close it: Cancel at the bottom (no X at the top too)
    const s = make('sav-action-sheet', { class: 'so-sheet', label: title || null, 'no-header': title ? null : true, 'no-close': true });
    const runs = new Map();
    let cur = null, n = 0;
    for (const x of items.filter(Boolean)) {
      if (x === '-') { if (s.lastElementChild && s.lastElementChild.localName !== 'sav-divider') s.append(make('sav-divider')); continue; }
      const [ic, label, fn, o = {}] = x, v = 'r' + n++;
      const m = make('sav-menu-item', { value: v, variant: o.danger ? 'danger' : null, disabled: o.disabled || null, 'aria-current': o.current ? 'page' : null },
        ic ? make('sav-icon', { slot: 'prefix', name: ic }) : null, label, o.current ? make('sav-icon', { slot: 'suffix', name: 'so-check' }) : null);
      if (o.current) cur = m;
      runs.set(v, fn);
      s.append(m);
    }
    if (s.lastElementChild?.localName === 'sav-divider') s.lastElementChild.remove();
    document.body.append(s);
    customElements.whenDefined('sav-action-sheet').then(() => {
      const chosen = s.pick();
      // the place shown takes the focus (the sheet gives it to the first row)
      if (cur) requestAnimationFrame(() => { s.rove?.(cur); cur.focus({ preventScroll: true }); });
      return chosen;
    }).then((v) => { setTimeout(() => s.remove(), 50); const fn = runs.get(v); if (fn) { const r = fn(); if (r?.catch) r.catch(() => {}); } });
    return s;
  }

  /** The bar at the bottom of an app on phones and tablets: up to five places, "More" and an action sheet beyond. */
  function bottomNav({ label = '', items = [], current = null, more = [], max = 5 } = {}) {
    css();
    // «Settings» (SavOffice.home): the settings of the app, whatever link the app made from the section
    const all = items.filter(Boolean).map((x) => (x.value === 'settings' && !x.run ? { ...x, href: '#/settings' } : x)), fits = all.length <= max;
    const shown = fits ? all : all.slice(0, max - 1), rest = fits ? [] : all.slice(max - 1);
    const nav = make('sav-bottom-nav', { class: 'so-bnav', label: label || null, fixed: true });
    const go = (x) => { if (x.run) x.run(); else if (x.href) location.href = x.href; };
    for (const x of shown) nav.append(make('sav-bottom-nav-item', { icon: x.icon, label: x.label, value: x.value, href: x.run ? null : x.href || null, badge: x.badge || null, 'data-full': x.short && x.short !== x.label ? x.label : null, 'data-short': x.short && x.short !== x.label ? x.short : null }));
    // a name that would be cut («I miei documenti» → «I miei doc…») gives way to its short one, the whole name in the tip
    const fit = () => {
      for (const n of nav.querySelectorAll('sav-bottom-nav-item[data-short]')) {
        const full = n.dataset.full;
        if (n.getAttribute('label') !== full) n.setAttribute('label', full);
        const l = n.shadowRoot?.querySelector('.l');
        // the text itself against its room, to a fraction of a pixel: the whole numbers of scrollWidth can be equal and the name cut
        const r = document.createRange(); if (l) r.selectNodeContents(l);
        const cut = !!l && l.clientWidth > 0 && (l.scrollWidth > l.clientWidth || r.getBoundingClientRect().width > l.getBoundingClientRect().width + .02);
        if (cut) n.setAttribute('label', n.dataset.short);
        n.title = cut ? full : '';
      }
    };
    // measured again when the font is there: with the one shown before it a name could seem to fit
    if (nav.querySelector('[data-short]') && window.ResizeObserver) { new ResizeObserver(fit).observe(nav); document.fonts?.ready.then(fit).catch(() => {}); }
    if (rest.length || more.length) nav.append(make('sav-bottom-nav-item', { icon: 'so-ellipsis', label: w('more'), value: 'so-more' }));
    let cur = current;
    const mark = () => {
      const inRest = rest.some((x) => x.value === cur);
      nav.querySelectorAll('sav-bottom-nav-item').forEach((n) => n.toggleAttribute('current', n.getAttribute('value') === (inRest ? 'so-more' : cur)));
    };
    nav.setCurrent = (v) => { cur = v; mark(); };
    nav.addEventListener('sav-select', (e) => {
      const v = e.detail.value;
      if (v === 'so-more') {
        actionSheet({ title: w('more'), items: [...rest.map((x) => [x.icon, x.label, () => go(x), { current: x.value === cur }]), rest.length && more.length ? '-' : null, ...more] });
      } else { const x = shown.find((y) => y.value === v); if (x?.run) { cur = v; x.run(); } }
      setTimeout(mark, 0); // the sheet is not a place: the place shown stays marked
    });
    mark();
    return nav;
  }

  /** The rail of the panels of an editor (a sav-bottom-nav: a column on the right on computers, the bar at the bottom on phones and
   *  tablets): at the bottom it never scrolls. From the fifth panel on, they are left out of the bar and "More" opens an action
   *  sheet with them; choosing one presses its own item, so the app opens it as from the bar. Called after the app draws it. */
  function railMore(rail, max = 5) {
    if (!rail) return;
    css();
    // the bar of SavComponents (1.3.2) folds into its own More beyond max-items, at every width: the rail stands on the side of
    // wide screens with every panel, and at the bottom it has this More (phones and tablets only), so the bar never folds it
    rail.setAttribute('max-items', '99');
    rail.querySelector(':scope > .so-rmore')?.remove();
    const all = [...rail.querySelectorAll(':scope > sav-bottom-nav-item')];
    all.forEach((x) => x.classList.remove('so-rover'));
    if (all.length <= max) return;
    const hidden = all.slice(max - 1);
    hidden.forEach((x) => x.classList.add('so-rover'));
    const more = make('sav-bottom-nav-item', { class: 'so-rmore', icon: 'so-ellipsis', label: w('more'), value: 'so-more', current: hidden.some((x) => x.hasAttribute('current')) || null });
    // not a panel: the rail must not hear it (it would open a panel called "so-more")
    more.addEventListener('click', (e) => {
      e.stopPropagation();
      actionSheet({ title: w('more'), items: hidden.map((x) => [x.getAttribute('icon'), x.getAttribute('label'), () => x.click(), { current: x.hasAttribute('current') }]) });
    });
    rail.append(more);
  }

  // ---- the footer of an app, on phones: rows of the menu of the account
  let foot = null;
  // an installed app has no footer on tablets either, nor on the pages to sign in (boot.js: html[data-installed])
  const phone = matchMedia('(max-width: 760px)'), installed = () => !!document.documentElement.dataset.installed;
  const small = { get matches() { return phone.matches || installed(); } };
  function footer(name, credit, setLang) { css(); foot = { name, credit, setLang }; document.documentElement.classList.add('so-nofoot'); }
  const FOOT = { lang: ['Language', 'Lingua'], about: ['About', 'Informazioni su'], more: ['More', 'Altro'], news: ['What’s new', 'Novità'], back: ['Back', 'Indietro'] };
  const f = (k) => FOOT[k][it() ? 1 : 0];
  const langSheet = () => actionSheet({ title: f('lang'), items: [['English', 'en'], ['Italiano', 'it']].map(([label, l]) => [null, label, () => { if (l !== (it() ? 'it' : 'en')) foot.setLang(l); }, { current: l === (it() ? 'it' : 'en') }]) });
  function aboutSheet() {
    const el = foot.credit(), links = [...el.querySelectorAll('a')], made = links.find((a) => a.classList.contains('sm-credit'));
    // the link of the footer itself is followed, so an app that opens its pages by itself keeps doing it
    const follow = (a) => () => { a.hidden = true; document.body.append(a); a.click(); a.remove(); };
    const icon = (a) => { const u = a.getAttribute('href') || ''; return a.classList.contains('vlink') ? 'sparkles' : /privacy/.test(u) ? 'shield' : /terms/.test(u) ? 'file-text' : 'globe'; };
    const rows = links.filter((a) => a !== made).sort((a, b) => b.classList.contains('vlink') - a.classList.contains('vlink'));
    const s = actionSheet({ title: f('about') + ' ' + foot.name, items: rows.map((a) => [icon(a), a.classList.contains('vlink') ? f('news') + ' · ' + a.textContent : a.textContent, follow(a)]) });
    if (made) s.append(make('div', { class: 'so-made' }, made)); // the official credit (assets/brand/credit.css)
  }
  /** The rows in the menu of the account, put there each time it opens (an app may build its menu again). */
  function menuRows(d) {
    d.querySelectorAll('.so-phone').forEach((x) => x.remove());
    // the keys are of no use on a phone
    for (const x of d.querySelectorAll('sav-menu-item')) if (x.querySelector('sav-icon[name="keyboard"]')) x.style.display = small.matches && !matchMedia('(hover: hover)').matches ? 'none' : '';
    if (!foot || !small.matches) return;
    const row = (v, ic, label, end) => make('sav-menu-item', { class: 'so-phone', value: v }, make('sav-icon', { slot: 'prefix', name: ic }), label, end ? make('small', { slot: 'suffix', class: 'so-end' }, end) : null);
    const lines = [...d.children].filter((x) => x.localName === 'sav-divider'), last = lines[lines.length - 1] || null;
    const rows = [make('sav-divider', { class: 'so-phone' }), row('so-lang', 'so-languages', f('lang'), it() ? 'Italiano' : 'English'), row('so-about', 'info', f('about') + ' ' + foot.name)];
    if (last) last.before(...rows); else d.append(...rows);
  }
  /** Called by the button of the apps (savoffice-apps), next to the account in every bar. */
  function besideApps(apps) {
    const box = apps.parentElement;
    if (!box || !foot) return;
    const d = [...box.children].find((x) => x.localName === 'sav-dropdown' && x.querySelector(':scope > sav-avatar[slot="trigger"]'));
    if (d) {
      if (d.soFoot) return;
      d.soFoot = true;
      for (const ev of ['click', 'keydown']) d.addEventListener(ev, (e) => { if (!d.open && e.target.closest?.('[slot="trigger"]')) menuRows(d); }, true);
      d.addEventListener('sav-select', (e) => { const v = e.detail?.value; if (v === 'so-lang') setTimeout(langSheet, 60); if (v === 'so-about') setTimeout(aboutSheet, 60); });
      return;
    }
    // nobody signed in, on a page of the app that has a footer: a button ⋮ with the same rows
    const signing = installed() && box.closest('.authp');
    if (signing && !box.querySelector('.so-aback')) { // the way back to the first page: there is no button of a browser
      const back = make('sav-button', { class: 'so-aback', icon: 'so-left', label: f('back'), title: f('back'), appearance: 'ghost', variant: 'neutral', square: true });
      back.addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = '#/welcome'; });
      box.prepend(back);
    }
    if (box.querySelector('.so-fmore') || (!signing && (box.closest('.landing, .authp') || !document.querySelector('.credit') || document.querySelector('.landing, .authp')))) return;
    const b = make('sav-button', { class: 'so-fmore', icon: 'so-dots', label: f('more'), title: f('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' });
    b.addEventListener('click', () => actionSheet({ title: foot.name, items: [['so-languages', f('lang') + ' · ' + (it() ? 'Italiano' : 'English'), () => setTimeout(langSheet, 60)], ['info', f('about') + ' ' + foot.name, () => setTimeout(aboutSheet, 60)]] }));
    box.append(b);
  }

  // installed on a phone: the order of the list, a word with an arrow next to the title of a home, is an icon as the other buttons there
  if (installed()) {
    let soon = 0;
    const order = () => {
      soon = 0;
      // nobody drags files into an app of a phone or a tablet: the areas for them say what a finger does
      for (const z of document.querySelectorAll('sav-dropzone:not([data-so-tap])')) {
        const pictures = /^image\/[^,]*(,\s*(image\/|\.heic|\.heif)[^,]*)*$/.test(z.getAttribute('accept') || ''), many = z.hasAttribute('multiple'), was = z.getAttribute('label') || '';
        z.dataset.soTap = '';
        if (was && !/trascin|rilasci|\bdrop\b|\bdrag\b/i.test(was)) continue;
        z.setAttribute('label', it() ? 'Tocca per scegliere ' + (pictures ? (many ? 'le immagini' : 'un’immagine') : many ? 'i file' : 'un file') : 'Tap to choose ' + (pictures ? (many ? 'the pictures' : 'a picture') : many ? 'the files' : 'a file'));
      }
      if (!matchMedia('(max-width: 640px)').matches) return;
      for (const b of document.querySelectorAll('.hhead > sav-dropdown > sav-button[caret]:not([icon])')) { b.title = b.textContent.trim(); b.removeAttribute('caret'); b.setAttribute('icon', 'so-sort'); }
    };
    const again = () => { soon ||= requestAnimationFrame(() => { order(); strip(); }); };
    // the strip of the clock takes the colour of <body> (page.js of the iOS app): over an editor, which covers the page, the one of its bar
    let top = '';
    const strip = () => {
      const bar = document.querySelector('.writer>.etop,.sheetapp>.etop,.editor>.etop,.sc>.stop,.viewer .vbar,body>.nb,body>*>.nb,div.wb');
      const c = bar ? getComputedStyle(bar).backgroundColor.replace(/^rgba\((.+), [\d.]+\)$/, 'rgb($1)').replace(/ \/ [\d.]+\)$/, ')') : '';
      if (c !== top) document.body.style.backgroundColor = top = c;
    };
    new MutationObserver(again).observe(document.documentElement, { childList: true, subtree: true });
    new MutationObserver(again).observe(document.documentElement, { attributes: true });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again);
  }

  /* Installed on a phone or a tablet (boot.js), the settings and «What's new» of every app are inner screens: a bar with the way back
     and the name of the page, in place of the logo, the apps and the account. On a phone the settings are first the list of their
     sections, each a screen of its own at the address it has already (#/settings/NAME: the links to a section still work); on a
     tablet the sections stay beside the one shown. The panels of sav-tabs are the app's own: only their tabs give way to the list. */
  if (installed()) {
    css(); document.head.append(make('style', { id: 'so-inner' }, `
:root[data-installed] .so-inner>:is(.brand,.spacer,savoffice-apps,[data-so-palette],.umenu,sav-dropdown){display:none}
:root[data-installed] .so-inner{flex-wrap:nowrap;gap:.25rem;padding-block:max(.35rem,env(safe-area-inset-top)) .35rem;min-height:3.25rem}
:root[data-installed] .so-inner>h1{flex:1;min-width:0;margin:0;font-size:1.2rem;letter-spacing:-.015em;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:root[data-installed] .so-shd:empty,.so-ihelp{display:none}
:root[data-installed] .smain:has(>.so-shd:empty){padding-top:.6rem}:root[data-installed] .smain>.so-shd:empty+p.muted{margin-top:0}
:root[data-installed] :is(.otabs,.stabs){margin-top:.25rem}
:root[data-installed] :is(.otabs,.stabs)[placement]::part(rail){position:sticky;top:calc(3.75rem + env(safe-area-inset-top))}:root[data-installed] :is(.otabs,.stabs)[placement]::part(tab){min-height:2.75rem}
.so-sets{display:none;margin-block:.25rem 1rem}.so-secs .so-sets{display:block}.so-sets sav-list-item::part(base){min-height:3.35rem;padding-block:.5rem}.so-sets sav-list-item::part(title){font-weight:500}.so-sets sav-icon[slot=prefix]{font-size:1.2rem;color:var(--sav-color-primary)}
.so-secs :is(.otabs,.stabs){display:none}.so-sec :is(.otabs,.stabs)::part(rail){display:none}
/* the name of the section is in the bar already */
.so-sec .so-same{display:none}
@media (prefers-reduced-motion:no-preference){.so-in{animation:so-in .22s cubic-bezier(.2,.7,.3,1)}@keyframes so-in{from{opacity:.3;transform:translateX(28%)}}}
/* a row of the settings on a phone: a switch stays beside its words, only what needs the width goes under them */
@media (max-width:700px){:root[data-installed] .orow:has(>.orow-c>sav-switch:only-child){flex-wrap:nowrap}:root[data-installed] .orow>.orow-c:has(>sav-switch:only-child){width:auto;flex:none}}`));
    const narrow = matchMedia('(max-width: 640px)'), pages = new Set();
    const inner = () => {
      for (const p of pages) if (!p.main.isConnected) pages.delete(p);
      for (const main of document.querySelectorAll('.setp main.smain, main:has(>sav-tabs:is(.otabs,.stabs)), main:has(>*>sav-tabs:is(.otabs,.stabs))')) {
        if (main.soInner) continue;
        const bar = main.closest('.home')?.querySelector('.htop') || main.parentElement.querySelector(':scope>.htop'), h1 = main.querySelector('h1');
        if (!bar || !h1) continue;
        main.soInner = true;
        const tabs = main.querySelector('sav-tabs:is(.otabs,.stabs)'), name = h1.textContent;
        const at = () => (location.hash.match(/^#\/settings\/([^/?]+)/) || [])[1] || '';
        const back = make('sav-button', { icon: 'so-left', label: f('back'), title: f('back'), appearance: 'ghost', variant: 'neutral', square: true });
        back.addEventListener('click', () => { if (history.length > 1) history.back(); else location.replace(tabs && narrow.matches && at() ? '#/settings' : '#/'); });
        for (let e = h1.parentElement; e !== main; e = e.parentElement) if (e.children.length < 3) e.classList.add('so-shd');
        bar.classList.add('so-inner'); bar.prepend(back, h1);
        if (!tabs) continue;
        main.querySelectorAll('p').forEach((p) => { if (!tabs.contains(p)) p.classList.add('so-ihelp'); }); // «they hold for this account on every device»
        const secs = [...tabs.children].filter((x) => x.localName === 'sav-tab'), shown = () => secs.find((x) => x.hasAttribute('active')) || secs[0];
        for (const s of secs) { const x = s.querySelector('h2, h3'); if (x && x.textContent.trim() === s.getAttribute('label')) x.classList.add('so-same'); }
        const list = make('sav-list', { class: 'so-sets', appearance: 'card' }, ...secs.map((s) => {
          const row = make('sav-list-item', { button: true }, make('sav-icon', { slot: 'prefix', name: s.getAttribute('icon') }), s.getAttribute('label'));
          row.addEventListener('click', () => { history.pushState(null, '', '#/settings/' + s.getAttribute('name')); tabs.select(s); page.show(true); });
          return row;
        }));
        if (foot) { // the way to what's new, the privacy and the terms, as in the menu of the account
          const about = make('sav-list-item', { button: true }, make('sav-icon', { slot: 'prefix', name: 'info' }), f('about') + ' ' + foot.name);
          about.addEventListener('click', aboutSheet); list.append(about);
        }
        const page = { main, show(enters) {
          const one = narrow.matches && at() ? shown() : null;
          main.classList.toggle('so-secs', narrow.matches && !one); main.classList.toggle('so-sec', !!one);
          if (narrow.matches) tabs.removeAttribute('placement'); else tabs.setAttribute('placement', 'start');
          h1.textContent = one ? one.getAttribute('label') : name;
          if (!enters) return;
          scrollTo(0, 0); const x = one || list; x.classList.add('so-in'); x.addEventListener('animationend', () => x.classList.remove('so-in'), { once: true });
        } };
        tabs.before(list); pages.add(page); page.show();
      }
    };
    narrow.addEventListener('change', () => pages.forEach((p) => p.show()));
    addEventListener('popstate', () => pages.forEach((p) => p.main.isConnected && /^#\/settings\b/.test(location.hash) && p.show()));
    let queued = 0;
    new MutationObserver(() => { queued ||= Promise.resolve().then(() => { queued = 0; inner(); }); }).observe(document.documentElement, { childList: true, subtree: true });
    inner();
  }

  window.SavOffice = Object.assign(window.SavOffice || {}, { bottomNav, actionSheet, railMore, footer, besideApps });
})();

/*
 * SavOffice.clipboard — what was last copied or cut in this tab, kept by the page itself. A browser lets a page WRITE the
 * clipboard at a click, but reading it is another matter: a permission refused once (Chrome), a small «Paste» bubble to
 * press each time (Safari, Firefox), never in some embedded pages. «Paste» of a menu then did nothing but say «use the
 * keys». With this copy the menus paste what was copied in SavOffice even when the system clipboard cannot be read (the
 * keys and the system clipboard, when it can be read, stay the first choice: what was copied in another program is there).
 *   SavOffice.clipboard.kept() -> {html, text, at} | null   (two hours at most; the tab only: sessionStorage)
 *   SavOffice.clipboard.keep({html, text})                  for a copy made without a copy event
 *   SavOffice.clipboard.read({plain}) -> Promise<{html, text, files, own} | null>   what «Paste» of a menu pastes
 */
(() => {
  if (window.SavOffice?.clipboard) return;
  const KEY = 'savoffice-clip', LIFE = 2 * 3600e3;
  let mem = null;
  // fresh: what was kept is still what the system clipboard holds. Nothing else can have written it while this page kept
  // the focus, so «Paste» of a menu uses it without asking the browser to read the clipboard: that read means a
  // permission (Chrome), a «Paste» bubble to press (Safari, Firefox) or HTML given back rebuilt, and the paste waited or
  // lost its format. When the window or the tab is left, the person may copy elsewhere: then the clipboard is read.
  let fresh = false;
  addEventListener('blur', () => { fresh = false; });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') fresh = false; });
  function keep(d) {
    const html = String(d?.html || '').slice(0, 2e6), text = String(d?.text || '').slice(0, 1e6);
    if (!html && !text) return;
    mem = { html, text, at: Date.now() };
    fresh = true;
    try { sessionStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* too large, or no storage: kept for this page */ }
  }
  function kept() {
    let s = null;
    try { s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { /* nothing kept */ }
    const k = s && (!mem || s.at > mem.at) ? s : mem;
    return k && Date.now() - k.at < LIFE && (k.html || k.text) ? k : null;
  }
  // What the app puts in the clipboard during a copy is noted while it writes it (setData): reading it back afterwards
  // (getData) gives nothing in Safari and in the web views of the Mac, and the page kept only the bare words of the
  // selection: «Paste» of the menu then pasted them without their format, while ⌘V (the system's clipboard) was right.
  let writing = null;
  if (window.DataTransfer?.prototype?.setData) {
    const sd = DataTransfer.prototype.setData;
    DataTransfer.prototype.setData = function (type, value) {
      if (writing && writing.dt === this) writing[String(type).toLowerCase()] = String(value ?? '');
      return sd.call(this, type, value);
    };
  }
  const done = (e, w) => {
    if (w.kept) return;
    w.kept = true;
    let html = w['text/html'] || '', text = w['text/plain'] || '';
    if (!html && !text) try { html = e.clipboardData?.getData('text/html') || ''; text = e.clipboardData?.getData('text/plain') || ''; } catch { /* a clipboard that cannot be looked at */ }
    // a copy the browser makes by itself (nothing written by the app): the selection
    if (!html && !text) {
      const f = e.composedPath?.()[0];
      if (f && /^(INPUT|TEXTAREA)$/.test(f.tagName) && typeof f.selectionStart === 'number') { if (f.type !== 'password') text = f.value.slice(f.selectionStart, f.selectionEnd); }
      else { const sel = getSelection(); if (sel && sel.rangeCount && !sel.isCollapsed) { text = String(sel); const box = document.createElement('div'); box.append(sel.getRangeAt(0).cloneContents()); html = box.innerHTML; } }
    }
    keep({ html, text });
  };
  // first (capture): the writing is watched; last (bubbling, or a moment later when a handler stopped the event): it is kept
  const start = (e) => { const w = (writing = { dt: e.clipboardData }); setTimeout(() => { if (writing === w) writing = null; done(e, w); }, 0); };
  const on = (e) => { const w = writing; if (!w || w.dt !== e.clipboardData) return; writing = null; done(e, w); };
  addEventListener('copy', start, true);
  addEventListener('cut', start, true);
  addEventListener('copy', on);
  // what the apps write to the clipboard themselves (a link, «Copy without formatting», cells…) is kept too: otherwise
  // «Paste» would paste the copy before it
  const C = navigator.clipboard;
  if (C?.writeText) { const wt = C.writeText.bind(C); C.writeText = (t) => { keep({ text: String(t ?? '') }); return wt(t); }; }
  if (C?.write) {
    const w = C.write.bind(C);
    C.write = (items) => {
      const p = w(items); // first: some browsers allow the write only right after the click
      (async () => { let html = '', text = ''; for (const it of items || []) { try { if (it.types.includes('text/html')) html ||= await (await it.getType('text/html')).text(); if (it.types.includes('text/plain')) text ||= await (await it.getType('text/plain')).text(); } catch { /* a format that cannot be read */ } } keep({ html, text }); })();
      return p;
    };
  }
  addEventListener('cut', on);
  /**
   * What «Paste» of a menu pastes: {html, text, files, own} or null when there is nothing. One way after the other, so
   * that «Paste» works wherever «Paste without formatting» does:
   *   1. the clipboard with its formats (clipboard.read: text with its look, pictures); some browsers refuse this one and
   *      still give the words;
   *   2. the words of the clipboard (clipboard.readText);
   *   3. what was last copied in SavOffice in this tab (own: true).
   * When the clipboard gave only the words and they are the ones kept here, the look kept here goes with them.
   * plain: only the words are wanted (the first way is skipped).
   */
  async function read({ plain = false } = {}) {
    const k0 = kept();
    if (fresh && k0) return { html: plain ? '' : k0.html, text: k0.text, files: [], own: true }; // the copy of this page is the clipboard: no need to read it
    let html = '', text = '', got = false;
    const files = [];
    if (!plain && navigator.clipboard?.read) {
      try {
        // the HTML as it was written (Chrome 120+, Electron): the usual read gives it back «sanitized», rebuilt with the
        // default look of a blank page (Times, black, every style inline), and the format of the copy was lost on the way
        let list = null;
        try { list = await navigator.clipboard.read({ unsanitized: ['text/html'] }); } catch { list = await navigator.clipboard.read(); }
        for (const it of list) {
          for (const type of it.types) {
            try {
              if (type === 'text/html' && !html) html = await (await it.getType(type)).text();
              else if (type === 'text/plain' && !text) text = await (await it.getType(type)).text();
              else if (type.startsWith('image/')) files.push(new File([await it.getType(type)], 'image.' + type.split('/')[1].replace(/\W.*/, ''), { type }));
            } catch { /* one format that cannot be read: the others */ }
          }
        }
        got = !!(html || text || files.length);
      } catch { /* refused, or not there: the words */ }
    }
    if (!got && navigator.clipboard?.readText) { try { text = await navigator.clipboard.readText(); got = !!text; } catch { /* refused too */ } }
    const k = kept();
    if (!got) return k ? { html: plain ? '' : k.html, text: k.text, files: [], own: true } : null;
    // copied in SavOffice (the same words): its own HTML, exactly what the keys would paste, whatever the browser gave back
    const same = (a, b) => String(a || '').replace(/\s+/g, ' ').trim() === String(b || '').replace(/\s+/g, ' ').trim();
    if (!plain && k?.html && same(k.text, text)) html = k.html;
    return { html: plain ? '' : html, text, files: plain ? [] : files, own: false };
  }
  window.SavOffice = Object.assign(window.SavOffice || {}, { clipboard: { keep, kept, read } });
})();

/*
 * SavOffice.handTo(app, blob, name): any file handed to another app the same way (SavPdfs «Convert to SavDocuments»
 * hands an HTML file to SavDocuments); the app takes it through SavOffice.fromDrive(consumer), as a file of the device.
 * SavOffice.openInPdfs(blob, name) / SavOffice.pdfMade(blob, name) / SavOffice.takeHandoff(key) — a PDF made by an app (its
 * «Export as PDF», «Save as PDF») opens in SavPdfs, to read it, sign it, merge it, edit its pages. The apps are on the same
 * site: the file waits a few minutes in IndexedDB (savoffice-handoff) and SavPdfs, opened with ?handoff=<key>, takes it and
 * forgets it. pdfMade() is called by an app after its PDF was downloaded: a message with «Open in SavPdfs».
 * SavOffice.csvMade(blob, name) — the same for a table: called by an app after its CSV was downloaded (the grades of a
 * class, the answers of a form, the expenses of a group…), a message with «Open in SavSpreadsheets», which opens it there.
 */
(() => {
  const DB = 'savoffice-handoff', KEEP = 10 * 60e3;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const open = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('files', mode), s = t.objectStore('files'); const out = fn(s); t.oncomplete = () => { db.close(); res(out?.result); }; t.onerror = () => { db.close(); rej(t.error); }; }); };
  /** A file handed to another app of the suite (../<app>/?handoff=<key>), which takes it as a file of the device. */
  // win: a window the app opened itself during the click (SavOffice.chatsMake), before the file was ready
  async function handTo(app, blob, name = 'file', win = null) {
    if (!/^sav[a-z]+$/.test(app || '')) return false;
    const key = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    const href = new URL(`../${app}/?handoff=${key}`, location.href.split('#')[0]).href;
    // the window first (a browser lets a page open one only during the click), then the file it will take
    const w = win || window.open(href, '_blank');
    await tx('readwrite', (s) => { s.put({ blob, name: String(name || 'file').slice(0, 200), at: Date.now() }, key); });
    if (win) win.location.replace(href);
    // files left by a window that never came: away after a while
    tx('readwrite', (s) => { const r = s.openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return; if (Date.now() - (c.value?.at || 0) > KEEP) c.delete(); c.continue(); }; }).catch(() => {});
    if (!w) location.href = href; // no new window allowed: here
    return true;
  }
  const openInPdfs = (blob, name = 'document.pdf') => handTo('savpdfs', blob, name);
  async function takeHandoff(key) {
    if (!/^[a-f0-9]{24}$/.test(key || '')) return null;
    let x = null;
    await tx('readwrite', (s) => { const r = s.get(key); r.onsuccess = () => { x = r.result || null; s.delete(key); }; });
    return x && Date.now() - x.at < KEEP && x.blob ? x : null;
  }
  function pdfMade(blob, name) {
    if (!blob || /\/savpdfs\//.test(location.pathname) || !window.Sav?.toast) return;
    const tst = window.Sav.toast(it() ? 'PDF pronto. Aprilo in SavPdfs per leggerlo, firmarlo o modificarne le pagine.' : 'PDF ready. Open it in SavPdfs to read it, sign it or edit its pages.', { variant: 'neutral', duration: 9000 });
    const b = document.createElement('sav-button');
    b.setAttribute('size', 'sm'); b.setAttribute('appearance', 'outline'); b.setAttribute('variant', 'neutral');
    b.style.cssText = 'display:flex;width:fit-content;margin-top:.45rem';
    b.textContent = it() ? 'Apri in SavPdfs' : 'Open in SavPdfs';
    b.addEventListener('click', () => { openInPdfs(blob, name).catch(() => {}); tst.hide?.(); tst.remove?.(); });
    tst.append(b);
  }
  function csvMade(blob, name) {
    if (!blob || /\/savspreadsheets\//.test(location.pathname) || !window.Sav?.toast) return;
    const tst = window.Sav.toast(it() ? 'CSV pronto. Aprilo in SavSpreadsheets per ordinarlo, filtrarlo o farne un grafico.' : 'CSV ready. Open it in SavSpreadsheets to sort it, filter it or chart it.', { variant: 'neutral', duration: 9000 });
    const b = document.createElement('sav-button');
    b.setAttribute('size', 'sm'); b.setAttribute('appearance', 'outline'); b.setAttribute('variant', 'neutral');
    b.style.cssText = 'display:flex;width:fit-content;margin-top:.45rem';
    b.textContent = it() ? 'Apri in SavSpreadsheets' : 'Open in SavSpreadsheets';
    b.addEventListener('click', () => { handTo('savspreadsheets', blob, name || 'table.csv').catch(() => {}); tst.hide?.(); tst.remove?.(); });
    tst.append(b);
  }
  window.SavOffice = Object.assign(window.SavOffice || {}, { openInPdfs, handTo, takeHandoff, pdfMade, csvMade });
})();

/*
 * SavOffice.convert — «Convert with SavConverter», the same in every app that has files (SavDrive, SavPhotos, SavPdfs):
 *   SavOffice.convertible(name) -> bool       SavConverter reads a file with that name (its extension)
 *   SavOffice.convertDrive(ids)               files of SavDrive: ../savconverter/?savdrive=<id> (one, through
 *                                             SavOffice.fromDrive) or ?drive=<id>,<id>… (several, at most 100)
 *   SavOffice.convertFile(blob, name)         a file the app holds (SavOffice.handTo)
 * The icon of the function is arrow-right-left (the «Convert» of SavConverter), its words «Converti con SavConverter».
 */
(() => {
  // what SavConverter reads (savconverter/assets/formats.js, the extensions of every format it reads)
  const EXT = new Set('pdf docx doc odt rtf savdoc md markdown html htm txt epub fb2 savboo pptx ppt odp savpre xlsx xlsm xls ods csv tsv savspr json jsonl savwhi savdia drawio savnot savtas savsco musicxml mxl vcf vcard savcon ics ical ifb savcal srt vtt ass ssa sbv png jpg jpeg jfif webp avif gif bmp ico tiff tif svg heic heif zip cbz mp4 m4v webm mov qt mkv avi wmv asf flv 3gp 3g2 mpeg mpg vob ts mts m2ts ogv mp3 wav m4a aac ogg oga opus flac aiff aif aifc wma amr weba caf'.split(' '));
  const convertible = (name) => EXT.has((/\.([a-z0-9]+)$/i.exec(String(name || '')) || [])[1]?.toLowerCase());
  const page = (q) => new URL(`../savconverter/${q}`, location.href.split('#')[0]).href;
  function convertDrive(ids) {
    const list = [...new Set((ids || []).filter((x) => /^[A-Za-z0-9]{16}$/.test(x)))].slice(0, 100);
    if (!list.length) return false;
    window.open(page(list.length === 1 ? `?savdrive=${list[0]}` : `?drive=${list.join(',')}`), '_blank', 'noopener');
    return true;
  }
  const convertFile = (blob, name) => window.SavOffice?.handTo?.('savconverter', blob, name);
  window.SavOffice = Object.assign(window.SavOffice || {}, { convertible, convertDrive, convertFile });
})();

/*
 * SavOffice.compress — «Compress with SavCompresser», the same in every app that has files (SavDrive, SavPhotos):
 *   SavOffice.compressible(name) -> bool      SavCompresser makes a file with that name (its extension) smaller
 *   SavOffice.compressDrive(ids)              files of SavDrive: ../savcompresser/?savdrive=<id> (one, through
 *                                             SavOffice.fromDrive) or ?drive=<id>,<id>… (several, at most 100)
 *   SavOffice.compressFile(blob, name)        a file the app holds (SavOffice.handTo)
 * The icon of the function is shrink (the «Compress» of SavCompresser), its words «Comprimi con SavCompresser».
 */
(() => {
  // what SavCompresser reads (savcompresser/assets/formats.js, the extensions of every format it makes smaller)
  const EXT = new Set('pdf jpg jpeg jfif jpe png webp avif heic heif gif bmp tiff tif mp4 m4v mov qt mkv webm avi wmv asf flv 3gp 3g2 mpeg mpg vob ts mts m2ts ogv mp3 m4a aac ogg oga opus flac wav wave aiff aif aifc wma amr weba caf docx docm xlsx xlsm pptx pptm odt ods odp epub'.split(' '));
  const compressible = (name) => EXT.has((/\.([a-z0-9]+)$/i.exec(String(name || '')) || [])[1]?.toLowerCase());
  const page = (q) => new URL(`../savcompresser/${q}`, location.href.split('#')[0]).href;
  function compressDrive(ids) {
    const list = [...new Set((ids || []).filter((x) => /^[A-Za-z0-9]{16}$/.test(x)))].slice(0, 100);
    if (!list.length) return false;
    window.open(page(list.length === 1 ? `?savdrive=${list[0]}` : `?drive=${list.join(',')}`), '_blank', 'noopener');
    return true;
  }
  const compressFile = (blob, name) => window.SavOffice?.handTo?.('savcompresser', blob, name);
  window.SavOffice = Object.assign(window.SavOffice || {}, { compressible, compressDrive, compressFile });
})();

/*
 * SavOffice.chats — «Send in SavChats», the same in every app that has files or documents (SavDrive, SavPhotos, SavPdfs,
 * every editor in ⌘J): the file opens in SavChats, where the person chooses the chat it goes to; it is
 * encrypted there, on the device, before it leaves.
 *   SavOffice.chatsDrive(ids)          files of SavDrive: ../savchats/?savdrive=<id> (one, through SavOffice.fromDrive)
 *                                      or ?drive=<id>,<id>… (several, at most 30)
 *   SavOffice.chatsFile(blob, name)    a file the app holds (SavOffice.handTo)
 *   SavOffice.chatsMake(make)          a file still to be made (make: async () => ({blob, name})): the window opens at
 *                                      once, during the click, as a browser wants, and gets the file when it is ready
 *   SavOffice.chatsLabel()             its words, «Invia in SavChats»; SavOffice.chatsIcon() the name of its icon
 *                                      (so-chats, registered here: no app needs it in its own icons)
 */
(() => {
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const ICON = '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="m10 9.5 4 2.5-4 2.5z"/>';
  const chatsIcon = () => { if (!chatsIcon.done && window.Sav?.registerIcon) { window.Sav.registerIcon('so-chats', ICON); chatsIcon.done = true; } return 'so-chats'; };
  const chatsLabel = () => (it() ? 'Invia in SavChats' : 'Send in SavChats');
  const page = (q) => new URL(`../savchats/${q}`, location.href.split('#')[0]).href;
  function chatsDrive(ids) {
    const list = [...new Set((ids || []).filter((x) => /^[A-Za-z0-9]{16}$/.test(x)))].slice(0, 30);
    if (!list.length) return false;
    window.open(page(list.length === 1 ? `?savdrive=${list[0]}` : `?drive=${list.join(',')}`), '_blank', 'noopener');
    return true;
  }
  const chatsFile = (blob, name) => window.SavOffice?.handTo?.('savchats', blob, name);
  async function chatsMake(make) {
    const w = window.open('', '_blank'); // now, while the click lasts: later the browser would refuse it
    try {
      const x = await make();
      if (!x?.blob) { w?.close(); return false; }
      return window.SavOffice.handTo('savchats', x.blob, x.name || 'file', w && !w.closed ? w : null);
    } catch (e) { w?.close(); throw e; }
  }
  /** For ⌘J: the open document of an editor (make, as its «Download») sent in a chat. */
  const chatsCommands = (make) => (typeof make === 'function' ? [{ label: 'SavChats', items: [{ icon: chatsIcon(), label: chatsLabel(), keywords: 'chat chats message messaggio send invia condividi share savchats', run: () => chatsMake(make).catch(() => window.Sav?.toast?.(it() ? 'Il file non si è potuto preparare.' : 'The file could not be made.', { variant: 'danger' })) }] }] : []);
  window.SavOffice = Object.assign(window.SavOffice || {}, { chatsDrive, chatsFile, chatsMake, chatsLabel, chatsIcon, chatsCommands });
})();

/*
 * SavOffice.guest — every app of the suite (but SavDrive and SavPhotos) can be used without an account: as a guest a file
 * is only opened (from the device, or made new), changed and downloaded; nothing is saved by itself and nothing goes to
 * SavDrive. A discreet bar says so and invites to make an account; a feature that needs one (save in SavDrive, share,
 * versions…) opens a window that explains why. Signing in or making the account from there brings the document that is
 * open into the account: it waits in IndexedDB (the same store as SavOffice.handTo) and the app takes it after the sign-in.
 *
 *   SavOffice.guest.start({ app: 'SavDocuments', exportNow: async () => ({ blob, name }) | null, signIn(), signUp(), ok: () => bool })
 *     the app runs as a guest: the bar appears (until it is closed for this visit); exportNow makes the file of the open
 *     document (the same as its «Download»), to bring it into the account; signIn / signUp go to the pages of the account.
 *   SavOffice.guest.stop()                      signed in, or another screen: the bar goes away
 *   SavOffice.guest.on() -> bool                the app is used as a guest now
 *   SavOffice.guest.need(what?) -> false        a feature that needs an account: the window (what: its name); returns false
 *   SavOffice.guest.claim(consumer, {quiet})    after the sign-in: the document brought from the guest visit, given to
 *     consumer({ files: [{ name, getFile }] }) as a file of the device (the app opens it, so it becomes one of the account)
 */
(() => {
  if (window.SavOffice?.guest) return;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const W = {
    bar: ['You are using {app} as a guest: nothing is saved.', 'Stai usando {app} come ospite: niente viene salvato.'],
    bar_t: ['With a free account what you write stays in SavDrive and you find it on every device.', 'Con un account gratuito quello che scrivi resta in SavDrive e lo ritrovi su ogni dispositivo.'],
    bar_short: ['Guest: changes are not saved', 'Ospite: le modifiche non vengono salvate'],
    make: ['Create a free account', 'Crea un account gratuito'], signin: ['Sign in', 'Accedi'], close: ['Close', 'Chiudi'], cancel: ['Not now', 'Non ora'],
    need_t: ['This needs an account', 'Per questo serve un account'],
    need: ['{what} works with an account: free, the same for every app of SavOffice, with your files kept in SavDrive.', '{what} funziona con un account: gratuito, lo stesso per tutte le app di SavOffice, con i tuoi file conservati in SavDrive.'],
    need_any: ['This works with an account: free, the same for every app of SavOffice, with your files kept in SavDrive.', 'Questo funziona con un account: gratuito, lo stesso per tutte le app di SavOffice, con i tuoi file conservati in SavDrive.'],
    bring: ['What you have open now comes with you into the account.', 'Quello che hai aperto ora viene portato nel tuo account.'],
    brought: ['What you had open as a guest is now in your account.', 'Quello che avevi aperto da ospite ora è nel tuo account.'],
    leave: ['As a guest the changes are not saved: download the file first if you want to keep it.', 'Come ospite le modifiche non vengono salvate: scarica prima il file se vuoi tenerlo.'],
  };
  const w = (k, v = {}) => W[k][it() ? 1 : 0].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
  const KEY = 'savoffice-guest-import', HIDE = 'savoffice-guest-bar', KEEP = 30 * 60e3;
  const CSS = `.so-guest{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:900;display:flex;align-items:center;gap:.6rem;max-width:min(52rem,calc(100vw - 1.5rem));padding:.3rem .35rem .3rem .9rem;font-size:.8rem;border:1px solid var(--sav-color-border,rgba(128,128,128,.3));border-radius:999px;background:color-mix(in srgb,var(--sav-color-surface,#fff) 92%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 8px 28px rgb(0 0 0 / .18);font-size:.84rem}
.so-guest>span{flex:1;min-width:0;color:var(--sav-color-text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.so-guest>span b{color:var(--sav-color-text);font-weight:600}.so-guest .so-g-short{display:none}
@media (max-width:700px){.so-guest{bottom:calc(76px + env(safe-area-inset-bottom));border-radius:14px}.so-guest .so-g-long{display:none}.so-guest .so-g-short{display:inline}}
@media (max-width:640px){.so-guest{flex-wrap:wrap;row-gap:.4rem;column-gap:.5rem;box-sizing:border-box;width:min(52rem,calc(100vw - 1.5rem));padding:.45rem .4rem .4rem .85rem}.so-guest>span{flex:1 1 calc(100% - 3rem);white-space:normal;line-height:1.35}.so-guest>.so-g-x{order:1;align-self:flex-start}.so-guest>sav-button:not(.so-g-x){order:2;flex:1 1 auto}}
body:has(>.so-guest) sav-toast-stack:not([placement^="top"]){bottom:calc(var(--so-guest-room,4rem) + .6rem)!important}`;
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter((x) => x != null && x !== false)); return e; };
  let cur = null, bar = null;
  const hidden = () => { try { return sessionStorage.getItem(HIDE) === (cur?.app || ''); } catch { return false; } };

  /** The document open now kept for the account (it waits, as the files of SavOffice.handTo do, for half an hour). */
  async function keepForAccount() {
    if (!cur?.exportNow || !window.SavOffice?.handTo) return;
    let f = null;
    try { f = await cur.exportNow(); } catch { /* nothing to bring */ }
    if (!f?.blob) return;
    const key = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    await new Promise((res) => { const r = indexedDB.open('savoffice-handoff', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => { const db = r.result, tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put({ blob: f.blob, name: String(f.name || 'file').slice(0, 200), at: Date.now() }, key); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => { db.close(); res(); }; }; r.onerror = () => res(); });
    try { localStorage.setItem(KEY, JSON.stringify({ app: location.pathname.split('/').filter(Boolean)[0] || '', key, at: Date.now() })); } catch { /* private mode: nothing brought */ }
  }
  const go = async (kind) => { await keepForAccount(); if (cur) cur.dirty = () => false; /* it is kept: leaving the page asks nothing */ (kind === 'up' ? cur?.signUp || cur?.signIn : cur?.signIn)?.(); };

  function drawBar() {
    bar?.remove(); bar = null;
    if (!cur || hidden()) return;
    if (!document.getElementById('so-guest-css')) document.head.append(el('style', { id: 'so-guest-css' }, CSS));
    const b = (label, o, run) => { const x = el('sav-button', { size: 'sm', ...o }, label); x.addEventListener('click', run); return x; };
    const close = el('sav-button', { class: 'so-g-x', size: 'sm', appearance: 'ghost', variant: 'neutral', square: '', icon: 'x', label: w('close'), title: w('close') });
    close.addEventListener('click', () => { try { sessionStorage.setItem(HIDE, cur.app); } catch { /* private mode */ } bar?.remove(); bar = null; });
    bar = el('div', { class: 'so-guest', role: 'status', title: w('bar_t') }, el('span', {}, el('span', { class: 'so-g-long' }, w('bar', { app: cur.app })), el('b', { class: 'so-g-short' }, w('bar_short'))),
      b(w('make'), { variant: 'primary', appearance: 'solid' }, () => go('up')), b(w('signin'), { appearance: 'outline', variant: 'neutral' }, () => go('in')), close);
    document.body.append(bar);
    // the toasts at the bottom go above the bar (they covered its start): the room it takes, kept up to date
    const room = () => { if (bar) document.documentElement.style.setProperty('--so-guest-room', Math.max(0, innerHeight - bar.getBoundingClientRect().top) + 'px'); };
    room();
    new ResizeObserver(room).observe(bar);
  }
  // leaving with changes: as a guest nothing is saved
  const beforeUnload = (e) => { if (cur && cur.dirty?.()) { e.preventDefault(); e.returnValue = w('leave'); } };

  function need(what) {
    if (!document.getElementById('so-guest-css')) document.head.append(el('style', { id: 'so-guest-css' }, CSS));
    const btn = (label, o, run) => { const x = el('sav-button', { slot: 'footer', ...o }, label); x.addEventListener('click', run); return x; };
    const d = el('sav-dialog', { label: w('need_t'), 'sheet-on-mobile': true, style: '--width:min(28rem, calc(100vw - 2rem))' },
      el('p', { style: 'margin:0 0 .6rem' }, what ? w('need', { what }) : w('need_any')), cur?.exportNow ? el('p', { style: 'margin:0;color:var(--sav-color-text-muted);font-size:.88rem' }, w('bring')) : null,
      btn(w('cancel'), { appearance: 'outline', variant: 'neutral' }, () => d.hide()),
      btn(w('signin'), { appearance: 'outline', variant: 'neutral' }, () => { d.hide(); go('in'); }),
      btn(w('make'), { appearance: 'solid', variant: 'primary' }, () => { d.hide(); go('up'); }));
    d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
    return false;
  }

  window.SavOffice = Object.assign(window.SavOffice || {}, {
    guest: {
      start(o) { cur = { ...(o || {}) }; drawBar(); addEventListener('beforeunload', beforeUnload); },
      stop() { cur = null; bar?.remove(); bar = null; removeEventListener('beforeunload', beforeUnload); },
      on: () => !!cur,
      need,
      /** After the sign-in: the document of the guest visit to this app, given as a file of the device. */
      claim(consumer, o = {}) { // o.quiet: the app says it itself
        let x = null;
        try { x = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* none */ }
        const app = location.pathname.split('/').filter(Boolean)[0] || '';
        if (!x || x.app !== app || Date.now() - (x.at || 0) > KEEP) return false;
        try { localStorage.removeItem(KEY); } catch { /* private mode */ }
        Promise.resolve(window.SavOffice?.takeHandoff?.(x.key)).then((f) => {
          if (!f?.blob) return;
          const file = new File([f.blob], f.name || 'file', { type: f.blob.type || '' });
          consumer({ files: [{ kind: 'file', name: file.name, getFile: async () => file }] });
          if (!o.quiet) window.Sav?.toast?.(w('brought'), { variant: 'success', placement: 'bottom-start' });
        }).catch(() => {});
        return true;
      },
    },
  });
})();

/*
 * SavOffice.dropOpen — on the home of an app, a file dragged from the device and dropped anywhere on the page opens, as
 * with its «Open a file». While it is over the page a veil says so, with the kinds of file the app reads; another kind is
 * refused with a message (left alone, the browser would leave the app to show it). Called once, when the app starts:
 *   SavOffice.dropOpen({ accept, open(files), when, multiple, fail, add })
 *     accept    the same list as the file picker of the app ('.docx,.odt,image/*'; only extensions and groups count)
 *     open      given the files (one, unless multiple)
 *     when      () -> bool: the page shown takes files now (the home, not an editor, which has its own drop)
 *     fail      (error) told when open does not work
 *     add       true when the file is added to what is there already (contacts, calendars…), not opened by itself
 * The apps that take whatever is dropped (SavDrive, SavPhotos, SavConverter…) give drop in place of open:
 *     drop      (event) the files and folders as they come, to read at once (the browser empties them after the event)
 *     into      (event) -> {name, node} | null: where they go, said in the veil while the file moves; node: the card under it
 *     title     words of its own in place of «Drop the files to upload them»; note: the small line under them (a function gets what into gave; without it,
 *               the kinds of accept, which can be a function as these two); icon: the one of what will happen
 *     dialog    the sav-dialog that takes the files (an email being written): with any other open, nothing is taken
 * It returns a function that ends it (a page that is left; nothing happens when another page has taken its place).
 */
(() => {
  if (window.SavOffice?.dropOpen) return;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const W = {
    open: ['Drop the file to open it', 'Rilascia il file per aprirlo'],
    add: ['Drop the file to import it', 'Rilascia il file per importarlo'],
    bad: ['“{name}” cannot be opened here. Files accepted: {kinds}', '«{name}» non si può aprire qui. File accettati: {kinds}'],
    one: ['One file at a time: only “{name}” was taken', 'Un file alla volta: è stato preso solo «{name}»'],
    images: ['pictures', 'immagini'],
    up: ['Drop the files to upload them', 'Rilascia i file per caricarli'],
    into: ['Drop the files to upload them to “{name}”', 'Rilascia i file per caricarli in «{name}»'],
  };
  const w = (k, v = {}) => W[k][it() ? 1 : 0].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
  const CSS = `.so-drop{position:fixed;inset:0;width:auto;height:auto;margin:0;border:0;overflow:hidden;z-index:890;display:grid;place-items:center;padding:1rem;box-sizing:border-box;background:color-mix(in oklab,var(--sav-color-primary) 16%,rgb(0 0 0 / .25));pointer-events:none}.so-drop[hidden]{display:none}
.so-drop>div{display:grid;justify-items:center;gap:.6rem;max-width:26rem;padding:2rem 2.4rem;border-radius:22px;background:var(--sav-color-surface);color:var(--sav-color-text);border:2px dashed var(--sav-color-primary);box-shadow:0 18px 50px rgb(0 0 0 / .22);font-size:1.05rem;text-align:center}
.so-drop sav-icon{font-size:2.2rem;color:var(--sav-color-primary)}.so-drop small{font-size:.8rem;line-height:1.5;color:var(--sav-color-text-muted)}.so-drop b{max-width:100%;overflow-wrap:anywhere}
.so-drop.low{place-items:end center;padding-bottom:calc(1.5rem + env(safe-area-inset-bottom))}.so-drop-on{outline:3px solid var(--sav-color-primary)!important;outline-offset:3px;border-radius:12px}`;
  // the icon of «Open a file» (Lucide, ISC licence), so it is there whatever icons the app carries
  const ICON = '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M12 12v6"/><path d="m15 15-3-3-3 3"/>';
  let cur = null, on = false, veil = null, depth = 0, timer = 0, inside = false, node = null, said = '';

  const val = (x, to) => (typeof x === 'function' ? x(to) : x) || '';
  const parts = () => String(val(cur.accept)).toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
  const exts = () => parts().filter((x) => x[0] === '.');
  const kinds = () => [...exts().map((x) => x.slice(1).toUpperCase()), parts().includes('image/*') ? w('images') : null].filter(Boolean).join(', ');
  const fits = (f) => { const n = (f.name || '').toLowerCase(); return exts().some((x) => n.endsWith(x)) || (parts().includes('image/*') && /^image\//.test(f.type)); };
  // a picture or a link of the page itself being dragged is not a file of the device (some browsers call it one)
  const files = (e) => !inside && [...(e.dataTransfer?.types || [])].includes('Files');
  const mark = (n) => { if (n === node) return; node?.classList.remove('so-drop-on'); node = n; node?.classList.add('so-drop-on'); };
  const off = () => { depth = 0; clearTimeout(timer); mark(null); if (veil) { veil.hidden = true; try { veil.hidePopover(); } catch { /* not a popover */ } } };
  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); n.append(...kids); return n; };

  function show(e) {
    if (!document.getElementById('so-drop-css')) document.head.append(el('style', { id: 'so-drop-css' }, CSS));
    window.Sav?.registerIcon?.('so-file-up', ICON);
    if (!veil) { veil = el('div', { class: 'so-drop', role: 'status', popover: 'manual', hidden: '' }) /* a popover: above the dialogs too */; document.body.append(veil); }
    const to = cur.into?.(e) || null;
    const title = cur.drop ? (to?.name ? w('into', { name: to.name }) : val(cur.title) || w('up')) : w(cur.add ? 'add' : 'open'), note = val(cur.note, to) || kinds();
    // drawn again only when the words change: this runs all the time the file moves
    if (veil.hidden || said !== title + note + cur.icon) {
      said = title + note + cur.icon;
      veil.replaceChildren(el('div', {}, el('sav-icon', { name: cur.icon || 'so-file-up' }), el('b', {}, title), ...(note ? [el('small', {}, note)] : [])));
      veil.hidden = false;
      try { if (!veil.matches(':popover-open')) veil.showPopover(); } catch { /* an older browser: above the page, under a dialog */ }
    }
    if (to?.node === node) return;
    mark(to?.node || null);
    // the words never cover the card the file is over: they go to the bottom of the page while it is in the middle
    const r = node?.getBoundingClientRect(), b = veil.firstChild.getBoundingClientRect(), top = (innerHeight - b.height) / 2;
    veil.classList.toggle('low', !!r && r.right > b.left && r.left < b.right && r.bottom > top && r.top < top + b.height);
  }
  function start() {
    // (dragend never comes when what was dragged has left the page meanwhile: the pointer moving again says it is over)
    const over = () => { inside = false; };
    addEventListener('dragstart', () => { inside = true; addEventListener('pointermove', over, { once: true, capture: true }); }, true);
    addEventListener('dragend', over, true);
    // a drop zone on the page (SavPdfs, SavConverter…) takes the event for itself: the veil stays, the zone takes the files
    const zone = (e) => e.composedPath().some((x) => x.localName === 'sav-dropzone');
    const free = () => { const d = [...document.querySelectorAll('sav-dialog[open]')]; return cur.dialog ? d.every((x) => x === cur.dialog) && d.length : !d.length; };
    const takes = (e) => cur && files(e) && (!e.defaultPrevented || zone(e)) && free() && (!cur.when || cur.when());
    addEventListener('dragenter', (e) => { if (!takes(e)) return; depth++; if (!veil || veil.hidden) show(e); });
    addEventListener('dragleave', (e) => { if (files(e) && --depth <= 0) off(); });
    addEventListener('dragover', (e) => {
      if (!takes(e)) return;
      if (!veil || veil.hidden || cur.into) show(e);
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      // it goes on while the file is over the page: when it stops without a word (the page drawn again under it), the veil leaves
      clearTimeout(timer);
      timer = setTimeout(off, 1500);
    });
    addEventListener('drop', (e) => {
      inside = false;
      if (!cur || !veil || veil.hidden) return;
      e.preventDefault();
      off();
      if (zone(e)) return;
      const failed = (x) => { if (cur?.fail) cur.fail(x); else console.error(x); };
      if (cur.drop) { try { Promise.resolve(cur.drop(e)).catch(failed); } catch (x) { failed(x); } return; }
      const all = [...(e.dataTransfer?.files || [])], good = all.filter(fits);
      if (!all.length) return;
      const say = (msg, variant) => window.Sav?.toast?.(msg, { variant, placement: 'bottom-start', duration: 6000 });
      if (!good.length) return void say(w('bad', { name: all[0].name, kinds: kinds() }), 'danger');
      if (!cur.multiple && all.length > 1) say(w('one', { name: good[0].name }), 'neutral');
      Promise.resolve().then(() => cur.open(cur.multiple ? good : [good[0]])).catch(failed);
    });
  }
  function dropOpen(o) { off(); cur = o; if (!on) { on = true; start(); } return () => { if (cur === o) { off(); cur = null; } }; }
  window.SavOffice = Object.assign(window.SavOffice || {}, { dropOpen });
})();

/*
 * Maintenance (include/maintenance-gate.php): while the site is under maintenance every page and API answers 503 with the
 * header X-Maintenance: on. An installed app (or SavOffice for Mac) opens from the shell kept by its service worker, so it
 * would only see its calls fail with an error it does not know. Here, for every app of the suite at once, the first such
 * answer covers the page with a notice in the language of the page (until when, the note of /.maintenance), which asks
 * again by itself (every 30 seconds, and right at the time it should end) and reloads the app when the site is back.
 * People with the key never get a 503.
 */
(() => {
  if (!window.fetch || window.SavOffice?.maintenance) return;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const W = {
    title: ['Manutenzione in corso', 'Maintenance in progress'],
    lede: ['Stiamo facendo dei lavori su SavOffice. Torna tra poco: i tuoi dati sono al sicuro.', 'We are working on SavOffice. Please come back shortly: your data is safe.'],
    until: ['Dovrebbe finire entro le {t} (ora italiana).', 'It should be over by {t} (Italian time).'],
    retry: ['Riprova', 'Try again'],
    auto: ['L’app si riapre da sola quando i lavori sono finiti.', 'The app opens again by itself when the work is over.'],
  };
  const w = (k) => W[k][it() ? 0 : 1];
  const native = window.fetch.bind(window);
  let box = null, timer = 0, endTimer = 0, rev = '';
  const isMaintenance = (r) => r && r.status === 503 && r.headers.get('X-Maintenance') === 'on';

  function show(info, r) {
    if (box) return;
    rev = (r && r.headers.get('X-Maintenance-Rev')) || rev;
    const note = info && info.note ? (typeof info.note === 'string' ? info.note : info.note[it() ? 'it' : 'en'] || info.note.en || info.note.it || '') : '';
    let until = '';
    if (info && info.until) {
      const d = new Date(info.until);
      if (!isNaN(d)) {
        // the time in Rome, and the day only when it is not today (as the page of include/maintenance-gate.php)
        const loc = it() ? 'it-IT' : 'en-GB', day = (x) => x.toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });
        const time = d.toLocaleTimeString(loc, { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
        const date = d.toLocaleDateString(loc, { timeZone: 'Europe/Rome', day: 'numeric', month: 'long' });
        until = w('until').replace('{t}', time + (day(d) === day(new Date()) ? '' : (it() ? ' del ' : ' on ') + date));
      }
    }
    const el = (tag, css, text) => { const n = document.createElement(tag); if (css) n.style.cssText = css; if (text) n.textContent = text; return n; };
    box = el('div', 'position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;'
      + 'background:var(--sav-color-surface,#fff);color:var(--sav-color-text,#1d1b20);font-family:var(--sav-font,system-ui,sans-serif)');
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'so-maint-title');
    const card = el('div', 'max-width:30rem;width:100%;display:flex;flex-direction:column;gap:12px');
    const h = el('h1', 'margin:0;font-size:1.6rem;line-height:1.2', w('title'));
    h.id = 'so-maint-title';
    card.append(h, el('p', 'margin:0;line-height:1.5', w('lede')));
    if (until) card.append(el('p', 'margin:0;line-height:1.5;font-weight:600', until));
    if (note) card.append(el('p', 'margin:0;line-height:1.5', note));
    card.append(el('p', 'margin:0;font-size:var(--sav-font-size-sm,.875rem);color:var(--sav-color-text-muted,#666)', w('auto')));
    const again = document.createElement('sav-button');
    again.setAttribute('variant', 'primary');
    again.setAttribute('appearance', 'solid');
    again.style.alignSelf = 'flex-start';
    again.textContent = w('retry');
    again.addEventListener('click', () => location.reload());
    card.append(again);
    box.append(card);
    (document.body || document.documentElement).append(box);
    again.focus?.();
    // back by itself: the page of the app answers again (not a 503 of maintenance) -> the app opens again. Asked every
    // 30 s, right after the time it should end, and when the page is looked at again (a tab left open overnight)
    // another end or message (X-Maintenance-Rev changes): the notice is drawn again with it
    const end = info && info.until ? new Date(info.until).getTime() : NaN;
    clearInterval(timer);
    clearTimeout(endTimer);
    timer = setInterval(check, 30000);
    if (end > Date.now()) endTimer = setTimeout(check, Math.min(end - Date.now() + 2000, 2147483000));
  }
  function check() {
    if (!box) return;
    native(location.href, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' }).then((r) => {
      if (!isMaintenance(r)) { if (r.status < 500) { clearInterval(timer); location.reload(); } return; } // a passing 502 is not the end
      const now = r.headers.get('X-Maintenance-Rev');
      if (!now || now === rev) return;
      // the address as JSON (not text/html): the gate answers with its details, until and note
      native(location.href, { cache: 'no-store', credentials: 'same-origin', headers: { Accept: 'application/json' } })
        .then((j) => j.json().then((info) => { box.remove(); box = null; rev = now; show(info, j); })).catch(() => {});
    }).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });

  window.fetch = function (...args) {
    return native(...args).then((r) => {
      if (isMaintenance(r) && !box) r.clone().json().then((info) => show(info, r), () => show(null, r));
      return r;
    });
  };
  window.SavOffice = Object.assign(window.SavOffice || {}, { maintenance: { show, on: () => !!box } });
})();

/*
 * The English of the suite is British. The apps write lang="en" on <html> (their code tests that word); <body> says en-GB, so
 * whatever reads the language of the place where it stands (the date and time pickers of SavComponents) writes «22 Dec 1985»,
 * «08:00» and «CET», not «Dec 22, 1985», «8:00 AM» and «GMT+1». Italian stays as it is.
 */
(() => {
  if (window.SavOffice?.britishBody) return;
  const sync = () => {
    const b = document.body;
    if (!b) return;
    if (/^en$/i.test(document.documentElement.lang)) { if (b.getAttribute('lang') !== 'en-GB') b.setAttribute('lang', 'en-GB'); }
    else if (b.getAttribute('lang') === 'en-GB') b.removeAttribute('lang');
  };
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  if (document.body) sync(); else document.addEventListener('DOMContentLoaded', sync, { once: true });
  window.SavOffice = Object.assign(window.SavOffice || {}, { britishBody: true });
})();

/*
 * SavOffice.spell — the checker of the texts (spell/spell.js): wrong words, grammar and style, underlined while a person writes, in
 * every app. It is loaded the first time someone writes in a text that says spellcheck="true" (contenteditable), so a page where
 * nothing is written does not carry it. An app attaches it by itself to have the marks at once, or in the language of its document:
 *   SavOffice.spell.attach(element, { lang: () => 'it' })  ·  SavOffice.spell.settings()  ·  SavOffice.spell.label()
 */
(() => {
  if (window.SavOffice?.spell) return;
  const src = document.currentScript?.src || new URL('../assets/savoffice/savoffice.js', location.href.split('#')[0]).href;
  let mod = null, loaded = null;
  const load = () => (mod ||= import(new URL('spell/spell.js', src).href).then((m) => (loaded = m)).catch((e) => { mod = null; throw e; }));
  const attach = (el, o) => load().then((m) => m.attach(el, o));
  addEventListener('focusin', (e) => {
    const t = e.composedPath()[0];
    if (!(t instanceof Element) || !t.isContentEditable) return;
    let host = null;
    for (let n = t; n; n = n.parentElement) if (n.getAttribute('spellcheck') === 'true' && n.isContentEditable) host = n;
    if (host && !host.__soSpell) attach(host).catch(() => { /* no connection: the browser's own checker stays */ });
  });
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  window.SavOffice = Object.assign(window.SavOffice || {}, {
    spell: { attach, settings: () => load().then((m) => m.settings()), at: (x, y) => loaded?.menu(x, y) || null, label: () => (it() ? 'Ortografia e grammatica' : 'Spelling and grammar'), help: () => (it() ? 'Quali errori segnalare, in quali lingue, e le parole aggiunte al tuo dizionario.' : 'Which mistakes to mark, in which languages, and the words added to your dictionary.'), open: () => (it() ? 'Scegli' : 'Choose') },
  });
})();

/*
 * SavOffice.ai — the selected text rewritten by an open-source model that runs on the person's own computer (ai/ai.js, with Ollama):
 * improve, rephrase, expand, shorten. In the menu of the right click on a selection, and in the search of actions; not on phones and
 * tablets, where such a model does not run. Switched off in the window of the checker (SavOffice.spell.settings).
 */
(() => {
  if (window.SavOffice?.ai) return;
  const src = document.currentScript?.src || new URL('../assets/savoffice/savoffice.js', location.href.split('#')[0]).href;
  const it = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
  const on = () => { if (!matchMedia('(hover: hover)').matches) return false; try { return JSON.parse(localStorage.getItem('savoffice-spell') || '{}').ai !== false; } catch { return true; } };
  const label = () => (it() ? 'Riscrivi con l’AI locale' : 'Rewrite with local AI');
  /** Something selected in a text that can be changed, with a format. */
  const can = () => {
    if (!on()) return false;
    const s = getSelection(), n = s?.anchorNode;
    return !!n && !s.isCollapsed && !!(n.nodeType === 1 ? n : n.parentElement)?.isContentEditable && String(s).trim().length > 2;
  };
  const open = (kind) => import(new URL('ai/ai.js', src).href).then((m) => m.open(kind)).catch(() => window.Sav?.toast?.(it() ? 'Serve la connessione la prima volta.' : 'It needs a connection the first time.', { variant: 'warning' }));
  window.SavOffice = Object.assign(window.SavOffice || {}, { ai: { on, can, open, label, items: () => (can() ? [['so-sparkles', label() + '…', () => open()], '-'] : []) } });
})();
