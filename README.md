# Piante

Diario personale delle piante. Web app installabile su iPhone, funziona anche offline.

## Dove stanno i dati
- Piante, storico, note e foto restano **sul telefono** (IndexedDB del browser), non su un server.
- Il sito pubblicato contiene solo l'app, nessun dato personale.
- Le foto vengono ridotte (lato lungo 1600 px, JPEG) per occupare poco spazio.
- **Backup**: dalla home, "Esporta o importa" → Esporta crea un file `piante-backup-AAAA-MM-GG.json`
  con tutto (foto comprese). Su iPhone scegli "Salva su File" → iCloud Drive.
  Importa sostituisce i dati con quelli del file (prima salva una copia di sicurezza interna).
- Promemoria in home se l'ultimo backup ha più di 30 giorni.

## Installare su iPhone
1. Apri il link del sito con **Safari**.
2. Tocca Condividi → **Aggiungi alla schermata Home** → Aggiungi.
3. Apri sempre l'app dall'icona "Piante" (non da Safari): i dati sono legati all'app installata.

## Pubblicare (GitHub Pages)
Il contenuto di questa cartella va nella radice di un repository GitHub,
con Pages attivo sul ramo `main`, cartella `/ (root)`.
Tutti i percorsi sono relativi, quindi funziona anche in `https://utente.github.io/piante/`.

## Aggiornare l'app senza perdere dati
1. Modifica i file dell'interfaccia.
2. Aumenta `VERSION` in `app.js` e `CACHE` in `sw.js` (es. 1.0.1).
3. Se cambia la struttura dei dati, aumenta `SCHEMA` in `app.js` e aggiungi la funzione
   di migrazione in `MIG`. Prima di migrare l'app salva una copia dei dati vecchi.
4. Pubblica. All'apertura successiva l'app mostra "Nuova versione pronta · Aggiorna".

Al primo avvio il diario è vuoto: si aggiungono le piante oppure si importa un file di backup.

## File
- `index.html`, `style.css`, `app.js`: l'app.
- `sw.js`: funzionamento offline. `manifest.webmanifest`: nome e icona.
- `img/`: disegni delle piante. `icons/`: icona. `fonts/`: caratteri (licenza SIL Open Font License).
