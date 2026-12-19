/** The version of SavClasses (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '0.2.0';

export const CHANGES = [
  {
    v: '0.2.0', date: '2026-12-19', items: [
      ['The day before an assignment is due, the students who have not handed it in get a reminder by email (several assignments in one email); changing the due date sends it again', 'Il giorno prima della scadenza di un compito, gli studenti che non l’hanno consegnato ricevono un promemoria via email (più compiti in una sola email); cambiando la scadenza parte di nuovo'],
      ['Teachers can remind by email, with one button, the students who have not handed in yet', 'Gli insegnanti possono ricordare via email, con un pulsante, agli studenti che non hanno ancora consegnato'],
      ['An email for private comments: to the student when a teacher writes, to the teachers when the student writes', 'Un’email per i commenti privati: allo studente quando scrive un insegnante, agli insegnanti quando scrive lo studente'],
      ['The times in the emails are in your time zone, no longer in UTC', 'Gli orari nelle email sono nel tuo fuso orario, non più in UTC'],
      ['Settings: the reminders and the private comments can be turned off on their own', 'Impostazioni: i promemoria e i commenti privati si possono spegnere a parte'],
    ],
  },
  {
    v: '0.1.0', date: '2026-12-19', items: [
      ['SavClasses, in testing in SavOffice: classes for a school, a course or a group, an alternative to Google Classroom', 'SavClasses, in testing in SavOffice: classi per una scuola, un corso o un gruppo, un’alternativa a Google Classroom'],
      ['A class with its colour, section, subject and room; students join with a code or a link, the teachers can change the code or switch it off', 'Una classe con il suo colore, sezione, materia e aula; gli studenti entrano con un codice o un link, gli insegnanti possono cambiarlo o disattivarlo'],
      ['As many teachers as a class needs: they join with a code and a link of their own or are added by email; the owner can hand the class to another teacher, and the class stays with its teachers when its owner leaves', 'Tutti gli insegnanti che servono a una classe: entrano con un codice e un link tutti loro o vengono aggiunti per email; il proprietario può passare la classe a un altro insegnante, e la classe resta ai suoi insegnanti quando il proprietario esce'],
      ['Every file attached or handed in goes into the SavDrive of who uploads it, in SavClasses › <class>, and counts in their space; the class opens it only for who may see it', 'Ogni file allegato o consegnato va nel SavDrive di chi lo carica, in SavClasses › <classe>, e conta nel suo spazio; la classe lo apre solo a chi può vederlo'],
      ['The stream: announcements with files and links, comments, pinned posts; an email to the students when the teacher wants', 'La bacheca: annunci con file e link, commenti, annunci fissati; un’email agli studenti quando l’insegnante lo vuole'],
      ['Assignments with instructions, attachments (also from SavDrive), a due date and points; materials by topic', 'Compiti con istruzioni, allegati (anche da SavDrive), scadenza e punteggio; materiali per argomento'],
      ['Students hand in files, links and a text, and can take their work back; private comments with the teachers', 'Gli studenti consegnano file, link e un testo, e possono ritirare la consegna; commenti privati con gli insegnanti'],
      ['Teachers grade, write a comment and return the work; a register with every grade and a CSV', 'Gli insegnanti danno un voto, scrivono un commento e restituiscono il compito; un registro con tutti i voti e un CSV'],
      ['To do: every assignment of every class, to do, missing and done; for teachers the work waiting to be reviewed', 'Da fare: ogni compito di ogni classe, da fare, mancante e fatto; per gli insegnanti i compiti da correggere'],
    ],
  },
];
