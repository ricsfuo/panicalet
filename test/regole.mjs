import fs from 'fs'; import { fileURLToPath } from 'url'; import path from 'path';
import * as R from '../js/regole.js';
import * as C from '../js/compagnia.js';
import * as T from '../js/testi.js';
import * as M from '../js/mondo.js';
const qui = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const DATI = Object.fromEntries(['abilita', 'armi', 'protezioni', 'unita', 'mappe', 'difficolta', 'morale', 'compagnia', 'arti', 'mondo', 'bande', 'eventi', 'reclute', 'pozioni', 'regione', 'migliorie', 'campi'].map((n) => [n, JSON.parse(fs.readFileSync(`${qui}/dati/${n}.json`))]));
// nel gioco i campi sono tutti generati; i controlli usano anche due campi fissi, disegnati a mano, con le caselle sempre uguali
Object.assign(DATI.mappe, JSON.parse(fs.readFileSync(`${qui}/test/campi-prova.json`))); R.imposta(DATI);
let n = 0, no = 0; const ok = (v, t) => { n++; if (!v) { no++; console.log('  NO  ' + t); } }; const c_ = (f) => fs.existsSync(`${qui}/grafica/${f}${f.includes('.') ? '' : '.webp'}`);
for (const c of [[4, 4], [5, 4]]) for (let d = 0; d < 6; d++) { const v = R.vicino(c, d); ok(R.distanza(c, v) === 1, 'vicino a 1'); ok(R.uguali(R.vicino(v, d + 3), c), 'direzione opposta'); ok(R.direzione(c, v) === d, 'direzione'); }
ok(R.distanza([0, 0], [4, 0]) === 4 && R.distanza([2, 1], [2, 6]) === 5, 'distanze');
for (const [k, d] of Object.entries(DATI.unita)) { ok(DATI.armi[d.arma], k + ' arma'); for (const [g, id, f] of [['corpi', d.corpo, 'corpo_'], ['elmi', d.elmo, 'elmo_'], ['scudi', d.scudo, 'scudo_']]) if (id) { ok(DATI.protezioni[g][id], `${k} ${id}`); ok(c_('pedine/' + f + R.figura(f.slice(0, -1), id)), 'disegno ' + f + id); } ok(c_('pedine/testa_' + d.volto) && c_('pedine/capelli_' + d.volto), 'volto ' + k); }
for (const [k, a] of Object.entries(DATI.armi)) { ok(c_('pedine/arma_' + R.figura('arma', k)), 'arma ' + k); a.abilita.forEach((x) => ok(DATI.abilita[x], x)); }
for (const [g, f] of [['corpi', 'corpo'], ['elmi', 'elmo'], ['scudi', 'scudo']]) for (const k of Object.keys(DATI.protezioni[g])) ok(c_(`pedine/${f}_${R.figura(f, k)}`), `disegno di ${k}`);
{ // tre gradi e un leggendario per ogni famiglia d'armi e per ogni classe di protezione, sempre piu' cari
  const fam = (v, chiave) => { const m = {}; for (const [k, x] of Object.entries(v)) (m[chiave(k, x)] ||= []).push(x); return m; };
  const controlla = (m, nome) => { for (const [k, v] of Object.entries(m)) { const g = (n) => v.filter((x) => x.grado === n); ok([1, 2, 3, 4].every((n) => g(n).length) && g(4).length === 1, `${nome} ${k}: gradi I-III e un leggendario`); ok([1, 2, 3].every((n) => Math.max(...g(n).map((x) => x.prezzo)) < Math.min(...g(n + 1).map((x) => x.prezzo))), `${nome} ${k}: più cari a ogni grado`); } };
  controlla(fam(Object.fromEntries(Object.entries(DATI.armi).filter(([, x]) => !x.unica)), (k, x) => x.base || k), 'armi'); for (const g of ['corpi', 'elmi', 'scudi']) controlla(fam(DATI.protezioni[g], (k, x) => x.classe), g);
}
for (const a of Object.values(DATI.abilita)) ok(c_('icone/' + a.icona), 'icona ' + a.icona);
const mappe = Object.keys(DATI.mappe).filter((k) => k !== 'leggenda');
/** Viaggio tranquillo fino alla citta' id: nessun gruppo in giro, nessun evento. Restituisce quanti turni ci sono voluti. */
function viaggia(s, id) {
  const W = DATI.mondo, q = Object.values(W.gruppi).map((g) => g.quanti), P = { ...W.probabilita }; for (const g of Object.values(W.gruppi)) g.quanti = 0; W.probabilita.cammino = 0; W.probabilita.agguato_scorta = 0;
  s.gruppi = []; if (s.citta) C.esci(s); let n = 0; C.muovi(s, M.regione().dove[id]); while (!s.citta && n++ < 60) { C.passaTurno(s); s.evento = null; s.inBattaglia = null; s.incontro = null; if (!s.citta && s.via == null) C.muovi(s, M.regione().dove[id]); } // un evento per strada ferma il cammino: si riparte
  Object.values(W.gruppi).forEach((g, i) => { g.quanti = q[i]; }); Object.assign(W.probabilita, P); return n;
}
/** Un passo del computer fuori dalle battaglie: agli incontri combatte (o fugge, se ha pochi uomini in piedi) e saluta i viaggiatori;
 *  in citta' riposa se serve, poi esce; fuori va dove dice il contratto, o verso una citta' vicina (la piu' vicina, se mancano i viveri). Spese e ingaggi li fa chi lo chiama. */
function pilota(s) {
  const m = M.regione(), k = s.contratto, loc = C.azioni(s).find((a) => a.id === 'locanda');
  if (s.incontro) { const o = C.incontroOra(s), vuole = o.ostile ? (C.pronti(s).length >= 3 ? 'combatti' : 'fuggi') : 'lascia'; return C.rispondi(s, o.scelte.some((x) => x.id === vuole && !x.no) ? vuole : o.scelte.find((x) => !x.no).id); }
  if (C.pronti(s).length < 4) return C.giornata(s, loc && !loc.no && s.fiorini > 150 ? 'locanda' : 'riposa');
  if (s.citta) return C.esci(s);
  if (s.viveri < s.uomini.length * 2) { // pochi viveri: alla citta' piu' vicina se ci sono i fiorini, se no a caccia
    const vicina = Object.keys(DATI.mondo.citta).filter((x) => !C.chiusa(s, x)).sort((a, b) => C.giorniPer(s, a) - C.giorniPer(s, b))[0];
    if (s.fiorini < 30 || C.giorniPer(s, vicina) > 2) return C.giornata(s, 'caccia');
    return s.via === m.dove[vicina] ? C.passaTurno(s) : C.muovi(s, m.dove[vicina]) || C.passaTurno(s);
  }
  if (s.via != null || s.bersaglio != null) return C.passaTurno(s);
  let dest = C.metaContratto(s);
  if (!k) { const v = Object.keys(DATI.mondo.citta).filter((x) => m.dove[x] !== s.cella && !C.chiusa(s, x)).sort((a, b) => C.giorniPer(s, a) - C.giorniPer(s, b)); dest = m.dove[v[s.giorno % 3]]; }
  return (dest != null && C.muovi(s, dest)) || C.passaTurno(s);
}
for (const m of mappe) { ok(new Set(DATI.mappe[m].righe.map((r) => r.length)).size === 1, 'righe ' + m); const b = new R.Battaglia(m, 1), s = new Set(); for (const u of b.uomini) { ok(b.cas(u.cella)?.tipo !== 'masso' && b.cas(u.cella) && !s.has(R.K(u.cella)), `${u.nome} in ${m}`); s.add(R.K(u.cella)); } const q = b.raggiungibili(b.uomini[0], true); ok(b.vivi(1).every((u) => R.vicini(u.cella).some((v) => q.has(R.K(v)))), 'nemici raggiungibili in ' + m); }
const tocca = (b, id) => { const u = b.uomini.find((x) => x.id === id); b.attivo = u; u.pa = 9; u.fatica = 0; return u; };
const b = new R.Battaglia('guado', 7); b.inizia(); const lapo = tocca(b, 'lapo'); lapo.cella = [4, 4]; const e = b.raggiungibili(lapo);
ok([...e.values()].every((q) => q.pa <= 9), 'entro i punti azione'); ok(!e.has('7,5'), 'massi chiusi');
ok(b.muovi(lapo, [[5, 3]]) && R.uguali(lapo.cella, [5, 3]), 'un passo'); ok(!b.muovi(lapo, [[9, 3]]), 'niente salti');
const m = b.uomini.find((u) => u.id === 'masnadiero'); m.cella = [6, 4]; const berto = tocca(b, 'berto'); berto.cella = [6, 3]; const pr = m.scudo;
ok(b.usa(berto, 'spezza', m) && m.scudo < pr && berto.pa === 5 && berto.fatica === 15, 'spezza scudo e costi'); m.scudo = 0; ok(!b.usa(berto, 'spezza', m) && !m.abilita().includes('scudo_alto'), 'senza scudo');
m.stordito = true; ok(!b.minacce([5, 3], lapo).includes(m), 'stordito non minaccia'); m.stordito = false; ok(b.minacce([5, 3], lapo).includes(m), 'minaccia');
const vanni = tocca(b, 'vanni'); ok(b.usa(vanni, 'tiro', m) && !vanni.carica && vanni.abilita().includes('ricarica'), 'tiro'); if (m.vivo) { ok(b.usa(vanni, 'ricarica') && vanni.carica, 'ricarica'); ok(!b.usa(vanni, 'tiro', m), 'punti finiti'); }
for (let i = 0; i < 600; i++) { const z = new R.Battaglia('guado', i); z.inizia(); const a = tocca(z, ['lapo', 'berto', 'ubaldo'][i % 3]), d = z.uomini[5 + (i % 5)]; a.cella = [6, 4]; d.cella = [7, 3]; const s = d.corpo + d.testa, p = z.probabilita(a, a.arma.abilita[0], d).p; z.usa(a, a.arma.abilita[0], d); ok(d.vita >= 0 && d.corpo >= 0 && d.testa >= 0 && d.corpo + d.testa <= s && p >= 5 && p <= 95, 'valori sensati'); }
{ // la percentuale mostrata e' quella vera
  let c = 0, t = 0, p = 0; for (let i = 0; i < 4000; i++) { const z = new R.Battaglia('guado', i * 7 + 1); z.inizia(); const a = tocca(z, 'lapo'), d = z.uomini[6]; a.cella = [6, 4]; d.cella = [7, 3]; p = z.probabilita(a, 'fendente', d).p; z.prendi(); z.usa(a, 'fendente', d); c += z.prendi().find((x) => x.t === 'colpo').preso; t++; } ok(Math.abs((100 * c) / t - p) < 2.5, `percentuale onesta: ${((100 * c) / t).toFixed(1)} contro ${p}`); }
{ const z = new R.Battaglia('guado', 2); z.inizia(); const l = tocca(z, 'lapo'), r = z.uomini[6]; r.cella = [6, 3]; l.cella = [5, 3]; z.prendi(); z.muovi(l, [[4, 4]].filter((c) => z.libera(c)).length ? [[4, 4]] : [R.vicini([5, 3]).find((c) => z.libera(c))]); ok(z.prendi().some((x) => x.t === 'colpo' && x.gratis), 'chi scappa rischia un colpo'); }
const w = new R.Battaglia('poggio', 3); w.inizia(); const pu = w.attivo; ok(w.attendi() && w.attivo !== pu && w.ordine.at(-1) === pu, 'attendere');
{ // morale
  const z = new R.Battaglia('guado', 5); z.inizia(); const l = tocca(z, 'lapo'), base = l.mischiaOra; l.morale = 1; ok(l.mischiaOra < base && l.difesaOra < l.difesa, 'chi e’ spezzato combatte peggio'); l.morale = 4; ok(l.mischiaOra > base, 'chi e’ fiducioso combatte meglio'); l.morale = 3;
  ok(z.fermezza(l) >= 5 && z.fermezza(l) <= 95, 'fermezza nei limiti'); const f0 = z.fermezza(l); z.uomini[5].cella = R.vicini(l.cella).find((c) => z.libera(c)); ok(z.fermezza(l) < f0, 'un nemico addosso toglie coraggio');
  z.uomini[5].morale = 0; ok(!z.minacce(l.cella, l).includes(z.uomini[5]), 'chi scappa non minaccia');
  let giu = 0, su = 0; for (let i = 0; i < 300; i++) { const y = new R.Battaglia('guado', i + 1); y.inizia(); y.uomini[3].vita = 0; y._muore(y.uomini[3], y.uomini[5]); giu += y.vivi(0).filter((u) => u.morale < 3).length; su += y.vivi(1).filter((u) => u.morale > 3).length; } ok(giu > 60 && su > 30, `una morte pesa sugli uni (${giu}) e rincuora gli altri (${su})`);
  const y = new R.Battaglia('guado', 3); y.inizia(); const v = tocca(y, 'vanni'); v.cella = [0, 4]; v.morale = 0; y._scappa(v); ok(v.fuori && v.vivo && !v.inCampo && !y.chi([0, 4]) && !y.ordine.includes(v), 'dal bordo si esce vivi');
  const k = new R.Battaglia('guado', 4); k.inizia(); const la = tocca(k, 'lapo'), du = k.uomini[1]; let ri = 0; for (let i = 0; i < 60; i++) { la.pa = 9; la.fatica = 0; du.morale = 0; k.usa(la, 'incita'); ri += du.morale > 0; } ok(ri > 25, 'incitare ferma chi scappa'); ok(!k.uomini[1].abilita().includes('incita'), 'solo i capi incitano');
}
// ---- la compagnia tra le battaglie
const gioca = (b) => { b.inizia(); let g = 0; while (b.vincitore < 0 && g++ < 5000) { if (!R.IA.agisci(b) && b.attivo.inCampo) b.fineTurno(); b.avanzaSeMorto(); b.prendi(); } return b; };
ok(DATI.compagnia.fondatori.every((id) => DATI.unita[id] || id === 'eroe') && DATI.compagnia.fondatori.filter((id) => id === 'eroe').length === 1, 'fondatori esistenti, e un posto per l’eroe');
{ const E = DATI.compagnia.eroe, P = DATI.protezioni; ok(E.volti.every((v) => Object.values(DATI.unita).some((u) => u.volto === v)) && E.nomi.length && Object.values(E.tipi).every((t) => t.nome && t.descr && DATI.armi[t.arma] && P.corpi[t.corpo] && (!t.elmo || P.elmi[t.elmo]) && (!t.scudo || (P.scudi[t.scudo] && !DATI.armi[t.arma].due_mani)) && ['vita', 'fatica', 'iniziativa', 'mischia', 'tiro', 'difesa', 'coraggio'].every((k) => Number.isFinite(t[k]))), 'tipi d’eroe: volti, pezzi e numeri esistono'); }
for (const d of Object.values(DATI.difficolta)) ok(d.caduti.morte + d.caduti.permanente <= 100, 'caduti: percentuali sensate in ' + d.nome);
for (const [k, f] of Object.entries(DATI.compagnia.ferite_permanenti)) ok(Object.keys(f.effetto).every((x) => ['vita', 'fatica', 'iniziativa', 'mischia', 'tiro', 'difesa', 'coraggio'].includes(x)), 'ferita ' + k);
{
  const s = C.nuova('normale', { tipo: 'balestriere', volto: 'orso', nome: '  Guido  da  Spello ' }, 11), e = C.eroe(s), T = DATI.compagnia.eroe.tipi.balestriere;
  ok(s.uomini.length === 5 && s.eroe === 'eroe' && s.giorno === 1 && C.pronti(s).length === 5 && !s.uomini.some((u) => u.id === 'ubaldo'), 'compagnia nuova: l’eroe creato al posto di Ubaldo');
  ok(e && s.uomini.indexOf(e) === DATI.compagnia.fondatori.indexOf('eroe') && e.nome === 'Guido da Spello' && e.volto === 'orso' && e.arma === T.arma && e.corpo === T.corpo && e.tiro === T.tiro && e.livello === DATI.compagnia.eroe.livello && C.mestiere(e) === T.nome && !('descr' in e), 'l’eroe ha nome, volto, mestiere e pezzi scelti');
  { const x = C.eroe(C.nuova('normale', { tipo: 'nessuno', volto: 'lapo', nome: '' }, 1)), E = DATI.compagnia.eroe; ok(x.nome === E.nomi[0] && x.volto === E.volti[0] && x.eroe_tipo === Object.keys(E.tipi)[0], 'eroe con scelte sbagliate: quelle di partenza'); }
  { const E = DATI.compagnia.eroe, x = C.eroe(C.nuova('normale', { volto: E.volti[1], capelli: 'rasato', carnagione: E.carnagioni.at(-1) }, 1)), y = C.eroe(C.nuova('normale', { volto: E.volti[1], capelli: 'berta', carnagione: 9 }, 1));
    ok(x.capelli === 'rasato' && x.carnagione === E.carnagioni.at(-1) && x.pelle === x.carnagione && !('capelli' in y) && !('carnagione' in y) && y.pelle === Object.values(DATI.unita).find((u) => u.volto === E.volti[1]).pelle && E.capelli.every((c) => c === 'rasato' || Object.values(DATI.unita).some((u) => u.volto === c)), 'eroe: capelli e carnagione scelti restano, quelli che non ci sono no'); }
  ok(JSON.stringify(C.carica(C.salva(s))) === JSON.stringify(s), 'l’eroe creato resta nel salvataggio');
  const du = s.uomini.find((u) => u.id === 'duccio'); du.ferite.push('occhio'); du.ferita = 20; const d = C.perBattaglia(du);
  ok(d.tiro === DATI.unita.duccio.tiro - 12 && d.ferita === 20 && du.tiro === DATI.unita.duccio.tiro, 'ferite permanenti in campo, scheda intatta');
  const b = new R.Battaglia('guado', 3, 'normale', C.schieramento(s, 'guado')), u = b.uomini.find((x) => x.id === 'duccio');
  ok(b.vivi(0).length === 5 && u.vita === u.vitaMax - 20 && u.tiro === d.tiro, 'in campo con la compagnia'); ok(R.uguali(b.uomini[0].cella, [DATI.mappe.guado.noi[0][1], DATI.mappe.guado.noi[0][2]]), 'nei posti della mappa');
  s.uomini[0].letto = 2; s.uomini[1].letto = 1; ok(new R.Battaglia('poggio', 1, 'normale', C.schieramento(s, 'poggio')).vivi(0).length === 3, 'chi e’ a letto non combatte');
  const g = C.passaGiorno(s); ok(s.giorno === 2 && s.uomini[0].letto === 1 && !s.uomini[1].letto && g.guariti.length === 1 && du.ferita === 20 - DATI.compagnia.vita_al_giorno, 'un giorno passa');
  C.passaGiorno(s, true); ok(!s.uomini[0].letto && du.ferita === 0, 'riposando si guarisce prima');
  ok(JSON.stringify(C.carica(C.salva(s))) === JSON.stringify(s), 'salvataggio salvato e riletto uguale');
  let rotto = 0; for (const t of ['', 'ciao', '{}', JSON.stringify({ ...s, versione: C.VERSIONE + 1 }), JSON.stringify({ ...s, uomini: [{ ...s.uomini[0], arma: 'bombarda' }] }), JSON.stringify({ ...s, uomini: [s.uomini[0], s.uomini[0]] })]) { try { C.carica(t); } catch { rotto++; } } ok(rotto === 6, 'salvataggi rovinati rifiutati');
  const c1 = C.carica(C.salva(s)), c2 = C.carica(C.salva(s)); ok(C.preparaBattaglia(c1, 'guado').seme === C.preparaBattaglia(c2, 'guado').seme && C.preparaBattaglia(c1, 'nessuna') === null, 'la battaglia preparata e’ sempre la stessa');
  for (let i = 0; i < 45; i++) { const z = new R.Battaglia('guado', i, 'normale', C.schieramento(s, 'guado')); z.vincitore = 0; C.dopoBattaglia(s, z); } ok(s.registro.length === DATI.compagnia.registro_max, 'registro limitato');
}
{ // chi cade, per difficolta'
  const prova = (df, seme) => { const s = C.nuova(df, 'lapo', seme), b = new R.Battaglia('guado', seme, df, C.schieramento(s, 'guado')), [a, z, w] = b.vivi(0); a.vita = 0; z.fuori = true; w.vita -= 10; b.vincitore = 0; return { s, r: C.dopoBattaglia(s, b), b }; };
  const conta = {}; for (const df of Object.keys(DATI.difficolta)) { conta[df] = { morto: 0, segnato: 0 }; for (let i = 1; i <= 200; i++) { const { r } = prova(df, i); conta[df][r.uomini[0].esito] = (conta[df][r.uomini[0].esito] || 0) + 1; } }
  ok(!conta.facile.morto && !conta.facile.segnato, 'a Facile chi cade resta solo ferito'); ok(!conta.normale.morto && conta.normale.segnato > 20, `a Normale si resta segnati (${conta.normale.segnato}) ma non si muore`); ok(conta.dura.morto > 30, `a Dura si muore (${conta.dura.morto})`);
  const { s, r } = prova('normale', 4), [a, z, w] = r.uomini;
  ok(z.esito === 'scappato' && w.esito === 'ferito' && a.letto > 0 && s.uomini[0].letto === a.letto && r.fiorini > 0 && s.fiorini === DATI.compagnia.fiorini_iniziali + r.fiorini && s.giorno === 1 && s.vinte === 1, 'resoconto della battaglia');
  { const s2 = C.nuova('normale', 'lapo', 9), b2 = new R.Battaglia('guado', 9, 'normale', C.schieramento(s2, 'guado')), [p, q] = b2.vivi(0); p.fuori = q.fuori = true; q.fatti.mancati = 1; b2.vincitore = 1; const r2 = C.dopoBattaglia(s2, b2);
    ok(r2.uomini[0].esperienza === 0 && r2.uomini[1].esperienza === Math.round(DATI.compagnia.esperienza.battaglia * DATI.compagnia.esperienza.scappato), 'chi scappa senza combattere non impara niente, chi ha combattuto metà'); }
  ok(C.esito(a) && C.esito(w).includes('/'), 'esiti in parole');
  DATI.difficolta.prova = { nome: 'Prova', nemici: 0, caduti: { morte: 100, permanente: 0 }, eroe_fine: true }; const t = C.nuova('prova', 'lapo', 1), b = new R.Battaglia('guado', 1, 'prova', C.schieramento(t, 'guado')); b.uomini.find((u) => u.id === 'eroe').vita = 0; b.vincitore = 1; const f0 = t.fiorini, q = C.dopoBattaglia(t, b);
  ok(q.uomini.find((u) => u.id === 'eroe').esito === 'morto' && t.uomini.length === 4 && t.caduti.length === 1 && t.finita && q.fine && t.fiorini < f0 && t.giorno === 1, 'a Dura, morto l’eroe, la compagnia si scioglie'); ok(C.preparaBattaglia(t, 'guado') === null, 'compagnia sciolta: niente battaglie'); delete DATI.difficolta.prova;
}
{ // esperienza, arti e talenti
  const FATTI = Object.keys(new R.Uomo('lapo', 0, [0, 0]).fatti), ids = new Set();
  for (const [k, a] of Object.entries(DATI.arti)) {
    ok(a.nome && a.ogni > 0 && Object.keys(a.pratica).every((x) => FATTI.includes(x)) && Object.keys(a.effetto).every((x) => C.NOMI[x]) && (a.armi || []).every((x) => Object.keys(DATI.armi).some((w) => R.figura('arma', w) === x)), 'arte ' + k);
    for (const [so, v] of Object.entries(a.talenti)) { ok(+so > 0 && v.length === 2 && v.every((t) => t.id && t.nome && Object.keys(t.effetto).every((x) => C.NOMI[x])), `talenti ${k} ${so}`); v.forEach((t) => { ok(!ids.has(t.id), 'talento unico ' + t.id); ids.add(t.id); }); }
  }
  ok(Object.keys(DATI.armi).every((w) => Object.values(DATI.arti).some((a) => a.armi?.includes(R.figura('arma', w)))), 'ogni arma ha la sua arte');
  // le regole contano i fatti: i colpi a segno sono quelli raccontati
  let pari = true; for (let i = 1; i <= 20; i++) { const b = new R.Battaglia('guado', i); b.inizia(); const presi = {}; let g = 0; while (b.vincitore < 0 && g++ < 5000) { if (!R.IA.agisci(b) && b.attivo.inCampo) b.fineTurno(); b.avanzaSeMorto(); for (const x of b.prendi()) { if (x.t === 'colpo' && x.preso) presi[x.u.id] = (presi[x.u.id] || 0) + 1; if (x.t === 'scudo') presi[x.u.id] = (presi[x.u.id] || 0) + 1; } } for (const u of b.uomini) if (u.fatti.colpi !== (presi[u.id] || 0)) pari = false; if (!b.uomini.some((u) => u.fatti.passi > 0)) pari = false; }
  ok(pari, 'i fatti contati sono quelli successi');
  const forte = new R.Uomo('lapo', 0, [0, 0], { ...DATI.unita.lapo, danno: 50, difesaScudo: 4, tenutaScudo: 10 }), z = new R.Battaglia('guado', 1), base = z.danno(new R.Uomo('lapo', 0, [0, 0]), 'fendente');
  ok(z.danno(forte, 'fendente')[1] === Math.round(base[1] * 1.5) && forte.difesaScudo === DATI.protezioni.scudi.scudo_torre.difesa + 4 && forte.scudoMax === DATI.protezioni.scudi.scudo_torre.tenuta + 10, 'talenti di danno e di scudo in campo');
  const s = C.nuova('normale', 'lapo', 3), b = new R.Battaglia('guado', 3, 'normale', C.schieramento(s, 'guado')), [la, du] = b.uomini; Object.assign(la.fatti, { colpi: 8, mancati: 2, uccisi: 1 }); Object.assign(du.fatti, { colpi: 40, uccisi: 5, muri: 1 }); b.vincitore = 0;
  const r = C.dopoBattaglia(s, b), L = s.uomini[0], Du = s.uomini[1], E = DATI.compagnia.esperienza;
  ok(L.arti.spada === 8 * 3 + 2 + 4 && L.arti.comando === 1 && !L.arti.aste && r.uomini[0].esperienza === E.battaglia + E.vittoria + 8 * E.colpo + E.uccisione, 'esperienza e arti dai fatti');
  ok(L.scelte.length === 1 && L.scelte[0].tipo === 'talento' && C.proposta(L).voci.length === 2, 'soglia passata: un talento da scegliere');
  ok(Du.livello > DATI.unita.duccio.livello && Du.scelte.some((c) => c.tipo === 'livello') && r.uomini[1].livelli === Du.livello - DATI.unita.duccio.livello && Du.esperienza < C.serve(Du), 'si sale di livello');
  const m0 = C.perBattaglia(L).mischia; ok(C.scegliProposta(s, 'lapo', 1) && L.talenti[0] === 'fendente_rapido' && C.perBattaglia(L).mischia === m0 + 4 && !L.scelte.length, 'il talento scelto vale in campo');
  L.arma = 'mazza'; ok(C.perBattaglia(L).mischia === DATI.unita.lapo.mischia, 'con un’altra arma arte e talenti non valgono'); L.arma = 'spada';
  const lv = Du.scelte.find((c) => c.tipo === 'livello'); while (Du.scelte[0] !== lv) C.scegliProposta(s, 'duccio', 0); const [[st, val]] = Object.entries(lv.opzioni[0]), prima = Du[st]; ok(C.scegliProposta(s, 'duccio', 0) && Du[st] === prima + val, 'aumento di livello per sempre');
  ok(!C.scegliProposta(s, 'lapo', 0) && !C.scegliProposta(s, 'nessuno', 0), 'senza scelte non si sceglie');
  const vecchio = JSON.parse(C.salva(s)); vecchio.versione = 1; for (const u of vecchio.uomini) { delete u.esperienza; delete u.arti; delete u.talenti; delete u.scelte; }
  const nuovo = C.carica(JSON.stringify(vecchio)); ok(nuovo.versione === C.VERSIONE && nuovo.uomini.every((u) => u.esperienza === 0 && !u.talenti.length && !u.scelte.length), 'salvataggio della versione 1 portato alla 2');
  const strano = JSON.parse(C.salva(s)); strano.uomini[0].talenti.push('sparito'); strano.uomini[0].arti.magia = 5; const q = C.carica(JSON.stringify(strano)); ok(!q.uomini[0].talenti.includes('sparito') && !q.uomini[0].arti.magia, 'talenti e arti spariti dai dati si lasciano cadere');
}
console.log(`${n} controlli, ${no} falliti`);
{ // il mondo: citta', bande, eventi, viaggi, viveri, paga, contratti
  const W = DATI.mondo, EFF = ['testo', 'peso', 'evento', 'recluta', 'fiorini', 'viveri', 'ferita', 'ferita_tutti', 'esperienza', 'battaglia', 'premio', 'fama', 'esperienza_uomo', 'pezzo', 'poi', 'guerra', 'campo'];
  const seguito = (k) => Object.values(DATI.eventi).some((y) => y.scelte.some((c) => c.esiti.some((x) => x.evento === k || x.poi?.[0] === k)));
  ok(W.citta[W.partenza] && Object.values(W.citta).every((c) => c.nome && Number.isFinite(c.x) && Number.isFinite(c.y)), 'citta’');
  for (const [k, b] of Object.entries(DATI.bande)) ok(b.nome && b.pericolo && b.uomini.length >= 1 && b.uomini.length <= 9 && b.uomini.every((u) => DATI.unita[u]), 'banda ' + k);
  for (const [k, t] of Object.entries(W.contratti)) ok(t.titolo && t.descr && t.bande.every((b) => DATI.bande[b]) && t.premio[0] <= t.premio[1] && (!t.sul_posto || ['covo', 'vaga', 'campo'].includes(t.sul_posto)) && (!t.titolo.includes('{capo}') || t.capi?.length) && (t.in_citta ? t.lavori?.length && t.lavori.every((l) => l.nome && l.descr) && !t.bande.length : t.bande.length), 'contratto ' + k);
  for (const [k, e] of Object.entries(DATI.eventi)) ok(e.testo && (e.peso > 0 ? e.dove.length : e.peso === 0 && !e.dove.length && (e.vicino ? DATI.mondo.citta[e.vicino.citta] && e.vicino.celle > 0 : seguito(k) || k === 'guerra')) && e.dove.every((d) => ['cammino', 'caccia', 'riposo', 'locanda'].includes(d)) && (!e.figura || ['losco', 'phil'].includes(e.figura)) && e.scelte.length >= 2 && e.scelte.every((c) => c.testo && Object.keys(c.serve || {}).every((x) => ['fiorini', 'viveri'].includes(x)) && c.esiti.length && c.esiti.every((x) => x.testo && x.peso > 0 && Object.keys(x).every((y) => EFF.includes(y)) && (!x.battaglia || DATI.bande[x.battaglia]) && (!x.campo || (x.battaglia && DATI.campi.tipi[x.campo])) && (!x.evento || DATI.eventi[x.evento]) && (!x.recluta || DATI.unita[x.recluta]) && (!x.pezzo || C.pezzo(x.pezzo.tipo, x.pezzo.id)) && (!x.poi || (DATI.eventi[x.poi[0]] && x.poi[1] >= 1)) && (!x.guerra || DATI.mondo.fazioni[x.guerra]))), 'evento ' + k);
  { const z = new R.Battaglia('guado', 1, 'normale', null, ['razziatore', 'balestriere', 'masnadiero'].map((id, i) => ({ ...DATI.unita[id], id: id + i }))), L = DATI.mappe.guado.loro, bal = z.uomini.find((u) => u.id === 'balestriere1');
    ok(z.vivi(1).length === 3 && R.uguali(bal.cella, [L.at(-1)[1], L.at(-1)[2]]) && R.uguali(z.vivi(1)[0].cella, [L[0][1], L[0][2]]), 'bande diverse, il tiratore dietro'); }
  const s = C.nuova('normale', 'lapo', 21), calma = (x) => { x.evento = null; x.inBattaglia = null; };
  ok(s.citta === W.partenza && s.viveri === W.viveri_iniziali && C.offerte(s).length >= 2 && C.offerte(s).every((o) => o.meta !== s.citta && o.premio >= 40 && o.scadenza > s.giorno), 'si parte in citta’, con offerte di lavoro');
  ok(C.azioni(s).some((a) => a.id === 'locanda') && C.azioni(s).some((a) => a.id === 'esci') && !C.azioni(s).some((a) => a.id === 'caccia') && !C.giornata(s, 'caccia') && !C.giornata(s, 'volare') && !C.muovi(s, M.regione().dove.perugia), 'in citta’ si fa quel che si fa in citta’, e per muoversi si esce');
  const v0 = s.viveri, f0 = s.fiorini, p0 = C.pagaTotale(s); C.giornata(s, 'riposa'); calma(s); ok(s.viveri === v0 - 5 && s.fiorini === f0 - p0 && s.giorno === 2, 'ogni giorno si mangia e si paga');
  ok(C.compra(s, 10) && s.viveri === v0 - 5 + 10 && !C.compra(s, 100000), 'al mercato');
  const gg = C.giorniPer(s, 'perugia'), g0 = s.giorno; C.esci(s); s.gruppi = []; const an = C.strada(s, M.regione().dove.perugia), tt = viaggia(s, 'perugia');
  ok(an && an.entra === 'perugia' && an.turni.every((x, i) => !i || x >= an.turni[i - 1]), 'l’anteprima del cammino, turno per turno');
  ok(s.citta === 'perugia' && tt === an.turni.at(-1) && s.giorno - g0 <= gg && C.offerte(s).every((o) => o.da === 'perugia'), `il viaggio dura i turni dell’anteprima (${tt}), entro i giorni detti (${gg})`);
  { // le offerte si rinnovano anche restando fermi, e ricaricare la pagina non cambia la partita
    const z = C.nuova('normale', 'lapo', 41), o0 = JSON.stringify(C.offerte(z)), g0 = z.offerte.giorno; let k = 0;
    while (z.giorno - g0 < W.offerte_ogni - 1 && k++ < 20) { C.giornata(z, 'riposa'); z.evento = null; z.inBattaglia = null; } ok(JSON.stringify(C.offerte(z)) === o0, 'le offerte restano qualche giorno');
    C.giornata(z, 'riposa'); ok(z.offerte.giorno === z.giorno && JSON.stringify(C.offerte(z)) !== o0, 'poi cambiano, anche senza muoversi');
    const gioca1 = (ricarica) => { let x = C.nuova('dura', 'lapo', 77); for (let i = 0; i < 400 && !x.finita; i++) {
      if (ricarica) x = C.carica(C.salva(x)); if (x.evento) { C.scegliEvento(x, C.eventoOra(x).scelte.findIndex((c) => !c.no)); continue; }
      if (x.inBattaglia) { const b = new R.Battaglia(x.inBattaglia.mappa, x.inBattaglia.seme, 'dura', C.schieramento(x, x.inBattaglia.mappa), C.nemici(x)); b.vincitore = i % 2; C.dopoBattaglia(x, b); continue; }
      if (x.citta && !x.contratto && C.offerte(x).length) C.accetta(x, 0); pilota(x); }
      return C.salva(x); };
    ok(gioca1(true) === gioca1(false), 'ricaricare la pagina ogni giorno non cambia la partita');
  }
  s.evento = { id: 'pedaggio' }; ok(C.giornata(s, 'riposa') === null, 'con un evento in sospeso non si va avanti');
  s.fiorini = 100; const fv = s.fiorini; ok(C.eventoOra(s).scelte[0].no === '' && C.scegliEvento(s, 0) && s.fiorini === fv - 30 && !s.evento, 'evento: pagare il pedaggio');
  s.fiorini = 0; s.evento = { id: 'pedaggio' }; ok(C.eventoOra(s).scelte[0].no && C.scegliEvento(s, 0) === null && s.evento, 'senza fiorini il pedaggio non si paga');
  ok(C.scegliEvento(s, 1).battaglia && s.inBattaglia.banda === 'predoni' && C.nemici(s).length === s.inBattaglia.quanti && s.inBattaglia.quanti >= DATI.bande.predoni.uomini.length && C.nemici(s)[0].mischia === DATI.unita[DATI.bande.predoni.uomini[0]].mischia + s.inBattaglia.forza * W.punti_forza, 'evento: si passa con le armi');
  s.inBattaglia = null; s.evento = { id: 'villaggio' }; C.scegliEvento(s, 0); const fb = s.fiorini, bb = new R.Battaglia(s.inBattaglia.mappa, 1, 'normale', C.schieramento(s, s.inBattaglia.mappa), C.nemici(s)); bb.vincitore = 0; const rb = C.dopoBattaglia(s, bb);
  ok(rb.premio === 70 && s.fiorini === fb + rb.fiorini + 70 && rb.uomini[0].esperienza >= 10, 'evento vinto: premio ed esperienza');
  // contratti
  s.fiorini = 500; const o = C.offerte(s)[0]; ok(C.accetta(s, 0) && s.contratto === o && !C.accetta(s, 0), 'un contratto alla volta');
  s.contratto = { ...o, tipo: 'briganti', meta: 'perugia', banda: 'disertori', forza: 3, premio: 200, scadenza: s.giorno + 5 };
  const kg = { ...s.contratto }; s.contratto = null; s.offerte.lista.unshift(kg); C.accetta(s, 0); const bg = C.gruppo(s, s.contratto.gruppo), Mr = M.regione();
  ok(bg && bg.contratto && bg.banda === 'disertori' && bg.forza === 3 && C.visibili(s).includes(bg) && M.distanza(Mr, bg.cella, Mr.dove.perugia) <= 10, 'contratto: la banda si accampa nei dintorni, e si vede sulla mappa');
  C.esci(s); s.cella = M.vicini(Mr, bg.cella).find((c) => Mr.passo[c] < Infinity && !C.gruppo(s, c)); C.muovi(s, bg.cella); const ib = C.incontroOra(s);
  ok(ib && !ib.loro && ib.gruppo === bg && !ib.scelte.some((x) => x.id === 'paga') && C.rispondi(s, 'combatti').battaglia && s.inBattaglia.motivo.tipo === 'contratto' && s.inBattaglia.banda === 'disertori' && s.inBattaglia.forza === 3, 'contratto: si raggiunge la banda e la si attacca');
  const fc = s.fiorini, bc = new R.Battaglia('guado', 1, 'normale', C.schieramento(s, 'guado'), C.nemici(s)); bc.vincitore = 0; const rc = C.dopoBattaglia(s, bc); ok(rc.premio === 200 && s.fiorini === fc + rc.fiorini + 200 && !s.contratto && !C.gruppo(s, bg.id), 'contratto compiuto e pagato, la banda non c’è più');
  s.contratto = { ...o, tipo: 'scorta', meta: 'assisi', scadenza: s.giorno + 10, premio: 150 }; const ag = W.probabilita.agguato_scorta, cm = W.probabilita.cammino; W.probabilita.agguato_scorta = 0; W.probabilita.cammino = 0; const fs_ = s.fiorini;
  viaggia(s, 'assisi'); ok(s.citta === 'assisi' && !s.contratto && s.fiorini > fs_ + 150 - 10 * C.pagaTotale(s), 'scorta arrivata e pagata');
  W.probabilita.agguato_scorta = 100; s.contratto = { ...o, tipo: 'scorta', meta: 'foligno', scadenza: s.giorno + 10, premio: 150 }; s.gruppi = []; C.esci(s); let ra = C.muovi(s, M.regione().dove.foligno); for (let i = 0; i < 3 && !s.inBattaglia; i++) ra = C.passaTurno(s);
  ok(ra.battaglia && s.inBattaglia.motivo.tipo === 'scorta' && C.movimento(s) === W.movimento - W.scorta_lenta, 'agguato alla scorta, che va piu’ piano');
  { const y = JSON.parse(C.salva(s)); C.carica(y); const bv = new R.Battaglia('guado', 1, 'normale', C.schieramento(y, 'guado'), C.nemici(y)); bv.vincitore = 0; const c0 = y.cella; C.dopoBattaglia(y, bv); W.probabilita.agguato_scorta = 0; y.gruppi = []; for (let i = 0; i < 3 && y.cella === c0; i++) C.passaTurno(y); W.probabilita.agguato_scorta = 100;
    ok(y.contratto && y.via === M.regione().dove.foligno && y.cella !== c0, 'vinto l’agguato, la scorta riprende la strada da sola'); }
  const bs = new R.Battaglia('guado', 1, 'normale', C.schieramento(s, 'guado'), C.nemici(s)); bs.vincitore = 1; C.dopoBattaglia(s, bs); ok(!s.contratto && s.via == null, 'scorta perduta, e la meta con lei'); W.probabilita.agguato_scorta = ag; W.probabilita.cammino = cm;
  s.contratto = { ...o, scadenza: s.giorno }; calma(s); C.giornata(s, 'riposa'); calma(s); ok(!s.contratto, 'il contratto scade');
  { // i campi procedurali: sempre uguali dallo stesso seme, giocabili, coi posti liberi e nessuna casella chiusa dai massi
    const F = DATI.campi, W = F.larghezza, H = F.altezza, S = F.schieramento, leciti = new Set(Object.keys(DATI.mappe.leggenda).filter((k) => k !== 'spazio'));
    ok(JSON.stringify(R.generaCampo(7, 'selva')) === JSON.stringify(R.generaCampo(7, 'selva')), 'campo: stesso seme, stesso campo');
    ok(R.generaCampo(7, 'boh').tipo === 'aperto', 'campo: un tipo che non c’è diventa aperto');
    const conta = {}, visti = new Set(); let cattivi = 0, chiusi = 0, posti = 0, troppi = 0;
    for (const tipo of Object.keys(F.tipi)) { conta[tipo] = { b: 0, f: 0, '^': 0 };
      for (let i = 1; i <= 150; i++) {
        const c = R.generaCampo(i, tipo), g = c.righe, at = ([x, y]) => g[y][x]; visti.add(tipo + g.join(''));
        if (g.length !== H || g.some((r) => r.length !== W || [...r].some((t) => !leciti.has(t)))) cattivi++;
        for (const r of g) for (const t of r) if (t in conta[tipo]) conta[tipo][t]++; else if (t === 'B') { conta[tipo].b++; conta[tipo]['^']++; }
        const tutti = [...c.noi, ...c.loro], k = new Set(tutti.map((u) => u[1] + ',' + u[2]));
        if (c.noi.length !== S.posti || c.loro.length !== S.posti || k.size !== 2 * S.posti || c.noi.some((u) => u[1] < S.noi[0] || u[1] > S.noi[1]) || c.loro.some((u) => u[1] < S.loro[0] || u[1] > S.loro[1]) || tutti.some((u) => !'.^s'.includes(at([u[1], u[2]])))) posti++;
        if (c.noi[0][1] < c.noi[S.posti - 1][1] || c.loro[0][1] > c.loro[S.posti - 1][1]) posti++; // i primi posti sono quelli davanti
        const aperte = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!'ra'.includes(at([x, y]))) aperte.push(x + ',' + y);
        const vis = new Set([aperte[0]]), coda = [aperte[0].split(',').map(Number)];
        while (coda.length) for (const q of R.vicini(coda.pop())) { const kk = q[0] + ',' + q[1]; if (q[0] >= 0 && q[1] >= 0 && q[0] < W && q[1] < H && !'ra'.includes(at(q)) && !vis.has(kk)) { vis.add(kk); coda.push(q); } }
        if (vis.size !== aperte.length) chiusi++;
        if (g.join('').replace(/[.^]/g, '').length > (W * H * F.difficile_max) / 100 + F.macchia[1]) troppi++;
      } }
    ok(!cattivi, 'campo: righe giuste, solo terreni della leggenda'); ok(!posti, 'campo: posti liberi, nelle loro fasce, i primi davanti'); ok(!chiusi, 'campo: massi e acqua non chiudono nessuna casella');
    // il fiume: da cima a fondo, senza buchi (dall'una all'altra riva si passa solo ai guadi), con uno o due guadi larghi qualche riga
    let rotti = 0, stretti = 0; for (let i = 1; i <= 150; i++) { const c = R.generaCampo(i, 'fiume'), g = c.righe, at = ([x, y]) => g[y][x];
      const gg = new Set(); g.forEach((r, y) => [...r].forEach((t, x) => t === 'g' && gg.add(x + ',' + y))); let nG = 0;
      while (gg.size) { nG++; const k0 = gg.values().next().value, cc = [k0.split(',').map(Number)], righe = new Set(); gg.delete(k0);
        while (cc.length) { const p = cc.pop(); righe.add(p[1]); for (const q of R.vicini(p)) if (gg.delete(q.join())) cc.push(q); }
        if (righe.size < F.fiume.righe_per_guado[0] && !(righe.size === 1 && righe.has(H >> 1))) stretti++; } // una riga sola: il fiume largo dappertutto, si guada tutta la riga di mezzo
      const vis = new Set(), coda = [[c.noi[0][1], c.noi[0][2]]]; vis.add(coda[0].join());
      while (coda.length) for (const q of R.vicini(coda.pop())) { const kk = q.join(); if (q[0] >= 0 && q[1] >= 0 && q[0] < W && q[1] < H && !'rag'.includes(at(q)) && !vis.has(kk)) { vis.add(kk); coda.push(q); } }
      if (g.some((r) => !/[ag]/.test(r)) || nG < F.fiume.guadi[0] || nG > F.fiume.guadi[1] || c.loro.some((u) => vis.has(u[1] + ',' + u[2]))) rotti++; }
    ok(!rotti, 'campo: il fiume taglia il campo da cima a fondo, si passa solo ai guadi'); ok(!stretti, 'campo: ogni guado prende qualche riga di fiume');
    const bf = new R.Battaglia(R.generaCampo(5, 'fiume'), 5), ca = [...bf.caselle].find(([, q]) => q.tipo === 'acqua'), cg = [...bf.caselle].find(([, q]) => q.tipo === 'guado');
    const [gx, gy] = cg[0].split(',').map(Number), da = R.vicini([gx, gy]).find((v) => bf.cas(v) && R.passabile(bf.cas(v)) && bf.cas(v).alt === 0);
    ok(!bf.libera(ca[0].split(',').map(Number)) && !R.passabile(ca[1]) && bf.libera([gx, gy]) && (!da || bf.costo(da, [gx, gy]) === 4), 'campo: nell’acqua non si entra, il guado costa 4');
    ok(!troppi, 'campo: il terreno difficile ha un tetto'); ok(visti.size > 150 * Object.keys(F.tipi).length - 10, 'campo: semi diversi, campi diversi');
    ok(conta.selva.b > 2 * conta.aperto.b && conta.palude.f > 2 * conta.aperto.f && conta.colli['^'] > 2 * conta.aperto['^'], 'campo: selva più boscosa, palude più fangosa, colli più alti');
    let ferme = 0; for (let i = 1; i <= 6; i++) { const b = gioca(new R.Battaglia(R.generaCampo(i, Object.keys(F.tipi)[i % 4]), i)); if (b.vincitore < 0) ferme++; }
    const b = new R.Battaglia(R.generaCampo(3, 'colli'), 3, 'normale', C.schieramento(C.nuova('normale', 'lapo', 3), 'guado'));
    ok(!ferme && b.mappa === 'campo' && b.uomini.length === 10 && b.uomini.every((u) => b.cas(u.cella)), 'campo: ci si combatte fino in fondo, con la compagnia');
    // gli schieramenti: nell'agguato due nemici sul fianco, sulla prima o l'ultima fila; nella marcia loro in colonna su una fila e noi da un bordo
    const dist = (a, b) => R.distanza([a[1], a[2]], [b[1], b[2]]); let storti = 0, fianco = 0, colonna = 0;
    for (const tipo of ['aperto', 'selva', 'colli', 'palude']) for (let i = 1; i <= 80; i++) for (const come of ['agguato', 'marcia']) {
      const c = R.generaCampo(i, tipo, come), g = c.righe, tutti = [...c.noi, ...c.loro], k = new Set(tutti.map((u) => u[1] + ',' + u[2]));
      if (c.come !== come || c.noi.length !== 5 || c.loro.length !== 5 || k.size !== 10 || tutti.some((u) => !'.^'.includes(g[u[2]][u[1]])) || Math.min(...c.noi.flatMap((n) => c.loro.map((l) => dist(n, l)))) < 2) storti++;
      if (come === 'agguato' && c.loro.filter((u) => u[2] <= 1 || u[2] >= H - 2).length < 2) fianco++;
      if (come === 'marcia' && (new Set(c.loro.map((u) => u[2])).size !== 1 || c.noi.some((u) => u[2] > 1 && u[2] < H - 2))) colonna++;
    }
    ok(!storti, 'schieramenti: cinque per parte, su erba o altura, nessuno attaccato al nemico'); ok(!fianco, 'agguato: due nemici dal fianco'); ok(R.generaCampo(2, 'selva', 'marcia').nome === 'Assalto nella selva' && R.generaCampo(2, 'aperto', 'agguato').nome === 'Agguato in campo aperto' && R.generaCampo(2, 'colli').nome === 'Scontro sui colli', 'schieramenti: il nome del campo dice la situazione'); ok(!colonna, 'marcia: loro in colonna, noi da un bordo');
    ok(R.generaCampo(4, 'fiume', 'agguato').come === 'fronte' && R.generaCampo(4, 'selva', 'boh').come === 'fronte', 'schieramenti: col fiume e se sconosciuto, di fronte');
    // battaglie piu' grandi: fino a 8 dei nostri contro 9, in ogni campo e schieramento
    let grandi = 0, fermeG = 0; for (const tipo of Object.keys(F.tipi)) for (const come of Object.keys(F.schieramenti)) for (let i = 1; i <= 25; i++) {
      const nq = 3 + (i % 6), lq = 4 + (i % 6), c = R.generaCampo(i, tipo, come, [nq, lq]), g = c.righe, tutti = [...c.noi, ...c.loro], k = new Set(tutti.map((u) => u[1] + ',' + u[2]));
      if (c.noi.length !== nq || c.loro.length !== lq || k.size !== nq + lq || tutti.some((u) => !'.^s'.includes(g[u[2]][u[1]])) || Math.min(...c.noi.flatMap((n) => c.loro.map((l) => dist(n, l)))) < 2) grandi++; }
    for (let i = 1; i <= 6; i++) { const nq = 8, lq = 9, p = { seme: i }, sc = (n, s) => Array.from({ length: n }, (_, j) => ({ ...DATI.unita[s ? DATI.campi.uomini.loro[j % 5] : DATI.campi.uomini.noi[j % 5]], id: (s ? 'n' : 'u') + j }));
      if (gioca(new R.Battaglia(R.generaCampo(i, Object.keys(F.tipi)[i % 6], ['fronte', 'agguato', 'marcia'][i % 3], [nq, lq]), i, 'normale', sc(nq, 0), sc(lq, 1))).vincitore < 0) fermeG++; }
    ok(!grandi, 'battaglie grandi: un posto per ognuno, su erba, altura o strada, nessuno attaccato al nemico'); ok(!fermeG, 'battaglie grandi: 8 contro 9 si combattono fino in fondo');
    // la strada va da un bordo all'altro senza buchi; assaltando sulla strada, loro sono in colonna sulla strada
    let rotta = 0, fuoriStrada = 0;
    for (let i = 1; i <= 120; i++) { const c = R.generaCampo(i, 'strada'), g = c.righe, at = ([x, y]) => g[y]?.[x];
      const vis = new Set(), coda = []; for (let y = 0; y < H; y++) if (at([0, y]) === 's') { vis.add('0,' + y); coda.push([0, y]); }
      while (coda.length) for (const q of R.vicini(coda.pop())) if (at(q) === 's' && !vis.has(q.join())) { vis.add(q.join()); coda.push(q); }
      if (![...vis].some((k) => k.startsWith(W - 1 + ','))) rotta++;
      const mc = R.generaCampo(i, 'strada', 'marcia'); if (mc.loro.some((u) => mc.righe[u[2]][u[1]] !== 's')) fuoriStrada++; }
    ok(!rotta, 'strada: da un bordo all’altro, senza buchi'); ok(!fuoriStrada, 'strada: assaltando, loro sono in colonna sulla strada');
    { const bv = new R.Battaglia(R.generaCampo(3, 'strada'), 3), [a, s] = [[2, 0], [2, 1]]; bv.cas(a).tipo = 'erba'; bv.cas(s).tipo = 'strada'; bv.cas(a).alt = bv.cas(s).alt = 0;
      ok(bv.stanca(a, s) < bv.stanca(s, a) && bv.costo(a, s) === bv.costo(s, a), 'strada: costa come l’erba, ma stanca meno'); }
    { const zz = C.nuova('normale', 'lapo', 91); C.preparaBattaglia(zz, 'aperto', 'predoni'); const j = JSON.parse(C.salva(zz)); Object.assign(j.inBattaglia, { mappa: 'villaggio', come: 'difesa' });
      const l = C.carica(JSON.stringify(j)); ok(l.inBattaglia?.mappa === 'aperto' && !('come' in l.inBattaglia), 'salvataggio: una battaglia al borgo (tolto) si combatte in campo aperto'); }
    // nella compagnia: il campo viene dal posto della regione, nel salvataggio va solo il suo tipo (col seme della battaglia)
    const z = C.nuova('normale', 'lapo', 87), [c0, ci0] = [z.cella, z.citta], m = M.regione(), vicinoFiume = (i) => [i, ...M.vicini(m, i)].some((j) => m.fiume[j]), campi = {}, vicinoCitta = (i) => [i, ...M.vicini(m, i)].some((j) => m.citta.has(j));
    for (const t of ['prato', 'colle', 'bosco']) { const i = m.terreno.findIndex((x, j) => M.TERRENI[x] === t && !vicinoFiume(j) && !m.strada[j] && !vicinoCitta(j)); z.cella = i; z.citta = null; campi[t] = new Set(); for (let n = 0; n < 60; n++) campi[t].add(C.campoPer(z)); }
    const fi = m.terreno.findIndex((x, j) => vicinoFiume(j) && M.TERRENI[x] !== 'lago' && !vicinoCitta(j)); z.cella = fi; campi.fiume = new Set(); for (let n = 0; n < 60; n++) campi.fiume.add(C.campoPer(z));
    const su = (f) => { const i = m.terreno.findIndex((x, j) => M.TERRENI[x] !== 'lago' && f(j)); z.cella = i; return C.campoPer(z); };
    ok(su((j) => m.strada[j] && !m.citta.has(j) && !vicinoFiume(j)) === 'strada', 'campo: sulla strada si combatte sulla strada');
    z.cella = c0; z.citta = ci0;
    ok([...campi.prato].join() === 'aperto' && [...campi.bosco].join() === 'selva' && [...campi.colle].join() === 'colli' && [...campi.fiume].join() === 'fiume', 'campo: dal posto della regione');
    const p = C.preparaBattaglia(z, 'selva', 'predoni'), b1 = new R.Battaglia(p.mappa, p.seme, 'normale', C.schieramento(z, p.mappa), C.nemici(z)), b2 = new R.Battaglia(p.mappa, p.seme, 'normale', C.schieramento(z, p.mappa), C.nemici(z));
    ok(b1.righe.join() === b2.righe.join() && b1.nome === DATI.campi.tipi.selva.nome && b1.uomini.filter((u) => !u.squadra).length === 5, 'campo: la battaglia preparata si rifà uguale');
    ok(C.carica(C.salva(z)).inBattaglia?.mappa === 'selva' && !C.carica({ ...JSON.parse(C.salva(z)), inBattaglia: { ...p, mappa: 'boh' } }).inBattaglia, 'campo: il tipo resta nel salvataggio, uno sconosciuto si scarta');
    z.inBattaglia = null; ok(Object.keys(DATI.campi.tipi).includes(C.preparaBattaglia(z, null, 'predoni').mappa), 'campo: senza posto, un tipo a caso');
    const come = (motivo) => { z.inBattaglia = null; return C.preparaBattaglia(z, 'aperto', 'predoni', motivo).come || 'fronte'; };
    ok(come({ tipo: 'scorta' }) === 'agguato' && come({ tipo: 'gruppo', sorpresi: true }) === 'agguato' && come({ tipo: 'assalto' }) === 'marcia' && come({ tipo: 'contratto' }) === 'fronte', 'schieramento dal perché si combatte');
    z.inBattaglia = null; const pa = C.preparaBattaglia(z, 'colli', 'predoni', { tipo: 'scorta' }), cpa = C.campoDi(pa), ba = new R.Battaglia(cpa, pa.seme, 'normale', C.schieramento(z, pa.mappa), C.nemici(z));
    ok(cpa.come === 'agguato' && JSON.stringify(C.campoDi(C.carica(C.salva(z)).inBattaglia)) === JSON.stringify(cpa) && ba.uomini.every((u) => ba.cas(u.cella)) && C.campoDi({ mappa: 'guado', seme: 1 }) === 'guado', 'agguato: il campo si rifà uguale dal salvataggio');
    ok(!('come' in C.carica({ ...JSON.parse(C.salva(z)), inBattaglia: { ...pa, come: 'boh' } }).inBattaglia), 'schieramento sconosciuto scartato');
    let fermi = 0; for (let i = 1; i <= 4; i++) for (const cm of ['agguato', 'marcia']) if (gioca(new R.Battaglia(R.generaCampo(i, 'aperto', cm), i)).vincitore < 0) fermi++; ok(!fermi, 'agguato e marcia: si combatte fino in fondo');
  }
  { // l'IA avanza insieme: chi e' molto piu' avanti dei compagni li aspetta, chi e' indietro si fa sotto; fermandosi preferisce l'altura
    const piano = () => { const b = new R.Battaglia(R.generaCampo(9, 'aperto'), 9); for (const q of b.caselle.values()) { q.tipo = 'erba'; q.alt = 0; } b.inizia(); return b; };
    const metti = (b, celle) => { const noi = b.uomini.filter((u) => !u.squadra).sort((x, y) => x.daTiro - y.daTiro); noi.forEach((u, i) => { u.cella = celle[i]; u.pa = R.PA_MAX; }); b.uomini.filter((u) => u.squadra).forEach((u, i) => { u.cella = [13, 2 + i]; }); return noi; };
    let b = piano(); let [capo, ...altri] = metti(b, [[8, 4], [1, 2], [1, 4], [1, 6], [0, 4]]);
    const d0 = R.IA.strada(b, b.vivi(1)), passi = (u, m) => (m ? d0.get(R.K(m.passi[m.passi.length - 1])) : d0.get(R.K(u.cella)));
    const mc = R.IA.avanza(b, capo, b.raggiungibili(capo), b.vivi(1)), ma = R.IA.avanza(b, altri[0], b.raggiungibili(altri[0]), b.vivi(1));
    ok(passi(capo, mc) >= passi(capo, null) - 1 && ma && passi(altri[0], ma) < passi(altri[0], null), 'IA: chi è avanti aspetta i compagni, chi è indietro si fa sotto');
    b = piano(); [capo] = metti(b, [[3, 4], [4, 3], [4, 5], [3, 3], [3, 5]]); for (const v of [[5, 3], [5, 4], [5, 5], [6, 3], [6, 4], [6, 5]]) b.cas(v).alt = 1;
    const mh = R.IA.avanza(b, capo, b.raggiungibili(capo), b.vivi(1)), fine = mh && mh.passi[mh.passi.length - 1];
    ok(fine && b.cas(fine).alt === 1, 'IA: avanzando si ferma volentieri sull’altura');
  }
  { // le schermate non cercano il campo tra quelli fissi (che nel gioco non ci sono piu'): passano da postiIn e campoValido. «Alle armi!» si bloccava cosi'
    const fuori = ['accampamento', 'schermi', 'carta', 'gioco'].filter((f) => /DATI\.mappe\[/.test(fs.readFileSync(`${qui}/js/${f}.js`, 'utf8')));
    ok(!fuori.length, `schermate: nessuna legge DATI.mappe[...] direttamente (${fuori.join(', ') || 'nessuna'})`);
  }
  { // le offerte di una citta': mai due dello stesso tipo, mai verso la meta del contratto in corso
    const z = C.nuova('normale', 'lapo', 81); let doppie = 0, stessa = 0;
    for (let g = 1; g < 300; g += W.offerte_ogni) { z.giorno = g; z.offerte = null; z.contratto = g % 2 ? { tipo: 'briganti', da: 'panicale', meta: 'perugia', banda: 'predoni', forza: 0, premio: 10, scadenza: 999 } : null; C.giornata(z, 'riposa'); z.evento = null; z.inBattaglia = null; z.incontro = null; z.seguiti = [];
      const l = C.offerte(z); if (new Set(l.map((k) => k.tipo)).size < l.length) doppie++; if (z.contratto && l.some((k) => k.meta === z.contratto.meta)) stessa++; }
    ok(!doppie && !stessa, 'offerte: niente doppioni, niente verso la meta del contratto');
    // in fila l'eroe e' sempre il primo; in campo vanno l'eroe e chi e' in piedi, chi e' in riserva per ultimo
    const y = C.nuova('normale', { tipo: 'soldato', volto: 'orso', nome: 'Primo' }, 82); y.uomini.push(y.uomini.shift()); y.uomini.push(y.uomini.splice(1, 1)[0]);
    ok(C.inFila(y)[0].id === y.eroe && C.inFila(y).length === y.uomini.length, 'l’eroe è sempre il primo della fila');
    const [a1, a2] = y.uomini.filter((u) => u.id !== y.eroe); a1.riserva = true; a2.letto = 2; const sq = C.schierati(y, 3);
    ok(sq.size === 3 && sq.has(y.eroe) && !sq.has(a1.id) && !sq.has(a2.id) && C.schieramento(y, 'guado').every((d) => C.schierati(y, DATI.mappe.guado.noi.length).has(d.id)), 'schierati: l’eroe, chi è in piedi, la riserva per ultima');
  }
  { // i trucchi: cassa e dispensa piene, ferite chiuse, nessuno muore, esperienza tripla; stanno nel salvataggio
    const z = C.nuova('normale', 'lapo', 83); z.fiorini = 5; z.viveri = 0;
    ok(!C.cambiaTrucco(z, 'nessuno') && C.cambiaTrucco(z, 'fiorini') && z.fiorini === C.PIENO.fiorini, 'trucco: fiorini infiniti');
    C.compra(z, 10); C.trucca(z); ok(z.fiorini === C.PIENO.fiorini, 'trucco: si spende e la cassa torna piena');
    C.cambiaTrucco(z, 'viveri'); z.viveri = 0; C.passaGiorno(z); ok(z.viveri >= C.PIENO.viveri - 50 && !z.fame, 'trucco: viveri infiniti, niente fame');
    z.uomini[1].ferita = 9; z.uomini[1].letto = 3; C.cambiaTrucco(z, 'guarigione'); ok(!z.uomini[1].ferita && !z.uomini[1].letto, 'trucco: guarigione immediata');
    const c = C.carica(C.salva(z)); ok(C.trucco(c, 'fiorini') && C.trucco(c, 'guarigione') && !C.trucco(c, 'immortali'), 'trucchi nel salvataggio');
    C.cambiaTrucco(z, 'fiorini'); ok(!C.trucco(z, 'fiorini') && !('fiorini' in z.trucchi), 'trucco spento');
    const w = C.nuova('normale', 'lapo', 85); C.cambiaTrucco(w, 'viveri'); C.cambiaTrucco(w, 'viveri'); ok(!('trucchi' in w), 'tutti spenti: niente trucchi nel salvataggio');
    const g = C.carica({ ...JSON.parse(C.salva(z)), trucchi: { fiorini: 'si', volare: true, viveri: true } }); ok(Object.keys(g.trucchi).join() === 'viveri', 'trucchi rovinati ripuliti');
    DATI.difficolta.prova = { nome: 'Prova', nemici: 0, caduti: { morte: 100, permanente: 0 }, eroe_fine: true };
    const y = C.nuova('prova', 'lapo', 84); C.cambiaTrucco(y, 'immortali'); C.cambiaTrucco(y, 'esperienza'); const n = y.uomini.length;
    const b = new R.Battaglia('guado', 84, 'prova', C.schieramento(y, 'guado')); for (const u of b.vivi(0)) u.vita = 0; b.vincitore = 1; const r = C.dopoBattaglia(y, b);
    const x = new R.Battaglia('guado', 84, 'prova', C.schieramento(C.nuova('prova', 'lapo', 84), 'guado')), E = DATI.compagnia.esperienza;
    ok(y.uomini.length === n && !y.finita && r.uomini.every((v) => v.esito === 'caduto') && r.uomini[0].esperienza === 3 * Math.round(E.battaglia), 'trucco: nessuno muore, esperienza tripla');
    delete DATI.difficolta.prova;
    const v = new R.Battaglia('guado', 86, 'normale'); v.inizia(); v.eventi.length = 0; const nemici = v.vivi(1).length;
    ok(v.vinci(0) && v.vincitore === 0 && !v.vivi(1).length && v.vivi(0).length === 5 && v.eventi.filter((e) => e.t === 'morte').length === nemici && v.eventi.filter((e) => e.t === 'fine').length === 1 && !v.vinci(0), 'trucco: vittoria immediata');
  }
  { // le missioni nuove: difesa, taglia, lettera, reliquia
    const m = M.regione(), P0 = { ...W.probabilita }; Object.assign(W.probabilita, { cammino: 0, agguato_scorta: 0, riposo: 0, locanda: 0 });
    const nuovaZ = (seme) => { const z = C.nuova('normale', 'lapo', seme); z.fiorini = 500; z.gruppi = []; return z; };
    const offerta = (z, tipo, meta, extra = {}) => { const t = W.contratti[tipo]; z.offerte = { citta: z.citta, giorno: z.giorno, lista: [{ tipo, da: z.citta, meta, banda: t.bande[0], forza: 1, premio: 100, scadenza: z.giorno + 20, ...(t.capi ? { capo: t.capi[0] } : {}), ...extra }] }; return C.accetta(z, 0); };
    const accanto = (z, id) => { C.esci(z); z.gruppi = []; z.cella = M.vicini(m, m.dove[id]).find((c) => m.passo[c] < Infinity && !m.citta.has(c)); };
    const batti = (z, vinta) => { const p = z.inBattaglia, b = new R.Battaglia(p.mappa, 1, 'normale', C.schieramento(z, p.mappa), C.nemici(z)); b.vincitore = vinta ? 0 : 1; return C.dopoBattaglia(z, b); };
    // difesa: entrando nella citta' si combatte; vincendo si e' pagati, perdendo la citta' vi tiene il muso
    let z = nuovaZ(61); ok(offerta(z, 'difesa', 'perugia') && z.contratto.gruppo == null && C.metaContratto(z) === m.dove.perugia, 'difesa: la meta è la città');
    accanto(z, 'perugia'); let r = C.muovi(z, m.dove.perugia);
    ok(r.battaglia && z.citta === 'perugia' && z.inBattaglia.motivo.tipo === 'contratto' && z.inBattaglia.banda === W.contratti.difesa.bande[0] && r.righe.some((x) => x.includes('sui casali attorno')), 'difesa: appena entrati, la battaglia sui casali');
    let f0 = z.fiorini; r = batti(z, true); ok(r.premio === 100 && !z.contratto && z.fiorini === f0 + r.fiorini + 100, 'difesa vinta e pagata');
    z = nuovaZ(62); offerta(z, 'difesa', 'perugia'); accanto(z, 'perugia'); C.muovi(z, m.dove.perugia); r = batti(z, false);
    ok(!z.contratto && C.malvisti(z, 'perugia') && r.righe.some((x) => x.includes('saccheggiata')), 'difesa persa: la città vi tiene il muso');
    z = nuovaZ(63); offerta(z, 'difesa', 'perugia'); z.contratto.scadenza = z.giorno; z.citta = 'panicale'; C.giornata(z, 'riposa'); ok(!z.contratto && C.malvisti(z, 'perugia'), 'difesa scaduta: la città vi tiene il muso');
    // taglia: un bandito col suo nome, piu' forte, che non sta mai fermo; addosso, a volte, un pezzo raro
    z = nuovaZ(64); ok(offerta(z, 'taglia', 'perugia'), 'taglia presa'); const tg = C.gruppo(z, z.contratto.gruppo), capo = W.contratti.taglia.capi[0];
    ok(tg && tg.vaga && tg.capo === capo && C.nomeGruppo(tg).includes(capo) && C.visibili(z).includes(tg) && C.testoContratto(z.contratto).titolo === `Taglia su ${capo}`, 'taglia: il bandito ha un nome e si vede sulla mappa');
    C.esci(z); z.cella = m.dove.orvieto; const tane = new Set([tg.tana]); for (let i = 0; i < 60; i++) { C.passaTurno(z); z.evento = null; z.incontro = null; z.inBattaglia = null; tane.add(tg.tana); }
    ok(tane.size >= 2 && C.gruppo(z, tg.id), 'taglia: il bandito cambia covo');
    // il bandito caduto resta caduto anche se la battaglia e' persa: la taglia si paga, e i suoi vanno avanti senza di lui
    { const zc = nuovaZ(66); offerta(zc, 'taglia', 'perugia'); const g = C.gruppo(zc, zc.contratto.gruppo); zc.inBattaglia = { mappa: 'guado', seme: 1, banda: 'taglia', forza: 1, quanti: 5, motivo: { tipo: 'contratto', gruppo: g.id, capo } };
      const b = new R.Battaglia('guado', 1, 'normale', C.schieramento(zc, 'guado'), C.nemici(zc)), cb = b.uomini.find((u) => u.squadra && u.nome === capo); if (cb) cb.vita = 0; b.vincitore = 1; const f0 = zc.fiorini, rc = C.dopoBattaglia(zc, b);
      ok(cb && rc.premio === 100 && !zc.contratto && C.gruppo(zc, g.id) && !g.capo && !g.contratto && !C.nomeGruppo(g).includes(capo) && zc.fiorini === f0 + rc.fiorini + 100, 'taglia: il bandito caduto in una battaglia persa resta caduto, e la taglia si paga'); }
    // il contratto si puo' lasciare: niente paga, la voce gira, il gruppo torna un gruppo qualunque; nel registro la citta' resta maiuscola
    { const zl = nuovaZ(67); zl.fama = 20; ok(C.lasciaContratto(zl) === null, 'lasciare: senza contratto non si lascia niente');
      offerta(zl, 'difesa', 'perugia'); ok(zl.registro[0].includes('difendere Perugia'), 'registro: il titolo minuscolo, la città no');
      const x = C.lasciaContratto(zl); ok(x && !zl.contratto && zl.fama < 20 && zl.registro[0].includes('Lasciate il contratto') && C.malvisti(zl, 'perugia'), 'lasciare: niente paga, la voce gira, la città difesa vi tiene il muso');
      const zt = nuovaZ(68); offerta(zt, 'taglia', 'perugia'); const g = C.gruppo(zt, zt.contratto.gruppo); C.lasciaContratto(zt); ok(!zt.contratto && !g.contratto, 'lasciare: il bandito non è più quello del contratto'); }
    { const tc = C.offerte; const zo = nuovaZ(65); zo.offerte = null; zo.giorno = 2; let trovata = null; for (let g = 2; g < 200 && !trovata; g += W.offerte_ogni) { zo.giorno = g; zo.offerte = null; C.giornata(zo, 'riposa'); zo.evento = null; zo.inBattaglia = null; zo.incontro = null; trovata = C.offerte(zo).find((k) => k.tipo === 'taglia'); }
      ok(trovata && trovata.capo && trovata.forza === C.forzaNemici(zo, 'taglia') + W.contratti.taglia.forza_extra, 'taglia: nelle offerte, con un nome e più forte del solito'); }
    z = nuovaZ(66); offerta(z, 'taglia', 'perugia'); const tg2 = C.gruppo(z, z.contratto.gruppo); C.esci(z); z.cella = M.vicini(m, tg2.cella).find((c) => m.passo[c] < Infinity && !C.gruppo(z, c) && !m.citta.has(c)); C.muovi(z, tg2.cella);
    const it = C.incontroOra(z); ok(it && it.testo.includes(capo) && C.rispondi(z, 'combatti').battaglia && C.nemici(z)[0].nome === capo, 'taglia: in battaglia il capo ha il suo nome');
    const pr = W.contratti.taglia.pezzo_raro; W.contratti.taglia.pezzo_raro = 100; f0 = z.fiorini; r = batti(z, true); W.contratti.taglia.pezzo_raro = pr;
    ok(r.premio === 100 && !z.contratto && r.bottino.some((p) => p.tipo === 'arma' && C.gradoPezzo('arma', p.id) === 3) && C.bottinoOra(z), 'taglia riscossa, con il pezzo raro del bandito');
    // la lettera: si consegna entrando; un agguato vinto non basta a perderla, uno perso si'
    z = nuovaZ(67); offerta(z, 'messaggio', 'perugia'); f0 = z.fiorini; viaggia(z, 'perugia'); ok(z.citta === 'perugia' && !z.contratto && z.fiorini > f0 + 100 - 10 * C.pagaTotale(z), 'lettera consegnata e pagata');
    const ag = W.contratti.messaggio.agguato; W.contratti.messaggio.agguato = 100; z = nuovaZ(68); offerta(z, 'messaggio', 'foligno'); C.esci(z); C.muovi(z, m.dove.foligno); for (let i = 0; i < 3 && !z.inBattaglia; i++) C.passaTurno(z);
    ok(z.inBattaglia?.motivo.tipo === 'scorta' && C.movimento(z) === W.movimento, 'lettera: agguato per strada, senza rallentare'); r = batti(z, false); W.contratti.messaggio.agguato = ag; ok(!z.contratto && r.righe.some((x) => x.includes('lettera')), 'lettera strappata: contratto perso');
    // la reliquia: si riprende ai ladri, poi si riporta a casa
    z = nuovaZ(69); offerta(z, 'reliquia', 'perugia'); const rl = C.gruppo(z, z.contratto.gruppo); ok(rl && M.distanza(m, rl.cella, m.dove.perugia) <= 10 && C.metaContratto(z) === rl.cella, 'reliquia: i ladri si nascondono vicino alla meta');
    C.esci(z); z.cella = M.vicini(m, rl.cella).find((c) => m.passo[c] < Infinity && !C.gruppo(z, c) && !m.citta.has(c)); C.muovi(z, rl.cella); C.rispondi(z, 'combatti'); f0 = z.fiorini; r = batti(z, true);
    ok(z.contratto?.reliquia && r.premio === 0 && C.metaContratto(z) === m.dove.panicale && C.testoContratto(z.contratto).titolo.startsWith('Riportare') && z.fiorini === f0 + r.fiorini, 'reliquia ripresa: ora va riportata');
    f0 = z.fiorini; viaggia(z, 'panicale'); ok(!z.contratto && z.fiorini > f0 + 100 - 10 * C.pagaTotale(z), 'reliquia riportata e pagata');
    z = nuovaZ(70); offerta(z, 'reliquia', 'perugia'); const id0 = z.contratto.gruppo; z.gruppi = []; z = C.carica(C.salva(z)); ok(z.contratto.gruppo !== id0 && C.gruppo(z, z.contratto.gruppo), 'reliquia: i ladri si riaccampano nei salvataggi');
    z.contratto.reliquia = true; z.contratto.gruppo = null; z = C.carica(C.salva(z)); ok(z.contratto.reliquia && z.contratto.gruppo == null, 'reliquia ripresa: resta nel salvataggio');
    // le serate: alla locanda e attorno al fuoco
    W.probabilita.riposo = 100; W.probabilita.locanda = 100; z = nuovaZ(71); C.giornata(z, 'riposa'); ok(z.evento && DATI.eventi[z.evento.id].dove.includes('riposo'), 'evento attorno al fuoco');
    z = nuovaZ(72); C.giornata(z, 'locanda'); ok(z.evento && DATI.eventi[z.evento.id].dove.includes('locanda'), 'evento alla locanda'); W.probabilita.riposo = 0; W.probabilita.locanda = 0;
    // gli effetti nuovi, con un evento di prova: fama, esperienza a uno, un pezzo, ferite curate, un seguito qualche giorno dopo
    DATI.eventi.prova = { dove: [], peso: 0, testo: 'x', scelte: [{ testo: 'a', esiti: [{ peso: 1, testo: '{uomo}', fama: 2, esperienza_uomo: 5, pezzo: { tipo: 'arma', id: 'spada_cavaliere' }, ferita_tutti: -500, poi: ['usuraio_torna', 2] }] }, { testo: 'b', esiti: [{ peso: 1, testo: 'y', fama: -50 }] }] };
    z = nuovaZ(73); z.citta = 'panicale'; z.uomini[1].ferita = 10; z.bagagli = []; z.fama = 5; z.evento = { id: 'prova' }; r = C.scegliEvento(z, 0);
    ok(z.fama === 7 && z.bagagli.some((p) => p.id === 'spada_cavaliere') && z.uomini.every((u) => u.ferita === 0) && z.seguiti.length === 1 && z.seguiti[0].giorno === z.giorno + 2 && r.conti.includes('+2 fama') && r.conti.includes(`+5 esperienza a ${z.uomini.find((u) => r.testo === u.nome)?.nome.split(' ')[0]}`), 'eventi: fama, pezzo, cure e seguito');
    z.evento = { id: 'prova' }; C.scegliEvento(z, 1); ok(z.fama === 0, 'eventi: la fama non scende sotto zero');
    const vz = C.carica(C.salva(z)); ok(vz.seguiti.length === 1, 'il seguito resta nel salvataggio');
    C.giornata(z, 'riposa'); ok(!z.evento, 'il seguito aspetta il suo giorno'); C.giornata(z, 'riposa'); ok(z.evento?.id === 'usuraio_torna' && !z.seguiti.length, 'il seguito arriva nel suo giorno');
    z.evento = null; z.seguiti = [{ id: 'non_esiste', giorno: 1 }, { id: 'usuraio_torna', giorno: 'x' }]; ok(C.carica(C.salva(z)).seguiti.length === 0, 'seguiti rovinati: si lasciano cadere');
    const vec = JSON.parse(C.salva(z)); delete vec.seguiti; ok(Array.isArray(C.carica(JSON.stringify(vec)).seguiti), 'salvataggi vecchi: nessun seguito');
    delete DATI.eventi.prova;
    // la catena dell'usuraio: preso il prestito, sei giorni dopo tornano
    z = nuovaZ(74); z.citta = 'panicale'; z.evento = { id: 'usuraio' }; f0 = z.fiorini; C.scegliEvento(z, 0); ok(z.fiorini === f0 + 60 && z.seguiti[0].id === 'usuraio_torna' && z.seguiti[0].giorno === z.giorno + 6, 'usuraio: il prestito, e il giorno in cui torna');
    for (let i = 0; i < 6 && !z.evento; i++) { C.giornata(z, 'riposa'); z.inBattaglia = null; z.incontro = null; } ok(z.evento?.id === 'usuraio_torna', 'usuraio: tornano a riscuotere');
    Object.assign(W.probabilita, P0);
  }
  // fame e paga
  const t = C.nuova('normale', 'lapo', 5); t.viveri = 0; t.fiorini = 0; const n0 = t.uomini.length; for (let i = 0; i < DATI.compagnia.diserzione; i++) { C.giornata(t, 'riposa'); calma(t); }
  ok(t.uomini.length === n0 - 1 && t.uomini.some((u) => u.id === 'eroe') && t.disertori.length === 1, 'senza cibo e senza paga qualcuno se ne va, non l’eroe');
  { // la fama: si guadagna vincendo e compiendo contratti, si perde perdendo; i nemici crescono con lei, fino a un tetto
    const F = DATI.compagnia.fama, f = C.nuova('normale', 'lapo', 6), b0 = DATI.bande.briganti.forza;
    ok(f.fama === 0 && C.fama(f).titolo === F.titoli[0][1] && C.forzaNemici(f, 'briganti') === b0 && (f.giorno = 200, C.forzaNemici(f, 'briganti') === b0), 'all’inizio nessuno vi conosce, e i giorni da soli non contano');
    const batti = (vinta, motivo = null) => { C.preparaBattaglia(f, 'guado', 'briganti', motivo); const z = new R.Battaglia('guado', 1, 'normale', C.schieramento(f, 'guado'), C.nemici(f)); z.vincitore = vinta ? 0 : 1; const r = C.dopoBattaglia(f, z); for (const u of f.uomini) { u.letto = 0; u.ferita = 0; } return r; };
    let r = batti(true); ok(r.fama === F.vittoria && f.fama === F.vittoria, 'una vittoria porta fama');
    const pr = f.fama; r = batti(false); ok(r.fama === f.fama - pr && f.fama === Math.max(0, pr + F.sconfitta), 'una sconfitta ne toglie');
    f.fama = 1; batti(false); ok(f.fama === 0, 'la fama non va sotto zero');
    const kf = { tipo: 'briganti', da: 'panicale', meta: 'panicale', banda: 'briganti', forza: 0, premio: 100, scadenza: f.giorno + 5 }; f.contratto = { ...kf }; r = batti(true, { tipo: 'contratto' }); ok(r.fama === F.vittoria + F.contratto && f.fama === r.fama, 'un contratto compiuto ne porta di piu’');
    f.contratto = { ...kf, scadenza: f.giorno - 1 }; f.citta = 'panicale'; const fa = f.fama; C.giornata(f, 'riposa'); ok(!f.contratto && f.fama === Math.max(0, fa + F.fallito), 'un contratto scaduto la fa calare');
    f.fama = F.ogni * 3; ok(C.forzaNemici(f, 'briganti') === b0 + 3, 'con la fama i nemici si fanno piu’ duri'); f.fama = 100000; ok(C.forzaNemici(f, 'briganti') === b0 + F.massimo && C.fama(f).titolo === F.titoli.at(-1)[1], 'fino a un tetto');
    f.offerte = null; f.evento = null; f.inBattaglia = null; C.giornata(f, 'riposa'); ok(C.offerte(f).every((o) => o.forza === DATI.bande[o.banda].forza + F.massimo + (DATI.mondo.contratti[o.tipo].forza_extra || 0)), 'anche i contratti nuovi sentono la fama');
    const v4 = JSON.parse(C.salva(C.nuova('normale', 'lapo', 2))); v4.versione = 4; delete v4.fama; v4.battaglie = 10; v4.vinte = 7; const n4 = C.carica(JSON.stringify(v4));
    ok(n4.versione === C.VERSIONE && n4.fama === 7 * F.vittoria + 3 * F.sconfitta, 'salvataggio della versione 4: la fama stimata dalle battaglie');
  }
  const vecchio = JSON.parse(C.salva(C.nuova('normale', 'lapo', 2))); vecchio.versione = 2; for (const k of ['viveri', 'cella', 'citta', 'turno', 'pm', 'via', 'bersaglio', 'mosso', 'gruppi', 'prossimo', 'incontro', 'malvisti', 'contratto', 'offerte', 'evento', 'fame', 'senzaPaga', 'disertori']) delete vecchio[k];
  const nv = C.carica(JSON.stringify(vecchio)); ok(nv.versione === C.VERSIONE && nv.citta === W.partenza && nv.viveri === W.viveri_iniziali && C.offerte(nv).length >= 2, 'salvataggio della versione 2 portato alla 3');
}
{ // reclute
  const RC = DATI.reclute, W = DATI.mondo, posti = Math.max(...mappe.map((m) => DATI.mappe[m].noi.length)), P = DATI.protezioni, STATS = Object.keys(RC.variazione);
  ok(RC.massimo >= posti && RC.massimo >= DATI.compagnia.fondatori.length, 'il limite di uomini riempie le mappe');
  ok(RC.volti.every((v) => Object.values(DATI.unita).some((u) => u.volto === v)) && RC.volti.length + DATI.compagnia.fondatori.length >= RC.massimo, 'volti delle reclute: esistono e bastano per una compagnia piena');
  ok(new Set(RC.nomi).size === RC.nomi.length && RC.nomi.length >= RC.massimo * 2 && RC.nomi.every((x) => !Object.values(DATI.unita).some((u) => u.nome.split(' ')[0] === x.split(' ')[0])), 'nomi delle reclute: unici e diversi da quelli dei fondatori');
  for (const [k, m] of Object.entries(RC.mestieri)) ok(m.nome && m.peso > 0 && m.costo > 0 && m.livello[0] >= 1 && m.livello[0] <= m.livello[1] && STATS.every((x) => Number.isFinite(m[x])) && m.armi.every((a) => DATI.armi[a]) && m.corpi.every((c) => P.corpi[c]) && m.elmi.every((e) => !e || P.elmi[e]) && m.scudi.every((x) => !x || P.scudi[x]), 'mestiere ' + k);
  const s = C.nuova('normale', 'lapo', 31), v = [...C.reclute(s)], volti = new Set(s.uomini.map((u) => u.volto)), nomi = new Set(s.uomini.map((u) => u.nome.split(' ')[0]));
  ok(v.length >= RC.in_citta[0] && v.length <= RC.in_citta[1], `in citta’ ci sono reclute (${v.length})`);
  let buone = true, giri = 0;
  for (let i = 1; i <= 300; i++) { // tante citta' e tanti giorni: niente doppioni, valori nei limiti, armi a due mani senza scudo
    const t = C.nuova(['facile', 'normale', 'dura'][i % 3], 'lapo', i); t.giorno = 1 + (i % 40); for (let j = 0; j < i % 3 && t.uomini.length < RC.massimo; j++) { t.fiorini = 1000; C.ingaggia(t, 0); }
    t.citta = Object.keys(W.citta)[i % 10]; t.reclute = null; C.giornata(t, 'riposa'); t.evento = null; t.inBattaglia = null; const l = C.reclute(t); giri += l.length;
    const vv = [...t.uomini, ...l]; if (new Set(vv.map((u) => u.volto)).size !== vv.length || new Set(vv.map((u) => u.nome.split(' ')[0])).size !== vv.length) buone = false;
    for (const d of l) { const m = RC.mestieri[d.mestiere], su = (d.livello - m.livello[0]) * 5; if (!m || d.livello < m.livello[0] || d.livello > m.livello[1] || STATS.some((x) => d[x] < m[x] - RC.variazione[x] || d[x] > m[x] + RC.variazione[x] + su) || !m.armi.includes(d.arma) || (DATI.armi[d.arma].due_mani && d.scudo) || !(d.costo >= 10) || !RC.volti.includes(d.volto)) buone = false; }
  }
  ok(buone && giri > 400, `reclute senza doppioni e nei limiti del mestiere (${giri})`);
  ok(v.every((d) => !volti.has(d.volto) && !nomi.has(d.nome)), 'reclute diverse dai fondatori');
  // ingaggio
  s.fiorini = 1000; const f0 = s.fiorini, n0 = s.uomini.length, d0 = v[0], g0 = s.giorno; s.fiorini = d0.costo - 1; ok(C.noIngaggio(s, 0) && !C.ingaggia(s, 0) && s.uomini.length === n0, 'senza fiorini non si ingaggia');
  s.fiorini = f0; const p0 = C.pagaTotale(s), u = C.ingaggia(s, 0);
  ok(u && s.uomini.length === n0 + 1 && s.uomini.at(-1) === u && s.fiorini === f0 - d0.costo && s.giorno === g0 && C.reclute(s).length === v.length - 1 && !C.reclute(s).includes(d0), 'ingaggio: si paga, si entra in compagnia, l’offerta sparisce, il giorno resta');
  ok(u.id && new Set(s.uomini.map((x) => x.id)).size === s.uomini.length && u.nome === d0.nome && u.vita === d0.vita && u.arma === d0.arma && !('costo' in u) && u.esperienza === 0 && !u.letto && s.registro[0].includes(u.nome), 'la recluta e’ quella della scheda');
  ok(C.pagaTotale(s) === p0 + C.paga(u) && C.paga(u) === Math.round(DATI.compagnia.paga.base + DATI.compagnia.paga.per_livello * u.livello) + RC.mestieri[u.mestiere].paga, 'la recluta prende la paga del suo mestiere');
  ok(JSON.stringify(C.carica(C.salva(s))) === JSON.stringify(s), 'salvataggio con reclute riletto uguale');
  const b = new R.Battaglia('guado', 3, 'normale', C.schieramento(s, 'guado')); ok(b.vivi(0).length === DATI.mappe.guado.noi.length && b.vivi(0).every((x) => x.id !== u.id), 'con sei uomini ne scendono cinque, il nuovo resta indietro');
  s.uomini[1].letto = 2; ok(C.schieramento(s, 'guado').some((x) => x.id === u.id), 'la riserva entra se qualcuno e’ a letto'); s.uomini[1].letto = 0;
  ok(C.riserva(s, 'duccio') && C.schieramento(s, 'guado').some((x) => x.id === u.id) && !C.schieramento(s, 'guado').some((x) => x.id === 'duccio') && !C.riserva(s, 'eroe'), 'chi e’ in riserva resta indietro, l’eroe no');
  const sch = C.schieramento(s, 'guado').map((x) => x.id); ok(sch.join() === s.uomini.filter((x) => sch.includes(x.id)).map((x) => x.id).join(), 'in campo nell’ordine della compagnia'); C.riserva(s, 'duccio');
  { const e = C.nuova('normale', 'vanni', 8); for (const id of ['lapo', 'duccio', 'berto', 'vanni']) e.uomini.push(e.uomini.splice(e.uomini.findIndex((x) => x.id === id), 1)[0]); e.fiorini = 1000; C.ingaggia(e, 0); C.ingaggia(e, 0);
    e.uomini.unshift(e.uomini.pop(), e.uomini.pop()); ok(C.schieramento(e, 'poggio').some((x) => x.id === 'eroe') && C.schieramento(e, 'poggio').length === 5, 'l’eroe scende sempre in campo, anche se in fondo alla fila'); }
  // il limite
  const t = C.nuova('normale', 'lapo', 4); t.fiorini = 100000; let k = 0; while (t.uomini.length < RC.massimo && k++ < 40) { if (!C.reclute(t).length) { t.giorno += RC.ogni_giorni; t.reclute.giorno = -99; C.giornata(t, 'riposa'); t.evento = null; t.inBattaglia = null; } else C.ingaggia(t, 0); }
  ok(t.uomini.length === RC.massimo && new Set(t.uomini.map((x) => x.volto)).size === RC.massimo, `compagnia piena, tutti diversi (${t.uomini.length})`);
  t.reclute.giorno = -99; C.giornata(t, 'riposa'); t.evento = null; t.inBattaglia = null; ok(!C.reclute(t).length || (C.noIngaggio(t, 0).includes('completo') && !C.ingaggia(t, 0)), 'oltre il limite non si ingaggia');
  ok(new R.Battaglia('poggio', 1, 'normale', C.schieramento(t, 'poggio')).vivi(0).length === DATI.mappe.poggio.noi.length, 'compagnia piena: la mappa si riempie e basta');
  // fuori citta', rinnovo, determinismo
  const z = C.nuova('normale', 'lapo', 12), l0 = JSON.stringify(C.reclute(z)); C.esci(z);
  ok(!z.citta && !C.reclute(z).length && C.ingaggia(z, 0) === null, 'fuori dalle mura niente reclute');
  viaggia(z, 'perugia'); ok(C.reclute(z).length && z.reclute.citta === 'perugia', 'arrivati in un’altra citta’, altre reclute');
  const l1 = JSON.stringify(C.reclute(z)); for (let i = 1; i < RC.ogni_giorni && z.giorno - z.reclute.giorno < RC.ogni_giorni - 1; i++) { C.giornata(z, 'riposa'); z.evento = null; z.inBattaglia = null; } ok(JSON.stringify(C.reclute(z)) === l1, 'per qualche giorno restano le stesse');
  C.giornata(z, 'riposa'); z.evento = null; z.inBattaglia = null; ok(z.reclute.giorno === z.giorno && JSON.stringify(C.reclute(z)) !== l1, 'poi cambiano');
  ok(JSON.stringify(C.reclute(C.nuova('normale', 'lapo', 12))) === l0, 'stessa compagnia, stesse reclute');
  { const a = C.nuova('dura', 'lapo', 77), b2 = C.nuova('dura', 'lapo', 77); C.ingaggia(b2, 0); b2.fiorini = a.fiorini; b2.uomini.pop(); b2.registro = a.registro; b2.reclutati = 0; b2.reclute = a.reclute; ok(JSON.stringify(a) === JSON.stringify(b2), 'ingaggiare non fa avanzare il dado della compagnia'); }
  // salvataggi vecchi e rovinati
  const vecchio = JSON.parse(C.salva(C.nuova('normale', 'lapo', 2))); vecchio.versione = 3; delete vecchio.reclute; delete vecchio.reclutati;
  const nv = C.carica(JSON.stringify(vecchio)); ok(nv.versione === C.VERSIONE && C.reclute(nv).length >= RC.in_citta[0] && nv.reclutati === 0 && nv.uomini.every((x) => !x.riserva), 'salvataggio della versione 3 portato alla 4, con le reclute');
  const v1 = JSON.parse(C.salva(C.nuova('normale', 'lapo', 3))); v1.versione = 1; for (const x of ['viveri', 'pos', 'citta', 'meta', 'contratto', 'offerte', 'evento', 'fame', 'senzaPaga', 'disertori', 'reclute', 'reclutati']) delete v1[x]; for (const x of v1.uomini) { delete x.esperienza; delete x.arti; delete x.talenti; delete x.scelte; }
  ok(C.carica(JSON.stringify(v1)).versione === C.VERSIONE, 'anche i salvataggi della versione 1 si caricano');
  const rotto = JSON.parse(C.salva(s)); rotto.reclute.lista.push({ nome: 'Fantasma', arma: 'bombarda' }); rotto.uomini[0].riserva = true; const q = C.carica(JSON.stringify(rotto));
  ok(q.reclute && q.reclute.lista.every((d) => d.nome !== 'Fantasma') && !q.uomini.find((x) => x.id === q.eroe).riserva, 'reclute rovinate nel salvataggio: si rifanno, non si butta la compagnia');
  const sm = JSON.parse(C.salva(s)); delete sm.reclute.lista[0]?.mestiere; ok(Number.isFinite(C.paga(C.carica(JSON.stringify(sm)).uomini.at(-1))), 'senza mestiere la paga e’ quella normale');
}
{ // equipaggiamento: bagagli, bottega, bottino
  const EQ = DATI.compagnia.equipaggiamento, T = C.TIPI, W = DATI.mondo;
  ok(T.every((t) => Object.keys(t === 'arma' ? DATI.armi : t === 'pozione' ? DATI.pozioni : DATI.protezioni[{ corpo: 'corpi', elmo: 'elmi', scudo: 'scudi' }[t]]).every((id) => C.pezzo(t, id).prezzo > 0)), 'ogni pezzo ha un prezzo');
  ok(T.filter((t) => t !== 'pozione').every((t) => EQ.in_vendita[t].every((id) => C.pezzo(t, id))) && EQ.vendita > 0 && EQ.vendita < 1, 'la bottega vende pezzi che esistono, e si rivende per meno');
  const s = C.nuova('normale', 'lapo', 51), L = s.uomini[0];
  ok(Array.isArray(s.bagagli) && !s.bagagli.length && C.bottega(s).length >= EQ.bottega[0] - 1 && C.bottega(s).every((p) => EQ.in_vendita[p.tipo].includes(p.id) && p.prezzo > 0), 'si parte coi bagagli vuoti, in citta’ c’e’ la bottega');
  L.arti.spada = 60; const m0 = C.perBattaglia(L).mischia; s.bagagli.push({ tipo: 'arma', id: 'spadone' }, { tipo: 'scudo', id: 'rotella_legno' });
  const cf = C.confronto(L, 'arma', 'spadone'); ok(cf.posaScudo && cf.perse.includes(DATI.arti.spada.nome) && cf.righe.some((r) => r.nome === 'Danni' && r.meglio) && cf.righe.some((r) => r.nome === 'Mischia' && !r.meglio), 'il confronto dice cosa cambia: danni, arti, scudo');
  const i = s.bagagli.findIndex((p) => p.id === 'spadone'); ok(C.equipaggia(s, 'lapo', i) && L.arma === 'spadone' && !L.scudo && s.bagagli.some((p) => p.id === 'spada') && s.bagagli.some((p) => p.id === 'scudo_torre') && !s.bagagli.some((p) => p.id === 'spadone'), 'arma a due mani: la spada e lo scudo nei bagagli');
  ok(C.perBattaglia(L).mischia < m0 && new R.Battaglia('guado', 1, 'normale', C.schieramento(s, 'guado')).uomini[0].arma === DATI.armi.spadone, 'in campo con l’arma nuova, senza i bonus della spada');
  ok(C.noEquipaggia(s, 'lapo', s.bagagli.findIndex((p) => p.id === 'rotella_legno')) && !C.equipaggia(s, 'lapo', s.bagagli.findIndex((p) => p.id === 'rotella_legno')), 'niente scudo con l’arma a due mani');
  C.equipaggia(s, 'lapo', s.bagagli.findIndex((p) => p.id === 'spada')); C.equipaggia(s, 'lapo', s.bagagli.findIndex((p) => p.id === 'scudo_torre'));
  ok(L.arma === 'spada' && L.scudo === 'scudo_torre' && C.perBattaglia(L).mischia === m0 && s.bagagli.some((p) => p.id === 'spadone') && s.bagagli.length === 2, 'ripresa la spada, i bonus tornano');
  const n0 = s.bagagli.length; ok(C.togli(s, 'lapo', 'elmo') && !L.elmo && s.bagagli.length === n0 + 1 && !C.togli(s, 'lapo', 'corpo') && !C.togli(s, 'lapo', 'arma') && !C.togli(s, 'lapo', 'elmo'), 'l’elmo si toglie, corpo e arma si cambiano soltanto');
  ok(new R.Battaglia('guado', 1, 'normale', C.schieramento(s, 'guado')).uomini[0].testaMax === 0, 'senza elmo la testa e’ scoperta');
  ok(s.bagagli.every((p, j) => !j || T.indexOf(s.bagagli[j - 1].tipo) <= T.indexOf(p.tipo)), 'bagagli in ordine');
  // bottega
  s.fiorini = 1000; const bt = C.bottega(s), q = bt[0], nb = s.bagagli.length, nv = bt.length; ok(C.compraPezzo(s, 0) && s.fiorini === 1000 - q.prezzo && s.bagagli.length === nb + 1 && C.bottega(s).length === nv - 1, 'si compra alla bottega');
  const j = s.bagagli.findIndex((p) => p.id === 'spadone'), f1 = s.fiorini; ok(C.vendi(s, j) && s.fiorini === f1 + Math.round(DATI.armi.spadone.prezzo * EQ.vendita), 'si vende per meno');
  s.fiorini = 0; ok(!C.bottega(s).length || (C.noCompra(s, 0) && !C.compraPezzo(s, 0)), 'senza fiorini non si compra'); s.fiorini = 1000;
  const pieno = s.bagagli.length; s.bagagli.push(...Array.from({ length: EQ.bagagli_max - pieno }, () => ({ tipo: 'elmo', id: 'cappuccio_blu' }))); ok(!C.bottega(s).length || C.noCompra(s, 0).includes('pieni'), 'bagagli pieni'); s.bagagli.length = pieno;
  ok(JSON.stringify(C.carica(C.salva(s))) === JSON.stringify(s), 'salvataggio con bagagli riletto uguale');
  const b0 = JSON.stringify(C.bottega(s)); C.esci(s); ok(!C.bottega(s).length && !C.vendi(s, 0) && C.equipaggia(s, 'lapo', 0) !== undefined, 'fuori dalle mura niente bottega, ma ci si cambia');
  viaggia(s, 'perugia'); ok(C.bottega(s).length && JSON.stringify(C.bottega(s)) !== b0, 'in un’altra citta’ un’altra bottega');
  // bottino
  const bo = EQ.bottino, lg = { ...EQ.leggendario }; EQ.bottino = 100; EQ.leggendario.base = 0; EQ.leggendario.per_fama = 0; const t = C.nuova('normale', 'lapo', 3), z = new R.Battaglia('guado', 1, 'normale', C.schieramento(t, 'guado'));
  for (const u of z.vivi(1)) u.vita = 0; z.vincitore = 0; const r = C.dopoBattaglia(t, z);
  ok(r.bottino.length === EQ.bottino_max && !t.bagagli.length && C.bottinoOra(t).pezzi.length === EQ.bottino_max && r.bottino.every((p) => C.pezzo(p.tipo, p.id) && z.uomini.some((u) => u.squadra && u.d[p.tipo] === p.id)), 'dopo una vittoria, qualche pezzo dei nemici, da scegliere');
  ok(r.viveri >= EQ.bottino_viveri[0] && r.viveri <= EQ.bottino_viveri[1] && C.bottinoOra(t).fiorini === r.fiorini && C.bottinoOra(t).viveri === r.viveri && C.bottinoOra(t).fama === r.fama && C.bottinoOra(t).premio === 0 && r.fiorini > 0, 'nel bottino quanto ha reso la vittoria: fiorini, razioni, fama');
  ok(JSON.stringify(C.carica(C.salva(t))) === JSON.stringify(t), 'il bottino in attesa resta nel salvataggio');
  ok(C.prendi(t, 0) && t.bagagli.length === 1 && C.bottinoOra(t).pezzi.length === EQ.bottino_max - 1 && !C.prendi(t, 9), 'si prende un pezzo alla volta');
  ok(C.prendiTutto(t) === EQ.bottino_max - 1 && !C.bottinoOra(t) && t.bagagli.length === EQ.bottino_max, 'o tutto insieme');
  { const u = C.nuova('normale', 'lapo', 5), zu = new R.Battaglia('guado', 1, 'normale', C.schieramento(u, 'guado')); for (const x of zu.vivi(1)) x.vita = 0; zu.vincitore = 0; u.bagagli = Array.from({ length: EQ.bagagli_max - 1 }, () => ({ tipo: 'elmo', id: 'cappuccio_blu' })); C.dopoBattaglia(u, zu);
    ok(C.prendiTutto(u) === 1 && C.bottinoOra(u).posto === 0 && !C.prendi(u, 0), 'coi bagagli pieni non si prende altro'); C.lascia(u); ok(!C.bottinoOra(u) && u.bottino === null, 'il resto si lascia sul campo'); }
  { const a = C.nuova('normale', 'lapo', 6), b = C.nuova('normale', 'lapo', 6); b.migliorie = { astuzia: 3 }; const za = new R.Battaglia('guado', 1, 'normale', C.schieramento(a, 'guado')), zb = new R.Battaglia('guado', 1, 'normale', C.schieramento(b, 'guado'));
    for (const z_ of [za, zb]) { for (const x of z_.vivi(1)) x.vita = 0; z_.vincitore = 0; } const ra = C.dopoBattaglia(a, za), rb = C.dopoBattaglia(b, zb);
    ok(rb.bottino.length > ra.bottino.length && rb.fiorini > ra.fiorini, 'astuzia: più pezzi e più fiorini nel bottino'); }
  EQ.leggendario.base = EQ.leggendario.massimo = 100; { const l = C.nuova('normale', 'lapo', 7), zl = new R.Battaglia('guado', 1, 'normale', C.schieramento(l, 'guado')); for (const x of zl.vivi(1)) x.vita = 0; zl.vincitore = 0;
    const rl = C.dopoBattaglia(l, zl); ok(C.gradoPezzo(rl.bottino[0].tipo, rl.bottino[0].id) === 4, 'a volte un pezzo leggendario, primo della lista'); }
  Object.assign(EQ.leggendario, lg); const z0 = C.nuova('normale', 'lapo', 8); ok(C.probLeggendario(z0) === lg.base && (z0.fama = 50, C.probLeggendario(z0) > lg.base) && (z0.fama = 5000, C.probLeggendario(z0) === lg.massimo) && (z0.migliorie = { astuzia: 1 }, C.probLeggendario(z0) > lg.massimo), 'i leggendari: pochi, un po’ di più con la fama, mai troppi');
  const z2 = new R.Battaglia('guado', 2, 'normale', C.schieramento(t, 'guado')); for (const u of z2.vivi(1)) u.vita = 0; z2.vincitore = 1; const nb2 = t.bagagli.length; ok(!C.dopoBattaglia(t, z2).bottino.length && t.bagagli.length === nb2, 'perdendo, niente bottino'); EQ.bottino = bo;
  DATI.difficolta.prova = { nome: 'Prova', nemici: 0, caduti: { morte: 100, permanente: 0 }, eroe_fine: false }; const d = C.nuova('prova', 'lapo', 1), zd = new R.Battaglia('guado', 1, 'prova', C.schieramento(d, 'guado')), du = d.uomini[1];
  zd.uomini[1].vita = 0; zd.vincitore = 0; const rd = C.dopoBattaglia(d, zd); ok(rd.uomini[1].esito === 'morto' && ['arma', 'corpo', 'elmo', 'scudo'].every((x) => !du[x] || C.bottinoOra(d).pezzi.some((p) => p.tipo === x && p.id === du[x])), 'vincendo si recupera la roba dei caduti');
  { // i gradi: in bottega secondo la fama, i nemici forti portano pezzi migliori
    const s1 = C.nuova('normale', 'lapo', 9); ok(C.bottega(s1).every((p) => C.gradoPezzo(p.tipo, p.id) === 1), 'senza fama in bottega solo il primo grado');
    let alti = 0; for (let k = 0; k < 12; k++) { const s3 = C.nuova('normale', 'lapo', 20 + k); s3.fama = 30; s3.bottega = null; const c3 = C.carica(C.salva(s3)); ok(C.bottega(c3).every((p) => C.gradoPezzo(p.tipo, p.id) <= 3), 'mai leggendari in bottega'); alti += C.bottega(c3).some((p) => C.gradoPezzo(p.tipo, p.id) === 3); }
    ok(alti > 0, 'con la fama, in bottega anche il terzo grado');
    const sn = C.nuova('normale', 'lapo', 10); C.preparaBattaglia(sn, 'guado', 'briganti', null, 0); ok(C.nemici(sn).every((d_, i) => ['arma', 'corpo', 'elmo', 'scudo'].every((x) => d_[x] === DATI.unita[C.uominiBanda('briganti', 99)[i]][x])), 'nemici deboli: i loro pezzi di sempre');
    C.preparaBattaglia(sn, 'guado', 'briganti', null, 12); const n1 = C.nemici(sn); ok(JSON.stringify(n1) === JSON.stringify(C.nemici(sn)) && n1.some((d_) => ['arma', 'corpo', 'elmo', 'scudo'].some((x) => d_[x] && C.gradoPezzo(x, d_[x]) > 1)), 'nemici forti: qualche pezzo migliore, sempre lo stesso');
    ok(n1.every((d_) => !DATI.armi[d_.arma].due_mani || !d_.scudo), 'nemici con l’arma a due mani, senza scudo');
    ok(C.superiore('arma', 'spadone', 3) === 'spadone_milano' && C.superiore('corpo', 'gambesone_blu', 1) === 'tunica_bruna' && C.superiore('scudo', 'palvese_torre', 2) === 'palvese_ferrato', 'i gradi: stessa famiglia, stessa classe');
    const rs = JSON.parse(C.salva(s1)); rs.migliorie = { sentinelle: 2 }; rs.bottino = { pezzi: [{ tipo: 'arma', id: 'bombarda' }, { tipo: 'arma', id: 'spada_grifo' }], fiorini: 'x' }; const cs = C.carica(JSON.stringify(rs));
    ok(cs.migliorie.astuzia === 2 && !cs.migliorie.sentinelle && cs.bottino.pezzi.length === 1 && cs.bottino.fiorini === 0, 'le sentinelle diventano astuzia; il bottino rovinato si ripulisce');
  } delete DATI.difficolta.prova;
  // salvataggi
  const v4 = JSON.parse(C.salva(C.nuova('normale', 'lapo', 2))); v4.versione = 4; delete v4.bagagli; delete v4.bottega; delete v4.fama; const c4 = C.carica(JSON.stringify(v4)); ok(Array.isArray(c4.bagagli) && C.bottega(c4).length, 'salvataggio della versione 4: bagagli vuoti e bottega');
  const rot = JSON.parse(C.salva(t)); rot.bagagli.push({ tipo: 'arma', id: 'bombarda' }, { tipo: 'mantello', id: 'x' }, null); rot.bottega = { citta: 'panicale', giorno: 1, lista: [{ tipo: 'arma', id: 'bombarda', prezzo: 3 }] }; const cr = C.carica(JSON.stringify(rot));
  ok(cr.bagagli.length === t.bagagli.length && C.bottega(cr).every((p) => C.pezzo(p.tipo, p.id)), 'pezzi spariti dai dati: si lasciano cadere');
}
{ // pozioni: un posto a testa, si beve in battaglia una volta sola
  const PZ = DATI.pozioni, EQ = DATI.compagnia.equipaggiamento;
  for (const [k, p] of Object.entries(PZ)) ok(p.nome && p.breve && p.descr && /^#[0-9a-f]{6}$/i.test(p.colore) && p.prezzo > 0 && Object.keys(p.effetto).length && Object.keys(p.effetto).every((x) => ['vita', 'fatica', 'morale'].includes(x)), 'pozione ' + k);
  const b = new R.Battaglia('guado', 5); b.inizia(); const u = tocca(b, 'lapo'); u.pozione = 'unguento'; u.vita = u.vitaMax;
  ok(u.abilita().includes('bevi') && u.impedimento('bevi') === 'Non ne ha bisogno' && !b.usa(u, 'bevi'), 'in forze non si beve');
  u.vita = u.vitaMax - 40; ok(b.usa(u, 'bevi') && u.vita === u.vitaMax - 15 && !u.pozione && !u.abilita().includes('bevi') && u.pa === 9 - DATI.abilita.bevi.pa && b.prendi().some((e) => e.t === 'pozione' && e.vita === 25), 'l’unguento cura, poi la fiasca è vuota');
  const v = tocca(b, 'vanni'); v.pozione = 'acquavite'; v.fatica = 20; b.usa(v, 'bevi'); ok(v.fatica === 0, 'l’acquavite toglie la fatica, non sotto zero');
  const d = tocca(b, 'duccio'); d.pozione = 'coraggio'; d.morale = 1; b.usa(d, 'bevi'); ok(d.morale === 3 && b.prendi().some((e) => e.t === 'morale' && e.u === d), 'l’elisir rincuora');
  const w = tocca(b, 'berto'); w.pozione = 'unguento'; w.vita = 10; ok(R.IA.scegli(b, w).id === 'bevi', 'l’IA beve quando è malridotta');
  // nella compagnia
  const s = C.nuova('normale', 'lapo', 61), L = s.uomini[0]; s.fiorini = 100;
  ok(C.pozioni(s).length === Object.keys(PZ).length && C.compraPozione(s, 'unguento') && s.fiorini === 100 - PZ.unguento.prezzo && s.bagagli.some((p) => p.tipo === 'pozione'), 'al mercato si comprano pozioni');
  ok(C.aChiServe(s, 'pozione', 'acquavite').length === s.uomini.length && C.aChiServe(s, 'corpo', 'piastre').length === s.uomini.length && !C.aChiServe(s, 'corpo', 'tunica_bruna').length && C.aChiServe(s, 'scudo', 'palvese_torre').every((n) => !DATI.armi[s.uomini.find((u) => u.nome === n).arma].due_mani), 'il mercato dice a chi serve un pezzo');
  s.fiorini = 0; ok(C.noPozione(s, 'acquavite') && !C.compraPozione(s, 'acquavite'), 'senza fiorini niente pozioni');
  ok(C.equipaggia(s, 'lapo', s.bagagli.findIndex((p) => p.tipo === 'pozione')) && L.pozione === 'unguento' && !s.bagagli.length && C.perBattaglia(L).pozione === 'unguento', 'la pozione va nel suo posto');
  s.bagagli.push({ tipo: 'pozione', id: 'coraggio' }); C.equipaggia(s, 'lapo', 0); ok(L.pozione === 'coraggio' && s.bagagli.length === 1 && s.bagagli[0].id === 'unguento', 'una sola a testa: l’altra torna nei bagagli');
  ok(C.togli(s, 'lapo', 'pozione') && !L.pozione && s.bagagli.length === 2, 'la pozione si toglie');
  C.equipaggia(s, 'lapo', s.bagagli.findIndex((p) => p.id === 'unguento')); s.uomini[1].pozione = 'acquavite';
  const z = new R.Battaglia('guado', 7, 'normale', C.schieramento(s, 'guado')); z.inizia(); const zl = z.uomini.find((x) => x.id === 'lapo'); ok(zl.pozione === 'unguento', 'in campo con la pozione');
  zl.pozione = ''; z.vincitore = 0; const r = C.dopoBattaglia(s, z); ok(!L.pozione && r.uomini.find((x) => x.id === 'lapo').bevuta === PZ.unguento.breve && s.uomini[1].pozione === 'acquavite', 'la pozione bevuta sparisce, l’altra resta');
  const vec = JSON.parse(C.salva(s)); vec.versione = 5; for (const x of vec.uomini) delete x.pozione; const nv = C.carica(JSON.stringify(vec)); ok(nv.versione === C.VERSIONE && nv.uomini.every((x) => x.pozione === ''), 'salvataggio della versione 5 portato alla 6');
  const rot = JSON.parse(C.salva(s)); rot.uomini[1].pozione = 'non_esiste'; ok(C.carica(JSON.stringify(rot)).uomini[1].pozione === '', 'una pozione sparita dai dati si lascia cadere');
}
{ // la tipografia dei testi sullo schermo
  ok(T.tipografia("Fiasca d'acquavite, un po' di danni 32-42") === 'Fiasca d’acquavite, un po’ di danni 32–42' && T.tipografia('-5 e «sì»') === '-5 e «sì»', 'la tipografia: apostrofi curvi e trattini tra i numeri');
}
{ // il nome della compagnia
  const s = C.nuova('normale', '', 7, '  Compagnia   del   Picchio  ');
  ok(s.nome === 'Compagnia del Picchio' && s.registro[0] === `Giorno 1: a ${DATI.mondo.citta[DATI.mondo.partenza].nome} nasce la Compagnia del Picchio.` && C.nuova('normale', '', 7, 'I Lupi').registro[0].endsWith('nasce la compagnia «I Lupi».'), 'il nome scelto, con gli spazi in ordine, e nel diario');
  ok(DATI.compagnia.nomi.includes(C.nuova('normale', '', 7).nome) && C.nomeACaso(0) === DATI.compagnia.nomi[0] && C.nomeACaso(0.9999) === DATI.compagnia.nomi.at(-1), 'senza nome se ne prende uno dell’elenco');
  ok(!C.rinomina(s, '   ') && s.nome === 'Compagnia del Picchio' && C.rinomina(s, 'x'.repeat(80)) && s.nome.length === C.NOME_MAX, 'rinominare: mai vuoto, mai troppo lungo');
  const vecchio = JSON.parse(C.salva(C.nuova('normale', '', 9))); delete vecchio.nome; vecchio.versione = 6;
  const letto = C.carica(JSON.stringify(vecchio)); ok(letto.versione === C.VERSIONE && DATI.compagnia.nomi.includes(letto.nome), 'un salvataggio senza nome ne riceve uno');
  ok(C.carica(C.salva(s)).nome === s.nome, 'il nome resta dopo salvataggio e caricamento');
}
{ // i segni al posto delle parole: ogni icona ha il suo disegno
  const sch = fs.readFileSync(qui + '/js/schermi.js', 'utf8'), segni = [...sch.match(/export const SEGNI = \{([^}]*)\}/)[1].matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]);
  ok(segni.length >= 18 && segni.every(([k]) => fs.existsSync(`${qui}/grafica/icone/${k}.svg`)), 'ogni segno ha la sua icona disegnata');
}
{ // descrizioni dei pezzi, per vederli ingranditi
  const T = C.TIPI, tutti = (t) => Object.keys(t === 'arma' ? DATI.armi : t === 'pozione' ? DATI.pozioni : DATI.protezioni[{ corpo: 'corpi', elmo: 'elmi', scudo: 'scudi' }[t]]);
  ok(T.every((t) => tutti(t).every((id) => typeof C.pezzo(t, id).descr === 'string' && C.pezzo(t, id).descr.length > 10)), 'ogni pezzo ha la sua descrizione');
}
{ // i nemici con carattere: ogni banda ha il suo stile, e qualche uomo ha un'azione tutta sua
  for (const [k, bd] of Object.entries(DATI.bande)) ok(R.IA.STILI[bd.stile] && bd.tattica, 'banda ' + k + ': stile e tattica');
  ok(Object.values(DATI.unita).every((d) => (d.abilita_proprie || []).every((x) => DATI.abilita[x])), 'le azioni proprie degli uomini esistono');
  const fai = (stile, ...ids) => { const z = new R.Battaglia('aperto' in DATI.mappe ? 'aperto' : 'guado', 3, 'normale', [{ ...DATI.unita.lapo, id: 'lapo' }, { ...DATI.unita.duccio, id: 'duccio' }], ids.map((id, i) => ({ ...DATI.unita[id], id: id + i, stile }))); for (const u of z.uomini) u.cella = [99, 99]; return z; };
  const libera = (z, c) => z.cas(c) && R.passabile(z.cas(c)) && !z.cas(c).alt;
  const centro = (z) => { for (let x = 3; x < 11; x++) for (let y = 2; y < 7; y++) if (libera(z, [x, y]) && R.vicini([x, y]).every((v) => libera(z, v))) return [x, y]; return null; };
  { // branco: chi e' gia' preso in mezzo vale di piu'
    const z = fai('branco', 'razziatore', 'masnadiero'), [t] = z.vivi(0), [u, a] = z.vivi(1), c = centro(z), v = R.vicini(c); t.cella = c; u.cella = v[0]; a.cella = v[3];
    const id = u.colpoBase, conAiuto = R.IA.voto(z, u, id, t, u.cella); a.cella = [99, 99]; const solo = R.IA.voto(z, u, id, t, u.cella); u.d.stile = ''; a.cella = v[3]; const senzaStile = R.IA.voto(z, u, id, t, u.cella);
    ok(c && conAiuto > solo && conAiuto > senzaStile, 'branco: il nemico già preso in mezzo attira di più'); }
  { // schiera: spalla a spalla, e chi scappa non si insegue
    const z = fai('schiera', 'guardia', 'guardia'), [t] = z.vivi(0), [u, a] = z.vivi(1), c = centro(z), v = R.vicini(c); a.cella = c; t.cella = [c[0] + 4 > 12 ? c[0] - 4 : c[0] + 4, c[1]];
    const accanto = R.IA.posto(z, u, v[1], [t]), lontano = R.IA.posto(z, u, [c[0], c[1] + 3 > 7 ? c[1] - 3 : c[1] + 3], [t]);
    t.cella = v[2]; u.cella = v[1]; t.morale = 0; const scappa = R.IA.voto(z, u, u.colpoBase, t, u.cella); u.d.stile = ''; const altri = R.IA.voto(z, u, u.colpoBase, t, u.cella);
    ok(c && accanto > lontano && scappa < altri, 'schiera: si sta accanto ai compagni e non si insegue chi scappa'); }
  { // difesa: con i nemici lontani si aspetta; quando si avvicinano, o passano i round, si va
    const z = fai('difesa', 'guardia'), [t] = z.vivi(0), [u] = z.vivi(1); z.round = 1; z.attivo = u; u.pa = 9; u.fatica = 0; u.cella = [2, 4]; t.cella = [12, 4];
    const aspetta = R.IA.scegli(z, u); z.round = R.IA.STILI.difesa.pazienza; const va = R.IA.scegli(z, u);
    ok(aspetta.fa !== 'muovi' && va.fa === 'muovi', 'difesa: si aspetta che il nemico venga sotto, ma non per sempre'); }
  { // timidi: il morale tiene meno
    const z = fai('timidi', 'villano'), [u] = z.vivi(1), prima = z.fermezza(u); u.d.stile = ''; ok(z.fermezza(u) - prima === Math.min(DATI.morale.timidi, 95 - prima), 'timidi: tengono meno duro'); }
  { // lo scorridore: l'assalto corre dritto e colpisce
    const z = fai('branco', 'scorridore'), [t] = z.vivi(0), [u] = z.vivi(1); let riga = null;
    for (let x = 1; x < 13 && !riga; x++) for (let y = 1; y < 8 && !riga; y++) for (let d = 0; d < 6 && !riga; d++) { const v = [[x, y]]; for (let i = 0; i < 3; i++) v.push(R.vicino(v[i], d)); if (v.every((c) => libera(z, c))) riga = v; }
    z.attivo = u; u.pa = 9; u.fatica = 0; u.cella = riga[0]; t.cella = riga[3]; t.vita = t.vitaMax = 999;
    ok(u.abilita().includes('assalto') && z.aPortata(u, 'assalto', t) && z.usa(u, 'assalto', t) && R.uguali(u.cella, riga[2]), 'scorridore: l’assalto corre fino al nemico'); }
  { // i nemici della battaglia preparata portano lo stile della loro banda
    const s = C.nuova('normale', {}, 3); C.preparaBattaglia(s, 'guado', 'soldati'); ok(C.nemici(s).every((d) => d.stile === 'schiera') && C.nemici(s).some((d) => d.capo), 'i soldati combattono in schiera, col sergente'); }
}
{ // Phil il Satori: l'aura ad area e niente elmi
  const P = DATI.unita.phil, b = new R.Battaglia('guado', 5, 'normale', null, ['phil', 'razziatore'].map((id) => ({ ...DATI.unita[id], id })));
  const ph = b.uomini.find((u) => u.id === 'phil'), n = b.uomini.find((u) => u.squadra === 0), id = n.colpoBase || n.arma.abilita[0], amico = b.uomini.find((u) => u.squadra === 1 && u !== ph);
  const libera = (c) => b.cas(c) && !b.chi(c) && b.cas(c).tipo !== 'acqua', vicina = (c) => R.vicini(c).filter(libera);
  const cA = vicina(n.cella)[0]; if (cA) ph.cella = cA; const vicinoP = b.probabilita(n, id, amico, n.cella), m1 = vicinoP.motivi.some((x) => x.includes('abbagliato'));
  const lontano = b.vivi(1).length && (ph.cella = [99, 99], b.probabilita(n, id, amico, n.cella)); const m2 = lontano.motivi.some((x) => x.includes('abbagliato'));
  ok(P.aura === 15 && P.aura_raggio === 1 && cA && m1 && !m2 && (lontano.p - vicinoP.p === 15 || vicinoP.p === 5 || lontano.p === 95), 'l’aura di Phil: chi gli sta accanto ha 15 punti in meno per colpire chiunque, chi è lontano no');
  ph.cella = cA; ph.vita = 0; ok(!b.probabilita(n, id, amico, n.cella).motivi.some((x) => x.includes('abbagliato')), 'Phil caduto non abbaglia più');
  ok(!P.elmo && P.senza_elmo && P.dote, 'Phil non porta elmi, e la sua dote si legge');
  // i pugni ferrati: la raffica tira tre pugni, la carica corre dritta fino al nemico e lo travolge
  { const z = new R.Battaglia('poggio', 7, 'normale', [{ ...P, id: 'phil' }], [{ ...DATI.unita.razziatore, id: 'r1' }]), f = tocca(z, 'phil'), r = z.uomini.find((u) => u.squadra === 1);
    const buona = (c) => z.cas(c) && R.passabile(z.cas(c)); let riga = null;
    for (let x = 1; x < 13 && !riga; x++) for (let y = 1; y < 8 && !riga; y++) for (let d = 0; d < 6 && !riga; d++) { const v = [[x, y]]; for (let i = 0; i < 3; i++) v.push(R.vicino(v[i], d)); if (v.every(buona) && v.every((c) => !z.cas(c).alt === !z.cas(v[0]).alt)) riga = v; }
    for (const u of z.uomini) if (u !== f && u !== r) u.cella = [99, 99];
    f.cella = riga[0]; r.cella = riga[3]; r.vita = r.vitaMax = 999; const e0 = z.eventi.length;
    ok(riga && z.aPortata(f, 'carica', r) && z.usa(f, 'carica', r) && R.uguali(f.cella, riga[2]) && f.pa === 9 - DATI.abilita.carica.pa && z.eventi.slice(e0).filter((e) => e.t === 'muovi').length === 2 && z.eventi.slice(e0).filter((e) => e.t === 'colpo').length === 1 && (!z.eventi.slice(e0).find((e) => e.t === 'colpo').preso || r.stordito), 'carica: corre dritto, colpisce e stordisce');
    f.pa = 9; f.fatica = 0; r.stordito = false; const e1 = z.eventi.length; z.usa(f, 'raffica', r); ok(z.eventi.slice(e1).filter((e) => e.t === 'colpo' && e.u === f).length === 3, 'raffica: tre pugni');
    f.cella = riga[0]; const prima = z.cas(riga[1]).tipo; z.cas(riga[1]).tipo = 'masso'; ok(!z.aPortata(f, 'carica', r), 'carica: con la strada chiusa non si carica'); z.cas(riga[1]).tipo = prima;
    { f.pa = 9; f.fatica = 0; f.vita = f.vitaMax = 999; r.muro = true; const e2 = z.eventi.length; z.usa(f, 'carica', r); const cc = z.eventi.slice(e2).filter((e) => e.t === 'colpo'), m = cc.findIndex((e) => e.u === r);
      ok(m === 0 && (cc[0].preso ? !cc.some((e) => e.u === f) : cc.some((e) => e.u === f)), 'carica: il muro di lance colpisce per primo e, se prende, la ferma'); r.muro = false; f.cella = riga[0]; }
    ok(!z.aPortata(f, 'carica', r, riga[2]) && DATI.armi.pugni_ferrati.abilita.includes('carica'), 'carica: da vicino non si carica'); }
  const s = C.nuova('normale', {}, 70); s.uomini.push({ ...C.eroe(s), ...P, id: 'phil' }); s.bagagli.push({ tipo: 'elmo', id: 'celata' });
  ok(C.noEquipaggia(s, 'phil', 0) && !C.equipaggia(s, 'phil', 0) && !C.aChiServe(s, 'elmo', 'celata').includes(P.nome), 'a Phil un elmo non si mette');
  const v = JSON.parse(C.salva(s)); v.uomini.at(-1).elmo = 'celata'; const w = C.carica(JSON.stringify(v)); ok(!w.uomini.at(-1).elmo && w.bagagli.filter((x) => x.id === 'celata').length === 2, 'un elmo in testa a Phil, nel salvataggio, torna nei bagagli');
}
{ // l'incontro vicino a Marsciano: una volta sola, a catena, e Phil si arruola gratis
  const m = M.regione(), E = DATI.eventi.phil, tappa = (x) => { x.evento = null; x.inBattaglia = null; x.incontro = null; x.gruppi = []; };
  const vai = (seme, fama = E.vicino.fama || 0) => { const s = C.nuova('normale', {}, seme); s.fama = fama; C.esci(s); s.gruppi = []; s.cella = m.dove.perugia; let k = 0; while (!s.evento && k++ < 60) { s.pm = 99; if (!C.muovi(s, m.dove.marsciano)) C.passaTurno(s); if (s.citta) break; } return s; };
  const s = vai(71); ok(s.evento?.id === 'phil' && M.distanza(m, s.cella, m.dove.marsciano) <= E.vicino.celle && s.visti.includes('phil') && !s.citta && C.eventoOra(s).figura === 'losco', 'avvicinandosi a Marsciano arriva l’incappucciato');
  const f0 = s.fiorini, r = C.scegliEvento(s, 1); ok(r && r.evento && s.evento?.id === 'phil_nome' && C.eventoOra(s).figura === 'phil', 'poi si toglie il cappuccio e si presenta');
  const r2 = C.scegliEvento(s, 0), ph = s.uomini.find((u) => u.id === 'phil'); ok(r2 && ph && s.fiorini === f0 && !s.evento && ph.aura === 15 && ph.esperienza === 0 && s.registro[0].includes('Phil'), 'Phil si arruola senza un fiorino');
  { const z = C.carica(C.salva(s)); ok(JSON.stringify(z.uomini) === JSON.stringify(s.uomini) && z.visti.includes('phil'), 'l’incontro resta nel salvataggio'); }
  tappa(s); s.citta = ''; s.cella = m.dove.perugia; let k = 0; while (!s.citta && k++ < 60) { s.pm = 99; C.muovi(s, m.dove.marsciano); tappa(s); } ok(s.citta === 'marsciano' && !s.uomini.filter((u) => u.id === 'phil')[1], 'la seconda volta niente incappucciato: si entra a Marsciano');
  { const z = vai(74, 0); ok(!z.visti.includes('phil') && z.evento?.id !== 'phil' && E.vicino.fama >= 20, 'senza fama Phil non si fa vedere'); }
  ok(DATI.unita.phil.arma === 'pugni_ferrati' && DATI.armi.pugni_ferrati.unica && DATI.protezioni.corpi[DATI.unita.phil.corpo].armatura > DATI.protezioni.corpi.saio.armatura, 'Phil ha i pugni ferrati e un saio ferrato');
  const no = vai(72); C.scegliEvento(no, 2); C.scegliEvento(no, 1); ok(!no.uomini.some((u) => u.id === 'phil') && !no.evento, 'si può anche lasciarlo andare');
  const pieno = vai(73); while (pieno.uomini.length < C.massimo()) pieno.uomini.push({ ...pieno.uomini[1], id: 'x' + pieno.uomini.length }); C.scegliEvento(pieno, 1);
  ok(C.eventoOra(pieno).scelte[0].no && !C.scegliEvento(pieno, 0) && !pieno.uomini.some((u) => u.id === 'phil'), 'a compagnia piena Phil non entra');
  const vecchio = JSON.parse(C.salva(C.nuova('normale', {}, 74))); delete vecchio.visti; ok(Array.isArray(C.carica(JSON.stringify(vecchio)).visti), 'i salvataggi di prima: nessun incontro già fatto');
}
{ // due viaggiatori sulla stessa strada, uno contro l'altro, si scambiano di posto
  const m = M.regione(), s = C.nuova('normale', {}, 75); s.gruppi = []; const p = M.percorso(m, m.dove.todi, m.dove.orvieto).celle, i = Math.floor(p.length / 2);
  s.gruppi.push({ id: 900, tipo: 'mercanti', cella: p[i], calma: 0, svelato: 0, strada: p.slice(i + 1), da: 'todi', a: 'orvieto', sosta: 0 }, { id: 901, tipo: 'villici', cella: p[i + 1], calma: 0, svelato: 0, strada: p.slice(0, i + 1).reverse(), da: 'orvieto', a: 'todi', sosta: 0 });
  s.prossimo = 902; C.passaTurno(s); const [a, b] = s.gruppi; ok(M.distanza(m, a.cella, m.dove.orvieto) < M.distanza(m, p[i], m.dove.orvieto) && M.distanza(m, b.cella, m.dove.todi) < M.distanza(m, p[i + 1], m.dove.todi) && a.cella !== b.cella, 'due viaggiatori che si vengono incontro si scambiano di posto');
}
{ // congedare un compagno
  const s = C.nuova('normale', 'lapo', 61), quanti = s.uomini.length, D = s.uomini.find((u) => u.id === 'duccio'), roba = C.TIPI.filter((t) => D[t]).length;
  ok(C.noCongedo(s, 'eroe') && !C.congeda(s, 'eroe') && s.uomini.length === quanti, 'l’eroe non si congeda');
  ok(C.noCongedo(s, 'nessuno') && !C.congeda(s, 'nessuno'), 'chi non c’e’ non si congeda');
  const r = C.congeda(s, 'duccio'); ok(r && r.nome === D.nome && s.uomini.length === quanti - 1 && !s.uomini.some((u) => u.id === 'duccio'), 'il compagno congedato se ne va');
  ok(r.tenuti === roba && s.bagagli.length === roba && s.registro[0].includes(D.nome), 'la sua roba resta nei bagagli, e il diario lo scrive');
  ok(C.carica(C.salva(s)).uomini.length === quanti - 1, 'il congedo resta nel salvataggio');
  const p = C.nuova('normale', 'lapo', 62), max = DATI.compagnia.equipaggiamento.bagagli_max; while (p.bagagli.length < max - 1) p.bagagli.push({ tipo: 'corpo', id: 'tunica_bruna' });
  const r2 = C.congeda(p, 'berto'); ok(r2 && r2.tenuti === 1 && r2.lasciati >= 1 && p.bagagli.length === max, 'coi bagagli pieni la roba che non entra resta a lui');
  const u = C.nuova('normale', 'lapo', 63); for (const x of ['lapo', 'duccio', 'berto', 'vanni']) C.congeda(u, x); ok(u.uomini.length === 1 && C.noCongedo(u, 'eroe'), 'resta almeno l’eroe');
}
{ // la mappa della regione: celle, terreni, strade, turni, gruppi in giro, incontri
  const W = DATI.mondo, m = M.regione(), ids = Object.keys(W.citta), cellaDi = (f) => { for (let i = 0; i < m.n; i++) if (f(i)) return i; return -1; };
  ok(ids.every((a) => m.passo[m.dove[a]] === DATI.regione.terreni.strada.costo && ids.every((b) => a === b || M.percorso(m, m.dove[a], m.dove[b]))), 'ogni città si raggiunge da ogni altra');
  ok(DATI.regione.strade.every(([a, b]) => W.citta[a] && W.citta[b]) && m.strade.every((x) => x.celle.every((c) => m.passo[c] < Infinity)), 'le strade vanno da città a città, e si percorrono');
  const monte = cellaDi((i) => M.TERRENI[m.terreno[i]] === 'monte'), lago = cellaDi((i) => M.TERRENI[m.terreno[i]] === 'lago'), fiume = cellaDi((i) => m.fiume[i] && !m.guado[i] && !m.strada[i]), guado = cellaDi((i) => m.guado[i] && !m.strada[i]);
  ok(monte >= 0 && lago >= 0 && fiume >= 0 && guado >= 0 && [monte, lago, fiume].every((i) => M.costo(m, i) === Infinity) && M.costo(m, guado) > DATI.regione.terreni.prato.costo, 'monti, laghi e fiumi non si passano, i guadi sì ma piano');
  ok(m.tane.length > 30 && m.tane.every((i) => !m.zona[i] && m.passo[i] < Infinity) && ids.every((a) => m.zona[m.dove[a]]), 'covi lontani dalle città, attorno alle città le guardie');
  ok([0, 77, m.n - 1].every((i) => M.cellaDi(m, ...M.inMondo(m, i)) === i) && M.distanza(m, 0, 1) === 1 && M.vicini(m, m.dove.perugia).every((j) => M.distanza(m, j, m.dove.perugia) === 1), 'celle: centri, vicini e distanze tornano');
  const s = C.nuova('normale', 'lapo', 31), quanti = (x, tipo) => x.gruppi.filter((g) => g.tipo === tipo && !g.contratto).length;
  ok(Object.entries(W.gruppi).every(([k, G]) => quanti(s, k) === G.quanti * (G.per_fazione ? Object.keys(W.fazioni).length : 1)) && s.gruppi.filter(C.ostile).every((g) => m.tane.includes(g.tana) && DATI.bande[g.banda]), 'all’inizio i gruppi previsti, i briganti nei loro covi');
  ok(s.gruppi.filter((g) => !C.ostile(g)).every((g) => W.citta[g.da] && W.citta[g.a] && g.da !== g.a), 'mercanti e villici vanno da una città all’altra');
  const v0 = s.viveri; C.esci(s); s.gruppi = []; const pm0 = s.pm; C.passaTurno(s); ok(s.giorno === 1 && s.turno === 1 && s.viveri === v0 && s.pm === C.movimento(s) && pm0 === C.movimento(s), 'un turno: niente pasto, punti di movimento di nuovo pieni');
  C.passaTurno(s); C.passaTurno(s); ok(s.giorno === 2 && s.turno === 0 && s.viveri === v0 - s.uomini.length, 'tre turni fanno un giorno: si mangia una volta');
  ok(!C.senzaPassi(s), 'a inizio turno ci si muove'); const c0 = s.cella; s.pm = 0; ok(C.senzaPassi(s), 'senza punti resta solo da finire il turno');
  C.muovi(s, m.dove.perugia); ok(s.turno === 1 && s.cella !== c0 && s.via === m.dove.perugia, 'senza punti, il secondo tocco chiude il turno e si parte');
  { // i viaggiatori arrivano davvero
    const z = C.nuova('normale', 'lapo', 32), g = z.gruppi.find((x) => x.tipo === 'mercanti'), a = g.a; C.esci(z); let k = 0;
    while (g.da !== a && k++ < 150) { C.passaTurno(z); z.evento = null; z.inBattaglia = null; z.incontro = null; }
    ok(g.da === a && C.gruppo(z, g.id) && g.a !== a, `la carovana arriva a destinazione e riparte (${k} turni)`);
  }
  // i briganti: vedono la compagnia, la raggiungono; si combatte, si fugge o si paga
  const metti = (z, d) => { for (const i of M.raggiungibili(m, z.cella, 4).keys()) if (M.distanza(m, z.cella, i) === d && !m.zona[i] && !m.citta.has(i)) return i; return -1; };
  const preparato = (seme, d = 3) => { const z = C.nuova('normale', 'lapo', seme); C.esci(z); z.gruppi = []; for (let k = (m.tane.length >> 1) + seme * 7; metti(z, d) < 0 || z.cella === m.dove.panicale; k++) z.cella = m.tane[k % m.tane.length]; const g = { id: 99, tipo: 'briganti', cella: metti(z, d), calma: 0, svelato: 0, strada: [], banda: 'disertori', forza: 3, tana: m.tane[0], meta: null }; z.gruppi.push(g); z.prossimo = 100; return [z, g]; };
  let [z, g] = preparato(1); C.passaTurno(z); let o = C.incontroOra(z);
  ok(o && o.loro && o.ostile && o.gruppo === g && ['combatti', 'fuggi', 'paga'].every((x) => o.scelte.some((c) => c.id === x)) && M.distanza(m, g.cella, z.cella) <= 1, 'i briganti vi vedono e vi sbarrano la strada');
  ok(!C.passaTurno(z) && !C.muovi(z, m.dove.perugia) && !C.giornata(z, 'riposa') && !C.rispondi(z, 'volare'), 'con un incontro in sospeso non si fa altro');
  const f0 = z.fiorini; ok(C.rispondi(z, 'paga') && z.fiorini === f0 - C.pedaggio(g) && !z.incontro && C.gruppo(z, 99), 'pagare il pedaggio');
  C.passaTurno(z); C.passaTurno(z); ok(!z.incontro, 'chi ha pagato per un po’ resta in pace');
  [z, g] = preparato(2); C.passaTurno(z); z.fiorini = 0; o = C.incontroOra(z); ok(o.scelte.find((c) => c.id === 'paga').no && !C.rispondi(z, 'paga'), 'senza fiorini il pedaggio non si paga');
  ok(C.rispondi(z, 'combatti').battaglia && z.inBattaglia.banda === 'disertori' && z.inBattaglia.forza === 3 && z.inBattaglia.motivo.gruppo === 99 && z.pm === 0, 'combattere');
  let bt = new R.Battaglia(z.inBattaglia.mappa, 1, 'normale', C.schieramento(z, z.inBattaglia.mappa), C.nemici(z)); bt.vincitore = 0; C.dopoBattaglia(z, bt); ok(!C.gruppo(z, 99), 'la banda battuta sparisce');
  [z, g] = preparato(3); C.passaTurno(z); C.rispondi(z, 'combatti'); bt = new R.Battaglia(z.inBattaglia.mappa, 1, 'normale', C.schieramento(z, z.inBattaglia.mappa), C.nemici(z)); bt.vincitore = 1; C.dopoBattaglia(z, bt);
  ok(C.gruppo(z, 99) && g.calma > C.adesso(z), 'chi vi ha battuto vi lascia stare per un po’');
  const F = { ...W.fuga }; W.fuga.minimo = W.fuga.massimo = 100; [z, g] = preparato(4); C.passaTurno(z); const d0 = M.distanza(m, z.cella, g.cella), rf = C.rispondi(z, 'fuggi');
  ok(rf && !z.incontro && !z.inBattaglia && M.distanza(m, z.cella, g.cella) > d0 && rf.passi.length, 'fuggire: ci si allontana');
  W.fuga.minimo = W.fuga.massimo = 0; [z, g] = preparato(5); C.passaTurno(z); ok(C.rispondi(z, 'fuggi').battaglia, 'una fuga fallita finisce in battaglia'); Object.assign(W.fuga, F);
  [z, g] = preparato(6); const pv = C.fuga(z, g); z.contratto = { tipo: 'scorta', da: 'panicale', meta: 'perugia', banda: 'predoni', forza: 0, premio: 50, scadenza: 99 }; ok(C.fuga(z, g) < pv, 'col carro del mercante si scappa peggio');
  [z, g] = preparato(7, 2); z.citta = 'panicale'; z.cella = m.dove.panicale; C.passaTurno(z); ok(!z.incontro, 'in città i briganti non entrano');
  // i viaggiatori: si parla, si compra, si assalta
  const via = () => { const x = C.nuova('normale', 'lapo', 40); C.esci(x); const n = x.gruppi.find((y) => y.tipo === 'mercanti'); x.gruppi = [n]; n.cella = m.strade[3].celle[8]; x.cella = m.strade[3].celle[11]; return [x, n]; };
  let [x, n] = via(); const vv = x.viveri, ff = x.fiorini, q = W.carovana_viveri; C.muovi(x, n.cella); o = C.incontroOra(x);
  ok(o && !o.ostile && !o.loro && ['parla', 'compra', 'attacca', 'lascia'].every((y) => o.scelte.some((c) => c.id === y)), 'si raggiunge una carovana: parlare, comprare, assaltare');
  const tb = m.tane.find((i) => M.distanza(m, i, x.cella) > W.vista && M.distanza(m, i, x.cella) < 30), br = { id: 50, tipo: 'briganti', cella: tb, calma: 0, svelato: 0, strada: [], banda: 'predoni', forza: 0, tana: tb, meta: null }; x.gruppi.push(br); x.prossimo = 51;
  ok(!C.visibili(x).includes(br) && C.rispondi(x, 'parla').testo.includes(DATI.bande.predoni.nome) && br.svelato > C.adesso(x) && C.visibili(x).includes(br) && x.incontro && C.incontroOra(x).scelte.find((c) => c.id === 'parla').no, 'le notizie: dove stanno i briganti, che per un po’ si vedono');
  ok(C.rispondi(x, 'compra') && x.viveri === vv + q.quanti && x.fiorini === ff - q.quanti * q.prezzo && C.incontroOra(x).scelte.find((c) => c.id === 'compra').no, 'viveri comprati dalla carovana');
  const fa = (x.fama = 20), da = n.da, aa = n.a; ok(C.rispondi(x, 'attacca').battaglia && x.inBattaglia.banda === 'carovana' && x.fama === fa + DATI.compagnia.fama.assalto && C.malvisti(x, da) && C.malvisti(x, aa), 'assaltare una carovana: meno fama, e le sue città vi guardano storto');
  bt = new R.Battaglia(x.inBattaglia.mappa, 1, 'normale', C.schieramento(x, x.inBattaglia.mappa), C.nemici(x)); bt.vincitore = 0; const f1 = x.fiorini, rr = C.dopoBattaglia(x, bt);
  ok(!C.gruppo(x, n.id) && x.fiorini === f1 + rr.fiorini && rr.fiorini >= W.gruppi.mercanti.bottino[0] && x.fama === fa + DATI.compagnia.fama.assalto, 'carovana saccheggiata: fiorini e viveri, ma nessun onore');
  for (const u of x.uomini) { u.letto = 0; u.ferita = 0; } x.citta = da; x.cella = m.dove[da]; x.offerte = null; x.reclute = null; C.giornata(x, 'riposa'); ok(!C.offerte(x).length && !C.reclute(x).length, 'nelle città offese niente lavoro e niente reclute');
  x.giorno += W.malvisti + 1; x.offerte = null; C.giornata(x, 'riposa'); for (let i = 0; i < 4 && x.evento; i++) { x.evento = null; x.offerte = null; C.giornata(x, 'riposa'); } ok(!C.malvisti(x, da) && C.offerte(x).length, 'poi la voce si spegne');
  { // Perugia e Assisi: ogni citta' con una parte; i soldati pattugliano le loro citta' e danno la caccia ai briganti vicini ai loro; i briganti assalgono i viaggiatori
    const F = W.fazioni, tutte = Object.values(F).flatMap((f) => f.citta), Gs = W.gruppi.soldati;
    ok(tutte.length === Object.keys(W.citta).length && new Set(tutte).size === tutte.length && tutte.every((c) => W.citta[c]) && Object.keys(F).every((f) => F[f].citta.includes(f) && /^#[0-9a-f]{6}$/i.test(F[f].colore)), 'fazioni: ogni città con una sola parte, la capitale con la sua, un colore ciascuna');
    const s0 = C.nuova('normale', 'lapo', 33), sol = s0.gruppi.filter((g) => g.tipo === 'soldati');
    ok(Object.keys(F).every((f) => sol.filter((g) => g.fazione === f).length === Gs.quanti) && sol.every((g) => F[g.fazione].citta.includes(g.da) && F[g.fazione].citta.includes(g.a)) && C.nomeGruppo(sol[0]) === `${Gs.nome} di ${F[sol[0].fazione].nome}` && C.fazioneGruppo(sol[0]) === sol[0].fazione, 'soldati: tanti per parte, tra le loro città');
    ok(s0.gruppi.filter((g) => W.gruppi[g.tipo].preda).every((g) => C.fazioneGruppo(g) === C.fazioneDi(g.da)) && s0.gruppi.filter(C.ostile).every((g) => !C.fazioneGruppo(g)), 'fazioni: i viaggiatori sono della città da cui partono, i briganti di nessuno');
    // tanti giorni: mai oltre il tetto, i soldati sempre fra le loro citta', e qualche viaggiatore finisce male
    const z = C.nuova('normale', 'lapo', 34); let sopra = 0, storti = 0, spariti = 0;
    for (let d = 0; d < 60; d++) { const prima = new Set(z.gruppi.filter((g) => W.gruppi[g.tipo].preda).map((g) => g.id)); C.giornata(z, 'riposa'); z.evento = null; z.incontro = null; z.inBattaglia = null;
      if (z.gruppi.filter((g) => !g.contratto && !C.fisso(g) && !(z.guerra && W.gruppi[g.tipo].per_fazione)).length > W.tetto_gruppi) sopra++; if (z.gruppi.some((g) => g.tipo === 'soldati' && !(F[g.fazione].citta.includes(g.a) && F[g.fazione].citta.includes(g.da)))) storti++;
      spariti += [...prima].filter((id) => !C.gruppo(z, id)).length; }
    ok(!sopra && !storti, 'mappa: mai più gruppi del tetto, i soldati restano fra le loro città'); ok(spariti > 0, `briganti: qualche viaggiatore assalito (${spariti} in 60 giorni)`);
    // uno scontro: un brigante accanto a dei villici fermi, fuori dalle zone sorvegliate; e dei soldati che gli danno la caccia
    const lontano = (z0) => { for (const st of m.strade) for (const c of st.celle) { const v = M.vicini(m, c).find((q) => m.passo[q] < Infinity && !m.zona[q] && !m.citta.has(q)); if (!m.zona[c] && !m.citta.has(c) && v != null && M.distanza(m, c, z0.cella) > 20) return [c, v]; } return null; };
    const prova = (seme, chi) => { const y = C.nuova('normale', 'lapo', seme), [c, v] = lontano(y), br = { ...y.gruppi.find(C.ostile), cella: c, sosta: chi === 'soldati' ? C.adesso(y) + 9 : 0, strada: [], banda: 'briganti', forza: 0, quanti: 5 }, ag = { ...y.gruppi.find((g) => g.tipo === chi), cella: v, sosta: C.adesso(y) + 9, strada: [] };
      y.gruppi = [br, ag]; C.passaTurno(y); return [y, br, ag]; };
    let mangiati = 0, battuti = 0, uno = 0; for (let i = 0; i < 40; i++) { const [y, br, vi] = prova(200 + i, 'villici'); uno += (!!C.gruppo(y, br.id)) !== (!!C.gruppo(y, vi.id)); mangiati += !C.gruppo(y, vi.id); }
    for (let i = 0; i < 40; i++) { const [y, br] = prova(300 + i, 'soldati'); battuti += !C.gruppo(y, br.id); }
    ok(uno === 40, 'scontro: dei due ne resta uno solo'); ok(mangiati >= 26, `scontro: i briganti di solito hanno la meglio sui villici (${mangiati} su 40)`); ok(battuti >= 24, `scontro: i soldati di solito disperdono i briganti (${battuti} su 40)`);
    { const y = C.nuova('normale', 'lapo', 35), [c, v] = lontano(y), vil = { ...y.gruppi.find((g) => g.tipo === 'villici'), cella: v, sosta: C.adesso(y) + 9, strada: [] }, f = C.fazioneGruppo(vil);
      const br = { ...y.gruppi.find(C.ostile), cella: c, sosta: C.adesso(y) + 9, strada: [] }, so = y.gruppi.find((g) => g.tipo === 'soldati' && g.fazione === f);
      const dove = m.strade.flatMap((st) => st.celle).find((q) => !m.citta.has(q) && M.distanza(m, q, c) === Gs.vista - 1 && M.percorso(m, q, c)); so.cella = dove; so.sosta = 0; so.strada = []; y.gruppi = [vil, br, so];
      const d0 = M.distanza(m, so.cella, br.cella); C.passaTurno(y); ok(!C.gruppo(y, br.id) || M.distanza(m, so.cella, br.cella) < d0, 'soldati: corrono contro il brigante vicino ai loro villici'); }
    // assaltare dei soldati: tutte le citta' della loro parte vi tengono il muso
    { const y = C.nuova('normale', 'lapo', 36); C.esci(y); const so = y.gruppi.find((g) => g.tipo === 'soldati'); y.gruppi = [so]; y.cella = M.vicini(m, so.cella).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); so.sosta = C.adesso(y) + 9;
      C.muovi(y, so.cella); const o = C.incontroOra(y); ok(o && !o.ostile && o.scelte.some((c) => c.id === 'attacca') && !o.scelte.some((c) => c.id === 'compra') && o.testo.includes(F[so.fazione].nome), 'soldati: si incontrano, ci si parla, si possono assaltare');
      ok(C.rispondi(y, 'attacca').battaglia && y.inBattaglia.banda === 'soldati' && F[so.fazione].citta.every((c) => C.malvisti(y, c)), 'soldati assaltati: tutta la loro parte vi tiene il muso'); }
    // i salvataggi: soldati di una parte che non c'e' si lasciano cadere; quelli di prima, senza soldati, li vedono arrivare
    { const y = C.nuova('normale', 'lapo', 37), j = JSON.parse(C.salva(y)), so = j.gruppi.find((g) => g.tipo === 'soldati'); so.fazione = 'siena'; const l = C.carica(JSON.stringify(j));
      ok(!l.gruppi.some((g) => g.id === so.id) && l.gruppi.filter((g) => g.tipo === 'soldati').length === Gs.quanti * Object.keys(F).length - 1, 'salvataggio: soldati di una parte che non c’è, via');
      j.gruppi = j.gruppi.filter((g) => g.tipo !== 'soldati'); const v = C.carica(JSON.stringify(j)); for (let d = 0; d < 6; d++) { C.giornata(v, 'riposa'); v.evento = null; v.incontro = null; v.inBattaglia = null; }
      ok(v.gruppi.some((g) => g.tipo === 'soldati'), 'salvataggio di prima: i soldati arrivano nei giorni dopo'); }
    // gli accampamenti dei briganti: nascosti nei boschi, fermi, mandano fuori le bande; distrutti, rinascono altrove
    const Ga = W.gruppi.accampamento, bosco = M.TERRENI.indexOf('bosco'), passa = (x, n) => { for (let d = 0; d < n; d++) { C.giornata(x, 'riposa'); x.evento = null; x.incontro = null; x.inBattaglia = null; } };
    { const y = C.nuova('normale', 'lapo', 40), cc = y.gruppi.filter(C.fisso);
      ok(cc.length === Ga.quanti && cc.every((c) => m.terreno[c.cella] === bosco && !m.strada[c.cella] && !m.zona[c.cella] && Object.values(m.dove).every((d) => M.distanza(m, d, c.cella) >= Ga.lontano))
        && cc.every((c) => cc.every((e) => e === c || M.distanza(m, e.cella, c.cella) >= Ga.distanti)), 'accampamenti: nei boschi, lontani dalle città, dalle strade e fra loro');
      ok(!C.visibili(y).some(C.fisso), 'accampamenti: all’inizio nessuno sa dove sono');
      const celle = cc.map((c) => c.cella).join(); y.gruppi = y.gruppi.filter((g) => g.tipo !== 'briganti'); passa(y, 2 * Ga.ogni + 1); const bb = y.gruppi.filter((g) => g.tipo === 'briganti');
      ok(y.gruppi.filter(C.fisso).map((c) => c.cella).join() === celle, 'accampamenti: non si muovono');
      ok(bb.length > 0 && bb.every((b) => cc.some((c) => c.cella === b.campo) && m.tane.includes(b.tana)), `accampamenti: le bande di briganti escono da lì (${bb.length} in ${2 * Ga.ogni + 1} giorni)`);
      y.gruppi = y.gruppi.filter((g) => g.tipo !== 'briganti' && !C.fisso(g)); y.rinascite = cc.map(() => y.giorno + 100); passa(y, 5);
      ok(!y.gruppi.some((g) => g.tipo === 'briganti' || C.fisso(g)), 'senza accampamenti non nascono briganti, finché non ne rinasce uno'); }
    { const y = C.nuova('normale', 'lapo', 41); C.esci(y); const c = y.gruppi.find(C.fisso); y.gruppi = [c];
      y.cella = M.vicini(m, c.cella).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); y.via = null; const r = C.passaTurno(y);
      ok(c.visto && C.visibili(y).includes(c) && !y.incontro && r.righe.some((t) => t.includes('accampamento')), 'accampamenti: si scoprono da vicino, e non tendono agguati');
      const qui = y.cella; y.cella = m.dove.perugia === qui ? m.dove.assisi : M.vicini(m, m.dove.perugia).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); C.passaTurno(y);
      ok(C.visibili(y).includes(c), 'accampamenti: una volta scoperti restano sulla mappa');
      y.cella = qui; C.muovi(y, c.cella); const o = C.incontroOra(y);
      ok(o && o.ostile && o.scelte.some((x) => x.id === 'combatti') && o.scelte.some((x) => x.id === 'lascia') && !o.scelte.some((x) => x.id === 'paga' || x.id === 'fuggi'), 'accampamenti: si attaccano o si lasciano stare');
      ok(C.rispondi(y, 'combatti').battaglia && y.inBattaglia.banda === 'accampamento' && C.nemici(y).length >= DATI.bande.accampamento.uomini.length, 'accampamenti: la battaglia, contro tutti quelli del covo');
      const fa = y.fama, f0 = y.fiorini, b = new R.Battaglia(y.inBattaglia.mappa, 1, 'normale', C.schieramento(y, y.inBattaglia.mappa), C.nemici(y)); b.vincitore = 0; const rb = C.dopoBattaglia(y, b);
      ok(!C.gruppo(y, c.id) && y.fama >= fa + Ga.fama && y.fiorini - f0 === rb.fiorini && rb.fiorini >= Ga.bottino[0] && y.rinascite.includes(y.giorno + Ga.rinasce), 'accampamenti: distrutti, bottino e fama; ne rinascerà un altro');
      const l = C.carica(C.salva(y)); ok(JSON.stringify(l.rinascite) === JSON.stringify(y.rinascite), 'salvataggio: si ricorda quando rinascono gli accampamenti');
      y.citta = 'panicale'; y.cella = m.dove.panicale; y.inBattaglia = null; y.bottino = null; passa(y, Ga.rinasce + 1);
      ok(y.gruppi.filter(C.fisso).length === Ga.quanti && !y.rinascite.length, 'accampamenti: dopo un po’ ne nasce uno nuovo'); }
    { const y = C.nuova('normale', 'lapo', 42), j = JSON.parse(C.salva(y)); j.gruppi = j.gruppi.filter((g) => !C.fisso(g)); delete j.rinascite; const v = C.carica(JSON.stringify(j));
      ok(Array.isArray(v.rinascite) && !v.gruppi.some(C.fisso), 'salvataggio di prima: senza accampamenti'); passa(v, 1); ok(v.gruppi.filter(C.fisso).length === Ga.quanti, 'salvataggio di prima: gli accampamenti nascono il giorno dopo'); }
    // la guerra: se ne parla, il giorno fissato si sceglie la parte, poi i soldati nemici danno la caccia, le porte nemiche sono chiuse,
    // le riserve finiscono, e la capitale nemica si prende d'assalto. Vinta, la partita finisce bene; passato il tempo, finisce male
    const Gg = W.guerra, battiQui = (y, chi) => { const b = new R.Battaglia(y.inBattaglia.mappa, 1, 'normale', C.schieramento(y, y.inBattaglia.mappa), C.nemici(y)); b.vincitore = chi; return C.dopoBattaglia(y, b); };
    ok(F.perugia.capitale === 'perugia' && F.assisi.capitale === 'assisi' && DATI.bande[Gg.guarnigione] && C.uominiBanda(Gg.guarnigione, 99).length >= Gg.mura + Gg.riserve && DATI.campi.tipi[Gg.campo] && DATI.eventi.guerra, 'guerra: dati ben fatti');
    { const y = C.nuova('normale', 'lapo', 50); y.giorno = Gg.giorno - Gg.avviso - 1; const ra = C.giornata(y, 'riposa');
      ok(ra.righe.some((t) => t.includes('affilano')) && !y.guerra && !y.evento, 'guerra: qualche giorno prima se ne parla');
      y.giorno = Gg.giorno - 1; y.evento = null; C.giornata(y, 'riposa'); ok(y.evento?.id === 'guerra' && C.eventoOra(y).scelte.length === 2, 'guerra: il giorno fissato si sceglie la parte');
      y.citta = 'gubbio'; y.cella = m.dove.gubbio; y.malvisti = { todi: y.giorno + 5 }; y.contratto = { tipo: 'messaggio', da: 'gubbio', meta: 'todi', banda: 'briganti', forza: 1, premio: 50, scadenza: y.giorno + 5 };
      const re = C.scegliEvento(y, 0);
      ok(y.guerra && y.guerra.parte === 'perugia' && y.guerra.nemico === 'assisi' && y.guerra.riserve === Gg.riserve && C.fineGuerra(y) === y.giorno + Gg.durata && C.daPrendere(y) === 'assisi', 'guerra: con Perugia, contro Assisi');
      ok(!y.citta && !y.contratto && !C.malvisti(y, 'todi') && re.righe.some((t) => t.includes('Assisi')), 'guerra: fuori dalle porte nemiche, contratti nemici annullati, la propria parte dimentica');
      ok(['perugia', 'assisi'].every((f) => y.gruppi.filter((g) => g.tipo === 'soldati' && g.fazione === f).length === Gg.pattuglie), 'guerra: più pattuglie per parte');
      const sp = y.gruppi.find((g) => g.fazione === 'perugia'), sa = y.gruppi.find((g) => g.fazione === 'assisi');
      ok(C.nemicoDi(y, sa) && !C.nemicoDi(y, sp) && C.contro(y, sa) && !C.contro(y, sp) && C.chiusa(y, 'foligno') && !C.chiusa(y, 'todi'), 'guerra: chi è nemico, quali porte sono chiuse');
      ok(!C.strada(y, m.dove.gubbio), 'guerra: davanti alle porte chiuse non si entra');
      y.cella = M.vicini(m, m.dove.foligno).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); y.gruppi = []; const rf = C.muovi(y, m.dove.foligno);
      ok(!y.citta && y.cella === m.dove.foligno && rf.righe.some((t) => t.includes('sbarrate')), 'guerra: le città nemiche hanno le porte sbarrate');
      y.citta = 'perugia'; y.cella = m.dove.perugia; y.offerte = null; y.contratto = null; passa(y, 1); ok(C.offerte(y).length && C.offerte(y).every((o) => !C.chiusa(y, o.meta)), 'guerra: nessun lavoro verso le città nemiche'); }
    { const y = C.nuova('normale', 'lapo', 51); y.giorno = Gg.giorno; y.evento = { id: 'guerra' }; C.scegliEvento(y, 0); C.esci(y); const [c, v] = lontano(y);
      const sa = y.gruppi.find((g) => g.fazione === 'assisi'); y.gruppi = [sa]; sa.cella = v; sa.strada = []; sa.sosta = 0; y.cella = c; y.via = null; C.passaTurno(y); const o = C.incontroOra(y);
      ok(o && o.ostile && o.loro && o.testo.includes('guerra') && o.scelte.some((x) => x.id === 'combatti') && !o.scelte.some((x) => x.id === 'paga'), 'guerra: i soldati nemici vi assalgono, e non si comprano');
      const f0 = y.fiorini; C.rispondi(y, 'combatti'); const rb = battiQui(y, 0);
      ok(!C.gruppo(y, sa.id) && y.fiorini - f0 === rb.fiorini && rb.righe.some((t) => t.includes(String(Gg.taglia))), 'guerra: per ogni pattuglia nemica, la taglia');
      y.inBattaglia = null; y.bottino = null; y.citta = 'perugia'; y.cella = m.dove.perugia; y.rinascite = [y.giorno + 100, y.giorno + 100]; y.gruppi = y.gruppi.filter((g) => g.fazione === 'perugia'); y.guerra.riserve = 2; passa(y, 5);
      ok(y.gruppi.filter((g) => g.fazione === 'assisi').length === 2 && y.guerra.riserve === 0, 'guerra: le pattuglie nemiche si rimpiazzano solo con le riserve');
      ok(C.difensori(y) === Gg.mura, 'guerra: finite le riserve, sulle mura restano quelli di guardia'); y.guerra.riserve = Gg.riserve; ok(C.difensori(y) === Math.min(C.uominiBanda(Gg.guarnigione, 99).length, Gg.mura + Gg.riserve), 'guerra: con le riserve, più difensori'); }
    { let una = 0; for (let k = 0; k < 10; k++) { const y = C.nuova('normale', 'lapo', 60 + k); y.giorno = Gg.giorno; y.evento = { id: 'guerra' }; C.scegliEvento(y, 0); C.esci(y); const [c, v] = lontano(y);
        const sp = y.gruppi.find((g) => g.fazione === 'perugia'), sa = y.gruppi.find((g) => g.fazione === 'assisi'); y.gruppi = [{ ...sp, cella: c, strada: [], sosta: C.adesso(y) + 9 }, { ...sa, cella: v, strada: [], sosta: C.adesso(y) + 9 }];
        y.cella = m.dove.orvieto === c ? m.dove.narni : m.dove.orvieto; C.passaTurno(y); una += y.gruppi.filter((g) => g.tipo === 'soldati').length === 1; }
      ok(una === 10, `guerra: le pattuglie delle due parti si danno addosso (${una} su 10)`); }
    { const y = C.nuova('normale', 'lapo', 52); y.giorno = Gg.giorno; y.evento = { id: 'guerra' }; C.scegliEvento(y, 0); C.esci(y); y.gruppi = []; y.visti = Object.keys(DATI.eventi);
      y.cella = M.vicini(m, m.dove.assisi).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); const ps = C.strada(y, m.dove.assisi); C.muovi(y, m.dove.assisi); const o = C.incontroOra(y);
      ok(ps && ps.assedio && !ps.entra && !y.citta && o && o.assedio === 'assisi' && o.testo.includes(String(C.difensori(y))) && o.scelte.some((x) => x.id === 'combatti') && o.scelte.some((x) => x.id === 'lascia'), 'guerra: sotto le mura di Assisi');
      const l = C.carica(C.salva(y)); ok(JSON.stringify(l.guerra) === JSON.stringify(y.guerra) && l.incontro?.assedio === 'assisi', 'salvataggio: la guerra e l’assedio si ricordano');
      ok(C.rispondi(y, 'combatti').battaglia && y.inBattaglia.banda === Gg.guarnigione && y.inBattaglia.quanti === C.difensori(y) && y.inBattaglia.motivo.tipo === 'assedio' && C.nemici(y).length === C.difensori(y), 'guerra: l’assalto alle mura, contro tutta la guarnigione');
      const z = C.carica(C.salva(y)); const rp = battiQui(z, 1); ok(!z.trionfo && (!z.finita || !z.uomini.length) && !rp.fine.includes('cade'), 'guerra: un assalto respinto non chiude la partita');
      const rv = battiQui(y, 0); ok(y.trionfo && y.finita.includes('Assisi cade') && rv.fine === y.finita, 'guerra: presa la città, la guerra è vinta e la partita finisce'); }
    { const y = C.nuova('normale', 'lapo', 53); y.giorno = Gg.giorno; y.evento = { id: 'guerra' }; C.scegliEvento(y, 1); y.citta = 'assisi'; y.cella = m.dove.assisi; y.giorno = C.fineGuerra(y); passa(y, 1);
      ok(y.guerra.parte === 'assisi' && y.finita && !y.trionfo && y.finita.includes('pace'), 'guerra: passato il tempo, la pace si fa senza di voi e la partita finisce');
      const j = JSON.parse(C.salva(y)); j.guerra.nemico = 'siena'; ok(C.carica(JSON.stringify(j)).guerra === null, 'salvataggio: una guerra con una parte che non c’è, via'); }
    // le tabarde: i soldati di ogni parte portano il loro stemma; il giocatore non le ha mai
    const PC = DATI.protezioni.corpi, TB = Object.keys(PC).filter((k) => PC[k].riservata), FIG = ['grifo', 'leone', 'croce'];
    ok(Object.keys(F).every((f) => TB.includes(C.tabardaDi(f))) && TB.every((k) => { const st = PC[k].stemma; return st && st.campo.length >= 1 && st.campo.length <= 2 && st.figure.length && st.figure.every((x) => FIG.includes(x.tipo) && /^#[0-9a-f]{6}$/i.test(x.colore) && (x.lato === undefined || x.lato === 0 || x.lato === 1)); }), 'tabarde: una per parte, con uno stemma ben fatto');
    ok(TB.every((k) => !JSON.stringify([DATI.compagnia, DATI.reclute, DATI.eventi, DATI.unita, DATI.migliorie]).includes(`"${k}"`)), 'tabarde: non si comprano, non vengono con le reclute, non escono dagli eventi');
    ok(Object.keys(PC).every((k) => [1, 2, 3, 4].every((gr) => !C.riservato('corpo', C.superiore('corpo', k, gr)))), 'tabarde: mai fra i pezzi migliori dei nemici');
    { const y = C.nuova('normale', 'lapo', 54); C.esci(y); const so = y.gruppi.find((g) => g.tipo === 'soldati'); y.gruppi = [so]; y.cella = M.vicini(m, so.cella).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); so.sosta = C.adesso(y) + 9;
      C.muovi(y, so.cella); C.rispondi(y, 'attacca'); ok(C.nemici(y).every((d) => d.corpo === C.tabardaDi(so.fazione)), 'tabarde: i soldati assaltati portano quella della loro parte');
      const E = DATI.compagnia.equipaggiamento, b0 = E.bottino; E.bottino = 100; const bt = new R.Battaglia(y.inBattaglia.mappa, 1, 'normale', C.schieramento(y, y.inBattaglia.mappa), C.nemici(y));
      for (const u of bt.uomini.filter((x) => x.squadra)) u.vita = 0; bt.vincitore = 0; const rb = C.dopoBattaglia(y, bt); E.bottino = b0; ok(rb.bottino.length && !rb.bottino.some((p) => C.riservato(p.tipo, p.id)), 'tabarde: dal bottino dei soldati restano fuori'); }
    { const y = C.nuova('normale', 'lapo', 55); C.esci(y); const mc = y.gruppi.find((g) => g.tipo === 'mercanti'); y.gruppi = [mc]; y.cella = M.vicini(m, mc.cella).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); mc.sosta = C.adesso(y) + 9;
      C.muovi(y, mc.cella); C.rispondi(y, 'attacca'); ok(C.nemici(y).every((d) => !C.riservato('corpo', d.corpo)), 'tabarde: le guardie delle carovane non le portano'); }
    { const y = C.nuova('normale', 'lapo', 56); y.giorno = Gg.giorno; y.evento = { id: 'guerra' }; C.scegliEvento(y, 1); C.esci(y); y.gruppi = []; y.visti = Object.keys(DATI.eventi);
      y.cella = M.vicini(m, m.dove.perugia).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); C.muovi(y, m.dove.perugia); C.rispondi(y, 'combatti');
      ok(C.nemici(y).every((d) => d.corpo === 'tabarda_perugia'), 'tabarde: anche la guarnigione sulle mura'); }
    { const y = C.nuova('normale', 'lapo', 57), j = JSON.parse(C.salva(y)); j.uomini[0].corpo = TB[0]; j.bagagli.push({ tipo: 'corpo', id: TB[1] }); const l = C.carica(JSON.stringify(j));
      ok(l && !l.uomini.some((u) => C.riservato('corpo', u.corpo)) && !l.bagagli.some((p) => C.riservato(p.tipo, p.id)), 'salvataggio: le tabarde dei soldati non restano alla compagnia'); }
    // il commercio: si compra dove una merce si fa, si vende dove la cercano
    const ME = W.merci, CI = W.citta;
    ok(Object.values(ME).every((x) => x.prezzo > 0 && x.nome && x.detto) && Object.values(CI).every((c) => [...c.produce, ...c.chiede].every((m) => ME[m]) && !c.produce.some((m) => c.chiede.includes(m))), 'commercio: ogni città fa e cerca merci che ci sono');
    ok(Object.keys(ME).every((m) => Object.values(CI).some((c) => c.chiede.includes(m))), 'commercio: ogni merce si vende bene da qualche parte');
    { const y = C.nuova('normale', 'lapo', 60); y.fiorini = 2000; const fa = Object.keys(CI).find((c) => CI[c].produce.includes('vino')), cerca = Object.keys(CI).find((c) => CI[c].chiede.includes('vino'));
      ok([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].every((g) => { y.giorno = 1 + g * 3; return C.prezzoMerce(y, fa, 'vino') < C.prezzoVendo(y, cerca, 'vino'); }), 'commercio: comprare dove si fa e vendere dove la cercano rende, ogni giorno');
      y.giorno = 5; y.citta = fa; const p0 = C.prezzoMerce(y, fa, 'vino'), f0 = y.fiorini; ok(C.compraMerce(y, 'vino') && y.merci.vino === 1 && y.fiorini === f0 - p0 && C.carico(y) === 1, 'commercio: si compra un carico');
      for (let i = 0; i < 5; i++) C.compraMerce(y, 'vino'); ok(C.prezzoMerce(y, fa, 'vino') > p0, 'commercio: a comprarne tanto, il prezzo sale');
      const f1 = y.fiorini; C.vendiMerce(y, 'vino'); ok(y.fiorini - f1 < p0 && y.merci.vino === 5, 'commercio: rivenderla dove la si è comprata non rende');
      for (let i = 0; i < 6; i++) C.passaGiorno(y); ok(!y.spaccio[fa], 'commercio: coi giorni il prezzo torna al solito');
      while (C.compraMerce(y, 'vino')); ok(C.carico(y) === C.caricoMax(y) && C.noMerce(y, 'vino') === 'I carri sono pieni', 'commercio: i carri hanno un limite');
      y.citta = null; ok(!C.compraMerce(y, 'vino') && !C.vendiMerce(y, 'vino'), 'commercio: fuori città non si compra né si vende');
      y.citta = cerca; const f2 = y.fiorini, n = y.merci.vino, pm = y.pagato.vino / n; ok(C.vendiMerce(y, 'vino') && y.fiorini - f2 > pm && y.merci.vino === n - 1 && Math.abs(y.pagato.vino / (n - 1) - pm) < 1, 'commercio: venduta dove la cercano, si guadagna; il prezzo medio pagato resta');
      const j = JSON.parse(C.salva(y)); j.merci.zafferano = 3; j.merci.vino = -2; j.spaccio.siena = { vino: 2 }; const l = C.carica(JSON.stringify(j)); ok(l && !l.merci.zafferano && !l.merci.vino && !l.spaccio.siena && !l.pagato.vino, 'salvataggio: merci e prezzi strani, via'); }
    // il carico: un contratto che occupa i carri, e si perde con la battaglia
    { let y = C.nuova('normale', 'lapo', 61), k = null; for (let g = 0; g < 60 && !k; g++) { y.giorno = 1 + g; y.offerte = null; y = C.carica(C.salva(y)); k = C.offerte(y).find((o) => o.tipo === 'carico'); }
      ok(k && ME[k.merce] && CI[k.meta].chiede.includes(k.merce) && C.testoContratto(k).titolo.includes(ME[k.merce].detto), 'carico: un contratto per portare una merce dove la cercano');
      if (k) { const i = C.offerte(y).indexOf(k); y.merci = { sale: C.caricoMax(y) - 2 }; ok(C.noAccetta(y, i) && !C.accetta(y, i), 'carico: se i carri sono pieni non si firma');
        y.merci = { sale: 4 }; y.pagato = { sale: 40 }; ok(C.accetta(y, i) && C.carico(y) === 4 + W.contratti.carico.carico, 'carico: firmato, occupa i carri');
        C.esci(y); const mc = y.gruppi.find((g) => g.tipo === 'mercanti'); y.gruppi = [mc]; y.cella = M.vicini(m, mc.cella).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); mc.sosta = C.adesso(y) + 9;
        C.muovi(y, mc.cella); C.rispondi(y, 'attacca'); battiQui(y, 1); ok(!y.contratto && y.merci.sale === 2 && y.pagato.sale === 20, 'carico: battuti, si perde il contratto e metà delle merci'); } }
    // l'accampamento: il consiglio dice dov'e', lo si brucia e si e' pagati
    { let y = C.nuova('normale', 'lapo', 62), k = null; for (const c of Object.keys(W.citta)) for (let g = 0; g < 20 && !k; g++) { y.giorno = 1 + g; y.citta = c; y.cella = m.dove[c]; y.offerte = null; y = C.carica(C.salva(y)); k = C.offerte(y).find((o) => o.tipo === 'accampamento'); }
      const ca = k && C.gruppo(y, k.campo); ok(ca && C.fisso(ca) && W.citta[k.meta] && Object.keys(W.citta).every((c) => M.distanza(m, m.dove[c], ca.cella) >= M.distanza(m, m.dove[k.meta], ca.cella)), 'accampamento: un contratto per il campo più vicino, presso la città più vicina a lui');
      if (ca) { const i = C.offerte(y).indexOf(k); ca.visto = false; ok(C.accetta(y, i) && ca.visto && ca.contratto && C.metaContratto(y) === ca.cella, 'accampamento: firmato, il campo si segna sulla mappa');
        const j = JSON.parse(C.salva(y)); j.gruppi = j.gruppi.filter((g) => g.id !== ca.id); ok(C.carica(JSON.stringify(j)).contratto === null, 'salvataggio: un contratto per un accampamento che non c’è più, via');
        C.esci(y); y.gruppi = [ca]; y.cella = M.vicini(m, ca.cella).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); const f0 = y.fiorini;
        C.muovi(y, ca.cella); C.rispondi(y, 'combatti'); ok(y.inBattaglia?.motivo.tipo === 'contratto', 'accampamento: si combatte per il contratto');
        const rb = battiQui(y, 0); ok(!y.contratto && !y.gruppi.includes(ca) && rb.premio === k.premio && y.fiorini - f0 >= k.premio + W.gruppi.accampamento.bottino[0] - C.pagaTotale(y) * 2, 'accampamento: bruciato, il premio e quello che c’è nelle capanne'); } }
    // sempre un lavoro alla portata: in ogni giro di offerte, almeno una contro la banda piu' debole che un contratto puo' avere
    { let y = C.nuova('normale', 'lapo', 71), tutte = true, giri = 0;
      const min = Math.min(...Object.values(W.contratti).map((t) => Math.min(...t.bande.map((b) => DATI.bande[b].forza))));
      for (const c of Object.keys(W.citta)) for (let g = 0; g < 8; g++) { y.giorno = 1 + g * 3; y.citta = c; y.cella = m.dove[c]; y.offerte = null; y = C.carica(C.salva(y)); const of = C.offerte(y); if (!of.length) continue; giri++; if (!of.some((o) => W.contratti[o.tipo].in_citta || DATI.bande[o.banda].forza <= min)) tutte = false; }
      ok(giri > 20 && tutte, 'offerte: sempre un lavoro contro la banda più debole, o una giornata di lavoro in città');
      ok(/^\d+( o \d+)? uomini$/.test(C.quantiDetto(y, 'predoni')) && C.quantiDetto(y, 'predoni').startsWith(String(C.quantiBanda(y, 'predoni', 0))), 'offerte: quanti uomini, in parole'); }
    // un evento lungo la strada non fa perdere la meta: finito, "Passa il turno" riprende il cammino
    { const y = C.nuova('normale', 'lapo', 76); y.gruppi = []; C.esci(y); const meta = M.regione().dove.orvieto, id = Object.keys(DATI.eventi).find((x) => !DATI.eventi[x].vicino && x !== 'guerra');
      C.muovi(y, meta); y.seguiti = [{ id, giorno: 0 }]; let n = 0; while (!y.evento && !y.citta && n++ < 12) { y.gruppi = []; C.passaTurno(y); y.inBattaglia = null; y.incontro = null; }
      const c = y.cella; ok(y.evento && y.via === meta, 'evento per strada: la meta resta'); y.evento = null; y.gruppi = []; C.passaTurno(y); ok(y.cella !== c && (y.via === meta || y.citta === 'orvieto'), 'finito l’evento, si riprende il cammino'); }
    // alla locanda la minestra e' compresa: i viveri restano nei carri e nessuno patisce la fame
    { const y = C.nuova('normale', 'lapo', 77); y.gruppi = []; y.viveri = 0; y.fame = 2; y.fiorini = 500; const f0 = y.fiorini, g0 = y.giorno; C.giornata(y, 'locanda');
      ok(y.giorno === g0 + 1 && y.viveri === 0 && y.fame === 0 && y.fiorini <= f0 - DATI.mondo.locanda * y.uomini.length && C.azioni(y).find((a) => a.id === 'locanda').conferma, 'locanda: si mangia senza viveri, e si chiede conferma');
      y.evento = null; y.inBattaglia = null; y.incontro = null; y.viveri = 0; y.fame = 0; C.giornata(y, 'riposa'); ok(y.fame === 1, 'senza locanda e senza viveri si patisce la fame'); }
    // gli eventi non tornano troppo presto: alla locanda (tre soli eventi) non se ne ripete uno prima che siano capitati gli altri due
    { const y = C.nuova('normale', 'lapo', 78); y.fiorini = 1e6; const visti = []; let n = 0;
      while (visti.length < 9 && n++ < 400) { y.gruppi = []; y.incontro = null; y.inBattaglia = null; if (y.evento) { if (DATI.eventi[y.evento.id].dove.includes('locanda')) visti.push(y.evento.id); y.evento = null; } C.giornata(y, 'locanda'); }
      ok(visti.length === 9 && visti.every((id, i) => i < 2 || new Set(visti.slice(i - 2, i + 1)).size === 3), 'eventi: alla locanda non si ripetono prima che siano capitati gli altri');
      const j = JSON.parse(C.salva(y)); j.recenti = { pioggia: 'x', volare: 3, mercante: 4 }; ok(JSON.stringify(C.carica(JSON.stringify(j)).recenti) === '{"mercante":4}', 'eventi recenti rovinati si lasciano cadere'); }
    // l'esito di un evento dice le cifre: fiorini, razioni, vita, fama, esperienza
    { const y = C.nuova('normale', 'lapo', 79); y.fiorini = 100; y.viveri = 30; y.evento = { id: 'mercante' }; const r = C.scegliEvento(y, 0);
      ok(r && r.conti.join() === '−15 fiorini,+12 razioni' && y.fiorini === 85 && y.viveri === 42, 'evento: le cifre dell’esito (' + r?.conti.join(' ') + ')');
      y.fiorini = 0; y.evento = { id: 'pellegrini' }; const r2 = C.scegliEvento(y, 1); ok(r2 && !r2.conti.length, 'evento senza cifre: niente conti'); }
    // le proposte di livello stanno nel ruolo: a chi combatte da vicino niente tiro, a chi tira niente mischia
    { const y = C.nuova('normale', 'lapo', 80), sp = y.uomini.find((u) => !DATI.armi[u.arma].distanza), bl = y.uomini.find((u) => DATI.armi[u.arma].distanza); let tiro = 0, mis = 0;
      for (let i = 0; i < 30; i++) { y.evento = null; y.inBattaglia = null; y.incontro = null; y.gruppi = []; y.fiorini = 1e5; y.viveri = 100; for (const u of [sp, bl]) { u.esperienza = C.serve(u) - 1; u.ferita = 0; u.letto = 0; } C.giornata(y, 'addestra'); }
      tiro = sp.scelte.flatMap((x) => x.opzioni).filter((o) => 'tiro' in o).length; mis = bl.scelte.flatMap((x) => x.opzioni).filter((o) => 'mischia' in o).length;
      ok(sp.scelte.length >= 20 && bl.scelte.length >= 20 && !tiro && !mis, 'livelli: niente tiro a chi combatte da vicino, niente mischia a chi tira'); }
    // il pedaggio si combatte sulla strada, dovunque la compagnia sia
    { const y = C.nuova('normale', 'lapo', 82); C.esci(y); y.evento = { id: 'pedaggio' }; C.scegliEvento(y, 1); ok(y.inBattaglia && R.generaCampo(y.inBattaglia.seme, y.inBattaglia.mappa).nome === 'Scontro sulla strada', 'il pedaggio: scontro sulla strada'); }
    // il mulino della mappa del tesoro non si trova dormendo in citta': aspetta che si esca
    { const y = C.nuova('normale', 'lapo', 81); y.seguiti = [{ id: 'tesoro_mulino', giorno: 0 }]; y.fiorini = 1e5; C.giornata(y, 'riposa'); ok(y.evento?.id !== 'tesoro_mulino' && y.seguiti.length === 1, 'il mulino non si trova in città');
      y.evento = null; C.esci(y); y.gruppi = []; let n = 0; while (y.evento?.id !== 'tesoro_mulino' && n++ < 6) { y.evento = null; y.inBattaglia = null; y.incontro = null; y.gruppi = []; C.passaTurno(y); } ok(y.evento?.id === 'tesoro_mulino', 'fuori dalle mura il mulino arriva'); }
    // i lavori della citta': una giornata, si e' pagati, non si combatte e non occupano il posto del contratto
    { const y = C.nuova('normale', 'lapo', 74); y.offerte = { citta: y.citta, giorno: y.giorno, lista: [{ tipo: 'lavori', da: y.citta, meta: y.citta, premio: 50, scadenza: y.giorno, lavoro: 0 }] };
      y.contratto = { tipo: 'messaggio', da: y.citta, meta: 'perugia', banda: 'predoni', forza: 1, premio: 60, scadenza: y.giorno + 9 }; const k = y.contratto, f0 = y.fiorini, g0 = y.giorno, t = C.testoContratto(y.offerte.lista[0]);
      ok(t.titolo === `${W.contratti.lavori.lavori[0].nome} a ${W.citta[y.citta].nome}` && !t.banda && C.noAccetta(y, 0) === '' && !C.accetta(y, 0), 'lavori: un titolo, niente banda, e non si firmano come un contratto');
      const r = C.lavora(y, 0); ok(r && y.giorno === g0 + 1 && y.contratto === k && !C.offerte(y).some((o) => o.tipo === 'lavori' && o.lavoro === 0 && o.premio === 50) && y.fiorini - f0 >= 50 - C.pagaTotale(y) - DATI.mondo.locanda * 0 - 1 && y.registro[0].includes('per 50 fiorini'), 'lavori: una giornata, pagata, e il contratto resta');
      ok(C.lavora(y, 99) === null, 'lavori: un\u2019offerta che non c\u2019è non si fa'); }
    // per ora nella compagnia non ci sono donne: Berta, nei salvataggi vecchi, diventa Berto
    { const j = JSON.parse(C.salva(C.nuova('normale', 'lapo', 75))), u = j.uomini.find((x) => x.id === 'berto'); u.id = 'berta'; u.nome = 'Berta'; const l = C.carica(JSON.stringify(j)), b = l.uomini.find((x) => x.id === 'berta');
      ok(b && b.nome === 'Berto' && b.volto === DATI.unita.berto.volto && !DATI.compagnia.eroe.volti.includes(DATI.unita.berto.volto), 'Berta diventa Berto, col suo volto'); }
    // chi resta fuori perche' i posti sono pochi si puo' far scendere in campo: passa davanti, e resta fuori l'ultimo
    { const y = C.nuova('normale', 'lapo', 72), n = C.postiIn(y); while (y.uomini.length <= n) y.uomini.push({ ...structuredClone(y.uomini[1]), id: 'altro' + y.uomini.length });
      const ul = y.uomini.at(-1); ok(!C.schierati(y, n).has(ul.id) && C.davanti(y, ul.id) && C.schierati(y, n).has(ul.id) && C.schierati(y, n).has(y.eroe) && !C.davanti(y, y.eroe), 'riserva: chi resta fuori passa davanti'); }
    // la campagna finisce con un incontro appena tentato: non resta in sospeso
    { const y = C.nuova('normale', 'lapo', 73); C.esci(y); const c = [...m.passo.keys()].find((i) => m.passo[i] < Infinity && !m.zona[i] && !m.citta.has(i) && M.vicini(m, i).some((q) => m.passo[q] < Infinity && !m.citta.has(q)));
      const br = { ...C.nuova('normale', 'lapo', 73).gruppi.find(C.ostile) }; br.cella = M.vicini(m, c).find((q) => m.passo[q] < Infinity && !m.citta.has(q)); br.calma = 0; br.sosta = 0; y.gruppi = [br]; y.cella = c; y.via = null;
      y.guerra = { parte: 'perugia', nemico: 'assisi', giorno: y.giorno - W.guerra.durata - 2, riserve: 1 }; y.turno = W.turni_al_giorno - 1; C.passaTurno(y);
      ok(y.finita && !y.incontro && !y.evento, 'fine della campagna: nessun incontro resta in sospeso'); }
  }
  // salvataggi
  const v7 = JSON.parse(C.salva(C.nuova('normale', 'lapo', 33))); v7.versione = 7; for (const k of ['cella', 'turno', 'pm', 'via', 'bersaglio', 'mosso', 'gruppi', 'prossimo', 'incontro', 'malvisti']) delete v7[k];
  Object.assign(v7, { citta: '', pos: { x: 2.35, y: 3.05 }, meta: 'perugia' }); const l7 = C.carica(JSON.stringify(v7));
  ok(l7.versione === C.VERSIONE && m.passo[l7.cella] < Infinity && l7.via === m.dove.perugia && l7.gruppi.length && !('pos' in l7) && !('meta' in l7), 'salvataggio della versione 7: dal lago alla riva, e il viaggio continua');
  const rot = JSON.parse(C.salva(s)); rot.gruppi.push({ id: 7, tipo: 'draghi', cella: 1 }); rot.incontro = { gruppo: 12345, loro: true }; rot.turno = 9; const lr = C.carica(JSON.stringify(rot));
  ok(!lr.gruppi.some((g) => g.tipo === 'draghi') && !lr.incontro && lr.turno === 0, 'gruppi e incontri rovinati si lasciano cadere');
  ok(JSON.stringify(C.carica(C.salva(z))) === JSON.stringify(z), 'il salvataggio con la mappa si rilegge uguale');
}
{ // le migliorie della compagnia: si comprano in citta', i gradi alti chiedono fama, ognuna fa quel che dice
  const MG = DATI.migliorie, W = DATI.mondo, m = M.regione(), s = C.nuova('normale', 'lapo', 41), tutte = Object.keys(MG.elenco);
  ok(Object.values(MG.elenco).every((x) => x.valori.length === MG.gradi.length && (!x.valori2 || x.valori2.length === x.valori.length) && x.nome && x.descr && x.effetto.includes('{v}') && (!x.valori2 || x.effetto.includes('{w}'))), 'migliorie: tre gradi ciascuna, coi testi');
  ok(C.migliorie(s).length === tutte.length && C.migliorie(s).every((x) => x.grado === 0 && x.prossimo && x.prossimo.prezzo > 0), 'all’inizio nessuna miglioria');
  s.fiorini = 0; ok(C.noMiglioria(s, 'marcia') === 'Non bastano i fiorini' && !C.migliora(s, 'marcia'), 'senza fiorini non si compra');
  s.fiorini = 5000; const f0 = s.fiorini, pr = C.migliorie(s).find((x) => x.id === 'marcia').prossimo.prezzo, mv = C.movimento(s);
  ok(C.migliora(s, 'marcia') && s.fiorini === f0 - pr && C.grado(s, 'marcia') === 1 && C.movimento(s) === mv + MG.elenco.marcia.valori[0] && s.registro[0].includes('guide e cavalli I'), 'guide e cavalli: più movimento, e resta scritto');
  ok(C.noMiglioria(s, 'marcia').startsWith('Serve più fama') && !C.migliora(s, 'marcia'), 'il secondo grado chiede fama');
  s.fama = 100; ok(C.migliora(s, 'marcia') && C.migliora(s, 'marcia') && C.noMiglioria(s, 'marcia') === 'Al massimo' && !C.migliora(s, 'marcia') && C.grado(s, 'marcia') === 3 && !C.migliorie(s).find((x) => x.id === 'marcia').prossimo, 'tre gradi, non di più');
  C.esci(s); ok(C.noMiglioria(s, 'esploratori') === 'Si comprano in città' && !C.migliora(s, 'esploratori'), 'fuori dalle mura non si comprano');
  // gli effetti: la stessa compagnia con e senza tutte le migliorie al massimo
  const tre = Object.fromEntries(tutte.map((k) => [k, 3])), coppia = (seme) => { const a = C.nuova('normale', 'lapo', seme), b = C.nuova('normale', 'lapo', seme); b.migliorie = { ...tre }; return [a, b]; };
  let [a, b] = coppia(43); C.esci(a); C.esci(b); a.gruppi = []; b.gruppi = [];
  const lontana = (() => { for (let i = 0; i < m.n; i++) if (M.distanza(m, i, a.cella) === W.vista + 5 && m.passo[i] < Infinity) return i; return -1; })();
  const br = { ...C.nuova('normale', 'lapo', 44).gruppi.find((g) => g.tipo === 'briganti'), cella: lontana, svelato: 0 }; a.gruppi = [br]; b.gruppi = [{ ...br }];
  ok(!C.visibili(a).length && C.visibili(b).length === 1 && C.vista(a) === W.vista && C.vista(b) === W.vista + MG.elenco.esploratori.valori[2], 'esploratori: i gruppi si vedono da più lontano');
  ok(C.consumo(a) === a.uomini.length && C.consumo(b) < C.consumo(a), 'salmerie: si mangia meno');
  ok(C.fuga(b, br) > C.fuga(a, br) && C.pedaggio(br, b) < C.pedaggio(br, a), 'astuzia e trattativa: fughe più facili, pedaggi più bassi');
  for (const x of [a, b]) { x.uomini[1].ferita = 40; x.viveri = 100; C.passaGiorno(x); }
  ok(b.uomini[1].ferita < a.uomini[1].ferita, 'cerusico: le ferite guariscono prima');
  ok(C.schieramento(b, 'guado')[0].coraggio === C.schieramento(a, 'guado')[0].coraggio + MG.elenco.stendardo.valori2[2], 'stendardo: più coraggio in battaglia');
  { const P = DATI.campi.schieramento.posti, ext = (x, n) => { for (let i = 0; x.uomini.length < n; i++) x.uomini.push({ ...x.uomini[1], id: 'altro' + i, nome: 'Altro ' + i, riserva: false }); };
    ext(a, 10); ext(b, 10); ok(C.postiIn(a, 'aperto') === P && C.postiIn(b, 'aperto') === P + MG.elenco.stendardo.valori[2] && C.postiIn(b, 'guado') === DATI.mappe.guado.noi.length, 'stendardo: più posti nei campi generati (non in quelli fissi)');
    ok(C.schieramento(a, 'aperto').length === P && C.schieramento(b, 'aperto').length === P + MG.elenco.stendardo.valori[2], 'stendardo: con dieci uomini, in campo ne scendono di più');
    const bb = new R.Battaglia('selva', 5, 'normale', C.schieramento(b, 'selva'), C.schieramento(a, 'selva')); ok(bb.vivi(0).length === P + MG.elenco.stendardo.valori[2] && bb.vivi(1).length === P, 'stendardo: il campo ha un posto per ognuno'); }
  ok(C.azioni(b).find((x) => x.id === 'addestra').descr.includes(`+${W.addestramento + MG.elenco.addestratore.valori[2]}`), 'maestro d’armi: l’addestramento rende di più');
  [a, b] = coppia(45); b.offerte = null; b = C.carica(C.salva(b)); ok(C.offerte(a).length && C.offerte(a).every((k, i) => C.offerte(b)[i].premio > k.premio), 'trattativa: contratti pagati meglio');
  { // le bande: i loro uomini piu' i rinforzi che la fama attira; il numero si decide una volta (gruppo o battaglia) e non cambia
    const B = DATI.bande, ogni = DATI.compagnia.fama.rinforzi_ogni;
    ok(Object.values(B).every((x) => (x.rinforzi || []).every((u) => DATI.unita[u]) && x.uomini.length + (x.rinforzi || []).length <= 9), 'bande: rinforzi veri, mai più di nove uomini');
    const z = C.nuova('normale', 'lapo', 71), base = B.briganti.uomini.length, tutti = base + B.briganti.rinforzi.length;
    z.fama = 0; const q0 = [0, 1].map((d) => C.quantiBanda(z, 'briganti', d)); z.fama = ogni * 2; const q2 = C.quantiBanda(z, 'briganti', 0); z.fama = 1000; const qm = [0, 1].map((d) => C.quantiBanda(z, 'briganti', d));
    ok(q0[0] === base && q0[1] === base && q2 === base + 2 && C.quantiBanda(z, 'briganti', 1) === tutti && qm.every((x) => x === tutti), 'bande: senza fama i soliti, con la fama arrivano rinforzi, fino a tutti');
    z.fama = ogni * 2; const p = C.preparaBattaglia(z, 'aperto', 'briganti'), ne = C.nemici(z); ok(ne.length === p.quanti && ne.every((d, i) => d.id.startsWith(C.uominiBanda('briganti', 99)[i])) && JSON.stringify(ne) === JSON.stringify(C.nemici(C.carica(C.salva(z)))), 'bande: in battaglia tanti quanti deciso, anche dopo il salvataggio');
    const g = z.gruppi.find((x) => x.tipo === 'briganti'); ok(Number.isInteger(g.quanti) && C.quantiGruppo(z, g) === g.quanti, 'bande: ogni gruppo sa quanti uomini ha');
    const j = JSON.parse(C.salva(z)); j.inBattaglia.quanti = 40; j.gruppi.find((x) => x.id === g.id).quanti = 'tanti'; delete j.gruppi.find((x) => x.tipo === 'mercanti').quanti; const l = C.carica(JSON.stringify(j));
    ok(!('quanti' in l.inBattaglia) && !('quanti' in l.gruppi.find((x) => x.id === g.id)) && C.nemici(l).length === base && C.quantiGruppo(l, l.gruppi.find((x) => x.tipo === 'mercanti')) >= B.carovana.uomini.length, 'bande: numeri sbagliati o mancanti nel salvataggio si rifanno');
    const pf = (n) => { const y = C.nuova('normale', 'lapo', 72); y.fama = 0; C.preparaBattaglia(y, 'aperto', 'briganti', null, 0, n); const bt = new R.Battaglia('aperto', 1, 'normale', C.schieramento(y, 'aperto'), C.nemici(y)); bt.vincitore = 0; return C.dopoBattaglia(y, bt).fiorini; };
    ok(pf(tutti) > pf(base), 'bande: più rinforzi, più fiorini nel bottino'); }
  // i salvataggi: quelli della versione 8 non hanno migliorie, quelli rovinati tengono solo quel che ha senso
  const v8 = JSON.parse(C.salva(C.nuova('normale', 'lapo', 46))); v8.versione = 8; delete v8.migliorie; const n8 = C.carica(JSON.stringify(v8));
  ok(n8.versione === C.VERSIONE && JSON.stringify(n8.migliorie) === '{}', 'salvataggio della versione 8: nessuna miglioria');
  const rv = JSON.parse(C.salva(s)); rv.migliorie = { marcia: 7, magia: 2, esploratori: 'x', cerusico: -1 }; ok(JSON.stringify(C.carica(JSON.stringify(rv)).migliorie) === '{"marcia":3}', 'migliorie rovinate si lasciano cadere');
  ok(JSON.stringify(C.carica(C.salva(s))) === JSON.stringify(s), 'il salvataggio con le migliorie si rilegge uguale');
}
console.log(`${n} controlli, ${no} falliti`);
{ // campagne simulate: quaranta giorni giocati dal computer. In citta' compra viveri e prende il primo contratto; poi va dove dice il contratto.
  // Riposa (o va alla locanda) se meno di quattro sono in piedi; caccia se mancano i viveri; agli eventi sceglie la prima risposta possibile, poi decide di nuovo dove andare.
  // Ogni difficolta' si gioca tre volte con gli stessi semi: senza reclute ne' inventario; con il computer che ingaggia (in citta', finche' non
  // riempie i posti in battaglia, il migliore che si puo' permettere tenendo da parte 60 fiorini) e compra lo stendardo quando avanzano 150 fiorini; e in piu' con l'inventario: da' agli uomini le corazze migliori
  // dei bagagli, in citta' con piu' di 250 fiorini compra alla bottega quel che serve e vende il resto.
  const K = Math.max(10, Math.round((+(process.argv[2] || 300)) / 10)), GG = 40;
  const armatura = (t, id) => C.pezzo(t, id)?.armatura || 0;
  const vesti = (s) => { // a ognuno il corpo e l'elmo piu' robusti dei bagagli, e uno scudo a chi non ne ha e puo' reggerlo
    for (const u of s.uomini) for (const t of ['corpo', 'elmo', 'scudo']) { const i = s.bagagli.map((p, j) => j).filter((j) => s.bagagli[j].tipo === t && !C.noEquipaggia(s, u.id, j) && (t === 'scudo' ? !u.scudo : armatura(t, s.bagagli[j].id) > armatura(t, u[t]))).sort((a, b) => armatura(t, s.bagagli[b].id) - armatura(t, s.bagagli[a].id))[0]; if (i !== undefined) C.equipaggia(s, u.id, i); } };
  for (const df of Object.keys(DATI.difficolta)) for (const [recluta, arma] of [[false, false], [true, false], [true, true]]) {
    let passi = 0, incontri = 0, bat = 0, vin = 0, morti = 0, oro = 0, sciolte = 0, ferme = 0, liv = 0, tal = 0, fatti = 0, persi = 0, via = 0, fame = 0, uomini = 0, presi = 0, spesi = 0, nome = 0, comprati = 0, venduti = 0, stendardi = 0;
    for (let i = 0; i < K; i++) {
      const s = C.nuova(df, 'lapo', i + 1);
      const combatti = () => { const p = s.inBattaglia, b = gioca(new R.Battaglia(p.mappa, p.seme, df, C.schieramento(s, p.mappa), C.nemici(s))); if (b.vincitore < 0) { ferme++; b.vincitore = 1; } bat++; vin += b.vincitore === 0; const r = C.dopoBattaglia(s, b); C.prendiTutto(s); C.lascia(s); if (r.premio && p.motivo?.tipo === 'contratto') fatti++; };
      while (s.giorno <= GG && !s.finita) {
        for (const u of s.uomini) while (u.scelte.length) { if (u.scelte[0].tipo === 'livello') liv++; else tal++; C.scegliProposta(s, u.id, 0); }
        if (s.evento) { C.scegliEvento(s, C.eventoOra(s).scelte.findIndex((c) => !c.no)); s.via = null; s.bersaglio = null; continue; } // dopo un evento il computer sceglie di nuovo dove andare (la meta, nel gioco, resta)
        if (s.inBattaglia) { combatti(); continue; }
        const k = s.contratto, prima = s.fiorini;
        if (s.citta && !s.incontro) { if (s.viveri < 20) C.compra(s, Math.min(30, Math.floor(s.fiorini / 2 / DATI.mondo.prezzo_viveri))); if (!k && C.offerte(s).length) C.accetta(s, 0); }
        if (arma) { vesti(s); if (s.citta) {
          for (let i = C.bottega(s).length - 1; i >= 0; i--) { const p = C.bottega(s)[i]; if (s.fiorini > 250 && p.tipo !== 'arma' && s.uomini.some((u) => (p.tipo === 'scudo' ? !u.scudo && !C.pezzo('arma', u.arma).due_mani : armatura(p.tipo, p.id) > armatura(p.tipo, u[p.tipo]))) && C.compraPezzo(s, i)) comprati++; }
          vesti(s); while (s.bagagli.length) { C.vendi(s, 0); venduti++; } } }
        if (recluta && s.citta && !s.incontro && !C.noMiglioria(s, 'stendardo') && s.fiorini - C.migliorie(s).find((x) => x.id === 'stendardo').prossimo.prezzo >= 150 && C.migliora(s, 'stendardo')) stendardi++;
        if (recluta && s.citta && !s.incontro) while (s.uomini.length < C.postiIn(s)) {
          const l = C.reclute(s), i = l.map((d, j) => j).filter((j) => !C.noIngaggio(s, j) && l[j].costo <= s.fiorini - 60).sort((a, b) => l[b].costo - l[a].costo)[0];
          if (i === undefined) break; spesi += l[i].costo; C.ingaggia(s, i); presi++;
        }
        const g0 = s.giorno, r = pilota(s); passi++;
        if (r && r.righe.some((x) => x.includes('scaduto'))) persi++; if (s.fame && s.giorno !== g0) fame++; if (r?.incontro) incontri++;
      }
      morti += s.caduti.length; oro += s.fiorini; sciolte += !!s.finita; via += s.disertori.length; uomini += s.uomini.length; nome += s.fama;
    }
    console.log(`campagna ${df} ${arma ? 'con reclute e inventario' : recluta ? 'con reclute' : 'senza'} (${GG} giorni): ${recluta ? `ingaggiati ${(presi / K).toFixed(1)} per ${Math.round(spesi / K)} fiorini, gradi di stendardo ${(stendardi / K).toFixed(1)}, ` : ''}${arma ? `pezzi comprati ${(comprati / K).toFixed(1)} e venduti ${(venduti / K).toFixed(1)}, ` : ''}${(bat / K).toFixed(1)} battaglie, vinte ${((100 * vin) / Math.max(1, bat)).toFixed(0)}%, contratti compiuti ${(fatti / K).toFixed(1)} e scaduti ${(persi / K).toFixed(1)}, fiorini ${Math.round(oro / K)}, fama ${Math.round(nome / K)}, giorni di fame ${(fame / K).toFixed(1)}, disertori ${(via / K).toFixed(1)}, morti ${(morti / K).toFixed(1)}, uomini alla fine ${(uomini / K).toFixed(1)}, livelli ${(liv / K).toFixed(1)}, talenti ${(tal / K).toFixed(1)}, sciolte ${sciolte}/${K}, bloccate ${ferme}, incontri sulla mappa ${(incontri / K).toFixed(1)}${passi / K > 3000 ? ' TROPPI PASSI' : ''}`);
  }
}
// ---- equilibrio: computer contro computer
const N = +(process.argv[2] || 300);
for (const id of mappe) for (const df of ['facile', 'normale', 'dura']) {
  let vinte = 0, giri = 0, ferme = 0, sup = 0, fug = [0, 0], col = [0, 0]; const cad = {}, dan = {};
  for (let i = 0; i < N; i++) { const b = new R.Battaglia(id, i + 1, df); b.inizia(); let g = 0; while (b.vincitore < 0 && g++ < 5000) { if (!R.IA.agisci(b) && b.attivo.inCampo) b.fineTurno(); b.avanzaSeMorto(); for (const x of b.prendi()) { if (x.t === 'colpo') { col[0]++; col[1] += x.preso; dan[x.u.id] = (dan[x.u.id] || 0) + x.vita + x.armatura * 0.4; } if (x.t === 'morte') cad[x.u.id] = (cad[x.u.id] || 0) + 1; } }
    if (b.vincitore < 0) ferme++; if (b.vincitore === 0) { vinte++; sup += b.vivi(0).length; } giri += b.round; for (const u of b.uomini) if (u.fuori) fug[u.squadra]++; }
  console.log(`${id} ${df}: vinte ${((100 * vinte) / N).toFixed(0)}%, round ${(giri / N).toFixed(1)}, superstiti ${(sup / vinte).toFixed(1)}, a segno ${((100 * col[1]) / col[0]).toFixed(0)}%, bloccate ${ferme}, scappati ${(fug[0] / N).toFixed(1)} dei nostri e ${(fug[1] / N).toFixed(1)} dei loro`);
  console.log('   ' + Object.keys(DATI.unita).map((k) => `${k} ${Math.round((dan[k] || 0) / N)}/${Math.round((100 * (cad[k] || 0)) / N)}%`).join('  '));
}
process.exit(no ? 1 : 0);
