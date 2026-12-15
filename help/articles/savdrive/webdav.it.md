---
title: SavDrive nel Finder, in Esplora file e su Linux
summary: Apri Il mio drive come un’unità del computer (WebDAV), accanto alle tue cartelle: Mac, Windows, i gestori di file di Linux, il terminale e i telefoni.
category: devices
order: 20
keywords: webdav, finder, mac, windows, esplora file, connetti unità di rete, linux, ubuntu, fedora, gnome, nautilus, kde, dolphin, mint, nemo, thunar, caja, davfs2, mount, unità di rete, password del dispositivo
---

Apri **Il mio drive** di SavDrive come un’unità del computer, accanto alle tue cartelle: apri, salva, copia e sposta i
file con le app che usi già. Funziona con **WebDAV**, uno standard che macOS, Windows e Linux capiscono senza installare
niente.

## Prima di iniziare: una password per il dispositivo

Il computer non usa la password del tuo account: ogni dispositivo ha una password tutta sua, che puoi revocare quando
vuoi senza toccare le altre.

1. Apri [SavDrive › Impostazioni › Finder e altre app](app:savdrive#/settings/finder) (accedi, se te lo chiede).
2. Premi [[icon:plus|Nuova password]], dalle il nome del dispositivo (per esempio *Portatile del lavoro*) e premi
   **Crea**.
3. Copia la password che compare con [[copy]]: si vede **solo questa volta**. Se la perdi, revocala e creane una nuova.
4. Tieni aperta la pagina: mostra anche il **Server** (l’indirizzo) e il **Nome utente** (la tua email) che servono
   dopo. L’indirizzo è `https://www.savoffice.eu/savdrive/dav/SavDrive/`.

![Finder e altre app nelle impostazioni](img:savdrive/settings-finder "Impostazioni › Finder e altre app: il server, il nome utente e le password dei dispositivi")

> [!note]
> Le cartelle condivise con te e il Vault non fanno parte dell’unità: il Vault è cifrato nel browser e si apre solo lì.
> I file che elimini vanno nel cestino di SavDrive, dove puoi ripristinarli ([Il cestino](help:savdrive/trash)).

In **Password dei dispositivi** ogni password mostra quando è stata creata e usata l’ultima volta.
[[icon:trash|Revoca]] lascia fuori subito quel dispositivo, finché non gli dai una nuova password.

## Mac: Finder

### Con SavOffice per Mac (il modo più veloce)

1. Apri SavDrive in [SavOffice per Mac](help:savoffice/desktop-app), poi [[menu:Impostazioni > Finder e altre app]].
2. Premi [[icon:hard-drive|Mostra nel Finder]]. La prima volta viene creata una password per questo Mac, custodita nel
   suo portachiavi: niente da copiare. Se macOS chiede di confermare il server, fai clic su **Connetti**.
3. SavDrive si apre nel Finder e resta in **Posizioni**, nella barra laterale.

Mentre si collega, una riga dice quale passo è in corso e da quanto. Nella barra laterale macOS mostra l’unità con il
nome del server (*www.savoffice.eu*): per vederla come *SavDrive*, trascina SavDrive dalla parte alta della sua finestra del
Finder in **Preferiti**.

### A mano (qualsiasi Mac)

1. Nel Finder scegli **Vai › Connessione al server…** (**⌘K**).
2. Incolla l’indirizzo `https://www.savoffice.eu/savdrive/dav/SavDrive/` e premi **Connetti**. Premi **+** per tenerlo tra
   i server preferiti.
3. Scegli **Utente registrato**, scrivi la tua email come nome e la password del dispositivo, spunta **Ricorda questa
   password nel portachiavi** e premi **Connetti**.
4. SavDrive compare nel Finder, in **Posizioni**, e sulla scrivania se lì si vedono i dischi esterni.
5. Per averlo a ogni accesso: **Impostazioni di Sistema › Generali › Elementi login**, premi **+** sotto *Apri al login* e
   scegli l’unità SavDrive.

Per scollegarlo, premi il pulsante di espulsione accanto a SavDrive nella barra laterale del Finder.

![SavDrive nel Finder](img:savdrive/webdav-finder "Vai › Connessione al server, con l’indirizzo di SavDrive")

## Windows: Esplora file

1. Apri **Esplora file** ([[key:Win+E]]) e scegli **Questo PC** nella barra laterale.
2. Windows 11: premi **…** (Mostra altro) nella barra, poi **Connetti unità di rete**. Windows 10: **Computer › Connetti
   unità di rete**.
3. Scegli una lettera per l’unità (per esempio **S:**), incolla l’indirizzo
   `https://www.savoffice.eu/savdrive/dav/SavDrive/` come cartella, spunta **Riconnetti all’accesso** e **Connetti con
   credenziali diverse**, poi premi **Fine**.
4. Scrivi la tua email come nome utente e la password del dispositivo, spunta **Memorizza credenziali** e premi **OK**.
5. SavDrive si apre, e resta in **Questo PC** con la sua lettera.

Per scollegarlo, fai clic destro sull’unità in Questo PC e scegli **Disconnetti**.

> [!warning]
> **File più grandi di 50 MB:** Windows li rifiuta su qualsiasi unità WebDAV, a meno che tu non alzi il suo limite.
> Nell’**Editor del Registro di sistema** apri
> `HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services\WebClient\Parameters`, imposta `FileSizeLimitInBytes` a
> `4294967295` (decimale, il massimo permesso: circa 4 GB), poi riavvia il computer.

Se l’unità non si riesce proprio ad aggiungere, controlla in **Servizi** che **WebClient** sia in esecuzione e si avvii
automaticamente.

## Linux: File di GNOME (Ubuntu, Fedora Workstation, Debian, Arch con GNOME)

1. Apri **File** (Nautilus).
2. Premi [[key:Ctrl+L]] per scrivere un indirizzo, incolla `davs://www.savoffice.eu/savdrive/dav/SavDrive/` (con
   **davs://** al posto di https://) e premi [[key:Enter]]. Lo stesso campo è in **Altre posizioni** (versioni meno
   recenti) o **Rete** (le più recenti), in fondo: **Connetti al server**.
3. Scrivi la tua email come nome utente e la password del dispositivo, scegli **Ricorda per sempre** e premi
   **Connetti**.
4. SavDrive si apre e compare nella barra laterale. Per tenerlo lì premi [[key:Ctrl+D]] (o trascinalo tra i
   segnalibri).

Se l’indirizzo non viene capito, manca la parte WebDAV di GVfs: `sudo apt install gvfs-backends` su Ubuntu e Debian,
`sudo dnf install gvfs` su Fedora, `sudo pacman -S gvfs` su Arch, poi esci e rientra nella sessione.

## Linux: KDE Plasma, Dolphin (Kubuntu, KDE neon, Fedora KDE, openSUSE, Arch con Plasma)

1. Apri **Dolphin**.
2. Premi [[key:Ctrl+L]], incolla `webdavs://www.savoffice.eu/savdrive/dav/SavDrive/` (con **webdavs://** al posto di
   https://) e premi [[key:Enter]].
3. Scrivi la tua email e la password del dispositivo, spunta **Ricorda la password** (finisce in KWallet) e premi **OK**.
4. Per tenere SavDrive nella barra laterale: fai clic destro in un punto vuoto della cartella e scegli **Aggiungi a
   Risorse**.

Oppure con la procedura guidata: **Rete › Aggiungi cartella di rete**, scegli **WebDAV**, poi:

| Campo | Valore |
|---|---|
| Nome | `SavDrive` |
| Utente | la tua email |
| Server | `www.savoffice.eu` |
| Porta | `443` |
| Cartella | `/savdrive/dav/SavDrive/` |
| **Usa cifratura** | spuntato |

## Linux: Nemo (Linux Mint), Thunar (Xfce, Xubuntu), Caja (MATE)

1. Apri il gestore di file e premi [[key:Ctrl+L]].
2. Incolla `davs://www.savoffice.eu/savdrive/dav/SavDrive/` e premi [[key:Enter]]. In Nemo e Caja c’è anche **File ›
   Connetti al server…**: tipo **WebDAV sicuro (HTTPS)**, server `www.savoffice.eu`, cartella `/savdrive/dav/SavDrive/`.
3. Scrivi la tua email e la password del dispositivo, scegli di ricordarla e collegati.
4. Aggiungilo ai segnalibri della barra laterale ([[key:Ctrl+D]]) per ritrovarlo.

Anche questi gestori di file usano GVfs: se **davs://** non viene capito, installalo come scritto sopra per GNOME (su
Xfce anche `gvfs` stesso).

## Linux: dal terminale, qualsiasi distribuzione (davfs2)

Per avere SavDrive come una cartella del sistema, per ogni programma e script:

```
sudo apt install davfs2          # Ubuntu, Debian, Mint  (Fedora: sudo dnf install davfs2 · Arch: sudo pacman -S davfs2)
mkdir -p ~/SavDrive
sudo mount -t davfs https://www.savoffice.eu/savdrive/dav/SavDrive/ ~/SavDrive -o uid=$(id -u),gid=$(id -g)
```

Ti chiede la tua email e la password del dispositivo. Per scollegarlo: `sudo umount ~/SavDrive`. Per non scriverle ogni
volta, aggiungi la riga `https://www.savoffice.eu/savdrive/dav/SavDrive/ tua@email la-password` a `/etc/davfs2/secrets`
(leggibile solo da root).

## Telefoni e tablet

- **Android**: le app di file che supportano WebDAV possono aprire SavDrive con lo stesso indirizzo, email e password.
  Per esempio **Material Files** (libera e open source): **Aggiungi archiviazione › WebDAV**, con `www.savoffice.eu` come
  host, **HTTPS** e `/savdrive/dav/SavDrive/` come percorso.
- **iPhone e iPad**: l’app File non parla WebDAV da sola: un’app di file che lo fa si può aggiungere a File come
  posizione.
- Su qualsiasi telefono c’è sempre anche SavDrive stesso (installato dal browser): vedi
  [SavDrive sul telefono](help:savdrive/phone).

## Domande

### Dice che la password è sbagliata

Il nome utente è la tua email, la password è una di quelle create in
[Finder e altre app](app:savdrive#/settings/finder), mai la password del tuo account. Una password revocata smette
subito di funzionare. Dopo troppi tentativi sbagliati SavDrive aspetta qualche minuto prima di accettarne altri.

### È una copia dei miei file?

No: è SavDrive stesso, attraverso internet. Sul computer non resta niente, quindi serve la connessione, e una modifica
fatta lì è subito in SavDrive (e viceversa). I file grandi richiedono il tempo del caricamento.

### Dove sono i file nascosti del Finder (.DS_Store, ._nome)?

Tenuti a parte, per il computer che li scrive: non compaiono mai in SavDrive e non contano nel tuo spazio.

### L’unità è piena

Quando lo spazio è finito, la copia si ferma con un errore. Libera un po’ di spazio in SavDrive (svuota anche il
cestino) o guarda lo spazio del tuo account in [[menu:Impostazioni > Spazio]] ([Il tuo spazio](help:savdrive/space)).

### Mostra nel Finder non finisce (SavOffice per Mac)

Cerca una finestra di macOS in attesa (può essere dietro SavOffice) e fai clic su **Connetti**; se l’hai annullata,
premi **Riprova**. Se non va ancora, collegati a mano con **Vai › Connessione al server**, come sopra. Se dice
*SavOffice non risponde*, chiudi SavDrive, riaprilo e riprova.
