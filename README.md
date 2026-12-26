# panicalet

**Compagnia di ventura**: battaglie tattiche a turni nell'Italia medievale delle compagnie di ventura.
È una web app: gira nel browser su Android, iPhone, tablet e PC, senza installare nulla e senza librerie.

## Provarlo sul computer

Serve un piccolo server locale, perché il browser non carica i file di dati da una cartella.

```sh
npx serve .            # oppure: python -m http.server 8000, oppure un server qualunque con Node
```

## Dove sta cosa

| Percorso | Contenuto |
|---|---|
| `dati/` | **I numeri del gioco**: armi, abilità, protezioni, uomini, campi di battaglia, difficoltà, morale |
| `dati/morale.json` | Livelli del morale e quanto pesa ogni evento |
| `dati/campi.json` | I campi di battaglia procedurali (`generaCampo` in `regole.js`): quale tipo per ogni terreno della regione (`per_terreno`: `strada` vale per le caselle sulla strada, fuori dalle città), misure, fasce degli schieramenti, tetto del terreno difficile, il fiume (dove scorre, quanti guadi e quante righe prende ognuno), la strada (fra quali righe serpeggia), gli schieramenti (`fronte`, `agguato` coi nemici anche sul fianco, `marcia` con loro in colonna, sulla strada se c'è: riquadri e quanti per gruppo), e per ogni tipo (aperto, selva, colli, palude, fiume, strada) quante macchie di bosco e fango, quante alture e quanti massi |
| `dati/compagnia.json` | La compagnia tra le battaglie: fondatori (con il posto dell'eroe), l'eroe da creare (volti, nomi, mestieri con valori e pezzi), fiorini, bottino, guarigione, ferite permanenti, fama (quanto fa crescere i nemici in forza, `ogni`, e in numero, `rinforzi_ogni`), fiorini in più per ogni rinforzo (`bottino_per_rinforzo`), equipaggiamento (rivendita, bagagli, bottega e gradi per fama, bottino di pezzi, razioni e leggendari, pezzi migliori dei nemici forti) |
| `dati/pozioni.json` | Le pozioni del mercato: nome, colore della fiaschetta, prezzo, effetto (vita, fatica, morale). Una a testa, si beve in battaglia |
| `dati/reclute.json` | Gli uomini da ingaggiare in città: limite della compagnia, mestieri con valori, armi e protezioni, costo e paga, nomi e volti |
| `dati/arti.json` | Le arti (spada, scudo, atletica…): come crescono con l'uso, il bonus e i talenti a ogni soglia |
| `dati/mondo.json` | Le città con la loro posizione e le merci che fanno (`produce`, a buon mercato) e che cercano (`chiede`, care); le merci (`merci`) e il commercio (`commercio`: posti sui carri, quanto pesano produzione e richiesta, l'oscillazione dei prezzi ogni `periodo` giorni, quanto si perde a vendere, quanto il prezzo si muove a ogni carico comprato o venduto e quanto torna al giorno, la parte di merci persa in una battaglia persa, i rincari in guerra); turni al giorno e movimento, viveri, locanda, caccia, i tipi di contratto (ripulire una strada, scorta, difesa di una città, taglia su un bandito, lettera, reliquia, carico da portare, accampamento da bruciare: `sul_posto` dice se la banda sta in un covo, gira o è uno degli accampamenti nei boschi (`campo`: quello libero più vicino alla città, se la città più vicina a lui è entro tre giorni), `consegna` se si paga arrivando, `arrivo` se arrivando si combatte, `carico` quanti posti dei carri occupa, `agguato` la probabilità al giorno di un agguato per strada), le fazioni (`fazioni`: Perugia e Assisi, col loro colore, la `capitale` e le loro città), la guerra fra le due (`guerra`: il `giorno` in cui si sceglie la parte, con un `avviso` qualche giorno prima; la `durata` per prendere la capitale nemica; le `pattuglie` per parte; le `riserve` con cui la parte nemica rimpiazza le pattuglie perse; la `guarnigione` sulle mura, `mura` uomini più le riserve rimaste; la `taglia` per ogni pattuglia nemica; il `campo` dell'assalto), i gruppi in giro per la mappa (briganti, mercanti, villici, i soldati di ogni fazione: `preda` sono quelli che i briganti assalgono, `per_fazione` quelli che ogni fazione ha per conto suo, `protegge` quanto vicino ai loro viaggiatori o alle loro città i soldati inseguono i briganti; l’`accampamento` dei briganti è `fermo`, nascosto nei boschi a `lontano` celle dalle città e `distanti` fra loro, si scopre da `vista` celle, `manda` una banda ogni `ogni` giorni e, distrutto, `rinasce` altrove dopo tanti giorni), il tetto di gruppi sulla mappa (`tetto_gruppi`), cosa costa vincere uno scontro fra gruppi (`scontro`), fuga, pedaggio |
| `dati/migliorie.json` | Le migliorie della compagnia: tre gradi ciascuna, prezzo e fama che chiedono, quanto danno. Lo stendardo dà posti in battaglia oltre ai cinque di base (`schieramento.posti` in `campi.json`) |
| `dati/regione.json` | La mappa della regione: celle per unità, costo dei terreni, laghi, monti, colli, fiumi coi guadi, strade tra le città |
| `dati/bande.json` | Le bande nemiche (e le guardie delle carovane, i villici): chi ne fa parte, i `rinforzi` che arrivano con la fama (mai più di nove uomini in tutto) e quanto sono forti. Quanti sono si decide quando il gruppo nasce sulla mappa, o quando si prepara la battaglia. `stile` dice come combattono (`branco` accerchia, `schiera` tiene la fila, `difesa` aspetta, `timidi` cedono prima: i pesi sono in `IA.STILI`), `tattica` lo racconta prima dello scontro |
| `dati/eventi.json` | Gli incontri a scelta multipla, con i loro esiti: per strada (`cammino`), a caccia, la sera attorno al fuoco (`riposo`) e alla locanda. Alcuni sono legati a una città (`vicino`): capitano una volta, la prima volta che ci si passa accanto (con `fama`, solo quando la compagnia ne ha abbastanza). Uno già capitato torna solo dopo `eventi_pausa` giorni (in `dati/mondo.json`). Un esito può dare o togliere fiorini, viveri, fama, ferite (anche curarle, con un numero negativo), esperienza a tutti o a uno solo (`esperienza_uomo`), un pezzo nei bagagli (`pezzo`), una battaglia (`campo` ne sceglie il tipo, se no conta dove si è), qualcuno che si unisce gratis (`recluta`); può continuare subito con un altro evento (`evento`) o qualche giorno dopo (`poi`: `["usuraio_torna", 6]`). Un evento può avere un ritratto (`figura`) e un titolo suo (`titolo`); con `fuori` il seguito aspetta che si esca dalle mura. L'evento `guerra` capita da solo il giorno fissato in `mondo.json`, e i suoi esiti scelgono la parte (`guerra`) |
| `dati/unita.json` | Gli uomini: fondatori, nemici e chi si incontra per strada (Phil il Satori: `aura`, `senza_elmo`, `dote`). `abilita_proprie`: azioni che non vengono dall'arma, come l'assalto dello scorridore |
| `dati/armi.json`, `dati/protezioni.json` | Armi e protezioni: danni, armatura, peso, prezzo, `grado` (1-3, 4 i leggendari) e il disegno da cui vengono (`base`). Le tabarde dei soldati (`tabarda_perugia`, `tabarda_assisi`) sono `riservata`: non si comprano, non si raccolgono, non escono fra i leggendari; il loro `stemma` dice il campo (uno o due colori, partito) e le figure (`grifo`, `leone`, `croce`, a metà con `lato`, con `corona` e `terreno`). Un pezzo `unica` (i pugni ferrati di Phil) si porta e si vende, ma non si trova in bottega né fra i leggendari |
| `dati/abilita.json` | Le mosse delle armi: punti azione, fatica, `mira`, `portata` [da, a] e `danno`. `colpi` le fa ripetere (la raffica dei pugni), `stordisce` stordisce chi è preso; il `tipo` `carica` corre in linea retta fino al nemico, con le caselle in mezzo libere, e un muro di lance la ferma |
| `dati/difficolta.json` | Forza dei nemici e cosa succede a chi cade (morte, ferite permanenti, fine se muore l'eroe) |
| `js/regole.js` | Regole e IA nemica, senza grafica |
| `js/compagnia.js` | La compagnia tra le battaglie: giornate, migliorie, turni e movimento sulla mappa, gruppi in giro e incontri, fazioni, scontri fra gruppi (vince più spesso chi ha più uomini e più forti), accampamenti dei briganti (da dove escono le bande), la guerra (porte nemiche chiuse, pattuglie nemiche che danno la caccia, riserve, assalto alla capitale, vittoria o pace senza di voi), viveri, paga, contratti (sempre uno contro la banda più debole, o una giornata di lavoro in città che non si combatte; si possono lasciare; un capo caduto resta caduto anche in una battaglia persa), reclute e riserve, fama, inventario e bottega, eventi, ferite, caduti, i trucchi (dalle impostazioni), salvataggi con versione. Senza grafica |
| `js/disegno.js` | Terreno e pedine composte a strati; le tabarde, disegnate col loro stemma sul pannello della sopravveste (per i nemici, che si specchiano, lo stemma si disegna già rovesciato e torna giusto) |
| `js/gioco.js` | Il campo di battaglia: tocchi, animazioni, pannelli; l'avvio del gioco, le impostazioni e la pausa |
| `js/mondo.js` | La mappa della regione costruita dai dati: celle esagonali, terreno, fiumi, strade, covi, percorsi. Senza pagina |
| `js/accampamento.js` | La compagnia tra le battaglie: il menu principale (all'avvio), fondare la compagnia e creare l'eroe, città, foglio Compagnia (oggi e migliorie), incontri col ritratto, bottino dopo la vittoria, mercato (viveri, merci, pozioni), fabbro (armi e protezioni), inventario (col bordo della rarità), reclute, scheda dell'uomo |
| `js/carta.js` | La mappa della regione sullo schermo: disegno, anteprima del cammino, turni, gruppi che si muovono |
| `js/testi.js` | La tipografia dei testi: apostrofi curvi e trattini lunghi tra i numeri |
| `js/schermi.js` | Le parti in comune tra le schermate: fogli, ricordi nel browser, ritratti, e dove si torna con Indietro (anche col gesto del telefono o con Esc): una schermata aperta con `avanti()` va in pila, quelle da cui si riparte (mappa, città, battaglia) la svuotano con `daCapo()`, e il tasto che chiude si segna con `data-indietro` |
| `grafica/` | Disegni in pezzi: corpi, teste, elmi, armi, scudi, alberi |
| `test/regole.mjs` | Controlli automatici e simulazioni |
| `test/schermate.mjs` | Prova delle schermate in un Chrome o Edge nascosto |
| `test/campi-prova.json` | Due campi fissi disegnati a mano (il guado e il poggio), solo per i controlli e le simulazioni: nel gioco i campi sono tutti generati |

## Cambiare il gioco

- **Un segno nuovo** (le icone al posto delle parole: vita, fiorini, viveri...): disegnalo in `grafica/icone/<nome>.svg`, bianco su trasparente in un quadrato di 128, e aggiungi il nome a `SEGNI` in `js/schermi.js`. Nelle schermate si scrive `segno('nome')`. Poi `node strumenti/elenco.mjs`.
- **Apostrofi e trattini:** scrivili come vengono (`d'acqua`, `32-42`): ogni testo che va sullo schermo passa da `tipografia` in `js/testi.js`, che li fa curvi e lunghi.
- **Un'arma più forte:** modifica `danno` in `dati/armi.json`. Il prezzo dal fabbro è `prezzo`, lo stesso per le protezioni; `descr` è il testo che si legge toccando il pezzo.
- **Gradi e leggendari:** ogni famiglia d'armi e ogni classe di protezione (leggera, media, pesante; scudi piccolo, medio, grande) ha tre gradi (`grado` 1-3) e un pezzo leggendario (`grado` 4). I pezzi nuovi usano il disegno del pezzo indicato in `base`. In bottega i gradi arrivano con la fama (`gradi_fama` in `dati/compagnia.json`), i leggendari solo dal bottino (`leggendario`); i nemici forti portano pezzi migliori (`gradi_nemici`).
- **Un mestiere per l'eroe:** aggiungilo in `eroe.tipi` di `dati/compagnia.json`, con valori e pezzi. Un volto in più va in `eroe.volti` (deve esserci un uomo con quel volto).
- **Un uomo nuovo:** aggiungilo in `dati/unita.json`, poi mettilo in una mappa. I nomi di `corpo`, `elmo`, `scudo` e `volto` corrispondono ai file in `grafica/pedine/`.
- **I campi di battaglia** sono generati (`generaCampo` in `regole.js`), con le lettere della leggenda in `dati/mappe.json`: `.` prato, `f` fango, `b` bosco, `r` masso, `^` altura, `B` altura con bosco, `a` acqua (non ci si entra), `g` guado (costa 4 punti azione), `s` strada (come il prato, ma stanca meno: si disegna come tratti fra le caselle di strada vicine). Un tipo di campo nuovo, o più bosco nella selva, si fa in `dati/campi.json`.

Dopo ogni modifica:

```sh
node test/regole.mjs 300     # controlla le regole e simula 300 battaglie per campo di prova e difficoltà
node test/schermate.mjs      # dopo una modifica alle schermate: le percorre in un browser nascosto
node strumenti/elenco.mjs    # solo se hai aggiunto file: aggiorna la copia fuori linea
node strumenti/unico.mjs     # impacchetta tutto in un solo file, che si apre anche con un doppio clic
```

La simulazione fa giocare il computer contro se stesso: dice quante volte vince la compagnia e chi cade di più.

La prova delle schermate apre il gioco in un Chrome o Edge nascosto (lo cerca da solo; se no `BROWSER=percorso`), in verticale e in orizzontale, e percorre: la fondazione, la città, un incontro fino alla battaglia vinta e ritorno sulla mappa, un evento. Fallisce se una pagina va in errore o se una schermata attesa non arriva; elenca anche i tasti sotto i 44px. Con una parola fa solo i percorsi che la contengono: `node test/schermate.mjs evento`.

## Metterlo in linea con GitHub Pages

Settings > Pages > Deploy from a branch > `main`, cartella `/ (root)`. Da quell'indirizzo il telefono può installarlo
("Aggiungi a schermata Home") e giocarlo anche senza rete. La pagina è visibile a chiunque abbia il link.

## Caratteri

Grenze Gotisch (titoli) e Grenze (testo), con licenza SIL Open Font License (testi in `caratteri/`).
