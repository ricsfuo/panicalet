// Regole della battaglia. Nessuna grafica qui dentro: ogni cosa che succede finisce in "eventi".
export let DATI = {};
export function imposta(d) { DATI = d; }
/** Il disegno di un pezzo: i gradi migliori e i leggendari usano quello del pezzo da cui vengono (base). */
const GRUPPI = { corpo: 'corpi', elmo: 'elmi', scudo: 'scudi' };
/** I dati di un pezzo (arma, pozione, corpo, elmo, scudo), o null. */
export function datiPezzo(tipo, id) { if (!id) return null; const v = tipo === 'arma' ? DATI.armi : tipo === 'pozione' ? DATI.pozioni : DATI.protezioni?.[GRUPPI[tipo]]; return v?.[id] || null; }
/** Il disegno (e la famiglia, per le armi) di un pezzo: quello da cui viene, se ha una base. */
export function figura(tipo, id) { return datiPezzo(tipo, id)?.base || id; }

// ---------------------------------------------------------------- esagoni (colonne dispari abbassate)
const PARI = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [0, 1]];
const DISPARI = [[1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const K = (c) => c[0] + ',' + c[1];
export const C = (k) => k.split(',').map(Number);
export const uguali = (a, b) => a[0] === b[0] && a[1] === b[1];
export function vicino(c, d) { const v = (c[0] & 1 ? DISPARI : PARI)[((d % 6) + 6) % 6]; return [c[0] + v[0], c[1] + v[1]]; }
export const vicini = (c) => [0, 1, 2, 3, 4, 5].map((d) => vicino(c, d));
export function distanza(a, b) {
  const r = (c) => c[1] - (c[0] - (c[0] & 1)) / 2, dq = a[0] - b[0], dr = r(a) - r(b);
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}
export const direzione = (a, b) => [0, 1, 2, 3, 4, 5].findIndex((d) => uguali(vicino(a, d), b));

// ---------------------------------------------------------------- un uomo
export const PA_MAX = 9, RECUPERO = 15, SALDO = 3;
export class Uomo {
  /** d e' la scheda: di solito quella di unita.json, per la compagnia quella del salvataggio. d.ferita e' la vita che manca all'inizio. */
  constructor(id, squadra, cella, d = DATI.unita[id]) {
    const p = (g, k) => (k ? DATI.protezioni[g][k] : {});
    const c = p('corpi', d.corpo), e = p('elmi', d.elmo), s = p('scudi', d.scudo);
    Object.assign(this, { id, squadra, cella, d, nome: d.nome, livello: d.livello, vita: Math.max(1, d.vita - (d.ferita || 0)), vitaMax: d.vita, iniziativa: d.iniziativa - (c.peso || 0) - (e.peso || 0), mischia: d.mischia, tiro: d.tiro, difesa: d.difesa, coraggio: d.coraggio, capo: !!d.capo, aura: d.aura || 0, auraRaggio: d.aura_raggio || 1 });
    this.corpo = this.corpoMax = c.armatura || 0; this.testa = this.testaMax = e.armatura || 0;
    this.scudo = this.scudoMax = s.tenuta ? s.tenuta + (d.tenutaScudo || 0) : 0; this.difesaScudo = s.difesa ? s.difesa + (d.difesaScudo || 0) : 0;
    this.bonusDanno = d.danno || 0; // in percentuale, dai talenti
    this.pozione = DATI.pozioni?.[d.pozione] ? d.pozione : ''; // una sola: bevuta, il posto resta vuoto
    /** Cosa ha fatto in battaglia: la compagnia ne ricava esperienza e arti. */
    this.fatti = { colpi: 0, mancati: 0, uccisi: 0, parate: 0, passi: 0, incita: 0, spinte: 0, guardia: 0, muri: 0, ricariche: 0 };
    this.faticaMax = d.fatica - (c.peso || 0) - (e.peso || 0) - (s.peso || 0);
    this.fatica = 0; this.pa = PA_MAX; this.arma = DATI.armi[d.arma]; this.armaId = d.arma;
    this.carica = true; this.stordito = this.scudoAlto = this.muro = this.atteso = this.fuori = false;
    this.morale = SALDO;
  }
  get vivo() { return this.vita > 0; }
  /** Vivo e ancora sul campo: chi e' scappato e' salvo, ma non combatte piu'. */
  get inCampo() { return this.vita > 0 && !this.fuori; }
  get inFuga() { return this.morale === 0; }
  get effetto() { return DATI.morale.livelli[this.morale].effetto; }
  get mischiaOra() { return Math.round(this.mischia * this.effetto); }
  get tiroOra() { return Math.round(this.tiro * this.effetto); }
  get difesaOra() { return Math.round(this.difesa * this.effetto); }
  get daTiro() { return !!this.arma.distanza; }
  get prontezza() { return this.iniziativa - this.fatica / 2; }
  get difesaTotale() { return this.difesaOra + (this.scudo > 0 ? this.difesaScudo * (this.scudoAlto ? 2 : 1) : 0) - (this.stordito ? 15 : 0); }
  get colpoBase() { return this.daTiro ? '' : this.arma.abilita[0]; }
  /** Come combatte la sua banda (bande.json): branco, schiera, difesa, timidi. Vuoto per la compagnia. */
  get stile() { return this.d.stile || ''; }
  abilita() {
    const a = this.arma.abilita.filter((x) => !((x === 'tiro' && !this.carica) || (x === 'ricarica' && this.carica)));
    if (this.scudo > 0) a.push('spinta', 'scudo_alto');
    if (this.capo) a.push('incita');
    if (this.pozione) a.push('bevi');
    for (const x of this.d.abilita_proprie || []) if (DATI.abilita[x] && !a.includes(x)) a.push(x); // quelle di certi nemici, che non vengono dall'arma
    return a;
  }
  /** Se la pozione che porta farebbe qualcosa adesso. */
  serveBere() { const e = DATI.pozioni?.[this.pozione]?.effetto || {}; return (!!e.vita && this.vita < this.vitaMax) || (!!e.fatica && this.fatica > 0) || (!!e.morale && this.morale < 4); }
  /** Perche' adesso non si puo' usare. Vuoto se si puo'. */
  impedimento(id) {
    const a = DATI.abilita[id];
    if (this.pa < a.pa) return `Servono ${a.pa} punti azione`;
    if (this.fatica + a.fatica > this.faticaMax) return 'È troppo stanco';
    if ((id === 'scudo_alto' && this.scudoAlto) || (id === 'muro_lance' && this.muro)) return 'È già in guardia';
    if (id === 'bevi' && !this.serveBere()) return 'Non ne ha bisogno';
    return '';
  }
}

// ---------------------------------------------------------------- la battaglia
const COSTO = { erba: 2, strada: 2, fango: 3, bosco: 3, guado: 4 }, STANCA = { erba: 2, strada: 1, fango: 4, bosco: 3, guado: 5 };
const TIPO = { f: 'fango', b: 'bosco', B: 'bosco', r: 'masso', a: 'acqua', g: 'guado', s: 'strada' };
/** Ci si puo' stare: non su un masso, non nell'acqua fonda (il guado si'). */
export const passabile = (q) => !!q && q.tipo !== 'masso' && q.tipo !== 'acqua';
function dado(seme) { let a = seme >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- campi procedurali
/** Il seme del campo viene da quello della battaglia, ma con un altro numero: cosi' il campo non dipende dai dadi. */
export const semeCampo = (seme) => (seme ^ 0x2545f491) >>> 0;
/** Un campo nuovo dal seme, con le righe e i posti come in mappe.json: qualche altura (a volte col bosco in cima), macchie di bosco
 *  e fango, i posti dei due schieramenti ai lati (su erba o altura, i primi davanti), poi massi sparsi che non chiudono mai il passo.
 *  Il tipo pesa il terreno (i numeri in campi.json). Stesso seme e stesso tipo, stesso campo. */
export function generaCampo(seme, tipo = 'aperto', come = 'fronte', quanti = null) {
  const D = DATI.campi, T = D.tipi[tipo] || D.tipi.aperto, r = dado(seme), caso = (a, b) => a + Math.floor(r() * (b - a + 1));
  const W = D.larghezza, H = D.altezza, g = Array.from({ length: H }, () => Array(W).fill('.'));
  const dentro = ([x, y]) => x >= 0 && y >= 0 && x < W && y < H, at = ([x, y]) => g[y][x], metti = ([x, y], t) => { g[y][x] = t; };
  // una macchia: da una casella a caso cresce verso le vicine, solo su erba
  const macchia = (n, t) => {
    const p = [caso(0, W - 1), caso(0, H - 1)]; if (at(p) !== '.') return []; const fatte = [p]; metti(p, t);
    for (let i = 0; i < n * 4 && fatte.length < n; i++) { const q = vicino(fatte[caso(0, fatte.length - 1)], caso(0, 5)); if (dentro(q) && at(q) === '.') { metti(q, t); fatte.push(q); } }
    return fatte;
  };
  // il fiume, per primo: scende da cima a fondo nel mezzo, serpeggiando senza buchi; ci si passa solo ai guadi
  if (T.fiume) {
    const F = D.fiume; let p = [caso(...F.colonne), 0]; const acqua = [p];
    for (let y = 1; y < H; y++) { const q = [Math.max(F.margine[0], Math.min(F.margine[1], p[0] + caso(-1, 1))), y]; if (!vicini(p).some((v) => uguali(v, q))) acqua.push([q[0], y - 1]); acqua.push(q); p = q; }
    for (const q of acqua) metti(q, 'a');
    // un guado parte da una riga dove il fiume e' largo una casella (cosi' tocca tutte e due le rive) e prende tutta l'acqua di qualche riga di seguito
    const sola = (q) => acqua.filter((v) => v[1] === q[1]).length === 1, posti = acqua.filter((q) => q[1] > 0 && q[1] < H - 1 && sola(q));
    if (!posti.length) posti.push(...acqua.filter(sola));
    for (let i = caso(...F.guadi); i > 0 && posti.length; i--) {
      const q = posti.splice(caso(0, posti.length - 1), 1)[0], n = caso(...(F.righe_per_guado || [1, 1])), y0 = Math.max(0, Math.min(H - n, q[1] - caso(0, n - 1)));
      const guado = acqua.filter((v) => v[1] >= y0 && v[1] < y0 + n);
      for (const v of guado) metti(v, 'g');
      for (const g of guado) for (const v of vicini(g)) if (dentro(v) && at(v) === '.' && r() * 100 < F.fango_sulle_rive) metti(v, 'f');
      for (let j = posti.length - 1; j >= 0; j--) if (Math.abs(posti[j][1] - y0 - n / 2) <= n + 1) posti.splice(j, 1); // il prossimo guado non si attacca a questo
    }
    if (!acqua.some((q) => at(q) === 'g')) for (const q of acqua) if (q[1] === H >> 1) metti(q, 'g'); // largo dappertutto: si guada tutta una riga
  }
  // la strada: entra da sinistra ed esce a destra, una casella per colonna, serpeggiando attorno alle righe di mezzo
  if (T.strada) { let p = [0, caso(...D.strada.righe)]; metti(p, 's');
    for (let x = 1; x < W; x++) { const v = vicini(p).filter((q) => q[0] === x && q[1] >= D.strada.righe[0] && q[1] <= D.strada.righe[1]); p = v.length ? v[caso(0, v.length - 1)] : [x, p[1]]; metti(p, 's'); } }
  const difficili = () => g.flat().filter((t) => t !== '.' && t !== '^').length, tetto = (W * H * D.difficile_max) / 100;
  for (let i = caso(...T.alture); i > 0; i--) { const a = macchia(caso(...D.altura), '^'); if (a.length && r() * 100 < T.bosco_in_cima) for (const q of a.slice(0, Math.ceil(a.length / 3))) metti(q, 'B'); }
  for (const [t, n] of [['b', caso(...T.bosco)], ['f', caso(...T.fango)]]) for (let i = 0; i < n && difficili() < tetto; i++) macchia(caso(...D.macchia), t);
  // i posti, secondo lo schieramento (campi.json): a gruppi, ognuno stretto attorno al centro del suo riquadro, meglio dove il terreno e' libero.
  // "bordo" e' la prima o l'ultima fila, a caso ma uguale per tutti. Chi ci parte, parte su erba o altura; mai nell'acqua.
  const SC = D.schieramenti[T.fiume ? 'fronte' : come] || D.schieramenti.fronte, bordo = r() < 0.5 ? [0, 1] : [H - 2, H - 1], presi = new Set();
  const gruppo = ({ x: [x0, x1], y, n, strada }) => {
    const [y0, y1] = y === 'bordo' ? bordo : y, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + (y1 - y0 > 2 ? caso(-1, 1) : 0), v = [];
    const peso = (q) => Math.hypot(q[0] - cx, (q[1] - cy) * 1.2) + ('.^s'.includes(at(q)) ? 0 : 2.5);
    for (let x = x0; x <= x1; x++) for (let yy = y0; yy <= y1; yy++) if (!presi.has(K([x, yy])) && at([x, yy]) !== 'a' && at([x, yy]) !== 'g') v.push([x, yy]);
    // in colonna sulla strada, se c'e' (strada: true nello schieramento): si prendono le caselle della strada in quelle colonne
    if (strada && T.strada) { v.length = 0; for (let x = x0; x <= x1; x++) for (let yy = 0; yy < H; yy++) if (at([x, yy]) === 's' && !presi.has(K([x, yy]))) v.push([x, yy]); }
    const scelti = v.sort((p, q) => (strada && T.strada ? Math.abs(p[0] - cx) - Math.abs(q[0] - cx) : peso(p) - peso(q))).slice(0, n); for (const q of scelti) { presi.add(K(q)); if (at(q) !== '^' && at(q) !== 's') metti(q, at(q) === 'B' ? '^' : '.'); }
    return scelti;
  };
  const centro = (v) => [v.reduce((s, q) => s + q[0], 0) / v.length, v.reduce((s, q) => s + q[1], 0) / v.length];
  // quanti = [noi, loro]: i posti si dividono fra i gruppi dello schieramento in proporzione (5 e 5 se non si dice)
  const conta = (v, n) => { if (!n) return v; const t = v.reduce((s, x) => s + x.n, 0); let resto = n; return v.map((x, i) => { const k = i === v.length - 1 ? resto : Math.round((x.n * n) / t); resto -= k; return { ...x, n: k }; }); };
  const noi = conta(SC.noi, quanti?.[0]).flatMap(gruppo), loro = conta(SC.loro, quanti?.[1]).flatMap(gruppo), [nx, ny] = centro(noi), [lx, ly] = centro(loro);
  // i primi posti sono i piu' vicini al nemico: li' va chi combatte da vicino, i tiratori prendono gli ultimi e restano dietro
  noi.sort((p, q) => Math.hypot(p[0] - lx, p[1] - ly) - Math.hypot(q[0] - lx, q[1] - ly) || p[1] - q[1]);
  loro.sort((p, q) => Math.hypot(p[0] - nx, p[1] - ny) - Math.hypot(q[0] - nx, q[1] - ny) || p[1] - q[1]);
  const occupati = presi;
  // un masso resta solo se da un posto si arriva ancora a ogni casella libera
  const chiusa = (t) => t === 'r' || t === 'a';
  const aperto = () => { const visti = new Set([K(noi[0])]), coda = [noi[0]]; while (coda.length) for (const q of vicini(coda.pop())) if (dentro(q) && !chiusa(at(q)) && !visti.has(K(q))) { visti.add(K(q)); coda.push(q); } return visti.size === W * H - g.flat().filter(chiusa).length; };
  const prova = (p, t) => { if (occupati.has(K(p)) || at(p) !== '.') return false; metti(p, t); if (aperto()) return true; metti(p, '.'); return false; };
  for (let i = caso(...T.massi), prove = 0; i > 0 && prove < 60; prove++) if (prova([caso(0, W - 1), caso(0, H - 1)], 'r')) i--;
  return { nome: T.nome.replace(/^Scontro/, SC.nome || 'Scontro'), tipo: D.tipi[tipo] ? tipo : 'aperto', come: D.schieramenti[come] && !T.fiume ? come : 'fronte', righe: g.map((x) => x.join('')), noi: noi.map((q, i) => [D.uomini.noi[i], ...q]), loro: loro.map((q, i) => [D.uomini.loro[i], ...q]) };
}

export class Battaglia {
  /** mappa: il nome di una di mappe.json, oppure un campo fatto da generaCampo.
   *  noi e loro: schede (con id) messe nei posti della mappa in ordine. Senza, scendono in campo gli uomini della mappa. */
  constructor(mappa, seme = (Math.random() * 2 ** 32) >>> 0, difficolta = 'normale', noi = null, loro = null) {
    // un tipo di campo procedurale (selva, colli...) si fa dal seme: un altro numero, cosi' il campo non dipende dai dadi della battaglia
    // un tipo di campo procedurale si fa con tanti posti quanti sono gli uomini delle due parti
    const m = typeof mappa !== 'string' ? mappa : DATI.mappe[mappa] || generaCampo(semeCampo(seme), mappa, 'fronte', noi && loro ? [noi.length, loro.length] : null);
    this.mappa = typeof mappa === 'string' ? mappa : 'campo'; this.righe = m.righe; this.nome = m.nome; this.seme = seme; this.rnd = dado(seme); this.caselle = new Map(); this.round = 0; this.vincitore = -1; this.eventi = []; this.ordine = [];
    // le stesse caselle in una griglia per colonne: cas() le trova senza comporre la chiave "x,y"
    this.griglia = [];
    m.righe.forEach((r, y) => [...r].forEach((t, x) => { const q = { tipo: TIPO[t] || 'erba', alt: t === '^' || t === 'B' ? 1 : 0 }; this.caselle.set(K([x, y]), q); (this.griglia[x] ??= [])[y] = q; }));
    // chi combatte da vicino prende i primi posti, i tiratori gli ultimi (nelle mappe sono quelli dietro)
    const schiera = (lista, posti, s) => { const v = lista.slice(0, posti.length), tiro = (d) => !!DATI.armi[d.arma].distanza, a = v.filter((d) => !tiro(d)), z = v.filter(tiro);
      return [...a.map((d, i) => [d, posti[i]]), ...z.map((d, i) => [d, posti[posti.length - z.length + i]])].map(([d, p]) => new Uomo(d.id, s, [p[1], p[2]], d)); };
    const nostri = noi ? schiera(noi, m.noi, 0) : m.noi.map((u) => new Uomo(u[0], 0, [u[1], u[2]]));
    const altri = loro ? schiera(loro, m.loro, 1) : m.loro.map((u) => new Uomo(u[0], 1, [u[1], u[2]]));
    this.uomini = [...nostri, ...altri];
    const k = DATI.difficolta[difficolta].nemici; this.difficolta = difficolta;
    for (const u of this.uomini) if (u.squadra) { u.mischia += k; u.tiro += k; u.difesa += k; u.coraggio += k; }
  }
  inizia() { this._round(); }
  caso(a, b) { return a + Math.floor(this.rnd() * (b - a + 1)); }
  ev(t, d) { this.eventi.push({ t, ...d }); return this.eventi[this.eventi.length - 1]; }
  prendi() { const e = this.eventi; this.eventi = []; return e; }

  cas(c) { return this.griglia[c[0]]?.[c[1]]; }
  chi(c) { return this.uomini.find((u) => u.inCampo && uguali(u.cella, c)); }
  libera(c) { return passabile(this.cas(c)) && !this.chi(c); }
  vivi(s) { return this.uomini.filter((u) => u.inCampo && u.squadra === s); }
  /** Nemici che dal loro posto minacciano la casella c. */
  minacce(c, u) {
    const calcola = () => vicini(c).map((v) => this.chi(v)).filter((n) => n && n.squadra !== u.squadra && !n.stordito && !n.inFuga && n.colpoBase);
    if (!this.memo) return calcola();
    // mentre l'IA sceglie il campo non cambia: ogni casella si conta una volta
    const k = K(c) + '|' + u.squadra; let r = this.memo.get(k); if (!r) this.memo.set(k, (r = calcola())); return r;
  }
  costo(da, a) { return COSTO[this.cas(a).tipo] + (this.cas(a).alt > this.cas(da).alt ? 1 : 0); }
  stanca(da, a) { return STANCA[this.cas(a).tipo] + (this.cas(a).alt > this.cas(da).alt ? 2 : 0); }

  /** Map "x,y" -> {pa, fatica, da, c}. Con senzaLimiti ignora punti azione e fatica. */
  raggiungibili(u, senzaLimiti = false) {
    // la coda tiene le chiavi, e accanto il loro costo: si prende la prima casella col costo piu' basso
    const e = new Map([[K(u.cella), { pa: 0, fatica: 0, da: null, c: u.cella }]]), coda = [K(u.cella)], costi = [0];
    while (coda.length) {
      let i = 0; for (let j = 1; j < costi.length; j++) if (costi[j] < costi[i]) i = j;
      const q = e.get(coda[i]), c = q.c; coda.splice(i, 1); costi.splice(i, 1);
      for (const n of vicini(c)) {
        if (!this.libera(n)) continue;
        const pa = q.pa + this.costo(c, n), fatica = q.fatica + this.stanca(c, n);
        if (!senzaLimiti && (pa > u.pa || u.fatica + fatica > u.faticaMax)) continue;
        const kn = K(n), v = e.get(kn); if (!v || pa < v.pa) { e.set(kn, { pa, fatica, da: c, c: n }); const j = coda.indexOf(kn); if (j < 0) { coda.push(kn); costi.push(pa); } else costi[j] = pa; }
      }
    }
    return e;
  }
  percorso(e, fine) { const v = []; let q = e.get(K(fine)); while (q && q.da) { v.unshift(q.c); q = e.get(K(q.da)); } return v; }

  aPortata(u, id, b, da = u.cella) {
    const a = DATI.abilita[id];
    if (!a.portata || b.squadra === u.squadra || !b.inCampo || (a.tipo === 'spezza' && b.scudo <= 0)) return false;
    const d = distanza(da, b.cella); return d >= a.portata[0] && d <= a.portata[1] && (a.tipo !== 'carica' || !!this.lineaCarica(u, b, da));
  }
  /** Le caselle che la carica attraversa fino al nemico b, in linea retta da da: tutte libere e percorribili. Null se la strada non c'e'. */
  lineaCarica(u, b, da = u.cella) {
    const n = distanza(da, b.cella);
    for (let d = 0; d < 6; d++) {
      const v = []; let c = da; for (let i = 1; i < n; i++) { c = vicino(c, d); v.push(c); }
      if (!uguali(vicino(c, d), b.cella)) continue;
      return v.every((x) => this.libera(x) || uguali(x, u.cella)) ? v : null;
    }
    return null;
  }
  probabilita(u, id, b, da = u.cella) {
    const a = DATI.abilita[id], motivi = [];
    if (a.tipo === 'spezza') return { p: 100, motivi };
    let v = (a.tipo === 'tiro' ? u.tiroOra : u.mischiaOra) + a.mira - b.difesaTotale;
    const dh = this.cas(da).alt - this.cas(b.cella).alt;
    if (dh > 0) { v += 10; motivi.push('dall’alto +10'); } else if (dh < 0) { v -= 10; motivi.push('dal basso −10'); }
    if (a.tipo === 'tiro') {
      const l = (distanza(da, b.cella) - 2) * 3; if (l > 0) { v -= l; motivi.push(`distanza −${l}`); }
      if (this.cas(b.cella).tipo === 'bosco') { v -= 15; motivi.push('nel bosco −15'); }
    } else {
      const n = vicini(b.cella).map((c) => this.chi(c)).filter((x) => x && x !== u && x.squadra === u.squadra && !x.daTiro && !x.inFuga).length;
      if (n) { v += n * 6; motivi.push(`accerchiato +${n * 6}`); }
    }
    // l'aura: chi attacca vicino a un nemico che la porta resta abbagliato, chiunque colpisca
    const ab = Math.max(0, ...this.uomini.filter((x) => x.aura && x.inCampo && x.squadra !== u.squadra && distanza(x.cella, da) <= x.auraRaggio).map((x) => x.aura));
    if (ab) { v -= ab; motivi.push(`abbagliato −${ab}`); }
    const dm = (a.tipo === 'tiro' ? u.tiroOra - u.tiro : u.mischiaOra - u.mischia) - (b.difesaOra - b.difesa);
    if (dm) motivi.push(`morale ${dm > 0 ? '+' : '−'}${Math.abs(dm)}`);
    if (b.scudo > 0) motivi.push(`scudo −${b.difesaScudo * (b.scudoAlto ? 2 : 1)}`);
    return { p: Math.max(5, Math.min(95, v)), motivi };
  }
  danno(u, id) { const k = (DATI.abilita[id].danno ?? 1) * (1 + u.bonusDanno / 100); return u.arma.danno.map((x) => Math.round(x * k)); }
  bersagliArco(u, b) {
    const d = direzione(u.cella, b.cella);
    return [b, ...[-1, 1].map((k) => this.chi(vicino(u.cella, d + k))).filter((n) => n && n.squadra !== u.squadra)];
  }
  /** Casella migliore da cui usare l'abilita' su b muovendosi in questo turno. */
  avvicina(u, id, b) {
    const a = DATI.abilita[id], e = this.raggiungibili(u); let m = null;
    for (const q of e.values()) {
      if (!q.da || u.pa - q.pa < a.pa || u.fatica + q.fatica + a.fatica > u.faticaMax || !this.aPortata(u, id, b, q.c)) continue;
      const passi = this.percorso(e, q.c), v = this.probabilita(u, id, b, q.c).p - this.colpiSubiti(u, passi) * 40 - q.pa * 2;
      if (!m || v > m.v) m = { v, passi, c: q.c, pa: q.pa, fatica: q.fatica };
    }
    return m;
  }
  /** Quanti colpi gratuiti si rischiano lungo un percorso. */
  colpiSubiti(u, passi) {
    let n = 0, p = u.cella;
    for (const c of passi) { n += this.minacce(p, u).length + this.minacce(c, u).filter((m) => m.muro).length; p = c; }
    return n;
  }

  muovi(u, passi) {
    if (u !== this.attivo || this.vincitore >= 0) return false;
    for (const n of passi) {
      if (!this.libera(n) || distanza(u.cella, n) !== 1) return false;
      const c = this.costo(u.cella, n), f = this.stanca(u.cella, n);
      if (u.pa < c || u.fatica + f > u.faticaMax) return false;
      u.pa -= c; u.fatica += f; u.muro = false; u.fatti.passi++;
      for (const m of this.minacce(u.cella, u)) if (u.vivo && this._colpisci(m, m.colpoBase, u, true) && !(u.vivo && u.inFuga)) return true; // chi e' nel panico non si ferma
      const da = u.cella; u.cella = n; this.ev('muovi', { u, da, a: n });
      for (const m of this.minacce(n, u)) if (m.muro && u.vivo && this._colpisci(m, m.colpoBase, u, true) && !(u.vivo && u.inFuga)) return true;
    }
    return true;
  }
  usa(u, id, b = null) {
    if (u !== this.attivo || this.vincitore >= 0 || !u.abilita().includes(id) || u.impedimento(id)) return false;
    const a = DATI.abilita[id];
    if (a.portata && (!b || !this.aPortata(u, id, b))) return false;
    u.pa -= a.pa; u.fatica += a.fatica;
    const f = { incita: 'incita', spinta: 'spinte', scudo_alto: 'guardia', muro: 'muri', ricarica: 'ricariche', spezza: 'colpi' }[a.tipo]; if (f) u.fatti[f]++;
    switch (a.tipo) {
      case 'tiro': u.carica = false; this._colpisci(u, id, b); break;
      case 'arco': for (const x of this.bersagliArco(u, b)) if (x.vivo) this._colpisci(u, id, x); break;
      case 'spezza': { const d = (u.arma.contro_scudo || 12) + this.caso(-3, 5); b.scudo = Math.max(0, b.scudo - d); if (!b.scudo) b.scudoAlto = false; this.ev('scudo', { u, b, danno: d, rotto: !b.scudo }); break; }
      case 'spinta': this._spingi(u, id, b); break;
      case 'scudo_alto': u.scudoAlto = true; this.ev('stato', { u, testo: 'Scudo alto' }); break;
      case 'muro': u.muro = true; this.ev('stato', { u, testo: 'Muro di lance' }); break;
      case 'incita': this.ev('stato', { u, testo: 'Tenete duro!' }); for (const x of this.vivi(u.squadra)) if (x !== u && distanza(u.cella, x.cella) <= a.raggio && x.morale < 4) this.prova(x, 1, x.inFuga ? DATI.morale.incita + 10 : DATI.morale.incita); break;
      case 'ricarica': u.carica = true; this.ev('stato', { u, testo: 'Balestra carica' }); break;
      case 'bevi': this._bevi(u); break;
      case 'carica': { u.fatti.passi += this.lineaCarica(u, b).length; for (const c of this.lineaCarica(u, b)) { const da = u.cella; u.cella = c; this.ev('muovi', { u, da, a: c }); } u.muro = false; // si corre senza fermarsi: chi sta di lato non fa in tempo a colpire, ma un muro di lance ferma la carica
        let fermo = false; for (const m of this.minacce(u.cella, u)) if (!fermo && m.muro && u.vivo && this._colpisci(m, m.colpoBase, u, true)) fermo = true;
        if (!fermo && u.vivo && !u.inFuga && b.vivo) this._colpisci(u, id, b); break; }
      default: for (let i = 0; i < (a.colpi || 1) && b.vivo && u.vivo; i++) this._colpisci(u, id, b); // la raffica: piu' colpi, finche' il nemico e' in piedi
    }
    return true;
  }
  /** La pozione fa effetto e il posto si svuota. */
  _bevi(u) {
    const P = DATI.pozioni[u.pozione], e = P.effetto, prima = { vita: u.vita, fatica: u.fatica, morale: u.morale }; u.pozione = '';
    if (e.vita) u.vita = Math.min(u.vitaMax, u.vita + e.vita);
    if (e.fatica) u.fatica = Math.max(0, u.fatica + e.fatica);
    if (e.morale) u.morale = Math.min(4, u.morale + e.morale);
    this.ev('pozione', { u, nome: P.breve, vita: u.vita - prima.vita, fatica: prima.fatica - u.fatica });
    if (u.morale !== prima.morale) this.ev('morale', { u, livello: u.morale, su: true });
  }
  _colpisci(u, id, b, gratis = false) {
    const a = DATI.abilita[id], w = u.arma, p = this.probabilita(u, id, b).p, tiro = this.caso(1, 100);
    const e = this.ev('colpo', { u, b, id, p, gratis, preso: tiro <= p, armatura: 0, vita: 0, testa: false, rotta: false });
    if (!e.preso) { b.fatica = Math.min(b.faticaMax, b.fatica + 2); u.fatti.mancati++; if (b.scudo > 0) b.fatti.parate++; return false; }
    u.fatti.colpi++; e.testa = this.caso(1, 100) <= 25;
    const forza = (w.danno[0] + this.rnd() * (w.danno[1] - w.danno[0])) * (a.danno ?? 1) * (1 + u.bonusDanno / 100), arm = e.testa ? b.testa : b.corpo, contro = forza * w.contro_armatura;
    const tolta = Math.min(arm, Math.round(contro)), resta = arm - tolta;
    let carne = arm > 0 ? forza * w.ignora - resta * 0.1 : forza;
    // quello che avanza dopo aver rotto l'armatura passa quasi tutto
    if (arm > 0 && !resta) carne += (Math.max(0, contro - arm) / w.contro_armatura) * (1 - w.ignora);
    if (e.testa) { carne *= 1.5; b.testa = resta; } else b.corpo = resta;
    const ferita = Math.max(arm ? 0 : 1, Math.round(carne));
    b.vita = Math.max(0, b.vita - ferita);
    Object.assign(e, { armatura: tolta, vita: ferita, rotta: arm > 0 && !resta });
    if (!b.vivo) { this._muore(b, u); return true; }
    if (a.tipo === 'stordisci' || a.stordisce) { b.stordito = true; b.scudoAlto = b.muro = false; this.ev('stato', { u: b, testo: 'Stordito' }); }
    if (ferita >= DATI.morale.ferita_minima) this.prova(b, -1, Math.round(30 * (b.vita / b.vitaMax)) - 14);
    return true;
  }
  _spingi(u, id, b) {
    const p = this.probabilita(u, id, b).p, a = vicino(b.cella, direzione(u.cella, b.cella)), da = b.cella;
    if (this.caso(1, 100) > p || !this.libera(a) || this.cas(a).alt > this.cas(da).alt) { this.ev('stato', { u: b, testo: 'Resiste', da: u }); return; }
    const cade = this.cas(da).alt > this.cas(a).alt;
    b.cella = a; b.scudoAlto = b.muro = false; this.ev('spinta', { u, b, da, a });
    if (cade) { const d = this.caso(8, 16); b.vita = Math.max(0, b.vita - d); this.ev('caduta', { u: b, vita: d }); if (!b.vivo) this._muore(b, u); }
  }
  _muore(b, chi) {
    const M = DATI.morale; if (chi && chi !== b) chi.fatti.uccisi++; this.ev('morte', { u: b }); this._lascia(b); if (this.vincitore >= 0) return;
    for (const x of this.vivi(b.squadra)) this.prova(x, -1, M.morte_compagno + Math.min(6, distanza(x.cella, b.cella)) * 4 + (b.capo ? M.morte_capo : 0));
    for (const x of this.vivi(1 - b.squadra)) if (!x.inFuga) this.prova(x, 1, x === chi ? M.uccisore : M.nemico_ucciso - distanza(x.cella, b.cella) * 3);
  }
  /** Il trucco della vittoria immediata: i nemici ancora in campo cadono tutti, e vince la squadra s. */
  vinci(s = 0) {
    if (this.vincitore >= 0) return false;
    for (const u of this.vivi(1 - s)) { u.vita = 0; this.ev('morte', { u }); this._lascia(u); }
    return true;
  }
  _lascia(b) {
    this.ordine = this.ordine.filter((x) => x !== b);
    for (const s of [0, 1]) if (!this.vivi(s).length && this.vincitore < 0) { this.vincitore = 1 - s; this.ev('fine', { vincitore: 1 - s }); }
  }

  // -------------------------------------------------------------- morale
  /** Probabilita' di tenere duro (o di rincuorarsi). Pesano i nemici addosso e i compagni accanto. */
  fermezza(u, aiuto = 0) {
    const M = DATI.morale; let p = u.coraggio * u.effetto + aiuto - (u.stile === 'timidi' ? M.timidi || 0 : 0);
    for (const c of vicini(u.cella)) { const x = this.chi(c); if (x && !x.inFuga) p += x.squadra === u.squadra ? M.compagno_accanto : -M.nemico_addosso; }
    return Math.max(5, Math.min(95, Math.round(p)));
  }
  /** Prova di morale. segno -1: se fallisce perde un livello. segno +1: se riesce ne guadagna uno. */
  prova(u, segno, aiuto = 0) {
    if (!u.inCampo || this.vincitore >= 0 || (segno < 0 && u.inFuga) || (segno > 0 && u.morale >= 4)) return false;
    const regge = this.caso(1, 100) <= this.fermezza(u, aiuto); if (segno > 0 ? !regge : regge) return false;
    u.morale += segno; this.ev('morale', { u, livello: u.morale, su: segno > 0 });
    if (u.inFuga) {
      u.scudoAlto = u.muro = false;
      for (const x of this.vivi(u.squadra)) if (x !== u && distanza(x.cella, u.cella) <= 4) this.prova(x, -1, DATI.morale.fuga_compagno + distanza(x.cella, u.cella) * 4);
    }
    return true;
  }
  bordo(c) { return vicini(c).some((v) => !this.cas(v)); }
  /** Il turno di chi scappa: corre verso il bordo e, se ci arriva, lascia il campo. */
  _scappa(u) {
    const esce = () => { u.fuori = true; this.ev('esce', { u }); this._lascia(u); };
    if (this.bordo(u.cella)) { if (!this.minacce(u.cella, u).length) { esce(); return; } }
    const tutto = this.raggiungibili(u, true), e = this.raggiungibili(u), nemici = this.vivi(1 - u.squadra).filter((n) => !n.inFuga); let m = null;
    // quanto manca al bordo piu' vicino, partendo da ogni casella raggiungibile
    const bordi = [...tutto.values()].filter((q) => this.bordo(q.c)).map((q) => q.c);
    for (const q of e.values()) { if (!q.da) continue; const b = Math.min(99, ...bordi.map((c) => distanza(c, q.c))), n = Math.min(9, ...nemici.map((x) => distanza(x.cella, q.c))), v = -b * 3 + n * 1.5 - q.pa * 0.05; if (!m || v > m.v) m = { v, c: q.c }; }
    if (!m) return;
    this.muovi(u, this.percorso(e, m.c));
    if (u.inCampo && this.vincitore < 0 && this.bordo(u.cella) && u.pa >= 2 && !this.minacce(u.cella, u).length) esce();
  }

  _round() {
    this.round++; this.ordine = this.uomini.filter((u) => u.inCampo); this.ordine.forEach((u) => { u.atteso = false; });
    this.ordine.sort((a, b) => b.prontezza - a.prontezza); this.ev('round', { n: this.round }); this._tocca(this.ordine[0]);
  }
  _tocca(u) {
    this.attivo = u;
    if (!u.atteso) { u.pa = PA_MAX; u.fatica = Math.max(0, u.fatica - RECUPERO); u.scudoAlto = u.muro = false; }
    if (u.stordito) { u.stordito = false; this.ev('stato', { u, testo: 'Salta il turno' }); this.fineTurno(); return; }
    this.ev('turno', { u });
    if (u.inFuga && !this.prova(u, 1, DATI.morale.ripresa)) {
      this._scappa(u); if (this.vincitore >= 0) return;
      if (u.inCampo) this.fineTurno(); else this._prossimo();
    }
  }
  _prossimo() { if (this.ordine.length) this._tocca(this.ordine[0]); else this._round(); }
  fineTurno() { if (this.vincitore >= 0) return; this.ordine = this.ordine.filter((x) => x !== this.attivo); this._prossimo(); }
  puoAttendere() { return !!this.attivo && !this.attivo.atteso && this.ordine.length > 1; }
  attendi() {
    if (!this.puoAttendere() || this.vincitore >= 0) return false;
    const u = this.attivo; u.atteso = true; this.ordine = [...this.ordine.filter((x) => x !== u), u];
    this.ev('stato', { u, testo: 'Attende' }); this._prossimo(); return true;
  }
  /** Chi muore nel proprio turno, per un colpo gratuito, cede il passo. */
  avanzaSeMorto() { if (this.vincitore < 0 && !this.attivo.inCampo) this._prossimo(); }
}

// ---------------------------------------------------------------- il cervello dei nemici
export const IA = {
  /** Esegue una sola azione per l'uomo attivo. Falso quando il turno e' finito. */
  agisci(b) { const u = b.attivo, m = this.scegli(b, u); return m.fa === 'usa' ? b.usa(u, m.id, m.b) : m.fa === 'muovi' ? b.muovi(u, m.passi) : false; },
  scegli(b, u) { b.memo = new Map(); try { return this.decidi(b, u); } finally { b.memo = null; } },
  decidi(b, u) {
    const e = b.raggiungibili(u); let nemici = b.vivi(1 - u.squadra), m = { fa: '', v: 0 };
    const puo = (id) => u.abilita().includes(id) && !u.impedimento(id);
    if (puo('bevi')) { const e = DATI.pozioni[u.pozione].effetto; if ((e.vita && u.vita <= u.vitaMax * 0.45) || (e.fatica && u.fatica >= u.faticaMax * 0.7) || (e.morale && u.morale <= 1)) return { fa: 'usa', id: 'bevi' }; }
    const ST = this.STILI, quieti = u.stile === 'difesa' && b.round < ST.difesa.pazienza && !nemici.some((n) => b.vivi(u.squadra).some((x) => distanza(x.cella, n.cella) <= ST.difesa.allarme));
    if (puo('incita')) { const giu = b.vivi(u.squadra).filter((x) => x !== u && distanza(x.cella, u.cella) <= DATI.abilita.incita.raggio).reduce((s, x) => s + Math.max(0, SALDO - x.morale), 0); if (giu >= 2) m = { fa: 'usa', id: 'incita', v: giu * 9 }; }
    for (const q of e.values()) {
      const fermo = !q.da, passi = fermo ? [] : b.percorso(e, q.c), base = this.posto(b, u, q.c, nemici) - this.rischio(b, u, passi) * (u.stile === 'timidi' ? ST.timidi.rischio : 1) - q.pa * 0.6;
      if (quieti && !fermo && !u.daTiro) continue; // chi difende non va a cercarli: colpisce chi arriva a tiro
      for (const id of u.abilita()) {
        const a = DATI.abilita[id]; if (!a.portata || a.pa > u.pa - q.pa || u.fatica + q.fatica + a.fatica > u.faticaMax) continue;
        for (const n of nemici) if (b.aPortata(u, id, n, q.c)) { const v = this.voto(b, u, id, n, q.c) + base; if (v > m.v) m = fermo ? { fa: 'usa', id, b: n, v } : { fa: 'muovi', passi, v }; }
      }
    }
    if (m.fa) return m;
    if (nemici.some((n) => !n.inFuga)) nemici = nemici.filter((n) => !n.inFuga); // chi scappa si lascia andare
    if (puo('ricarica')) return { fa: 'usa', id: 'ricarica' };
    if (u.daTiro) return this.arretra(b, u, e, nemici);
    const vic = Math.min(...nemici.map((n) => distanza(u.cella, n.cella)));
    if (quieti) { for (const id of ['muro_lance', 'scudo_alto']) if (puo(id) && vic <= 4) return { fa: 'usa', id }; return { fa: '' }; }
    if (vic > 1) { const av = this.avanza(b, u, e, nemici); if (av) return av; }
    for (const id of ['muro_lance', 'scudo_alto']) if (puo(id) && vic <= (u.stile === 'schiera' ? 4 : 3) && u.fatica < u.faticaMax * 0.6) return { fa: 'usa', id };
    return m;
  },
  /** I pesi degli stili delle bande. Branco: si gettano su chi e' gia' preso in mezzo o e' rimasto solo. Schiera: stanno spalla a spalla, avanzano in fila
   *  e non inseguono chi scappa. Difesa: aspettano che il nemico si avvicini (o che passino un po' di round). Timidi: temono i colpi e cedono prima. */
  STILI: { branco: { accerchiato: 5, solo: 6 }, schiera: { accanto: 5, fronte: 0, inseguire: 0.15 }, difesa: { allarme: 5, pazienza: 5 }, timidi: { rischio: 1.6 } },
  voto(b, u, id, n, da) {
    const a = DATI.abilita[id], p = b.probabilita(u, id, n, da).p / 100, w = u.arma;
    if (a.tipo === 'spezza') return n.difesaScudo * (n.scudoAlto ? 2 : 1) >= 18 && u.mischiaOra - n.difesaTotale < 40 ? 16 : 2;
    if (a.tipo === 'spinta') { const d = vicino(n.cella, direzione(da, n.cella)); return b.libera(d) ? p * (b.cas(n.cella).alt > b.cas(d).alt ? 22 : 3) : 0; }
    const [x, y] = b.danno(u, id), f = (x + y) / 2, arm = n.corpo * 0.75 + n.testa * 0.25, carne = f * w.ignora + Math.max(0, f * w.contro_armatura - arm) * 0.8;
    let v = p * (carne * 1.3 + Math.min(arm, f * w.contro_armatura) * 0.35) + (carne >= n.vita ? p * 30 : 0) + p * 12 * (1 - n.vita / n.vitaMax);
    if ((a.tipo === 'stordisci' || a.stordisce) && !n.stordito) v += p * 16;
    if (a.colpi) v *= 0.85 * a.colpi; // piu' colpi, piu' danno (un po' meno, perche' i pugni si fermano quando il nemico cade)
    if (a.tipo === 'arco' && uguali(da, u.cella)) v *= 0.75 * b.bersagliArco(u, n).length;
    if (u.stile === 'branco') { const S = this.STILI.branco, attorno = vicini(n.cella).map((c) => b.chi(c)).filter((x) => x && x !== u && x.inCampo), presso = attorno.filter((x) => x.squadra === u.squadra).length;
      v += p * (Math.min(3, presso) * S.accerchiato + (attorno.every((x) => x.squadra === u.squadra) ? S.solo : 0)); }
    if (n.inFuga) v *= u.stile === 'schiera' ? this.STILI.schiera.inseguire : 0.4;
    return (v * 4) / a.pa + 4;
  },
  posto(b, u, c, nemici) {
    let v = 4 * b.cas(c).alt + (b.cas(c).tipo === 'bosco' && u.daTiro ? 3 : 0);
    for (const n of nemici) if (distanza(c, n.cella) === 1) v -= u.daTiro ? 14 : figura('arma', u.armaId) === 'ronca' ? 5 : 0;
    if (u.stile === 'schiera' && !u.daTiro) v += Math.min(2, b.vivi(u.squadra).filter((x) => x !== u && distanza(x.cella, c) === 1).length) * this.STILI.schiera.accanto;
    return v;
  },
  rischio(b, u, passi) { let v = 0, p = u.cella; for (const c of passi) { v += b.minacce(p, u).length * 16 + b.minacce(c, u).filter((m) => m.muro).length * 9; p = c; } return v; },
  /** Quanti passi mancano da ogni casella al fianco di un nemico, girando attorno a massi e acqua (non ai compagni, che si spostano). */
  strada(b, nemici) {
    const d = new Map(), coda = [], occupate = new Set(nemici.map((n) => K(n.cella)));
    for (const n of nemici) for (const v of vicini(n.cella)) { const k = K(v); if (!d.has(k) && !occupate.has(k) && passabile(b.cas(v))) { d.set(k, 0); coda.push(v); } }
    for (let i = 0; i < coda.length; i++) for (const v of vicini(coda[i])) { const k = K(v); if (!d.has(k) && !occupate.has(k) && passabile(b.cas(v))) { d.set(k, d.get(K(coda[i])) + 1); coda.push(v); } }
    return d;
  },
  /** Senza nessuno da colpire: si avanza, ma insieme. Chi e' piu' avanti della meta' dei compagni si ferma ad aspettarli (finche' nessuno e' in mischia);
   *  e dove ci si ferma conta: l'altura, il bosco, un compagno accanto, non troppi nemici a due passi. Null se conviene restare. */
  avanza(b, u, e, nemici) {
    const d = this.strada(b, nemici), amici = b.vivi(u.squadra).filter((x) => x !== u && !x.daTiro);
    const mischia = amici.some((x) => nemici.some((n) => distanza(x.cella, n.cella) === 1));
    const lontani = amici.map((x) => d.get(K(x.cella)) ?? 99).sort((x, y) => x - y), fronte = mischia || !lontani.length ? 0 : lontani[lontani.length >> 1];
    let fin = null, voto = -Infinity;
    for (const q of e.values()) {
      const dn = d.get(K(q.c)); if (dn == null) continue;
      let v = -dn * 6 + 4 * b.cas(q.c).alt + (b.cas(q.c).tipo === 'bosco' ? 1 : 0) - q.pa * 0.2 - q.fatica * 0.05;
      const fila = u.stile === 'schiera' ? this.STILI.schiera.fronte : 2; if (dn < fronte - fila) v -= (fronte - fila - dn) * 10;
      v += Math.min(2, amici.filter((x) => distanza(x.cella, q.c) === 1).length) * (u.stile === 'schiera' ? 4 : 2);
      const presso = nemici.filter((n) => distanza(n.cella, q.c) <= 2).length; if (presso > 1) v -= (presso - 1) * 4;
      if (v <= voto) continue; if (q.da) v -= this.rischio(b, u, b.percorso(e, q.c)); // il rischio si conta solo se serve: toglie e basta
      if (v > voto) { voto = v; fin = q; }
    }
    return fin && fin.da ? { fa: 'muovi', passi: b.percorso(e, fin.c) } : null;
  },
  arretra(b, u, e, nemici) {
    const q = (c) => -Math.abs(Math.min(...nemici.map((n) => distanza(c, n.cella))) - 4.5) * 3 + 4 * b.cas(c).alt + (b.cas(c).tipo === 'bosco' ? 2 : 0);
    let fin = null, voto = q(u.cella) + 1;
    for (const x of e.values()) { if (!x.da) continue; const v = q(x.c) - this.rischio(b, u, b.percorso(e, x.c)) * 0.4 - x.fatica * 0.05; if (v > voto) { voto = v; fin = x.c; } }
    return fin ? { fa: 'muovi', passi: b.percorso(e, fin) } : { fa: '' };
  },
};
