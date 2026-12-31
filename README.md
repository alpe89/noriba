# Noriba (のりば)

PWA in italiano per studiare giapponese verso il JLPT, partendo da zero, e inglese dal livello A2 verso il C2. *Noriba* è il punto da cui si sale sul treno.

**Giapponese.** Il primo tratto copre l'N5: 208 kana, 716 vocaboli con traduzione italiana, 79 kanji, 27 lezioni di grammatica con 162
frasi da comporre e dire ad alta voce, 8 dialoghi (konbini, ristorante, stazione e altri), 10 testi da leggere in cui
ogni parola e ogni kanji si tocca per vederne la lettura e ogni riga si trascrive in romaji, esercizi di scrittura a mano che controllano forma, ordine e
verso dei tratti. Chi non può parlare in quel momento scrive le frasi in romaji invece di dirle. Le carte tornano con la
ripetizione spaziata [FSRS](https://github.com/open-spaced-repetition/ts-fsrs). Funziona offline: i progressi restano
sul dispositivo e, con un account Google, si ritrovano sugli altri.

**Inglese americano.** Cinque livelli, da A2 a C2: 617 parole da completare dentro una frase, con pronuncia in alfabeto
fonetico, 60 lezioni di grammatica con 360 frasi, 26 dialoghi e 27 testi da leggere e riscrivere sotto dettatura. Ogni lingua ha un archivio suo; `?corso=ja` o `?corso=en` nel link la sceglie da solo.

Online su https://noriba-theta.vercel.app: ogni push su `main` va in produzione con Vercel.

## Avvio

```sh
npm install
npm run dev      # sviluppo
npm test         # test di dominio, servizio e store
npm run fonts    # riduce i font giapponesi ai caratteri usati, da rilanciare se cambiano i testi
npm run build    # build di produzione con service worker, in dist/
```

`npm run build:preview` produce un solo file HTML senza service worker, in `dist-preview/`.

A ogni push e pull request girano i test e Lighthouse CI (`lighthouserc.json`): emulazione mobile su oggi, sessione ed
elenchi, con un avviso se un punteggio scende sotto 90. Il rapporto è linkato nel workflow.

## Architettura

Esagonale, con le dipendenze che puntano verso il dominio.

| Cartella | Contenuto |
| --- | --- |
| `src/domain` | Regole pure: piano del giorno, coda, risposte, giudizio sui tratti scritti, linee e stazioni, unione dei backup |
| `src/ports` | Interfacce verso l'esterno: `Scheduler`, `ReviewStore`, `RemoteStore`, `Account`, `Speaker`, `Recognizer` |
| `src/application` | `StudyService`, i casi d'uso, e `SyncService` |
| `src/adapters` | FSRS, IndexedDB (Dexie), memoria, Neon, sintesi e riconoscimento vocale del browser |
| `src/content` | I corsi: `ja` e `en`, dietro l'interfaccia `Course`, caricati solo quando servono |
| `src/ui` | `styles` (token e CSS), `components` (codici, tratte, icone, voce), `screens` |

Solo `src/main.tsx` conosce gli adapter concreti.

## Account e sincronizzazione

L'app lavora sempre sui dati locali. Chi entra con Google ritrova gli stessi progressi sugli altri dispositivi:
`SyncService` manda a Neon le carte cambiate e legge quelle cambiate altrove. Le regole di unione stanno in
`src/domain/sync.ts`: sulla stessa carta vince il ripasso più recente, i testi completati si sommano.

- L'accesso è Neon Auth, raggiunto dallo stesso dominio con la funzione `api/accesso.js`, così il cookie è di prima parte.
- I dati passano dalla Data API di Neon. A proteggerli sono le regole in `db/schema.sql`: ognuno vede solo le sue righe
  e può scrivere solo chi è nell'elenco `noriba.allowed_people`, che si modifica dall'SQL Editor.
- Per usare un altro progetto Neon: indirizzi in `api/accesso.js` e `src/adapters/neon.ts`, poi `db/schema.sql`.
- In locale l'accesso non funziona, perché manca quella funzione.

## Sistema grafico

La segnaletica ferroviaria non è un tema, è il modello di navigazione. Ogni mazzo è una linea con lettera e colore
(H hiragana, K katakana, V vocaboli, J kanji, F frasi) e si divide in stazioni numerate: una riga di kana, 20 vocaboli,
8 kanji, una lezione di grammatica. `src/domain/route.ts` ricava la posizione dalle carte già viste, senza salvare
altro. D01 e R01 sono i codici di dialoghi e letture.

Un segno pieno è percorso, un anello è la posizione, un segno vuoto è ancora da fare. Il colore è sempre accompagnato
da un codice, un'etichetta o un simbolo. I token stanno in `src/ui/styles/tokens.css`; `test/design.test.ts` ne verifica
i contrasti WCAG AA e controlla che i font ridotti contengano tutti i caratteri usati.

Il corso di inglese usa i cartelli della metropolitana di New York (`src/ui/styles/newyork.css`): stessa struttura,
dischi al posto dei codici quadrati, un colore per livello.

## Contenuti

`npm run content` rigenera i JSON in `src/content/ja/generated` a partire da `data/`. Per correggere una traduzione
modifica `data/it/*.txt` e rilancia il comando, senza toccare i JSON. Nei vocaboli ogni riga è
`indice tema priorità traduzione`, dove l'indice è la riga di `data/source/n5.csv` a partire da 0.

In `lessons.txt` e `dialogues.txt` ogni parola è `漢字[かな]{romaji}=glossa`; lettura e romaji si scrivono solo quando
servono, l'asterisco davanti segna una particella (`*は` si legge wa).

Un kanji nuovo in `readings.txt` va aggiunto anche a `kanji-extra.txt` (significato) e a
`data/source/kanjidic-readings.txt` (letture da KANJIDIC), altrimenti il comando si ferma e lo dice.

L'inglese sta in `data/en/<livello>/`: aggiungere un livello vuol dire aggiungere la sua cartella e rilanciare
`npm run content`. In `vocab.txt` ogni riga è `parola | traduzione | frase con la [parola] | frase tradotta`; nei testi
`{parola=glossa}` rende toccabile una parola. La pronuncia viene dal
[CMU Pronouncing Dictionary](http://www.speech.cs.cmu.edu/cgi-bin/cmudict); `data/en/ipa.json` corregge i casi sbagliati.

Traduzioni, spiegazioni, frasi, dialoghi e testi sono stati scritti da un'IA e non sono stati rivisti da un madrelingua.

## Limiti noti

- La scrittura giudica un tratto alla volta e segue l'ordine di KanjiVG: due tratti uniti in uno non vengono accettati.
- I testi sono brevi e le domande sono in italiano: all'esame sono in giapponese.
- Il tasto «Microfono» usa il riconoscimento vocale del browser, che invia l'audio a Google o Apple. Non dà voti.
- La sincronizzazione porta lo stato delle carte e le opzioni, non lo storico dei singoli ripassi: quello è nel backup.
- L'audio usa la voce giapponese del dispositivo, quando c'è.

## Licenze

Codice MIT. I dati hanno licenze proprie, descritte in [DATA_LICENSES.md](DATA_LICENSES.md).
