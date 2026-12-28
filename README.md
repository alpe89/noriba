# Noriba (のりば)

PWA per studiare giapponese verso il JLPT, partendo da zero. *Noriba* è il punto da cui si sale sul treno.

Il primo tratto copre l'N5: 208 kana, 716 vocaboli con traduzione italiana, 79 kanji. Le carte tornano con la
ripetizione spaziata [FSRS](https://github.com/open-spaced-repetition/ts-fsrs). Funziona offline e i progressi restano
sul dispositivo.

## Avvio

```sh
npm install
npm run dev      # sviluppo
npm test         # test di dominio, servizio e store
npm run build    # build di produzione con service worker, in dist/
```

`npm run build:preview` produce un solo file HTML senza service worker, in `dist-preview/`.

## Architettura

Esagonale, con le dipendenze che puntano verso il dominio.

| Cartella | Contenuto |
| --- | --- |
| `src/domain` | Regole pure: piano del giorno, coda, risposte, unione dei backup |
| `src/ports` | Interfacce verso l'esterno: `Scheduler`, `ReviewStore`, `Speaker` |
| `src/application` | `StudyService`, i casi d'uso |
| `src/adapters` | FSRS, IndexedDB (Dexie), memoria, sintesi vocale del browser |
| `src/content/ja` | Mazzi giapponesi |
| `src/ui` | Schermate React |

Solo `src/main.tsx` conosce gli adapter concreti. Un backend di sincronizzazione sarebbe un altro `ReviewStore`.

## Contenuti

`npm run content` rigenera i JSON in `src/content/ja/generated` a partire da `data/`. Per correggere una traduzione
modifica `data/it/*.txt` e rilancia il comando, senza toccare i JSON. Nei vocaboli ogni riga è
`indice tema priorità traduzione`, dove l'indice è la riga di `data/source/n5.csv` a partire da 0.

Le traduzioni italiane sono state scritte da un'IA e non sono state riviste da un madrelingua.

## Limiti noti

- Mancano grammatica e lettura, che fanno parte dell'esame.
- Nessuna sincronizzazione tra dispositivi: c'è un backup da esportare e importare.
- L'audio usa la voce giapponese del dispositivo, quando c'è.

## Licenze

Codice MIT. I dati hanno licenze proprie, descritte in [DATA_LICENSES.md](DATA_LICENSES.md).
