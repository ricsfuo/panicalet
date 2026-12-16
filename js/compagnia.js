// La compagnia tra una battaglia e l'altra: chi c'e', ferite, giorni, fiorini, salvataggi.
// Come regole.js non tocca pagina, tela o tempo: lo stato e' un oggetto semplice che si salva in JSON.
import { DATI } from './regole.js';

export const VERSIONE = 7;
const STATS = ['vita', 'fatica', 'iniziativa', 'mischia', 'tiro', 'difesa', 'coraggio'], EXTRA = ['difesaScudo', 'tenutaScudo', 'danno'];
export const NOMI = { vita: 'vita', fatica: 'fatica', iniziativa: 'iniziativa', mischia: 'mischia', tiro: 'tiro', difesa: 'difesa', coraggio: 'coraggio', difesaScudo: 'difesa dello scudo', tenutaScudo: 'tenuta dello scudo', danno: 'danni' };
/** Un effetto in parole: "+4 difesa, +15% danni". */
export const descrivi = (e) => Object.entries(e).map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)}${k === 'danno' ? '%' : ''} ${NOMI[k] || k}`).join(', ');

/** Numero a caso tra a e b, dal dado del salvataggio: la stessa compagnia da' sempre gli stessi esiti. */
function caso(s, a, b) {
  s.dado = (s.dado + 0x6d2b79f5) | 0; let t = Math.imul(s.dado ^ (s.dado >>> 15), 1 | s.dado); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return a + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a + 1));
}
const scegli = (s, v) => v[caso(s, 0, v.length - 1)];
export const giorni = (n) => `${n} ${n === 1 ? 'giorno' : 'giorni'}`;
function scrivi(s, t) { s.registro.unshift(t); s.registro.length = Math.min(s.registro.length, DATI.compagnia.registro_max); }

/** Il nome della compagnia: spazi in ordine, non vuoto, non troppo lungo. */
export const NOME_MAX = 30;
export const pulisciNome = (n) => String(n ?? '').replace(/\s+/g, ' ').replace(/(\p{L})'/gu, '$1’').trim().slice(0, NOME_MAX).trim();
/** Un nome da proporre, preso dall'elenco dei dati: r tra 0 e 1. */
export const nomeACaso = (r = Math.random()) => { const v = DATI.compagnia.nomi; return v[Math.min(v.length - 1, Math.floor(r * v.length))]; };
/** Cambia il nome della compagnia. False se il nome nuovo e' vuoto. */
export function rinomina(s, n) { const x = pulisciNome(n); if (!x) return false; s.nome = x; return true; }
/** Una compagnia appena fondata. L'eroe e' l'uomo che guidi nel modo "solo il mio eroe" e, a Dura, quello senza cui si scioglie. */
export function nuova(difficolta = 'normale', chi = '', seme = (Math.random() * 2 ** 32) >>> 0, nome = '') {
  const C = DATI.compagnia, f = C.fondatori, W = DATI.mondo, p = W.citta[W.partenza];
  const s = {
    versione: VERSIONE, nome: pulisciNome(nome) || nomeACaso(((seme >>> 0) % 997) / 997), difficolta: DATI.difficolta[difficolta] ? difficolta : 'normale', dado: seme | 0, giorno: 1, fiorini: C.fiorini_iniziali, eroe: f.includes(chi) ? chi : f[0],
    uomini: f.map((id) => ({ ...DATI.unita[id], id, ferita: 0, letto: 0, ferite: [], battaglie: 0, esperienza: 0, arti: {}, talenti: [], scelte: [], pozione: '' })),
    caduti: [], registro: [], battaglie: 0, vinte: 0, inBattaglia: null, finita: '',
    ...mondoNuovo(), reclute: null, reclutati: 0, fama: 0, bagagli: [], bottega: null,
  };
  s.registro.push(`Giorno 1: a ${p.nome} nasce la ${/^compagnia\b/i.test(s.nome) ? s.nome : `compagnia «${s.nome}»`}.`);
  aggiornaOfferte(s); aggiornaReclute(s); aggiornaBottega(s); return s;
}
/** La parte del salvataggio che riguarda il mondo: dove si e', viveri, contratti, eventi in sospeso. */
function mondoNuovo() { const W = DATI.mondo, p = W.citta[W.partenza]; return { viveri: W.viveri_iniziali, pos: { x: p.x, y: p.y }, citta: W.partenza, meta: '', contratto: null, offerte: null, evento: null, fame: 0, senzaPaga: 0, disertori: [] }; }

// ---------------------------------------------------------------- uomini
/** Un'arte conta solo con l'arma giusta (o con lo scudo, per l'arte dello scudo): vale per la pratica, il bonus e i talenti. */
export function arteVale(sc, k) { const a = DATI.arti[k]; return !!a && (!a.armi || a.armi.includes(sc.arma)) && (!a.scudo || !!sc.scudo); }
/** Il talento con questo id, con l'arte e la soglia a cui si prende. */
export function talento(id) {
  for (const [arte, a] of Object.entries(DATI.arti)) for (const [soglia, v] of Object.entries(a.talenti)) { const t = v.find((x) => x.id === id); if (t) return { ...t, arte, soglia: +soglia }; }
  return null;
}
/** Il bonus continuo di un'arte: ogni tanti punti, l'effetto una volta. */
export function bonusArte(sc, k) { const a = DATI.arti[k], n = Math.floor((sc.arti[k] || 0) / a.ogni), e = {}; if (n) for (const [x, v] of Object.entries(a.effetto)) e[x] = v * n; return e; }
/** Quanto cambiano le caratteristiche: ferite permanenti, arti e talenti (questi ultimi due solo con l'arma giusta). */
export function effetto(sc) {
  const e = {}, metti = (o) => { for (const [k, v] of Object.entries(o)) e[k] = (e[k] || 0) + v; };
  for (const f of sc.ferite) metti(DATI.compagnia.ferite_permanenti[f].effetto);
  for (const k of Object.keys(sc.arti)) if (arteVale(sc, k)) metti(bonusArte(sc, k));
  for (const id of sc.talenti) { const t = talento(id); if (t && arteVale(sc, t.arte)) metti(t.effetto); }
  return e;
}
/** La scheda come scende in campo: con ferite, arti, talenti e la vita che ancora manca. */
export function perBattaglia(sc) {
  const e = effetto(sc), d = { ...sc }; for (const k of STATS) if (e[k]) d[k] = Math.max(1, d[k] + e[k]);
  for (const k of EXTRA) d[k] = e[k] || 0;
  d.ferita = Math.max(0, Math.min(d.vita - 1, sc.ferita)); return d;
}
/** Esperienza che serve per il prossimo livello. */
export const serve = (sc) => DATI.compagnia.esperienza.base + DATI.compagnia.esperienza.per_livello * sc.livello;
function aumenti(s) { const A = DATI.compagnia.aumenti, k = Object.keys(A), a = scegli(s, k); let b = a; while (b === a) b = scegli(s, k); return [a, b].map((x) => ({ [x]: caso(s, ...A[x]) })); }
/** Esperienza e arti da quello che l'uomo u ha fatto in battaglia; v e' la sua riga del resoconto. Livelli e soglie lasciano una scelta da fare. */
function impara(s, sc, u, vinta, v) {
  const E = DATI.compagnia.esperienza, f = u.fatti;
  // chi scappa prende meta' esperienza; chi se ne va senza aver mai combattuto, nessuna
  const combatte = Object.entries(f).some(([k, n]) => k !== 'passi' && n > 0);
  let xp = E.battaglia + (vinta ? E.vittoria : 0) + f.colpi * E.colpo + f.uccisi * E.uccisione; if (u.fuori) xp *= combatte ? E.scappato : 0;
  v.esperienza = Math.round(xp); v.arti = {}; v.livelli = 0; v.talenti = 0;
  for (const [k, a] of Object.entries(DATI.arti)) {
    if (!arteVale(sc, k)) continue; let p = 0; for (const [x, n] of Object.entries(a.pratica)) p += (f[x] || 0) * n; p = Math.round(p); if (!p) continue;
    const prima = sc.arti[k] || 0; sc.arti[k] = prima + p; v.arti[k] = p;
    for (const so of Object.keys(a.talenti).map(Number).sort((x, y) => x - y)) if (prima < so && sc.arti[k] >= so) { sc.scelte.push({ tipo: 'talento', arte: k, soglia: so }); v.talenti++; }
  }
  v.livelli = cresci(s, sc, v.esperienza);
}
/** Aggiunge esperienza; a ogni livello resta una scelta da fare. Restituisce quanti livelli ha preso. */
function cresci(s, sc, xp) {
  let n = 0; sc.esperienza += xp;
  while (sc.esperienza >= serve(sc)) { sc.esperienza -= serve(sc); sc.livello++; n++; sc.scelte.push({ tipo: 'livello', livello: sc.livello, opzioni: aumenti(s) }); }
  return n;
}
/** La prossima scelta di un uomo, pronta da mostrare: titolo e due proposte. Null se non ce ne sono. */
export function proposta(sc) {
  const c = sc.scelte[0]; if (!c) return null;
  if (c.tipo === 'livello') return { titolo: `Livello ${c.livello}`, voci: c.opzioni.map((o) => ({ nome: descrivi(o), descr: '' })) };
  const a = DATI.arti[c.arte]; return { titolo: `${a.nome}, ${c.soglia} punti`, voci: a.talenti[c.soglia].map((t) => ({ nome: t.nome, descr: descrivi(t.effetto) + (a.con ? `, ${a.con}` : '') })) };
}
/** Sceglie la proposta i per la prossima scelta dell'uomo id. */
export function scegliProposta(s, id, i) {
  const sc = s.uomini.find((x) => x.id === id), c = sc?.scelte[0]; if (!c) return false;
  if (c.tipo === 'livello') { const o = c.opzioni[i]; if (!o) return false; for (const [k, n] of Object.entries(o)) sc[k] += n; }
  else { const t = DATI.arti[c.arte].talenti[c.soglia][i]; if (!t) return false; sc.talenti.push(t.id); }
  sc.scelte.shift(); return true;
}
export const vitaMax = (sc) => perBattaglia(sc).vita;
export const pronti = (s) => s.uomini.filter((u) => !u.letto);
export const eroe = (s) => s.uomini.find((u) => u.id === s.eroe) || null;
/** Chi scende in campo, nei posti della mappa: l'eroe se e' in piedi, poi gli altri in ordine, chi e' in riserva per ultimo. */
export function schieramento(s, mappa) {
  const n = DATI.mappe[mappa].noi.length, p = pronti(s), primi = new Set([...new Set([...p.filter((u) => u.id === s.eroe), ...p.filter((u) => !u.riserva), ...p])].slice(0, n));
  return p.filter((u) => primi.has(u)).map(perBattaglia);
}
/** Mette in riserva un uomo, o lo rimette tra chi combatte. In riserva scende in campo solo se mancano gli altri. */
export function riserva(s, id) { const u = s.uomini.find((x) => x.id === id); if (!u || u.id === s.eroe) return false; u.riserva = !u.riserva; return true; }
/** Come sta, in poche parole. */
export function salute(sc) { const m = vitaMax(sc); return sc.letto ? `A letto, ${giorni(sc.letto)}` : sc.ferita ? `Vita ${m - sc.ferita}/${m}` : 'In forze'; }

// ---------------------------------------------------------------- il mondo: citta', viaggi, contratti
export const citta = (id) => DATI.mondo.citta[id];
const mappe = () => Object.keys(DATI.mappe).filter((k) => k !== 'leggenda');
const lontano = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Giorni di cammino da dove si e' (o dalla citta' da) fino alla citta' id. */
export const giorniPer = (s, id, da = null) => Math.max(1, Math.ceil(lontano(da ? citta(da) : s.pos, citta(id)) / DATI.mondo.velocita - 1e-9));
/** Dove si trova la compagnia, in parole. */
export const dove = (s) => (s.citta ? `A ${citta(s.citta).nome}` : `In cammino verso ${citta(s.meta).nome}, ancora ${giorni(giorniPer(s, s.meta))}`);
/** La paga di un giorno: cresce col livello; certi mestieri vogliono di piu'. */
export const paga = (sc) => Math.round(DATI.compagnia.paga.base + DATI.compagnia.paga.per_livello * sc.livello) + (DATI.reclute.mestieri[sc.mestiere]?.paga || 0);
export const pagaTotale = (s) => s.uomini.reduce((t, u) => t + paga(u), 0);
/** Quanto sono forti i nemici di una banda: la banda stessa, piu' la fama della compagnia. Chi si fa un nome attira gente piu' dura. */
export function forzaNemici(s, banda) { const F = DATI.compagnia.fama; return DATI.bande[banda].forza + Math.min(F.massimo, Math.floor((s.fama || 0) / F.ogni)); }
/** La fama in parole: punti e titolo. */
export function fama(s) { const t = DATI.compagnia.fama.titoli.filter(([da]) => s.fama >= da).at(-1); return { punti: s.fama, titolo: t ? t[1] : '' }; }
/** Fama che si guadagna o si perde per k (vittoria, sconfitta, contratto, fallito). Non scende sotto zero. Restituisce di quanto e' cambiata. */
function rinomanza(s, k) { const prima = s.fama; s.fama = Math.max(0, prima + DATI.compagnia.fama[k]); return s.fama - prima; }
/** Le schede dei nemici della battaglia preparata. */
export function nemici(s) {
  const p = s.inBattaglia; if (!p) return null;
  return DATI.bande[p.banda].uomini.map((id, i) => { const d = { ...DATI.unita[id], id: `${id}_${i}` }; for (const k of ['mischia', 'tiro', 'difesa', 'coraggio']) d[k] = Math.max(1, d[k] + p.forza * DATI.mondo.punti_forza); return d; });
}
/** Un contratto in parole: titolo e descrizione. */
export function testoContratto(k) {
  const t = DATI.mondo.contratti[k.tipo], m = (x) => x.replace(/\{meta\}/g, citta(k.meta).nome).replace(/\{da\}/g, citta(k.da).nome);
  return { titolo: m(t.titolo), descr: m(t.descr), banda: DATI.bande[k.banda] };
}
/** Un dado per le cose che si rinnovano in citta' (offerte, reclute): preso dal salvataggio senza farlo avanzare, cosi' guardarle,
 *  ricaricare la pagina o lasciarle perdere non cambia il resto della campagna. */
function dadoAParte(s, chiave = '') { let h = 0; for (const c of s.citta + chiave) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return { dado: s.dado ^ h ^ Math.imul(s.giorno, 0x9e3779b1) }; }
function nuoveOfferte(s) {
  const C = DATI.mondo.contratti, qui = s.citta, vicine = Object.keys(DATI.mondo.citta).filter((k) => k !== qui && giorniPer(s, k, qui) <= 3), lista = [], r = dadoAParte(s, 'lavoro');
  for (let i = caso(r, 2, 3); i > 0 && vicine.length; i--) {
    const tipo = scegli(r, Object.keys(C)), t = C[tipo], meta = vicine.splice(caso(r, 0, vicine.length - 1), 1)[0], banda = scegli(r, t.bande), forza = forzaNemici(s, banda), gg = giorniPer(s, meta, qui);
    const premio = Math.max(40, caso(r, ...t.premio) + forza * t.per_forza + (t.per_giorno || 0) * gg);
    lista.push({ tipo, da: qui, meta, banda, forza, premio, scadenza: s.giorno + gg + t.giorni_extra });
  }
  s.offerte = { citta: qui, giorno: s.giorno, lista };
}
/** In citta' le offerte di lavoro si rinnovano ogni pochi giorni, anche restando fermi. */
function aggiornaOfferte(s) { if (s.citta && (!s.offerte || s.offerte.citta !== s.citta || s.giorno - s.offerte.giorno >= DATI.mondo.offerte_ogni)) nuoveOfferte(s); }
export const offerte = (s) => (s.citta && s.offerte?.citta === s.citta ? s.offerte.lista : []);
export function accetta(s, i) {
  const k = offerte(s)[i]; if (!k || s.contratto) return false;
  s.offerte.lista.splice(i, 1); s.contratto = k; scrivi(s, `Giorno ${s.giorno}: contratto preso, ${testoContratto(k).titolo.toLowerCase()} (${k.premio} fiorini).`); return true;
}
/** Compra viveri al mercato: solo in citta' e se i fiorini bastano. */
export function compra(s, n) { const c = n * DATI.mondo.prezzo_viveri; if (!s.citta || n <= 0 || s.fiorini < c) return false; s.fiorini -= c; s.viveri += n; return true; }

// ---------------------------------------------------------------- reclute
export const massimo = () => DATI.reclute.massimo;
/** Nomi e volti gia' presi: niente doppioni in compagnia (si confronta anche il primo nome, che e' quello che si vede). */
const primoNome = (n) => n.split(' ')[0];
function presi(s, lista = []) { const v = [...s.uomini, ...lista]; return { nomi: new Set(v.flatMap((u) => [u.nome, primoNome(u.nome)])), volti: new Set(v.map((u) => u.volto)) }; }
/** Un uomo in cerca di ingaggio: mestiere, valori un po' variabili, armi e protezioni del suo mestiere, costo. Null se non ci sono piu' nomi o volti liberi. */
function recluta(r, presi) {
  const R = DATI.reclute, volti = R.volti.filter((v) => !presi.volti.has(v)), nomi = R.nomi.filter((n) => !presi.nomi.has(n) && !presi.nomi.has(primoNome(n)));
  if (!volti.length || !nomi.length) return null;
  const M = Object.entries(R.mestieri); let t = caso(r, 1, M.reduce((a, [, m]) => a + m.peso, 0)); const [mestiere, m] = M.find(([, x]) => (t -= x.peso) <= 0);
  const volto = scegli(r, volti), d = { nome: scegli(r, nomi), mestiere, livello: caso(r, ...m.livello), volto, pelle: Object.values(DATI.unita).find((u) => u.volto === volto).pelle };
  let pregio = 0; for (const k of STATS) { const x = caso(r, -R.variazione[k], R.variazione[k]); d[k] = m[k] + x; pregio += x; }
  for (let l = m.livello[0]; l < d.livello; l++) for (const o of aumenti(r)) for (const [k, n] of Object.entries(o)) d[k] += n; // i livelli in piu' come se li avesse fatti
  d.arma = scegli(r, m.armi); d.corpo = scegli(r, m.corpi); d.elmo = scegli(r, m.elmi); d.scudo = DATI.armi[d.arma].due_mani ? '' : scegli(r, m.scudi);
  d.costo = Math.max(10, Math.round(m.costo + R.per_livello * (d.livello - m.livello[0]) + R.per_punto * pregio));
  presi.nomi.add(d.nome); presi.nomi.add(primoNome(d.nome)); presi.volti.add(volto); return d;
}
/** In citta' le reclute cambiano ogni pochi giorni. Hanno un dado tutto loro, preso dal salvataggio senza farlo avanzare:
 *  chi non ingaggia nessuno vede la campagna andare esattamente come senza reclute. */
function aggiornaReclute(s) {
  const R = DATI.reclute; if (!s.citta || (s.reclute?.citta === s.citta && s.giorno - s.reclute.giorno < R.ogni_giorni)) return;
  const r = dadoAParte(s), p = presi(s), lista = [];
  for (let i = caso(r, ...R.in_citta); i > 0; i--) { const d = recluta(r, p); if (d) lista.push(d); }
  s.reclute = { citta: s.citta, giorno: s.giorno, lista };
}
export const reclute = (s) => (s.citta && s.reclute?.citta === s.citta ? s.reclute.lista : []);
/** Perche' la recluta i non si puo' ingaggiare (vuoto se si puo'). */
export function noIngaggio(s, i) {
  const d = reclute(s)[i]; if (!d) return 'Non c’è più';
  if (s.uomini.length >= massimo()) return `La compagnia è al completo: ${massimo()} uomini`;
  if (s.fiorini < d.costo) return 'Non bastano i fiorini';
  const p = presi(s); if (p.nomi.has(d.nome) || p.volti.has(d.volto)) return 'Somiglia troppo a uno dei vostri';
  return '';
}
/** Ingaggia la recluta i: paga il costo e la mette in coda alla compagnia. Restituisce l'uomo, o null. */
export function ingaggia(s, i) {
  if (s.finita || s.inBattaglia || s.evento || noIngaggio(s, i)) return null;
  const [d] = s.reclute.lista.splice(i, 1), { costo, ...sc } = d; s.fiorini -= costo; s.reclutati = (s.reclutati || 0) + 1;
  const u = { ...sc, id: `recluta_${s.reclutati}`, ferita: 0, letto: 0, ferite: [], battaglie: 0, esperienza: 0, arti: {}, talenti: [], scelte: [], pozione: '' };
  while (s.uomini.some((x) => x.id === u.id)) u.id += '_'; // per sicurezza, con salvataggi ritoccati a mano
  s.uomini.push(u); scrivi(s, `Giorno ${s.giorno}: si unisce alla compagnia ${u.nome}, ${DATI.reclute.mestieri[u.mestiere].nome.toLowerCase()}, per ${costo} fiorini.`); return u;
}

// ---------------------------------------------------------------- equipaggiamento
/** I cinque posti dell'equipaggiamento. Il corpo e l'arma non si lasciano mai vuoti: si cambiano soltanto. La pozione si consuma in battaglia. */
export const TIPI = ['arma', 'corpo', 'elmo', 'scudo', 'pozione'], NOMI_TIPI = { arma: 'Arma', corpo: 'Corpo', elmo: 'Elmo', scudo: 'Scudo', pozione: 'Pozione' };
const DA_BOTTEGA = ['arma', 'corpo', 'elmo', 'scudo'];
export const siToglie = (tipo) => tipo === 'elmo' || tipo === 'scudo' || tipo === 'pozione';
const EQ = () => DATI.compagnia.equipaggiamento;
/** I dati di un pezzo (nome, prezzo, armatura, peso...), o null. */
export function pezzo(tipo, id) { if (!id) return null; const v = tipo === 'arma' ? DATI.armi : tipo === 'pozione' ? DATI.pozioni : DATI.protezioni[{ corpo: 'corpi', elmo: 'elmi', scudo: 'scudi' }[tipo]]; return v?.[id] || null; }
export const prezzoVendita = (p) => Math.round((pezzo(p.tipo, p.id)?.prezzo || 0) * EQ().vendita);
/** I bagagli in ordine: per posto, poi dal pezzo che vale di piu'. */
function ordina(s) { s.bagagli.sort((a, b) => TIPI.indexOf(a.tipo) - TIPI.indexOf(b.tipo) || pezzo(b.tipo, b.id).prezzo - pezzo(a.tipo, a.id).prezzo || (a.id < b.id ? -1 : 1)); }
const uomo = (s, id) => s.uomini.find((u) => u.id === id);
/** La scheda dell'uomo come sarebbe col pezzo addosso: chi prende un'arma a due mani posa lo scudo. */
export function prova(sc, tipo, id) { const x = { ...sc, [tipo]: id }; if (tipo === 'arma' && DATI.armi[id]?.due_mani) x.scudo = ''; return x; }
/** I valori che l'equipaggiamento cambia, come in campo. */
function valori(sc) {
  const d = perBattaglia(sc), c = pezzo('corpo', d.corpo) || {}, e = pezzo('elmo', d.elmo) || {}, sd = pezzo('scudo', d.scudo) || {}, a = DATI.armi[d.arma], k = 1 + (d.danno || 0) / 100;
  return { Danni: `${Math.round(a.danno[0] * k)}-${Math.round(a.danno[1] * k)}`, Mischia: d.mischia, Tiro: d.tiro, Difesa: d.difesa, 'Armatura del corpo': c.armatura || 0, 'Armatura della testa': e.armatura || 0,
    'Difesa dello scudo': sd.difesa ? sd.difesa + d.difesaScudo : 0, 'Tenuta dello scudo': sd.tenuta ? sd.tenuta + d.tenutaScudo : 0, Iniziativa: d.iniziativa - (c.peso || 0) - (e.peso || 0), Fatica: d.fatica - (c.peso || 0) - (e.peso || 0) - (sd.peso || 0) };
}
/** Cosa cambia se l'uomo prende il pezzo: righe con prima e dopo (solo quelle che cambiano), arti che smettono o tornano a valere, scudo posato. */
export function confronto(sc, tipo, id) {
  const x = prova(sc, tipo, id), a = valori(sc), b = valori(x), arte = (v) => Object.keys(DATI.arti).filter((k) => (sc.arti[k] || 0) > 0 && arteVale(v, k)).map((k) => DATI.arti[k].nome);
  const righe = Object.keys(a).filter((k) => a[k] !== b[k]).map((k) => ({ nome: k, prima: a[k], dopo: b[k], meglio: k === 'Danni' ? +b[k].split('-')[1] > +a[k].split('-')[1] : b[k] > a[k] }));
  const p = arte(sc), d = arte(x); return { righe, perse: p.filter((n) => !d.includes(n)), riprese: d.filter((n) => !p.includes(n)), posaScudo: !!sc.scudo && !x.scudo };
}
/** Perche' l'uomo id non puo' prendere il pezzo i dei bagagli (vuoto se puo'). */
export function noEquipaggia(s, id, i) {
  const u = uomo(s, id), p = s.bagagli[i]; if (!u || !p || !pezzo(p.tipo, p.id)) return 'Non c’è';
  if (s.inBattaglia || s.finita) return 'Non adesso';
  if (p.tipo === 'scudo' && DATI.armi[u.arma].due_mani) return 'Con un’arma a due mani non si regge uno scudo';
  return '';
}
/** L'uomo id prende il pezzo i dei bagagli; quello che aveva (e lo scudo, se l'arma e' a due mani) finisce nei bagagli. */
export function equipaggia(s, id, i) {
  if (noEquipaggia(s, id, i)) return false; const u = uomo(s, id), [p] = s.bagagli.splice(i, 1), x = prova(u, p.tipo, p.id);
  for (const t of TIPI) if (u[t] && u[t] !== x[t]) s.bagagli.push({ tipo: t, id: u[t] });
  Object.assign(u, { [p.tipo]: x[p.tipo], scudo: x.scudo }); ordina(s); return true;
}
/** Toglie l'elmo o lo scudo all'uomo id e lo mette nei bagagli. */
export function togli(s, id, tipo) { const u = uomo(s, id); if (!u || !siToglie(tipo) || !u[tipo] || s.inBattaglia || s.finita) return false; s.bagagli.push({ tipo, id: u[tipo] }); u[tipo] = ''; ordina(s); return true; }
/** Perche' l'uomo id non si puo' congedare (vuoto se si puo'). */
export function noCongedo(s, id) { const u = uomo(s, id); if (!u) return 'Non c’è'; if (u.id === s.eroe) return 'Il tuo eroe non si congeda'; if (s.uomini.length < 2) return 'È l’ultimo rimasto'; if (s.inBattaglia || s.finita) return 'Non adesso'; return ''; }
/** Congeda l'uomo id: se ne va per sempre, senza paga. La sua roba resta nei bagagli finche' c'e' posto. */
export function congeda(s, id) {
  if (noCongedo(s, id)) return null; const u = uomo(s, id); s.uomini = s.uomini.filter((x) => x !== u);
  const roba = TIPI.filter((t) => u[t] && pezzo(t, u[t])).map((t) => ({ tipo: t, id: u[t] })), tenuti = roba.slice(0, Math.max(0, EQ().bagagli_max - s.bagagli.length));
  s.bagagli.push(...tenuti); ordina(s); scrivi(s, `Giorno ${s.giorno}: ${u.nome} lascia la compagnia, congedato.`);
  return { nome: u.nome, tenuti: tenuti.length, lasciati: roba.length - tenuti.length };
}
/** In citta' la bottega ha qualche pezzo in vendita, che cambia come le offerte di lavoro. */
function aggiornaBottega(s) {
  if (!s.citta || (s.bottega?.citta === s.citta && s.giorno - s.bottega.giorno < DATI.mondo.offerte_ogni)) return;
  const r = dadoAParte(s, 'bottega'), V = EQ().in_vendita, lista = [];
  for (let i = caso(r, ...EQ().bottega); i > 0; i--) { const tipo = scegli(r, DA_BOTTEGA), id = scegli(r, V[tipo]); if (!lista.some((x) => x.tipo === tipo && x.id === id)) lista.push({ tipo, id, prezzo: Math.round(pezzo(tipo, id).prezzo * EQ().bottega_ricarico) }); }
  lista.sort((a, b) => TIPI.indexOf(a.tipo) - TIPI.indexOf(b.tipo) || b.prezzo - a.prezzo); s.bottega = { citta: s.citta, giorno: s.giorno, lista };
}
export const bottega = (s) => (s.citta && s.bottega?.citta === s.citta ? s.bottega.lista : []);
/** Perche' il pezzo i della bottega non si puo' comprare (vuoto se si puo'). */
export function noCompra(s, i) { const p = bottega(s)[i]; if (!p) return 'Non c’è'; if (s.fiorini < p.prezzo) return 'Non bastano i fiorini'; if (s.bagagli.length >= EQ().bagagli_max) return 'I bagagli sono pieni'; return ''; }
export function compraPezzo(s, i) { if (s.inBattaglia || s.finita || noCompra(s, i)) return false; const [p] = s.bottega.lista.splice(i, 1); s.fiorini -= p.prezzo; s.bagagli.push({ tipo: p.tipo, id: p.id }); ordina(s); return true; }
/** A chi della compagnia il pezzo andrebbe meglio di quello che ha: piu' armatura o difesa, un'arma di un'arte che pratica, un posto per la pozione vuoto. */
export function aChiServe(s, tipo, id) {
  const p = pezzo(tipo, id); if (!p) return [];
  return s.uomini.filter((u) => {
    if (tipo === 'pozione') return !u.pozione;
    if (tipo === 'arma') return u.arma !== id && Object.keys(DATI.arti).some((k) => (u.arti[k] || 0) > 0 && DATI.arti[k].armi?.includes(id));
    if (tipo === 'scudo') return !DATI.armi[u.arma].due_mani && p.difesa > (pezzo('scudo', u.scudo)?.difesa || 0);
    return p.armatura > (pezzo(tipo, u[tipo])?.armatura || 0);
  }).map((u) => u.nome);
}
/** Le pozioni del mercato: ce ne sono sempre, al prezzo pieno. */
export const pozioni = (s) => (s.citta ? Object.entries(DATI.pozioni).map(([id, p]) => ({ tipo: 'pozione', id, prezzo: p.prezzo })) : []);
export function noPozione(s, id) { const p = DATI.pozioni[id]; if (!s.citta || !p) return 'Non c’è'; if (s.fiorini < p.prezzo) return 'Non bastano i fiorini'; if (s.bagagli.length >= EQ().bagagli_max) return 'I bagagli sono pieni'; return ''; }
export function compraPozione(s, id) { if (s.inBattaglia || s.finita || noPozione(s, id)) return false; s.fiorini -= DATI.pozioni[id].prezzo; s.bagagli.push({ tipo: 'pozione', id }); ordina(s); return true; }
/** Vende il pezzo i dei bagagli: solo in citta'. */
export function vendi(s, i) { const p = s.bagagli[i]; if (!s.citta || !p || s.inBattaglia || s.finita) return false; s.bagagli.splice(i, 1); s.fiorini += prezzoVendita(p); return true; }
/** Dopo una vittoria: qualche pezzo dei nemici caduti, e tutto quello che portavano i compagni morti. Ha un dado a parte. */
function raccogli(s, b, morti) {
  const r = dadoAParte(s, `bottino${s.battaglie}`), presi = [], pieni = () => s.bagagli.length >= EQ().bagagli_max;
  for (const u of b.uomini.filter((x) => x.squadra && !x.vivo)) {
    if (presi.length >= EQ().bottino_max || pieni()) break; if (caso(r, 1, 100) > EQ().bottino) continue;
    const v = TIPI.filter((t) => u.d[t] && pezzo(t, u.d[t])); if (v.length) { const t = scegli(r, v); presi.push({ tipo: t, id: u.d[t] }); }
  }
  for (const sc of morti) for (const t of TIPI) if (sc[t]) presi.push({ tipo: t, id: sc[t] });
  s.bagagli.push(...presi); if (presi.length) ordina(s); return presi;
}

// ---------------------------------------------------------------- le giornate
/** Cosa si puo' fare oggi. no: perche' non si puo' (vuoto se si puo'). */
export function azioni(s) {
  const W = DATI.mondo, v = [], k = s.contratto, costo = W.locanda * s.uomini.length, nessuno = pronti(s).length ? '' : 'Nessuno è in grado di combattere';
  if (s.citta) {
    if (k?.tipo === 'briganti' && k.meta === s.citta) v.push({ id: 'attacca', nome: 'Attaccare la banda', descr: `${DATI.bande[k.banda].nome}: ${DATI.bande[k.banda].pericolo.toLowerCase()}`, no: nessuno });
    v.push({ id: 'parti', nome: 'Partire', descr: 'Scegli dove andare' });
    v.push({ id: 'locanda', nome: 'Locanda', descr: `Al coperto, le ferite guariscono il triplo: ${costo} fiorini`, no: s.fiorini < costo ? 'Non bastano i fiorini' : '' });
  } else v.push({ id: 'prosegui', nome: `Verso ${citta(s.meta).nome}`, descr: `Ancora ${giorni(giorniPer(s, s.meta))} di cammino` }, { id: 'parti', nome: 'Cambiare strada', descr: 'Scegli un’altra meta' });
  v.push({ id: 'caccia', nome: 'Caccia', descr: 'Viveri per la compagnia, e qualche incontro' }, { id: 'riposa', nome: 'Riposo', descr: 'Le ferite guariscono il doppio' }, { id: 'addestra', nome: 'Addestramento', descr: `+${W.addestramento} esperienza a chi è in piedi` });
  return v;
}
/** Passa un giorno: si mangia, si paga, le ferite si chiudono (k volte piu' in fretta riposando). Senza paga o senza cibo, dopo un po' qualcuno se ne va. */
export function passaGiorno(s, riposo = false) {
  const C = DATI.compagnia, k = riposo === true ? C.riposo : riposo || 1, guariti = [], righe = [];
  s.giorno++;
  const n = s.uomini.length; if (s.viveri >= n) { s.viveri -= n; s.fame = 0; } else { s.viveri = 0; s.fame++; righe.push('Non c’è abbastanza da mangiare: nessuno guarisce, e la fame logora.'); }
  const p = pagaTotale(s); if (s.fiorini >= p) { s.fiorini -= p; s.senzaPaga = 0; } else { s.fiorini = 0; s.senzaPaga++; righe.push('Non ci sono fiorini per la paga di oggi. Gli uomini mugugnano.'); }
  for (const u of s.uomini) {
    const era = u.letto; u.letto = Math.max(0, u.letto - k); if (era && !u.letto) guariti.push(u.nome);
    u.ferita = s.fame ? Math.min(vitaMax(u) - 1, u.ferita + C.fame_danno) : Math.max(0, u.ferita - C.vita_al_giorno * k);
  }
  if ((s.fame >= C.diserzione || s.senzaPaga >= C.diserzione) && s.uomini.length > 1) {
    const via = s.uomini.filter((u) => u.id !== s.eroe).sort((a, b) => paga(b) - paga(a))[0];
    if (via) { s.uomini = s.uomini.filter((u) => u !== via); s.disertori.push(via.nome); const t = `${via.nome} se ne va: ${s.fame >= C.diserzione ? 'con la pancia vuota' : 'senza paga'} non si combatte.`; righe.push(t); scrivi(s, `Giorno ${s.giorno}: ${t}`); }
    s.fame = 0; s.senzaPaga = 0; // il prossimo, se le cose non cambiano, tra qualche giorno
  }
  if (guariti.length) righe.push(`Di nuovo in piedi: ${guariti.join(', ')}.`);
  return { giorno: s.giorno, guariti, righe };
}
/** Un evento a caso tra quelli che possono capitare qui ("cammino" o "caccia"); resta in sospeso finche' non si sceglie. */
function capita(s, dove, r) {
  const v = Object.entries(DATI.eventi).filter(([, e]) => e.dove.includes(dove)); if (!v.length) return;
  let t = caso(s, 1, v.reduce((a, [, e]) => a + e.peso, 0)); const [id] = v.find(([, e]) => (t -= e.peso) <= 0);
  s.evento = { id }; r.evento = true;
}
/** L'evento in sospeso, pronto da mostrare. */
export function eventoOra(s) {
  const e = s.evento && DATI.eventi[s.evento.id]; if (!e) return null;
  return { testo: e.testo, scelte: e.scelte.map((c) => ({ testo: c.testo, no: Object.entries(c.serve || {}).some(([k, n]) => s[k] < n) ? 'Non basta' : '' })) };
}
/** Sceglie la risposta i all'evento in sospeso. Puo' finire in battaglia (gia' preparata). */
export function scegliEvento(s, i) {
  const e = s.evento && DATI.eventi[s.evento.id], c = e?.scelte[i]; if (!c || eventoOra(s).scelte[i].no) return null;
  let t = caso(s, 1, c.esiti.reduce((a, x) => a + x.peso, 0)); const x = c.esiti.find((y) => (t -= y.peso) <= 0);
  s.evento = null; const chi = pronti(s).length ? scegli(s, pronti(s)) : scegli(s, s.uomini), r = { testo: x.testo.replace(/\{uomo\}/g, chi.nome), righe: [], battaglia: false };
  if (x.fiorini) s.fiorini = Math.max(0, s.fiorini + x.fiorini);
  if (x.viveri) s.viveri = Math.max(0, s.viveri + x.viveri);
  if (x.ferita) chi.ferita = Math.min(vitaMax(chi) - 1, chi.ferita + x.ferita);
  if (x.ferita_tutti) for (const u of s.uomini) u.ferita = Math.min(vitaMax(u) - 1, u.ferita + x.ferita_tutti);
  if (x.battaglia) {
    if (preparaBattaglia(s, null, x.battaglia, { tipo: 'evento', premio: x.premio || 0, esperienza: x.esperienza || 0 })) r.battaglia = true;
    else r.righe.push('Nessuno è in grado di combattere: ve la date a gambe, lasciando indietro un po’ di roba.'), (s.viveri = Math.floor(s.viveri / 2));
  } else if (x.esperienza) for (const u of s.uomini) if (cresci(s, u, x.esperienza)) r.righe.push(`${u.nome} sale al livello ${u.livello}.`);
  return r;
}
/** Una giornata: si fa l'azione scelta, passa il giorno, e puo' capitare qualcosa. Null se l'azione non si puo' fare. */
export function giornata(s, azione, arg = '') {
  const W = DATI.mondo, a = azioni(s).find((x) => x.id === azione); if (s.finita || s.evento || s.inBattaglia || !a || a.no) return null;
  if (azione === 'parti') { if (!W.citta[arg] || arg === s.citta) return null; s.meta = arg; if (s.citta) scrivi(s, `Giorno ${s.giorno}: si parte da ${citta(s.citta).nome} verso ${citta(arg).nome}.`); s.citta = ''; azione = 'prosegui'; }
  if (azione === 'locanda') s.fiorini -= W.locanda * s.uomini.length;
  const r = { righe: [], evento: false, battaglia: false }, g = passaGiorno(s, { riposa: true, locanda: W.locanda_cura }[azione] || 1); r.righe.push(...g.righe);
  if (!s.uomini.length) { s.finita = 'Della compagnia non resta nessuno.'; return r; }
  const P = W.probabilita, k = s.contratto;
  if (azione === 'prosegui') {
    const m = citta(s.meta), d = lontano(s.pos, m), passo = Math.min(d, W.velocita);
    s.pos = { x: s.pos.x + ((m.x - s.pos.x) * passo) / (d || 1), y: s.pos.y + ((m.y - s.pos.y) * passo) / (d || 1) };
    if (lontano(s.pos, m) < 1e-6) arriva(s, r);
    else {
      r.righe.push(`Un giorno di cammino. Ancora ${giorni(giorniPer(s, s.meta))} per ${m.nome}.`);
      if (k?.tipo === 'scorta' && caso(s, 1, 100) <= P.agguato_scorta && preparaBattaglia(s, null, k.banda, { tipo: 'scorta' }, k.forza)) { r.righe.push('Un agguato al carro del mercante!'); r.battaglia = true; }
      else if (caso(s, 1, 100) <= P.cammino) capita(s, 'cammino', r);
    }
  } else if (azione === 'caccia') {
    if (caso(s, 1, 100) <= P.caccia) capita(s, 'caccia', r); else { const n = caso(s, ...W.caccia); s.viveri += n; r.righe.push(`La caccia porta ${n} razioni.`); }
  } else if (azione === 'riposa') r.righe.push('Un giorno di riposo.');
  else if (azione === 'locanda') r.righe.push('Un giorno alla locanda, con letti veri e minestra calda.');
  else if (azione === 'addestra') { r.righe.push('Un giorno di addestramento.'); for (const u of pronti(s)) if (cresci(s, u, W.addestramento)) r.righe.push(`${u.nome} sale al livello ${u.livello}.`); }
  else if (azione === 'attacca') { preparaBattaglia(s, null, k.banda, { tipo: 'contratto' }, k.forza); r.battaglia = true; }
  if (s.contratto && s.giorno > s.contratto.scadenza && !(r.battaglia && s.inBattaglia?.motivo?.tipo !== 'evento')) {
    const t = `Il contratto è scaduto: ${testoContratto(s.contratto).titolo.toLowerCase()}. Niente paga, e la voce gira.`; r.righe.push(t); scrivi(s, `Giorno ${s.giorno}: ${t}`); s.contratto = null; rinomanza(s, 'fallito');
  }
  aggiornaOfferte(s); aggiornaReclute(s); aggiornaBottega(s); return r;
}
/** Arrivo in citta': la scorta si paga. Offerte e reclute si rinnovano a fine giornata. */
function arriva(s, r) {
  s.citta = s.meta; s.meta = ''; const c = citta(s.citta), k = s.contratto; r.righe.push(`Arrivate a ${c.nome}.`);
  if (k?.tipo === 'scorta' && k.meta === s.citta) { s.fiorini += k.premio; s.contratto = null; rinomanza(s, 'contratto'); const t = `Il mercante arriva sano e salvo a ${c.nome} e paga ${k.premio} fiorini.`; r.righe.push(t); scrivi(s, `Giorno ${s.giorno}: ${t}`); }
  else if (k?.tipo === 'briganti' && k.meta === s.citta) r.righe.push(`La banda che cercate è nei dintorni di ${c.nome}.`);
  else scrivi(s, `Giorno ${s.giorno}: arrivo a ${c.nome}.`);
}
/** Fissa la prossima battaglia (campo, seme, banda nemica e perche' si combatte), cosi' ricaricando la pagina si ritrova la stessa. Null se non c'e' chi combatta. */
export function preparaBattaglia(s, mappa = null, banda = 'briganti', motivo = null, forza = null) {
  if (s.finita || !pronti(s).length || (mappa && !DATI.mappe[mappa]) || !DATI.bande[banda]) return null;
  s.inBattaglia = { mappa: mappa || scegli(s, mappe()), seme: caso(s, 0, 2 ** 31 - 1), banda, forza: forza ?? forzaNemici(s, banda), motivo }; return s.inBattaglia;
}
/** Dopo la battaglia b: ferite, caduti, bottino, contratti, fine della compagnia. Il giorno e' gia' passato. Restituisce il resoconto. */
export function dopoBattaglia(s, b) {
  const C = DATI.compagnia, df = DATI.difficolta[s.difficolta], vinta = b.vincitore === 0, p = s.inBattaglia || {}, motivo = p.motivo || {};
  const r = { giorno: s.giorno, campo: b.nome, banda: DATI.bande[p.banda]?.nome || '', vinta, uomini: [], fiorini: 0, premio: 0, fama: 0, bottino: [], righe: [], fine: '' }, morti = [];
  for (const u of b.uomini) {
    const sc = !u.squadra && s.uomini.find((x) => x.id === u.id); if (!sc) continue;
    sc.battaglie++; const v = { id: sc.id, nome: sc.nome, vita: u.vita, vitaMax: u.vitaMax, esito: '' };
    if (sc.pozione && !u.pozione) { v.bevuta = DATI.pozioni[sc.pozione]?.breve || ''; sc.pozione = ''; } // la pozione bevuta non c'e' piu'
    if (u.vivo) { sc.ferita = u.vitaMax - u.vita; v.esito = u.fuori ? 'scappato' : sc.ferita ? 'ferito' : 'illeso'; }
    else {
      const t = caso(s, 1, 100), k = df.caduti;
      if (t <= k.morte) { v.esito = 'morto'; morti.push(sc); s.uomini = s.uomini.filter((x) => x !== sc); s.caduti.push({ nome: sc.nome, giorno: s.giorno, campo: b.nome }); }
      else {
        v.esito = 'caduto'; const libere = Object.keys(C.ferite_permanenti).filter((f) => !sc.ferite.includes(f));
        if (t <= k.morte + k.permanente && libere.length) { const f = scegli(s, libere); sc.ferite.push(f); v.esito = 'segnato'; v.ferita = C.ferite_permanenti[f].nome; }
        sc.letto = v.letto = caso(s, ...C.a_letto); sc.ferita = vitaMax(sc) - 1;
      }
    }
    if (v.esito !== 'morto') impara(s, sc, u, vinta, v);
    r.uomini.push(v);
  }
  s.battaglie++; s.inBattaglia = null;
  r.fama += rinomanza(s, vinta ? 'vittoria' : 'sconfitta');
  if (vinta) r.bottino = raccogli(s, b, morti);
  if (vinta) { s.vinte++; r.fiorini = Math.max(10, caso(s, ...C.bottino) + (p.forza || 0) * C.bottino_per_forza); } else r.fiorini = -Math.round(s.fiorini * C.sconfitta_perdita);
  s.fiorini += r.fiorini;
  const k = s.contratto;
  if (vinta && motivo.tipo === 'contratto' && k) { r.premio = k.premio; s.fiorini += k.premio; s.contratto = null; r.fama += rinomanza(s, 'contratto'); r.righe.push(`Contratto compiuto: ${k.premio} fiorini dal consiglio di ${citta(k.da).nome}.`); scrivi(s, `Giorno ${s.giorno}: contratto compiuto, ${testoContratto(k).titolo.toLowerCase()}.`); }
  if (!vinta && motivo.tipo === 'scorta' && k) { s.contratto = null; r.fama += rinomanza(s, 'fallito'); r.righe.push('Il carro del mercante è perduto, e con lui il contratto.'); scrivi(s, `Giorno ${s.giorno}: scorta fallita, il mercante è stato depredato.`); }
  if (vinta && motivo.tipo === 'evento') {
    if (motivo.premio) { r.premio = motivo.premio; s.fiorini += motivo.premio; r.righe.push(`Per ringraziarvi vi danno ${motivo.premio} fiorini.`); }
    if (motivo.esperienza) for (const v of r.uomini) { const sc = s.uomini.find((x) => x.id === v.id); if (sc) { v.livelli = (v.livelli || 0) + cresci(s, sc, motivo.esperienza); v.esperienza = (v.esperienza || 0) + motivo.esperienza; } }
  }
  const note = r.uomini.filter((v) => v.esito === 'morto' || v.esito === 'segnato').map((v) => (v.esito === 'morto' ? `muore ${v.nome}` : `${v.nome}: ${v.ferita.toLowerCase()}`));
  for (const v of r.uomini) if (v.livelli) note.push(`${v.nome} sale al livello ${s.uomini.find((x) => x.id === v.id).livello}`);
  scrivi(s, `Giorno ${s.giorno}: ${vinta ? 'vittoria' : 'sconfitta'}${r.banda ? ` contro ${r.banda.replace(/^./, (c) => c.toLowerCase())}` : `, ${b.nome}`}.${note.length ? ' ' + note.join('; ').replace(/^./, (c) => c.toUpperCase()) + '.' : ''}`);
  if (!s.uomini.length) s.finita = 'Della compagnia non resta nessuno.';
  else if (df.eroe_fine && !eroe(s)) s.finita = `Senza ${r.uomini.find((v) => v.id === s.eroe)?.nome || 'il suo capo'} la compagnia si scioglie.`;
  if (s.finita) { r.fine = s.finita; scrivi(s, `Giorno ${s.giorno}: ${s.finita}`); }
  return r;
}
/** Come e' andata a un uomo, in poche parole. */
export function esito(v) {
  return { illeso: 'Senza un graffio', ferito: `Vita ${v.vita}/${v.vitaMax}`, scappato: 'In salvo con la fuga', caduto: `A terra, a letto ${giorni(v.letto)}`, segnato: `${v.ferita}, a letto ${giorni(v.letto)}`, morto: 'Morte in battaglia' }[v.esito] || '';
}

// ---------------------------------------------------------------- salvataggi
export const salva = (s) => JSON.stringify(s);
/** Per portare un salvataggio da una versione alla successiva: AGGIORNA[1] trasforma la 1 nella 2, e cosi' via. */
const AGGIORNA = {
  1: (s) => { for (const u of s.uomini) Object.assign(u, { esperienza: u.esperienza ?? 0, arti: u.arti ?? {}, talenti: u.talenti ?? [], scelte: u.scelte ?? [] }); s.versione = 2; }, // tappa 2: esperienza, arti, talenti
  2: (s) => { Object.assign(s, mondoNuovo(), { versione: 3 }); if (s.inBattaglia) Object.assign(s.inBattaglia, { banda: 'briganti', forza: 0, motivo: null }); }, // tappa 3: il mondo, si riparte dalla citta' di partenza
  3: (s) => { Object.assign(s, { reclute: null, reclutati: 0, versione: 4 }); }, // le reclute: compaiono alla prossima occhiata in citta'
  5: (s) => { for (const u of s.uomini) u.pozione = u.pozione || ''; s.versione = 6; }, // le pozioni: un posto in piu', vuoto
  6: (s) => { s.nome = nomeACaso((Math.abs(s.dado | 0) % 1000) / 1000); s.versione = 7; }, // il nome: uno dell'elenco, si cambia nella scheda Compagnia
  4: (s) => { const F = DATI.compagnia.fama; Object.assign(s, { bagagli: [], bottega: null, fama: Math.max(0, (s.vinte || 0) * F.vittoria + ((s.battaglie || 0) - (s.vinte || 0)) * F.sconfitta), versione: 5 }); }, // la fama: stimata dalle battaglie fatte
};
/** Legge un salvataggio (testo o oggetto), lo porta alla versione attuale e lo controlla. Se non va, lancia un errore da mostrare. */
export function carica(testo) {
  let s; try { s = typeof testo === 'string' ? JSON.parse(testo) : structuredClone(testo); } catch { throw new Error('Il file non è un salvataggio leggibile.'); }
  if (!s || typeof s !== 'object' || !Number.isInteger(s.versione) || !Array.isArray(s.uomini)) throw new Error('Questo non è un salvataggio della compagnia.');
  if (s.versione > VERSIONE) throw new Error('Il salvataggio viene da una versione più nuova del gioco: aggiorna la pagina.');
  while (s.versione < VERSIONE) { if (!AGGIORNA[s.versione]) throw new Error(`Non so leggere i salvataggi della versione ${s.versione}.`); AGGIORNA[s.versione](s); }
  const volti = new Set(Object.values(DATI.unita).map((d) => d.volto)), P = DATI.protezioni;
  const buono = (u) => u && typeof u.id === 'string' && typeof u.nome === 'string' && volti.has(u.volto) && DATI.armi[u.arma] && (!u.corpo || P.corpi[u.corpo]) && (!u.elmo || P.elmi[u.elmo]) && (!u.scudo || P.scudi[u.scudo])
    && STATS.every((k) => Number.isFinite(u[k])) && Number.isFinite(u.ferita) && Number.isFinite(u.letto) && Array.isArray(u.ferite) && u.ferite.every((f) => DATI.compagnia.ferite_permanenti[f])
    && Number.isFinite(u.esperienza) && u.arti && typeof u.arti === 'object' && Object.values(u.arti).every(Number.isFinite) && Array.isArray(u.talenti) && Array.isArray(u.scelte);
  // se un talento o un'arte spariscono dai dati, si lasciano cadere invece di buttare il salvataggio
  for (const u of s.uomini) if (buono(u)) { u.talenti = u.talenti.filter(talento); for (const k of Object.keys(u.arti)) if (!DATI.arti[k]) delete u.arti[k]; u.scelte = u.scelte.filter((c) => (c.tipo === 'livello' ? Array.isArray(c.opzioni) : DATI.arti[c.arte]?.talenti[c.soglia])); }
  if (!DATI.difficolta[s.difficolta] || !Number.isFinite(s.giorno) || !Number.isFinite(s.fiorini) || !Number.isFinite(s.dado) || !s.uomini.every(buono) || new Set(s.uomini.map((u) => u.id)).size !== s.uomini.length || !Array.isArray(s.registro))
    throw new Error('Il salvataggio è rovinato: mancano dei pezzi.');
  s.nome = pulisciNome(s.nome) || nomeACaso((Math.abs(s.dado | 0) % 1000) / 1000);
  const W = DATI.mondo, posto = (id) => id === '' || !!W.citta[id];
  if (!Number.isFinite(s.viveri) || !s.pos || !Number.isFinite(s.pos.x) || !Number.isFinite(s.pos.y) || !posto(s.citta) || !posto(s.meta) || (!s.citta && !s.meta) || !Number.isFinite(s.fame) || !Number.isFinite(s.senzaPaga))
    throw new Error('Il salvataggio è rovinato: non si capisce dove sia la compagnia.');
  // quello che dipende dai dati (bande, citta', eventi) si lascia cadere se nel frattempo e' sparito
  const k = s.contratto; if (k && !(W.contratti[k.tipo] && W.citta[k.meta] && W.citta[k.da] && DATI.bande[k.banda] && Number.isFinite(k.premio) && Number.isFinite(k.scadenza))) s.contratto = null;
  if (s.offerte && !(Array.isArray(s.offerte.lista) && s.offerte.lista.every((o) => W.contratti[o.tipo] && W.citta[o.meta] && W.citta[o.da] && DATI.bande[o.banda]))) s.offerte = null;
  if (s.evento && !DATI.eventi[s.evento.id]) s.evento = null;
  if (!Array.isArray(s.disertori)) s.disertori = [];
  const P2 = DATI.protezioni, recluta_ = (d) => d && typeof d.nome === 'string' && volti.has(d.volto) && DATI.armi[d.arma] && (!d.corpo || P2.corpi[d.corpo]) && (!d.elmo || P2.elmi[d.elmo]) && (!d.scudo || P2.scudi[d.scudo]) && STATS.every((k) => Number.isFinite(d[k])) && Number.isFinite(d.livello) && Number.isFinite(d.costo);
  if (s.reclute && !(W.citta[s.reclute.citta] && Number.isFinite(s.reclute.giorno) && Array.isArray(s.reclute.lista) && s.reclute.lista.every(recluta_))) s.reclute = null;
  if (!Number.isFinite(s.reclutati)) s.reclutati = 0;
  if (!Number.isFinite(s.fama) || s.fama < 0) s.fama = 0;
  // bagagli e bottega: i pezzi spariti dai dati si lasciano cadere
  s.bagagli = Array.isArray(s.bagagli) ? s.bagagli.filter((x) => x && TIPI.includes(x.tipo) && pezzo(x.tipo, x.id)).map((x) => ({ tipo: x.tipo, id: x.id })) : [];
  if (s.bottega && !(W.citta[s.bottega.citta] && Number.isFinite(s.bottega.giorno) && Array.isArray(s.bottega.lista) && s.bottega.lista.every((x) => x && pezzo(x.tipo, x.id) && Number.isFinite(x.prezzo)))) s.bottega = null;
  for (const u of s.uomini) if ('riserva' in u && (typeof u.riserva !== 'boolean' || u.id === s.eroe)) u.riserva = false;
  for (const u of s.uomini) if (typeof u.pozione !== 'string' || (u.pozione && !DATI.pozioni[u.pozione])) u.pozione = '';
  if (s.inBattaglia && (!DATI.mappe[s.inBattaglia.mappa] || !DATI.bande[s.inBattaglia.banda])) s.inBattaglia = null;
  aggiornaOfferte(s); aggiornaReclute(s); aggiornaBottega(s);
  return s;
}
