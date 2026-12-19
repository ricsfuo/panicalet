# Compagnia di ventura (repo panicalet)

Gioco tattico a turni su esagoni, ispirato a Battle Brothers e Mount & Blade, ambientato in un'Italia inventata delle
compagnie di ventura. Progetto personale e ricreativo: un solo giocatore, niente store. Si gioca soprattutto su un Pixel 8a,
ma deve andare bene anche su PC e iPhone. Con l'autore si parla in italiano; anche codice, dati e testi sono in italiano.

## Com'è fatto

Web app statica: HTML, CSS e JavaScript a moduli, **senza librerie e senza compilazione**. I dettagli dei file sono nel README.

- `js/regole.js`: tutte le regole e l'IA. **Non deve mai toccare pagina, tela o tempo.** Ogni cosa che succede diventa un evento (`this.ev(...)`).
- `js/gioco.js`: legge gli eventi (`racconta`) e li anima, gestisce tocchi e pannelli. Non decide esiti.
- `js/accampamento.js`: le schermate della compagnia tra una battaglia e l'altra. `js/schermi.js`: le parti in comune (fogli, `ricordo`, ritratti).
- `js/mondo.js` costruisce la mappa della regione da `dati/regione.json` (sempre uguale: nel salvataggio va solo il numero della cella); `js/carta.js` la disegna e la anima. Movimento, turni, gruppi e incontri sono regole, in `compagnia.js`.
- `js/disegno.js`: terreno e pedine. Una pedina è composta a strati: corpo, testa, elmo o capelli, ferite, arma, mano, scudo.
- `dati/*.json`: i numeri del gioco. Una modifica di equilibrio si fa qui, non nel codice.
- `vista` (in `gioco.js`) tiene i valori **mostrati**, che restano indietro rispetto alle regole finché l'animazione non li raggiunge.

## Comandi

```sh
python -m http.server 8000     # per provarlo: http://localhost:8000
node test/regole.mjs 300       # controlli automatici + simulazioni computer contro computer
node test/schermate.mjs        # le schermate in un Chrome o Edge nascosto: fondazione, città, incontro fino alla battaglia, evento
node strumenti/elenco.mjs      # dopo aver aggiunto, tolto o rinominato file
node strumenti/unico.mjs       # tutto in un solo file, in unico/ (non va nella repo)
```

## Regole di lavoro

- Dopo ogni modifica a regole o dati lancia `node test/regole.mjs`: deve dare 0 falliti e 0 battaglie bloccate. Una regola nuova ha il suo controllo.
- Guarda le percentuali di vittoria. A Normale la compagnia, guidata dal computer, vince circa il 50% al guado e il 37% al poggio, i due campi di prova di `test/regole.mjs` (al poggio il colle in mezzo lo prendono i nemici, che arrivano in gruppo). Nel gioco i campi sono generati: lì vince fra il 65% e il 78% secondo il tipo.
- Dopo una modifica alle schermate lancia `node test/schermate.mjs`: deve dare 0 falliti, e non deve elencare tasti sotto i 44px. Prova le modifiche visive in orizzontale (915x412) e in verticale (412x840). I tasti sono alti almeno 44px.
- Un file di dati nuovo va aggiunto in tre punti: l'elenco `nomi` in `js/gioco.js`, quello in `test/regole.mjs` e `elenco.json` (con lo strumento).
- `strumenti/unico.mjs` scioglie i moduli con espressioni regolari: tieni `import` su una riga sola ed `export` a inizio riga. Le tre schermate (`schermi`, `accampamento`, `gioco`) finiscono in un solo blocco: i nomi in cima ai tre file devono essere tutti diversi.
- Si lavora su un ramo. `main` è pubblicato da GitHub Pages su https://ricsfuo.github.io/panicalet/, che è pubblico: si unisce solo con il consenso dell'autore.

## Scelte già prese

- **Grafica:** quella attuale, vettoriale con contorni d'inchiostro e pedine a mezzo busto. Pixel art e stile dipinto sono stati provati e scartati.
- **Comandi:** il primo tocco mostra l'anteprima, il secondo conferma.
- **Disegni originali:** nessun personaggio, nome o immagine presi da altri giochi.
- **Pannelli semplici:** il dettaglio va alle unità e allo sfondo.
- **Chi comanda:** tutta la compagnia oppure un solo eroe, con gli altri guidati dall'IA. Le novità devono funzionare in entrambi i modi.
- **Web e non Godot:** per giocare ovunque senza installare nulla.

## Prossimi passi

La compagnia tra una battaglia e l'altra c'è: salvataggi con versione (esportabili su file), esperienza, ferite, paga, reclute,
inventario con bottega e bottino, fama che fa crescere i nemici. Città, contratti ed eventi a scelta multipla ci sono come elenchi.

1. Ritocchi dopo le partite di prova: difficoltà, peso del morale, precisione dei tocchi, equilibrio di inventario e fama, economia a Dura.
2. Mappa del mondo: c'è, a turni (tre al giorno), con briganti, carovane e villici in giro. Poi migliorie della compagnia (più movimento), altre missioni.
3. Fazioni, commercio, feudi.
