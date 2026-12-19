/** The version of SavChats (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '0.1.0';

export const CHANGES = [
  {
    v: '0.1.0', date: '2026-12-19', items: [
      ['SavChats, in testing: messages encrypted end to end without a phone number. Every account has a SavChats ID of eight characters; contacts are added by ID, link or QR code, and verified in person (three levels)', 'SavChats, in prova: messaggi cifrati end to end senza numero di telefono. Ogni account ha un ID SavChats di otto caratteri; i contatti si aggiungono da ID, link o codice QR, e si verificano di persona (tre livelli)'],
      ['Everything in the Vault of SavOffice: contacts, chats, messages, settings and the private key of the ID are encrypted in the browser, the same on every device', 'Tutto nel Vault di SavOffice: contatti, chat, messaggi, impostazioni e la chiave privata dell’ID sono cifrati nel browser, uguali su ogni dispositivo'],
      ['Chats and groups of up to 64 people, replies, reactions, editing, deleting for everyone, disappearing messages, photos, videos and files up to 100 MB', 'Chat e gruppi fino a 64 persone, risposte, reazioni, modifica, eliminazione per tutti, messaggi a scomparsa, foto, video e file fino a 100 MB'],
      ['As you like it: the ticks of sent, delivered to the device and read each on or off, the time (24 or 12 hours, seconds), colours, shape and size of the bubbles, backgrounds, also chat by chat, with a preview', 'Come preferisci: le spunte di inviato, consegnato al dispositivo e letto attivabili una per una, l’orario (24 o 12 ore, secondi), colori, forma e dimensione delle bolle, sfondi, anche chat per chat, con un’anteprima'],
      ['Privacy chosen by you: read receipts, “is writing…” and delivery receipts can be turned off', 'Privacy scelta da te: conferme di lettura, “sta scrivendo…” e conferme di consegna si possono disattivare'],
      ['With the other apps: files from SavDrive sent in a chat and files of a chat kept in SavDrive, opened in the app that reads them, converted with SavConverter or made smaller with SavCompresser; invitations by email to people of SavContacts with SavMail', 'Con le altre app: file di SavDrive inviati in una chat e file di una chat salvati in SavDrive, aperti nell’app che li legge, convertiti con SavConverter o ridotti con SavCompresser; inviti per email alle persone di SavContacts con SavMail'],
      ['.savcha files: a chat or the whole archive exported, encrypted with the Vault, and brought back on any device', 'File .savcha: una chat o tutto l’archivio esportati, cifrati con il Vault, e riportati su qualsiasi dispositivo'],
    ],
  },
];
