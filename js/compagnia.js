// La compagnia tra una battaglia e l'altra: chi c'e', ferite, giorni, fiorini, salvataggi.
// Come regole.js non tocca pagina, tela o tempo: lo stato e' un oggetto semplice che si salva in JSON.
import { DATI, figura, datiPezzo, generaCampo, semeCampo } from './regole.js';
import * as M from './mondo.js';

export const VERSIONE = 9;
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
/** La prima lettera minuscola, per mettere un titolo dentro una frase: i nomi delle citta' restano maiuscoli. */
const minuscola = (t) => t.replace(/^./, (c) => c.toLowerCase());

/** Il nome della compagnia: spazi in ordine, non vuoto, non troppo lungo. */
export const NOME_MAX = 30;
export const pulisciNome = (n) => String(n ?? '').replace(/\s+/g, ' ').replace(/(\p{L})'/gu, '$1’').trim().slice(0, NOME_MAX).trim();
/** Un nome da proporre, preso dall'elenco dei dati: r tra 0 e 1. */
export const nomeACaso = (r = Math.random()) => { const v = DATI.compagnia.nomi; return v[Math.min(v.length - 1, Math.floor(r * v.length))]; };
/** Cambia il nome della compagnia. False se il nome nuovo e' vuoto. */
export function rinomina(s, n) { const x = pulisciNome(n); if (!x) return false; s.nome = x; return true; }
/** Una compagnia appena fondata. L'eroe e' l'uomo che guidi nel modo "solo il mio eroe" e, a Dura, quello senza cui si scioglie. */
/** Una scheda nuova in compagnia: i dati dell'uomo, senza esperienza ne' ferite. */
const nuovoUomo = (d, id) => ({ ...d, id, ferita: 0, letto: 0, ferite: [], battaglie: 0, esperienza: 0, arti: {}, talenti: [], scelte: [], pozione: '' });
/** L'eroe creato fondando la compagnia: scelta = { tipo, volto, nome, capelli, carnagione }; quello che manca o non va si prende dai dati.
 *  Capelli e carnagione ci sono solo se scelti: senza, la testa porta i suoi. */
export function nuovoEroe(scelta = {}) {
  const E = DATI.compagnia.eroe, x = scelta && typeof scelta === 'object' ? scelta : {}, tipo = E.tipi[x.tipo] ? x.tipo : Object.keys(E.tipi)[0], volto = E.volti.includes(x.volto) ? x.volto : E.volti[0];
  const { nome: _n, descr: _d, ...d } = E.tipi[tipo];
  const capelli = E.capelli?.includes(x.capelli) ? { capelli: x.capelli } : {}, carnagione = E.carnagioni?.includes(x.carnagione) ? { carnagione: x.carnagione } : {};
  return { nome: pulisciNome(x.nome).slice(0, NOME_EROE).trim() || E.nomi[0], livello: E.livello, volto, pelle: carnagione.carnagione ?? (Object.values(DATI.unita).find((u) => u.volto === volto)?.pelle || 0), ...capelli, ...carnagione, eroe_tipo: tipo, ...d };
}
export const NOME_EROE = 20;
/** Il mestiere in parole: quello della recluta, o il tipo d'eroe scelto. */
export const mestiere = (sc) => DATI.reclute.mestieri[sc.mestiere]?.nome || DATI.compagnia.eroe?.tipi[sc.eroe_tipo]?.nome || '';
export function nuova(difficolta = 'normale', eroe = {}, seme = (Math.random() * 2 ** 32) >>> 0, nome = '') {
  const C = DATI.compagnia, f = C.fondatori, W = DATI.mondo, p = W.citta[W.partenza];
  const s = {
    versione: VERSIONE, nome: pulisciNome(nome) || nomeACaso(((seme >>> 0) % 997) / 997), difficolta: DATI.difficolta[difficolta] ? difficolta : 'normale', dado: seme | 0, giorno: 1, fiorini: C.fiorini_iniziali, eroe: f.includes('eroe') ? 'eroe' : f[0],
    uomini: f.map((id) => nuovoUomo(id === 'eroe' ? nuovoEroe(eroe) : DATI.unita[id], id)), visti: [], recenti: {},
    caduti: [], registro: [], battaglie: 0, vinte: 0, inBattaglia: null, finita: '',
    ...mondoNuovo(), reclute: null, reclutati: 0, fama: 0, bagagli: [], bottega: null, bottino: null, migliorie: {},
  };
  s.registro.push(`Giorno 1: a ${p.nome} nasce la ${/^compagnia\b/i.test(s.nome) ? s.nome : `compagnia «${s.nome}»`}.`);
  popola(s); aggiornaOfferte(s); aggiornaReclute(s); aggiornaBottega(s); return s;
}
/** La parte del salvataggio che riguarda il mondo: la cella dove si e' (e se si e' dentro le mura), il turno, i viveri, i contratti,
 *  i gruppi in giro per la mappa, gli eventi e gli incontri in sospeso. */
function mondoNuovo() {
  const W = DATI.mondo;
  return { viveri: W.viveri_iniziali, cella: M.regione().dove[W.partenza], citta: W.partenza, turno: 0, pm: W.movimento, via: null, bersaglio: null, mosso: false, gruppi: [], prossimo: 1, incontro: null, malvisti: {},
    contratto: null, offerte: null, evento: null, fame: 0, senzaPaga: 0, disertori: [], seguiti: [], rinascite: [], guerra: null, trionfo: false, merci: {}, pagato: {}, spaccio: {} };
}

// ---------------------------------------------------------------- uomini
/** Un'arte conta solo con l'arma giusta (o con lo scudo, per l'arte dello scudo): vale per la pratica, il bonus e i talenti. */
export function arteVale(sc, k) { const a = DATI.arti[k]; return !!a && (!a.armi || a.armi.includes(figura('arma', sc.arma))) && (!a.scudo || !!sc.scudo); }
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
/** Le due proposte di un livello: due valori diversi da far crescere. A chi combatte da vicino non si propone il tiro, a chi tira la mischia (sc: l'uomo, se c'e'). */
function aumenti(s, sc = null) { const A = DATI.compagnia.aumenti, fuori = sc && DATI.armi[sc.arma] ? (DATI.armi[sc.arma].distanza ? 'mischia' : 'tiro') : '', k = Object.keys(A).filter((x) => x !== fuori), a = scegli(s, k); let b = a; while (b === a) b = scegli(s, k); return [a, b].map((x) => ({ [x]: caso(s, ...A[x]) })); }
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
  if (trucco(s, 'esperienza')) v.esperienza *= 3;
  v.livelli = cresci(s, sc, v.esperienza);
}
/** Aggiunge esperienza; a ogni livello resta una scelta da fare. Restituisce quanti livelli ha preso. */
function cresci(s, sc, xp) {
  let n = 0; sc.esperienza += xp;
  while (sc.esperienza >= serve(sc)) { sc.esperienza -= serve(sc); sc.livello++; n++; sc.scelte.push({ tipo: 'livello', livello: sc.livello, opzioni: aumenti(s, sc) }); }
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
  const p = pronti(s), primi = schierati(s, postiIn(s, mappa));
  const sb = dono(s, 'stendardo', 2); return p.filter((u) => primi.has(u.id)).map((u) => { const d = perBattaglia(u); d.coraggio += sb; return d; });
}
/** Chi scenderebbe in campo con n posti (gli id): l'eroe se e' in piedi, poi gli altri in ordine, chi e' in riserva per ultimo. */
export function schierati(s, n) { const p = pronti(s); return new Set([...new Set([...p.filter((u) => u.id === s.eroe), ...p.filter((u) => !u.riserva), ...p])].slice(0, n).map((u) => u.id)); }
/** Gli uomini in fila per le schermate: l'eroe sempre per primo, gli altri come sono. */
export const inFila = (s) => [...s.uomini.filter((u) => u.id === s.eroe), ...s.uomini.filter((u) => u.id !== s.eroe)];

// ---------------------------------------------------------------- le migliorie della compagnia
const MG = () => DATI.migliorie;
const ROMANI = ['', 'I', 'II', 'III', 'IV', 'V'];
/** Il grado della miglioria id (0 se non c'e'). */
export const grado = (s, id) => s.migliorie?.[id] || 0;
/** Quanto da' la miglioria id al grado che ha la compagnia: il primo valore, o il secondo (k = 2). */
export function dono(s, id, k = 1) { const g = grado(s, id), x = MG()?.elenco[id]; return g && x ? (k === 2 ? x.valori2 : x.valori)?.[g - 1] || 0 : 0; }
const effettoDi = (x, g) => x.effetto.replace('{v}', x.valori[g - 1]).replace('{w}', x.valori2?.[g - 1] ?? '');
/** Perche' non si compra il prossimo grado della miglioria id ('' se si puo'). */
export function noMiglioria(s, id) {
  const x = MG().elenco[id]; if (!x) return 'Non c’è'; const g = grado(s, id), p = MG().gradi[g];
  if (g >= x.valori.length || !p) return 'Al massimo';
  if (!s.citta) return 'Si comprano in città';
  if (s.fama < p.fama) return `Serve più fama: «${DATI.compagnia.fama.titoli.filter(([da]) => p.fama >= da).at(-1)[1]}»`;
  if (s.fiorini < prezzoMiglioria(s, id)) return 'Non bastano i fiorini';
  return '';
}
const prezzoMiglioria = (s, id) => { const p = MG().gradi[grado(s, id)]; return p ? Math.round(p.prezzo * (MG().elenco[id].prezzo || 1) / 10) * 10 : 0; };
/** Le migliorie in elenco: grado, cosa danno ora e cosa darebbe il prossimo grado, quanto costa, perche' no. */
export function migliorie(s) {
  return Object.entries(MG().elenco).map(([id, x]) => {
    const g = grado(s, id), max = x.valori.length, p = g < max ? MG().gradi[g] : null;
    return { id, nome: x.nome, descr: x.descr, grado: g, max, romano: ROMANI[g], ora: g ? effettoDi(x, g) : '', prossimo: p ? { romano: ROMANI[g + 1], effetto: effettoDi(x, g + 1), prezzo: prezzoMiglioria(s, id), fama: p.fama } : null, no: noMiglioria(s, id) };
  });
}
/** Compra il prossimo grado della miglioria id. */
export function migliora(s, id) {
  if (s.inBattaglia || s.finita || noMiglioria(s, id)) return false;
  s.fiorini -= prezzoMiglioria(s, id); s.migliorie[id] = grado(s, id) + 1;
  scrivi(s, `Giorno ${s.giorno}: ${MG().elenco[id].nome.toLowerCase()} ${ROMANI[s.migliorie[id]]} per la compagnia.`); return true;
}
/** Le razioni che si mangiano in un giorno: una a testa, meno con le salmerie. */
export const consumo = (s) => Math.max(1, Math.round(s.uomini.length * (1 - dono(s, 'salmerie') / 100)));
/** Mette in riserva un uomo, o lo rimette tra chi combatte. In riserva scende in campo solo se mancano gli altri. */
/** Fa scendere in campo chi resta fuori perche' i posti sono pochi: passa davanti agli altri, e resta fuori l'ultimo. */
export function davanti(s, id) { const i = s.uomini.findIndex((x) => x.id === id); if (i < 0 || s.uomini[i].id === s.eroe) return false; const [u] = s.uomini.splice(i, 1); u.riserva = false; s.uomini.unshift(u); return true; }
export function riserva(s, id) { const u = s.uomini.find((x) => x.id === id); if (!u || u.id === s.eroe) return false; u.riserva = !u.riserva; return true; }
/** Come sta, in poche parole. */
export function salute(sc) { const m = vitaMax(sc); return sc.letto ? `A letto, ${giorni(sc.letto)}` : sc.ferita ? `Vita ${m - sc.ferita}/${m}` : 'In forze'; }

// ---------------------------------------------------------------- il mondo: citta', viaggi, contratti
export const citta = (id) => DATI.mondo.citta[id];
const costi = new WeakMap();
/** Giorni di cammino da dove si e' (o dalla citta' da) fino alla citta' id, per la strada piu' comoda. */
export function giorniPer(s, id, da = null) {
  const m = M.regione(), a = da ? m.dove[da] : s.cella, b = m.dove[id]; let t = costi.get(m); if (!t) costi.set(m, (t = new Map()));
  const k = a * m.n + b; if (!t.has(k)) t.set(k, M.percorso(m, a, b)?.costo ?? Infinity);
  return Math.max(1, Math.ceil(t.get(k) / (DATI.mondo.movimento * DATI.mondo.turni_al_giorno) - 1e-9));
}
/** Dove si trova la compagnia, in parole. */
export function dove(s) {
  if (s.citta) return `A ${citta(s.citta).nome}`;
  const m = M.regione(), [c, d] = Object.keys(DATI.mondo.citta).map((id) => [id, M.distanza(m, m.dove[id], s.cella)]).sort((a, b) => a[1] - b[1])[0];
  return d === 0 ? `Alle porte di ${citta(c).nome}` : `${M.presso(m, s.cella)} ${M.verso(m, m.dove[c], s.cella)} di ${citta(c).nome}`;
}
/** La paga di un giorno: cresce col livello; certi mestieri vogliono di piu'. */
export const paga = (sc) => Math.round(DATI.compagnia.paga.base + DATI.compagnia.paga.per_livello * sc.livello) + (DATI.reclute.mestieri[sc.mestiere]?.paga || 0);
export const pagaTotale = (s) => s.uomini.reduce((t, u) => t + paga(u), 0);
/** Quanto sono forti i nemici di una banda: la banda stessa, piu' la fama della compagnia. Chi si fa un nome attira gente piu' dura. */
export function forzaNemici(s, banda) { const F = DATI.compagnia.fama; return DATI.bande[banda].forza + Math.min(F.massimo, Math.floor((s.fama || 0) / F.ogni)); }
/** La fama in parole: punti e titolo. */
export function fama(s) { const t = DATI.compagnia.fama.titoli.filter(([da]) => s.fama >= da).at(-1); return { punti: s.fama, titolo: t ? t[1] : '' }; }
/** Fama che si guadagna o si perde per k (vittoria, sconfitta, contratto, fallito). Non scende sotto zero. Restituisce di quanto e' cambiata. */
function rinomanza(s, k) { const prima = s.fama; s.fama = Math.max(0, prima + DATI.compagnia.fama[k]); return s.fama - prima; }
/** Quanti uomini ha una banda: i suoi, piu' i rinforzi che la fama attira (uno ogni tanti punti) e, appena ci si e' fatti un nome, a volte uno in piu' (dado pari o dispari). */
export function quantiBanda(s, banda, dado = 0) { const b = DATI.bande[banda], f = Math.floor((s.fama || 0) / DATI.compagnia.fama.rinforzi_ogni); return b.uomini.length + Math.min((b.rinforzi || []).length, f + (f ? dado & 1 : 0)); }
/** Gli uomini di una banda, rinforzi compresi: i primi n. */
/** Quanti uomini si possono trovare contro una banda, in parole: «5 uomini», o «5 o 6 uomini» quando la fama ne puo' aggiungere uno. */
export function quantiDetto(s, banda) { const a = quantiBanda(s, banda, 0), b = quantiBanda(s, banda, 1); return a === b ? `${a} uomini` : `${a} o ${b} uomini`; }
export const uominiBanda = (banda, n) => [...DATI.bande[banda].uomini, ...(DATI.bande[banda].rinforzi || [])].slice(0, n ?? DATI.bande[banda].uomini.length);
/** Quanti rinforzi aveva la banda della battaglia p, oltre ai suoi uomini. */
const rinforzi = (p) => Math.max(0, (p.quanti ?? 0) - (DATI.bande[p.banda]?.uomini.length ?? 0));
/** Quanti uomini ha un gruppo sulla mappa (deciso quando nasce; i gruppi dei salvataggi di prima lo prendono dal numero del gruppo). */
export const quantiGruppo = (s, g) => g.quanti ?? quantiBanda(s, g.banda || DATI.mondo.gruppi[g.tipo].banda, g.id);
/** La tabarda dei soldati di una parte, se c'e'. */
export const tabardaDi = (fazione) => (fazione && DATI.protezioni.corpi[`tabarda_${fazione}`]?.riservata ? `tabarda_${fazione}` : '');
/** Un pezzo che il giocatore non puo' avere: le tabarde dei soldati. Non si compra, non si raccoglie, non esce fra i leggendari. */
export const riservato = (tipo, id) => !!pezzo(tipo, id)?.riservata;
/** Le schede dei nemici della battaglia preparata. */
export function nemici(s) {
  const p = s.inBattaglia; if (!p) return null;
  const G = EQ().gradi_nemici, f = Math.max(0, p.forza || 0), p3 = Math.min(G.massimo[1], f * G.per_forza[1]), p2 = Math.min(G.massimo[0], f * G.per_forza[0]);
  return uominiBanda(p.banda, p.quanti).map((id, i) => {
    const d = { ...DATI.unita[id], id: `${id}_${i}`, stile: DATI.bande[p.banda]?.stile || '', ...(i === 0 && p.motivo?.capo ? { nome: p.motivo.capo } : {}) }; for (const k of ['mischia', 'tiro', 'difesa', 'coraggio']) d[k] = Math.max(1, d[k] + p.forza * DATI.mondo.punti_forza);
    // i pezzi: un dado tutto loro, dal seme della battaglia, cosi' le schede dei nemici sono sempre le stesse
    ['arma', 'corpo', 'elmo', 'scudo'].forEach((t, k) => { if (!d[t]) return; const r = { dado: (p.seme ^ Math.imul(i * 4 + k + 1, 0x9e3779b1)) | 0 }, x = caso(r, 1, 100); if (x <= p3 + p2) d[t] = superiore(t, d[t], x <= p3 ? 3 : 2); });
    if (tabardaDi(p.motivo?.fazione)) d.corpo = tabardaDi(p.motivo.fazione); // i soldati di una parte: la tabarda col suo stemma
    return d;
  });
}
/** Un contratto in parole: titolo e descrizione. */
export function testoContratto(k) {
  const t = DATI.mondo.contratti[k.tipo], L = t.lavori?.[k.lavoro], m = (x) => x.replace(/\{lavoro\}/g, L?.nome || '').replace(/\{lavoro_descr\}/g, L?.descr || '').replace(/\{meta\}/g, citta(k.meta).nome).replace(/\{da\}/g, citta(k.da).nome).replace(/\{capo\}/g, k.capo || 'il bandito').replace(/\{merce\}/g, DATI.mondo.merci[k.merce]?.detto || 'il carico').replace(/\{carico\}/g, t.carico || 0);
  return { titolo: m(k.reliquia && t.titolo_dopo ? t.titolo_dopo : t.titolo), descr: m(t.descr), banda: DATI.bande[k.banda] };
}
/** Dove porta il contratto, come cella: la banda da cercare, la citta' dove arrivare (o dove riportare la reliquia). Null senza contratto. */
export function metaContratto(s) {
  const k = s.contratto; if (!k) return null;
  if (k.gruppo != null) return gruppo(s, k.gruppo)?.cella ?? null;
  return M.regione().dove[k.reliquia ? k.da : k.meta] ?? null;
}
/** Un dado per le cose che si rinnovano in citta' (offerte, reclute): preso dal salvataggio senza farlo avanzare, cosi' guardarle,
 *  ricaricare la pagina o lasciarle perdere non cambia il resto della campagna. */
function dadoAParte(s, chiave = '') { let h = 0; for (const c of s.citta + chiave) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return { dado: s.dado ^ h ^ Math.imul(s.giorno, 0x9e3779b1) }; }
function nuoveOfferte(s) {
  // ogni offerta di un tipo diverso, e nessuna verso la meta del contratto che si ha gia'
  const prezzo = (t, forza, gg) => Math.round(Math.max(40, caso(r, ...t.premio) + forza * t.per_forza + (t.per_giorno || 0) * gg) * (1 + dono(s, 'trattativa', 2) / 100));
  const C = DATI.mondo.contratti, qui = s.citta, vicine = Object.keys(DATI.mondo.citta).filter((k) => k !== qui && !chiusa(s, k) && k !== s.contratto?.meta && giorniPer(s, k, qui) <= 3), tipi = Object.keys(C).filter((x) => !C[x].in_citta), lista = [], r = dadoAParte(s, 'lavoro');
  for (let i = caso(r, 2, 3); i > 0 && vicine.length && tipi.length; i--) {
    const tipo = tipi.splice(caso(r, 0, tipi.length - 1), 1)[0], t = C[tipo];
    // l'accampamento: quello libero piu' vicino a questa citta', e la meta e' la citta' aperta piu' vicina a lui
    const Mr = M.regione(), campo = t.sul_posto === 'campo' ? s.gruppi.filter((g) => fisso(g) && !g.contratto).sort((a, b) => M.distanza(Mr, a.cella, Mr.dove[qui]) - M.distanza(Mr, b.cella, Mr.dove[qui]))[0] : null;
    if (t.sul_posto === 'campo' && !campo) { i++; continue; }
    const meta = campo ? Object.keys(DATI.mondo.citta).filter((c) => !chiusa(s, c)).sort((a, b) => M.distanza(Mr, Mr.dove[a], campo.cella) - M.distanza(Mr, Mr.dove[b], campo.cella))[0] : vicine.splice(caso(r, 0, vicine.length - 1), 1)[0], banda = scegli(r, t.bande), forza = forzaNemici(s, banda) + (t.forza_extra || 0), gg = giorniPer(s, meta, qui);
    if (campo && gg > 3) { i++; continue; } // un accampamento troppo lontano: non e' affare di questa citta'
    const premio = prezzo(t, forza, gg);
    lista.push({ tipo, da: qui, meta, banda, forza, premio, scadenza: s.giorno + gg * (tipo === 'reliquia' ? 2 : 1) + t.giorni_extra, ...(t.capi ? { capo: scegli(r, t.capi) } : {}), ...(campo ? { campo: campo.id } : {}), ...(t.carico ? { merce: scegli(r, DATI.mondo.citta[meta].chiede || Object.keys(DATI.mondo.merci)) } : {}) });
  }
  // sempre un lavoro alla portata: se nessuna offerta e' contro la banda piu' debole, la piu' adatta la diventa (chi e' in rovina deve potersi rialzare)
  const debole = (t) => [...t.bande].sort((a, b) => DATI.bande[a].forza - DATI.bande[b].forza)[0], min = Math.min(...Object.values(C).filter((t) => !t.in_citta).map((t) => DATI.bande[debole(t)].forza));
  if (lista.length && !lista.some((o) => DATI.bande[o.banda].forza <= min)) {
    const o = lista.find((x) => !x.campo && DATI.bande[debole(C[x.tipo])].forza <= min);
    if (o) { const t = C[o.tipo]; o.banda = debole(t); o.forza = forzaNemici(s, o.banda) + (t.forza_extra || 0); o.premio = prezzo(t, o.forza, giorniPer(s, o.meta, qui)); }
    else if (C.lavori) { const t = C.lavori; lista.push({ tipo: 'lavori', da: qui, meta: qui, premio: caso(r, ...t.premio) + t.per_uomo * s.uomini.length, scadenza: s.giorno, lavoro: caso(r, 0, t.lavori.length - 1) }); } // nessuna si presta (difese, taglie, accampamenti): una giornata di lavoro in citta'
  }
  s.offerte = { citta: qui, giorno: s.giorno, lista };
}
/** In citta' le offerte di lavoro si rinnovano ogni pochi giorni, anche restando fermi. */
function aggiornaOfferte(s) { if (s.citta && (!s.offerte || s.offerte.citta !== s.citta || s.giorno - s.offerte.giorno >= DATI.mondo.offerte_ogni)) nuoveOfferte(s); }
/** Dopo un assalto a viaggiatori della citta', per qualche giorno nessuno vi da' lavoro ne' si fa ingaggiare. */
export const malvisti = (s, id = s.citta) => (s.malvisti?.[id] || 0) >= s.giorno;
export const offerte = (s) => (s.citta && !malvisti(s) && s.offerte?.citta === s.citta ? s.offerte.lista : []);
/** Perche' un'offerta non si puo' firmare: un contratto gia' in corso, o un carico che non entra nei carri. */
export function noAccetta(s, i) {
  const k = offerte(s)[i], T = k && DATI.mondo.contratti[k.tipo]; if (!k) return 'Non c’è più';
  if (T.in_citta) return fermo(s) ? 'Non adesso' : '';
  if (s.contratto) return 'Avete già un contratto';
  if (T.sul_posto === 'campo' && !gruppo(s, k.campo)) return 'L’accampamento non c’è più';
  return T.carico && carico(s) + T.carico > caricoMax(s) ? `Il carico vuole ${T.carico} posti sui carri, ne avete ${caricoMax(s) - carico(s)} liberi` : '';
}
/** Una giornata di lavoro per il consiglio della citta': non si combatte, e si e' pagati. Null se non si puo'. */
export function lavora(s, i) {
  const k = offerte(s)[i], T = k && DATI.mondo.contratti[k.tipo]; if (!T?.in_citta || !s.citta || noAccetta(s, i)) return null;
  s.offerte.lista.splice(i, 1); s.fiorini += k.premio; const L = T.lavori[k.lavoro], r = nuovoEsito(), g0 = s.giorno; s.via = null; s.bersaglio = null;
  r.righe.push(`Una giornata di lavoro: ${minuscola(L.nome)}. Il consiglio di ${citta(k.da).nome} paga ${k.premio} fiorini.`); scrivi(s, `Giorno ${g0}: ${minuscola(L.nome)} a ${citta(k.da).nome}, per ${k.premio} fiorini.`);
  while (s.giorno === g0 && !s.finita) { turno(s, r, 1); if (s.giorno === g0 && fermo(s)) break; }
  return r;
}
/** Si lascia il contratto che si ha: niente paga, la voce gira come per uno scaduto. Null se non si puo'. */
export function lasciaContratto(s) {
  const k = s.contratto; if (!k || s.inBattaglia || s.finita) return null;
  const r = { righe: [] }; libera(s); perdi(s, r, false); const fama = rinomanza(s, 'fallito');
  const t = `Lasciate il contratto: ${minuscola(testoContratto(k).titolo)}. Niente paga, e la voce gira.`; scrivi(s, `Giorno ${s.giorno}: ${t}`); return { testo: t, fama };
}
export function accetta(s, i) {
  const k = offerte(s)[i]; if (!k || noAccetta(s, i) || DATI.mondo.contratti[k.tipo].in_citta) return false;
  s.offerte.lista.splice(i, 1); s.contratto = k; const sp = DATI.mondo.contratti[k.tipo].sul_posto;
  if (sp === 'campo') { const g = gruppo(s, k.campo); g.contratto = true; g.visto = true; k.gruppo = g.id; } // il consiglio vi dice dov'e': si segna sulla mappa
  else if (sp) k.gruppo = covo(s, k).id; scrivi(s, `Giorno ${s.giorno}: contratto preso, ${minuscola(testoContratto(k).titolo)} (${k.premio} fiorini).`); return true;
}
// ---------------------------------------------------------------- commercio
/** Quanto si carica sui carri: qualcosa di base e qualcosa per ogni uomo. */
export const caricoMax = (s) => { const K = DATI.mondo.commercio; return K.carico_base + K.carico_per_uomo * s.uomini.length; };
/** Quanto e' gia' caricato: le merci, e il carico del contratto se ne ha uno. */
export const carico = (s) => Object.values(s.merci || {}).reduce((a, n) => a + n, 0) + ((s.contratto && DATI.mondo.contratti[s.contratto.tipo]?.carico) || 0);
/** Un'onda tra -1 e 1 per merce e citta', che cambia ogni pochi giorni ed e' diversa da una campagna all'altra. */
function onda(s, c, m) { let h = s.dado ^ 0x811c9dc5; for (const ch of `${c}:${m}:${(s.giorno / DATI.mondo.commercio.periodo) | 0}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193); return ((h >>> 0) % 2001) / 1000 - 1; }
/** Il prezzo di una merce in una citta', per chi compra: basso dove la fanno, alto dove la cercano; oscilla ogni pochi giorni,
 *  in guerra ferro e grano rincarano, e si muove con quello che la compagnia vi ha comprato (sale) o venduto (scende) di recente. */
export function prezzoMerce(s, c, m, vendo = false) {
  const K = DATI.mondo.commercio, C = DATI.mondo.citta[c], sp0 = s.spaccio?.[c]?.[m] || 0, sp = vendo ? Math.max(0, sp0) : sp0; // a chi vende conta solo quanto vi si e' gia' venduto
  const f = (C.produce?.includes(m) ? K.produce : C.chiede?.includes(m) ? K.chiede : 1) * (1 + (K.oscilla / 100) * onda(s, c, m)) * (s.guerra ? K.guerra[m] || 1 : 1) * Math.min(1.6, Math.max(0.5, 1 - (K.satura / 100) * sp));
  return Math.max(1, Math.round(DATI.mondo.merci[m].prezzo * f));
}
/** Quanto pagano a chi vende: un po' meno di quanto chiedono a chi compra (e comprare tanto non alza quel che pagano a voi). */
export const prezzoVendo = (s, c, m) => Math.max(1, Math.round(prezzoMerce(s, c, m, true) * DATI.mondo.commercio.vendita));
/** Perche' non si puo' comprare (o vendere) una merce qui; vuoto se si puo'. */
export function noMerce(s, m, vendo = false) {
  if (!s.citta || s.inBattaglia || s.finita || !DATI.mondo.merci[m]) return 'Solo in città';
  if (vendo) return (s.merci[m] || 0) > 0 ? '' : 'Non ne avete';
  return s.fiorini < prezzoMerce(s, s.citta, m) ? 'Non bastano i fiorini' : carico(s) >= caricoMax(s) ? 'I carri sono pieni' : '';
}
const spaccio = (s, m, d) => { const v = (s.spaccio[s.citta] ||= {}); v[m] = (v[m] || 0) + d; };
/** Compra un carico di merce, al prezzo di oggi: si ricorda quanto si e' speso, per sapere poi se si guadagna. */
export function compraMerce(s, m) { if (noMerce(s, m)) return false; const p = prezzoMerce(s, s.citta, m); s.fiorini -= p; s.merci[m] = (s.merci[m] || 0) + 1; s.pagato[m] = (s.pagato[m] || 0) + p; spaccio(s, m, -1); return true; }
/** Vende un carico di merce. */
export function vendiMerce(s, m) {
  if (noMerce(s, m, true)) return false; const p = prezzoVendo(s, s.citta, m), n = s.merci[m];
  s.fiorini += p; s.pagato[m] = Math.round(((s.pagato[m] || 0) * (n - 1)) / n); if (!(s.merci[m] = n - 1)) { delete s.merci[m]; delete s.pagato[m]; } spaccio(s, m, 1); return true;
}
/** Le citta' (aperte) che cercano una merce: li' si vende bene. */
export const doveSiVende = (s, m) => Object.keys(DATI.mondo.citta).filter((c) => DATI.mondo.citta[c].chiede?.includes(m) && !chiusa(s, c));
/** Ogni giorno i prezzi toccati dalla compagnia tornano un po' verso il solito. */
function recuperaPrezzi(s) {
  const R = DATI.mondo.commercio.recupera;
  for (const c of Object.keys(s.spaccio)) { const v = s.spaccio[c]; for (const m of Object.keys(v)) { v[m] = Math.sign(v[m]) * Math.max(0, Math.abs(v[m]) - R); if (!v[m]) delete v[m]; } if (!Object.keys(v).length) delete s.spaccio[c]; }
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
export const reclute = (s) => (s.citta && !malvisti(s) && s.reclute?.citta === s.citta ? s.reclute.lista : []);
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
  const u = nuovoUomo(sc, `recluta_${s.reclutati}`);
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
export const pezzo = datiPezzo;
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
  if (p.tipo === 'elmo' && u.senza_elmo) return `${primoNome(u.nome)} non porta elmi`;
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
  // i gradi migliori arrivano in bottega solo quando la compagnia ha fama abbastanza
  const r = dadoAParte(s, 'bottega'), g = EQ().gradi_fama.filter((f) => (s.fama || 0) >= f).length, V = Object.fromEntries(DA_BOTTEGA.map((t) => [t, EQ().in_vendita[t].filter((id) => gradoPezzo(t, id) <= g)])), lista = [];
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
    if (tipo === 'arma') return u.arma !== id && Object.keys(DATI.arti).some((k) => (u.arti[k] || 0) > 0 && DATI.arti[k].armi?.includes(figura('arma', id)));
    if (tipo === 'elmo' && u.senza_elmo) return false;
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
/** Dopo una vittoria: qualche pezzo dei nemici caduti, di rado un pezzo leggendario, tutto quello che portavano i compagni morti,
 *  e qualche razione. Con l'astuzia si trova di piu'. Ha un dado a parte. I pezzi restano da scegliere (bottinoOra). */
function raccogli(s, b, morti) {
  const E = EQ(), r = dadoAParte(s, `bottino${s.battaglie}`), w = dono(s, 'astuzia', 2), presi = [], max = E.bottino_max + Math.floor(w / 25), prob = E.bottino * (1 + w / 100);
  for (const u of b.uomini.filter((x) => x.squadra && !x.vivo)) {
    if (presi.length >= max) break; if (caso(r, 1, 100) > prob) continue;
    const v = TIPI.filter((t) => u.d[t] && pezzo(t, u.d[t]) && !riservato(t, u.d[t])); if (v.length) { const t = scegli(r, v); presi.push({ tipo: t, id: u.d[t] }); }
  }
  if (caso(r, 1, 10000) <= probLeggendario(s) * 100) presi.push(scegli(r, leggendari()));
  for (const sc of morti) for (const t of TIPI) if (sc[t]) presi.push({ tipo: t, id: sc[t] });
  presi.sort((a, c) => gradoPezzo(c.tipo, c.id) - gradoPezzo(a.tipo, a.id) || pezzo(c.tipo, c.id).prezzo - pezzo(a.tipo, a.id).prezzo);
  return { pezzi: presi, viveri: Math.round(caso(r, ...E.bottino_viveri) * (1 + w / 100)) };
}
/** La probabilita' (per cento) di un pezzo leggendario dopo una vittoria: bassa, sale un poco con la fama e con l'astuzia. */
export function probLeggendario(s) { const L = EQ().leggendario; return Math.min(L.massimo, L.base + (s.fama || 0) * L.per_fama) * (1 + dono(s, 'astuzia', 2) / 100); }
/** Il grado di un pezzo: 1-3, 4 se leggendario. */
export const gradoPezzo = (tipo, id) => pezzo(tipo, id)?.grado || 1;
/** Come si chiama la rarita' di un grado. Le pozioni non ne hanno. */
export const RARITA = ['', 'Comune', 'Non comune', 'Raro', 'Leggendario'];
export const rarita = (tipo, id) => (tipo === 'pozione' ? '' : RARITA[gradoPezzo(tipo, id)]);
/** Tutti i pezzi leggendari. */
const leggendari = () => [...Object.keys(DATI.armi).map((id) => ({ tipo: 'arma', id })), ...['corpo', 'elmo', 'scudo'].flatMap((t) => Object.keys(DATI.protezioni[{ corpo: 'corpi', elmo: 'elmi', scudo: 'scudi' }[t]]).map((id) => ({ tipo: t, id })))].filter((p) => gradoPezzo(p.tipo, p.id) >= 4 && !riservato(p.tipo, p.id) && !pezzo(p.tipo, p.id).unica); // i pezzi unici (i pugni di Phil) non si trovano
/** Lo stesso pezzo, di grado g: della stessa famiglia d'armi o della stessa classe di protezione. Se non c'e', il pezzo com'era. */
export function superiore(tipo, id, g) {
  const x = pezzo(tipo, id); if (!x || tipo === 'pozione') return id; const v = tipo === 'arma' ? DATI.armi : DATI.protezioni[{ corpo: 'corpi', elmo: 'elmi', scudo: 'scudi' }[tipo]];
  const stessa = (k) => (tipo === 'arma' ? (v[k].base || k) === (x.base || id) : v[k].classe === x.classe) && (v[k].grado || 1) === g && !v[k].riservata && !v[k].unica;
  return Object.keys(v).find((k) => stessa(k) && figura(tipo, k) === figura(tipo, id)) || Object.keys(v).find(stessa) || id;
}
/** Il bottino in attesa dopo una vittoria: i pezzi da scegliere, i fiorini e le razioni gia' presi, il posto nei bagagli. */
export const bottinoOra = (s) => (s.bottino?.pezzi?.length ? { ...s.bottino, posto: EQ().bagagli_max - s.bagagli.length } : null);
/** Prende il pezzo i del bottino, se nei bagagli c'e' posto. */
export function prendi(s, i) { const b = s.bottino, p = b?.pezzi?.[i]; if (!p || s.bagagli.length >= EQ().bagagli_max) return false; b.pezzi.splice(i, 1); s.bagagli.push(p); ordina(s); return true; }
/** Prende tutto quello che entra nei bagagli; restituisce quanti pezzi. */
export function prendiTutto(s) { let n = 0; while (s.bottino?.pezzi?.length && prendi(s, 0)) n++; return n; }
/** Lascia il resto del bottino sul campo. */
export function lascia(s) { s.bottino = null; }

// ---------------------------------------------------------------- la mappa: turni, movimento, gruppi in giro
/** Quante celle di strada si fanno in un turno: altrove si va piu' piano. Le migliorie della compagnia passeranno di qui. */
export function movimento(s) { const W = DATI.mondo; return W.movimento + dono(s, 'marcia') - (s.contratto?.tipo === 'scorta' ? W.scorta_lenta : 0); }
/** Il turno contato dall'inizio della campagna. */
export const adesso = (s) => (s.giorno - 1) * DATI.mondo.turni_al_giorno + s.turno;
/** Il momento della giornata, in parole. */
export const momento = (s) => DATI.mondo.momenti[s.turno] || '';
const fermo = (s) => !!(s.finita || s.evento || s.inBattaglia || s.incontro);
const nuovoEsito = () => ({ righe: [], passi: [], gruppi: [], evento: false, battaglia: false, incontro: false, giorno: false });
export const gruppo = (s, id) => s.gruppi.find((g) => g.id === id) || null;
const gruppoIn = (s, c, tranne = null) => s.gruppi.find((g) => g.cella === c && g !== tranne) || null;
export const ostile = (g) => !!DATI.mondo.gruppi[g.tipo]?.ostile;
/** Un gruppo che non si muove: l'accampamento dei briganti. Non va in giro, non tende agguati, non si scontra con gli altri e non conta nel tetto. */
export const fisso = (g) => !!DATI.mondo.gruppi[g.tipo]?.fermo;

// ---------------------------------------------------------------- la guerra
/** In guerra, i soldati della parte nemica sono nemici della compagnia. */
export const nemicoDi = (s, g) => !!(s.guerra && DATI.mondo.gruppi[g.tipo]?.per_fazione && g.fazione === s.guerra.nemico);
/** Chi vuole male alla compagnia: i briganti, e in guerra i soldati nemici. */
export const contro = (s, g) => ostile(g) || nemicoDi(s, g);
/** Due pattuglie di parti diverse, quando c'e' la guerra: si danno addosso. */
const inGuerra = (s, a, b) => !!s.guerra && !!DATI.mondo.gruppi[a.tipo]?.per_fazione && !!DATI.mondo.gruppi[b.tipo]?.per_fazione && a.fazione !== b.fazione;
/** Una citta' della parte nemica: le porte sono chiuse. */
export const chiusa = (s, c) => !!(s.guerra && c && fazioneDi(c) === s.guerra.nemico);
/** La citta' da prendere: la capitale della parte nemica. */
export const daPrendere = (s) => (s.guerra ? DATI.mondo.fazioni[s.guerra.nemico].capitale : '');
/** Quanti difendono le mura: quelli di guardia, piu' le riserve che la parte nemica non ha ancora mandato in campo. */
export const difensori = (s) => { const G = DATI.mondo.guerra; return Math.min(uominiBanda(G.guarnigione, 99).length, G.mura + (s.guerra?.riserve || 0)); };
/** A che punto e' la guerra, in una riga: chi e' il nemico, cosa prendere ed entro quando, quanti sulle mura. */
export function statoGuerra(s) {
  if (!s.guerra) return ''; const F = DATI.mondo.fazioni;
  return `In guerra con ${F[s.guerra.nemico].nome}: ${citta(daPrendere(s)).nome} va presa entro il giorno ${fineGuerra(s)}. Sulle mura ${difensori(s)} uomini.`;
}
/** L'ultimo giorno per prendere la citta': poi la pace si fa senza la compagnia. */
export const fineGuerra = (s) => (s.guerra ? s.guerra.giorno + DATI.mondo.guerra.durata : 0);
/** La compagnia sceglie la sua parte: le porte nemiche si chiudono, i contratti con le citta' nemiche non valgono piu',
 *  la propria parte dimentica i vecchi torti, e le pattuglie diventano di piu'. */
function iniziaGuerra(s, parte, righe) {
  const W = DATI.mondo, F = W.fazioni, nemico = Object.keys(F).find((f) => f !== parte); if (!F[parte] || !nemico || s.guerra) return;
  s.guerra = { parte, nemico, giorno: s.giorno, riserve: W.guerra.riserve };
  if (s.citta && chiusa(s, s.citta)) { righe.push(`Le guardie di ${citta(s.citta).nome} vi accompagnano fuori dalle porte.`); s.citta = ''; }
  const k = s.contratto; if (k && (chiusa(s, k.da) || chiusa(s, k.meta))) { libera(s); s.contratto = null; righe.push(`Il contratto non vale più: ${minuscola(testoContratto(k).titolo)}.`); }
  for (const c of F[parte].citta) delete s.malvisti[c];
  s.offerte = null;
  for (const f of Object.keys(F)) for (let k2 = 0; k2 < W.guerra.pattuglie && mancanti(s, 'soldati').includes(f) && !piena(s); k2++) nasce(s, 'soldati', true, f);
  righe.push(`Prendete ${citta(daPrendere(s)).nome} entro il giorno ${fineGuerra(s)}. Ogni pattuglia di ${F[nemico].nome} distrutta vale ${W.guerra.taglia} fiorini, e prima o poi lascia sguarnite le mura.`);
  scrivi(s, `Giorno ${s.giorno}: la compagnia si schiera con ${F[parte].nome} contro ${F[nemico].nome}.`);
}
/** La fazione di una citta' (perugia, assisi), o '' se non sta con nessuno. */
export const fazioneDi = (c) => Object.keys(DATI.mondo.fazioni || {}).find((f) => DATI.mondo.fazioni[f].citta.includes(c)) || '';
/** La fazione di un gruppo: i soldati la portano con se', i viaggiatori sono della citta' da cui sono partiti, i briganti di nessuno. */
export const fazioneGruppo = (g) => g.fazione || (ostile(g) ? '' : fazioneDi(g.da));
/** Le citta' che vi tengono il muso se assaltate il gruppo g: quelle della fazione per i soldati, partenza e arrivo per i viaggiatori. */
export const offese = (g) => (DATI.mondo.gruppi[g.tipo].per_fazione ? [...DATI.mondo.fazioni[g.fazione].citta] : [g.da, g.a].filter(Boolean));
/** Le stesse in parole: «a Perugia e nelle sue città», «a Todi e Orvieto». */
export const voceOffese = (g) => (DATI.mondo.gruppi[g.tipo].per_fazione ? `a ${DATI.mondo.fazioni[g.fazione].nome} e nelle sue città` : `a ${citta(g.da).nome} e ${citta(g.a).nome}`);
const calmo = (s, g) => (g.calma || 0) > adesso(s);
/** Chi e': per i briganti il nome della banda, per gli altri il tipo di gruppo. */
export const nomeGruppo = (g) => (g.capo ? `${g.capo} e i suoi` : ostile(g) ? DATI.bande[g.banda].nome : DATI.mondo.gruppi[g.tipo].per_fazione ? `${DATI.mondo.gruppi[g.tipo].nome} di ${DATI.mondo.fazioni[g.fazione].nome}` : DATI.mondo.gruppi[g.tipo].nome);
/** I gruppi che la compagnia vede: i vicini, quelli di cui ha avuto notizia, la banda del contratto. */
/** Fin dove vede la compagnia, in celle: di piu' con gli esploratori. */
export const vista = (s) => DATI.mondo.vista + dono(s, 'esploratori');
export function visibili(s) { const m = M.regione(), t = adesso(s); return s.gruppi.filter((g) => (fisso(g) ? g.visto : g.contratto || (g.svelato || 0) > t || M.distanza(m, g.cella, s.cella) <= vista(s))); }
/** Da quanto vicino si scopre un accampamento, nascosto nel bosco: poche celle, qualcuna in piu' con gli esploratori. */
export const vistaCampi = (s) => DATI.mondo.gruppi.accampamento.vista + Math.floor(dono(s, 'esploratori') / 3);
/** Gli accampamenti che la compagnia ha a tiro di vista si segnano sulla mappa, per sempre. */
function scopri(s, r) {
  const m = M.regione(); for (const g of s.gruppi) if (fisso(g) && !g.visto && M.distanza(m, g.cella, s.cella) <= vistaCampi(s)) { g.visto = true; r.righe.push(`Tra gli alberi, il fumo di un accampamento di briganti, ${M.verso(m, s.cella, g.cella)}.`); }
}

function nuovoGruppo(s, tipo, cella, extra = {}) { const g = { id: s.prossimo++, tipo, cella, calma: 0, svelato: 0, strada: [], ...extra }; g.quanti = quantiBanda(s, g.banda || DATI.mondo.gruppi[tipo].banda, g.id); s.gruppi.push(g); return g; }
/** Dove va un viaggiatore arrivato in citta': i mercanti ovunque, i villici in una citta' vicina, lungo una strada, i soldati in un'altra citta' della loro fazione. */
function nuovaMeta(s, g) {
  const v = g.tipo === 'villici' ? DATI.regione.strade.filter((x) => x.includes(g.da)).map((x) => (x[0] === g.da ? x[1] : x[0])) : DATI.mondo.gruppi[g.tipo].per_fazione ? DATI.mondo.fazioni[g.fazione].citta.filter((x) => x !== g.da) : Object.keys(DATI.mondo.citta).filter((x) => x !== g.da);
  g.a = scegli(s, v); g.strada = [];
}
/** Nasce un gruppo: i briganti in un covo lontano dalla compagnia, i viaggiatori in una citta' (all'inizio, gia' per strada); i soldati in una citta' della loro fazione. */
function nasce(s, tipo, sparsi = false, fazione = null) {
  const m = M.regione(), G = DATI.mondo.gruppi[tipo];
  // l'accampamento: in un bosco lontano dalle citta', dalle strade, dalla compagnia e dagli altri accampamenti
  if (G.fermo) {
    const bosco = M.TERRENI.indexOf('bosco'), altri = s.gruppi.filter(fisso), v = [];
    for (let i = 0; i < m.n; i++) if (m.terreno[i] === bosco && m.passo[i] < Infinity && !m.zona[i] && !m.citta.has(i) && !m.strada[i] && !m.fiume[i] && !gruppoIn(s, i) && M.distanza(m, i, s.cella) >= 12
      && Object.values(m.dove).every((c) => M.distanza(m, c, i) >= G.lontano) && altri.every((x) => M.distanza(m, x.cella, i) >= G.distanti)) v.push(i);
    if (!v.length) return null; const c = v[caso(s, 0, v.length - 1)];
    return nuovoGruppo(s, tipo, c, { banda: G.banda, forza: forzaNemici(s, G.banda), tana: c, meta: null, pronto: s.giorno + G.ogni, visto: false });
  }
  if (G.ostile) {
    const v = m.tane.filter((i) => M.distanza(m, i, s.cella) >= 12 && !gruppoIn(s, i)); if (!v.length) return null;
    const tana = v[caso(s, 0, v.length - 1)], banda = scegli(s, G.bande);
    return nuovoGruppo(s, tipo, tana, { banda, forza: forzaNemici(s, banda), tana, meta: null });
  }
  const da = scegli(s, fazione ? DATI.mondo.fazioni[fazione].citta : Object.keys(DATI.mondo.citta)), g = nuovoGruppo(s, tipo, m.dove[da], { da, a: '', sosta: 0, ...(fazione ? { fazione } : {}) }); nuovaMeta(s, g);
  if (sparsi) { const p = M.percorso(m, g.cella, m.dove[g.a]); if (p && p.celle.length > 1) { const k = caso(s, 0, p.celle.length - 2); if (!gruppoIn(s, p.celle[k]) && p.celle[k] !== s.cella) { g.cella = p.celle[k]; g.strada = p.celle.slice(k + 1); } } }
  return g;
}
/** Chi manca di un tipo: [null] se ne serve uno, per i soldati le fazioni che ne hanno meno del dovuto; [] se ce ne sono abbastanza. */
function mancanti(s, tipo) {
  const G = DATI.mondo.gruppi[tipo], v = s.gruppi.filter((g) => g.tipo === tipo && !g.contratto), quanti = G.per_fazione && s.guerra ? DATI.mondo.guerra.pattuglie : G.quanti;
  return G.per_fazione ? Object.keys(DATI.mondo.fazioni).filter((f) => v.filter((g) => g.fazione === f).length < quanti) : v.length < quanti ? [null] : [];
}
/** La mappa e' piena: oltre il tetto non nasce nessuno (la banda del contratto e gli accampamenti non contano, e in guerra nemmeno le pattuglie). */
const piena = (s) => s.gruppi.filter((g) => !g.contratto && !fisso(g) && !(s.guerra && DATI.mondo.gruppi[g.tipo].per_fazione)).length >= DATI.mondo.tetto_gruppi;
/** All'inizio della campagna: tutti i gruppi previsti dai dati, fino al tetto. */
function popola(s) { for (const tipo of Object.keys(DATI.mondo.gruppi)) for (let k = 0; k < 20 && !piena(s) && mancanti(s, tipo).length; k++) nasce(s, tipo, true, mancanti(s, tipo)[0]); }
/** Una banda esce dall'accampamento c, da una cella libera accanto, e va a battere le strade attorno a uno dei covi della regione. */
function dalCampo(s, c, tipo) {
  const m = M.regione(), G = DATI.mondo.gruppi[tipo], v = M.vicini(m, c.cella).filter((i) => m.passo[i] < Infinity && !m.zona[i] && !m.citta.has(i) && !gruppoIn(s, i) && i !== s.cella); if (!v.length) return null;
  const banda = scegli(s, G.bande); return nuovoGruppo(s, tipo, v[caso(s, 0, v.length - 1)], { banda, forza: forzaNemici(s, banda), tana: m.tane[caso(s, 0, m.tane.length - 1)], campo: c.cella, meta: null });
}
/** Ogni giorno, al posto di chi manca (sconfitto, assaltato) ne arriva uno nuovo per tipo, se la mappa non e' piena. I briganti escono solo dagli
 *  accampamenti, uno ogni pochi giorni ciascuno; un accampamento distrutto rinasce altrove dopo un po'. */
function ripopola(s) {
  const W = DATI.mondo;
  for (const tipo of Object.keys(W.gruppi)) {
    const G = W.gruppi[tipo];
    if (G.fermo) { s.rinascite = s.rinascite.filter((d) => d > s.giorno); for (let k = 0; k < G.quanti && s.gruppi.filter((g) => g.tipo === tipo).length + s.rinascite.length < G.quanti; k++) nasce(s, tipo); continue; }
    if (Object.values(W.gruppi).some((x) => x.manda === tipo)) {
      for (const c of s.gruppi.filter((g) => fisso(g) && W.gruppi[g.tipo].manda === tipo)) if ((c.pronto ?? 0) <= s.giorno && !piena(s) && mancanti(s, tipo).length && dalCampo(s, c, tipo)) c.pronto = s.giorno + W.gruppi[c.tipo].ogni;
      continue;
    }
    if (G.per_fazione) { // una pattuglia nuova per parte al giorno; in guerra la parte nemica la prende dalle riserve, finche' ne ha
      for (const f of mancanti(s, tipo)) { if (piena(s)) break; if (s.guerra?.nemico === f) { if (s.guerra.riserve <= 0) continue; s.guerra.riserve--; } nasce(s, tipo, false, f); }
      continue;
    }
    if (!piena(s) && mancanti(s, tipo).length) nasce(s, tipo, false, mancanti(s, tipo)[0]);
  }
}
/** La banda del contratto: si accampa in un covo nei dintorni della citta' meta; quella della taglia parte da li' e poi gira per la regione. */
function covo(s, k) {
  const m = M.regione(), c = m.dove[k.meta], v = m.tane.filter((i) => M.distanza(m, c, i) <= 10 && !gruppoIn(s, i));
  const tana = v.length ? v[caso(s, 0, v.length - 1)] : m.tane.reduce((a, i) => (M.distanza(m, c, i) < M.distanza(m, c, a) ? i : a));
  return nuovoGruppo(s, 'briganti', tana, { banda: k.banda, forza: k.forza, tana, meta: null, contratto: true, ...(DATI.mondo.contratti[k.tipo].sul_posto === 'vaga' ? { vaga: true, capo: k.capo } : {}) });
}
/** Il contratto e' finito (compiuto, fallito, scaduto): la sua banda diventa una banda come le altre. */
function libera(s) { const g = s.contratto?.gruppo != null && gruppo(s, s.contratto.gruppo); if (g) g.contratto = false; }
/** Un posto a caso attorno al covo, dove andare a girare. */
function giro(s, g) {
  const m = M.regione(), r = Math.max(2, DATI.mondo.gruppi[g.tipo].vagare >> (g.contratto ? 1 : 0)), c0 = g.tana % m.cols, r0 = (g.tana / m.cols) | 0;
  for (let k = 0; k < 12; k++) {
    const c = c0 + caso(s, -r, r), y = r0 + caso(s, -r, r), i = y * m.cols + c;
    if (c >= 0 && y >= 0 && c < m.cols && y < m.rows && m.passo[i] < Infinity && !m.zona[i] && !m.citta.has(i)) return i;
  }
  return g.tana;
}
/** Chi non dorme due notti nello stesso posto: un covo nuovo, a qualche ora di cammino da dov'e' (non troppe, se no non lo si prende piu'). */
function altraTana(s, g) { const m = M.regione(), v = m.tane.filter((i) => { const d = M.distanza(m, i, g.cella); return d >= 4 && d <= 10; }); return v.length ? v[caso(s, 0, v.length - 1)] : g.tana; }
const prezzoBriganti = (m) => (j) => (m.zona[j] ? Infinity : m.passo[j]);
/** I viaggiatori che un brigante vede: il piu' vicino, fuori dalle citta' e dalle zone sorvegliate. La banda del contratto resta al covo. */
function predaDi(s, g) {
  const m = M.regione(), W = DATI.mondo; if (g.contratto) return null;
  return s.gruppi.filter((x) => W.gruppi[x.tipo].preda && !m.citta.has(x.cella) && !m.zona[x.cella] && M.distanza(m, g.cella, x.cella) <= W.gruppi[g.tipo].vista).sort((a, b) => M.distanza(m, g.cella, a.cella) - M.distanza(m, g.cella, b.cella))[0] || null;
}
/** Il brigante a cui dei soldati danno la caccia: il piu' vicino che vedono, se e' vicino ai viaggiatori o a una citta' della loro fazione. */
function briganteDa(s, g) {
  const m = M.regione(), W = DATI.mondo, G = W.gruppi[g.tipo], mie = W.fazioni[g.fazione].citta.map((c) => m.dove[c]), miei = s.gruppi.filter((x) => W.gruppi[x.tipo].preda && fazioneGruppo(x) === g.fazione);
  const minaccia = (b) => miei.some((x) => M.distanza(m, x.cella, b.cella) <= G.protegge) || mie.some((c) => M.distanza(m, c, b.cella) <= G.protegge);
  return s.gruppi.filter((b) => ((ostile(b) && !fisso(b) && !b.contratto && minaccia(b)) || (inGuerra(s, g, b) && !m.citta.has(b.cella))) && M.distanza(m, g.cella, b.cella) <= G.vista).sort((a, b) => M.distanza(m, g.cella, a.cella) - M.distanza(m, g.cella, b.cella))[0] || null;
}
/** Un turno di un gruppo: i briganti inseguono la compagnia se la vedono, se no girano attorno al covo; i viaggiatori vanno di citta' in citta'. */
function passiGruppo(s, g, r) {
  const m = M.regione(), G = DATI.mondo.gruppi[g.tipo], t = adesso(s), fuori = !s.citta, occupata = (c) => !m.citta.has(c) && (gruppoIn(s, c, g) || (fuori && c === s.cella));
  if ((g.sosta || 0) > t || G.fermo) return;
  let celle, caccia = false, dove = s.cella;
  if (contro(s, g) && fuori && !calmo(s, g) && !m.zona[s.cella] && M.distanza(m, g.cella, s.cella) <= G.vista + (s.contratto?.tipo === 'scorta' ? G.attira || 0 : 0)) {
    const vietate = new Set(s.gruppi.filter((x) => x !== g && !m.citta.has(x.cella)).map((x) => x.cella)), p = M.percorso(m, g.cella, s.cella, vietate, prezzoBriganti(m));
    if (p) { celle = p.celle; caccia = true; g.strada = []; }
  }
  // se no, i briganti vanno addosso ai viaggiatori che vedono, e i soldati ai briganti che minacciano i loro
  const q = caccia ? null : G.ostile ? predaDi(s, g) : G.per_fazione ? briganteDa(s, g) : null;
  if (q) {
    const vietate = new Set(s.gruppi.filter((x) => x !== g && x !== q && !m.citta.has(x.cella)).map((x) => x.cella)), p = M.percorso(m, g.cella, q.cella, vietate, G.ostile ? prezzoBriganti(m) : undefined);
    if (p) { celle = p.celle; caccia = true; dove = q.cella; g.strada = []; }
  }
  if (!caccia) {
    if (!g.strada.length) {
      if (G.ostile && (g.meta == null || g.meta === g.cella)) { if (g.vaga) g.tana = altraTana(s, g); g.meta = giro(s, g); }
      const p = M.percorso(m, g.cella, G.ostile ? g.meta : m.dove[g.a], null, G.ostile ? prezzoBriganti(m) : undefined);
      if (!p) { if (G.ostile) g.meta = null; else nuovaMeta(s, g); return; }
      g.strada = p.celle;
    }
    celle = g.strada;
  }
  let pm = G.movimento; const fatti = [];
  for (const c of celle) {
    if (caccia && M.distanza(m, g.cella, dove) <= 1) break;
    const k = m.passo[c]; if (k > pm) break;
    if (occupata(c)) {
      // due viaggiatori che si vengono incontro sulla stessa strada si scambiano di posto, invece di aspettarsi per sempre
      const o = !G.ostile && !(fuori && c === s.cella) ? gruppoIn(s, c, g) : null;
      if (!o || ostile(o) || o.strada[0] !== g.cella) break;
      o.cella = g.cella; o.strada = o.strada.slice(1); r.gruppi.push({ id: o.id, celle: [o.cella] });
    }
    pm -= k; g.cella = c; fatti.push(c);
  }
  if (!caccia) g.strada = g.strada.slice(fatti.length);
  if (g.vaga && !caccia && g.cella === g.meta) g.sosta = t + 1 + caso(s, 0, 1); // il bandito, arrivato, si ferma un poco: e' li' che lo si raggiunge
  if (fatti.length) r.gruppi.push({ id: g.id, celle: fatti });
  if (!G.ostile && g.cella === m.dove[g.a]) { g.da = g.a; nuovaMeta(s, g); g.sosta = t + 1 + caso(s, 0, 2); }
}
/** La compagnia incontra il gruppo g: loro = sono loro ad averla raggiunta. */
function incontra(s, g, loro, r) { s.incontro = { gruppo: g.id, loro }; s.via = null; s.bersaglio = null; g.svelato = Math.max(g.svelato || 0, adesso(s) + 1); r.incontro = true; }
/** Un brigante accanto alla compagnia, fuori dalle zone sorvegliate, che non e' stato pagato o battuto da poco. */
function agguato(s, c = s.cella, tranne = null) { const m = M.regione(); return m.zona[c] ? null : s.gruppi.find((g) => g !== tranne && contro(s, g) && !fisso(g) && !m.citta.has(g.cella) && !calmo(s, g) && M.distanza(m, g.cella, c) <= 1) || null; }

/** Quanto pesa un gruppo in uno scontro sulla mappa: i suoi uomini (vita, mischia due volte, difesa, tiro), di piu' con la forza della banda. */
function potenza(s, g) {
  const banda = g.banda || DATI.mondo.gruppi[g.tipo].banda, f = g.forza ?? DATI.bande[banda].forza;
  return uominiBanda(banda, quantiGruppo(s, g)).reduce((t, id) => { const u = DATI.unita[id]; return t + u.vita + 2 * u.mischia + u.difesa + (u.tiro || 0); }, 0) * Math.max(0.5, 1 + f * 0.06);
}
/** Chi e' in uno scontro, in parole. */
const chiScontro = (g) => (g.tipo === 'mercanti' ? `una carovana diretta a ${citta(g.a).nome}` : `dei villici in cammino verso ${citta(g.a).nome}`);
/** Due gruppi si scontrano: vince piu' spesso il piu' forte (in proporzione al cubo della potenza). Chi perde sparisce; chi vince lascia
 *  qualcuno sul terreno e si ferma un poco. Se la compagnia e' abbastanza vicina da vederlo, lo racconta. */
function scontro(s, a, b, r) {
  const W = DATI.mondo, pa = potenza(s, a) ** 3, pb = potenza(s, b) ** 3, vinto = caso(s, 1, 1000) <= (1000 * pa) / (pa + pb), vince = vinto ? a : b;
  s.gruppi = s.gruppi.filter((x) => x !== (vinto ? b : a)); vince.quanti = Math.max(1, quantiGruppo(s, vince) - W.scontro.perdite); vince.sosta = adesso(s) + W.scontro.sosta; vince.strada = [];
  if (M.distanza(M.regione(), a.cella, s.cella) > vista(s)) return;
  r.righe.push(inGuerra(s, a, b) ? `Poco lontano i soldati di ${W.fazioni[a.fazione].nome} e quelli di ${W.fazioni[b.fazione].nome} si danno addosso: hanno la meglio quelli di ${W.fazioni[vince.fazione].nome}.`
    : ostile(a) ? `Poco lontano dei briganti assalgono ${chiScontro(b)}${vinto ? ', e hanno la meglio' : ', ma vengono respinti'}.`
    : `Poco lontano i soldati di ${W.fazioni[a.fazione].nome} danno addosso a dei briganti${vinto ? ' e li disperdono' : ', ma hanno la peggio'}.`);
}
/** Dopo i passi: un brigante accanto a dei viaggiatori li assale, dei soldati accanto a un brigante gli danno addosso. Non chi sta in citta',
 *  non la banda del contratto, non chi e' in un incontro o in battaglia con la compagnia. */
function scontri(s, r) {
  const m = M.regione(), W = DATI.mondo, t = adesso(s), presi = new Set([s.incontro?.gruppo, s.inBattaglia?.motivo?.gruppo].filter((x) => x != null));
  const libero = (x) => s.gruppi.includes(x) && !x.contratto && !fisso(x) && !presi.has(x.id) && !m.citta.has(x.cella);
  for (const a of [...s.gruppi]) {
    const G = W.gruppi[a.tipo]; if (!libero(a) || (G.ostile && (a.sosta || 0) > t)) continue; // i briganti che si spartiscono il bottino stanno fermi un poco
    const b = s.gruppi.find((x) => x !== a && libero(x) && M.distanza(m, a.cella, x.cella) <= 1 && (G.ostile ? W.gruppi[x.tipo].preda && !m.zona[x.cella] : G.per_fazione && (ostile(x) || inGuerra(s, a, x))));
    if (b) scontro(s, a, b, r);
  }
}
/** Un turno passa: gli altri si muovono, e a fine giornata si mangia, si paga e si guarisce (riposo: quanto piu' in fretta). */
function turno(s, r, riposo = 1, pasto = false) {
  for (const g of [...s.gruppi]) passiGruppo(s, g, r);
  if (!s.citta) scopri(s, r);
  if (!s.citta && !fermo(s)) { const g = agguato(s); if (g) incontra(s, g, true, r); }
  scontri(s, r);
  s.turno++;
  if (s.turno >= DATI.mondo.turni_al_giorno) { s.turno = 0; fineGiorno(s, r, riposo, pasto); }
  s.pm = movimento(s);
  if (s.finita) { s.incontro = null; s.evento = null; } // la compagnia si e' sciolta: nessuno sbarra piu' la strada
}
function fineGiorno(s, r, riposo, pasto) {
  const W = DATI.mondo, P = W.probabilita, k = s.contratto, g = passaGiorno(s, riposo, pasto); r.righe.push(...g.righe); r.giorno = true;
  if (!s.uomini.length) { s.finita = 'Della compagnia non resta nessuno.'; return; }
  if (!s.citta && s.mosso && !fermo(s)) {
    const pa = k?.tipo === 'scorta' ? P.agguato_scorta : W.contratti[k?.tipo]?.agguato || 0;
    if (pa && caso(s, 1, 100) <= pa && preparaBattaglia(s, campoPer(s), k.banda, { tipo: 'scorta' }, k.forza)) { r.righe.push(W.contratti[k.tipo].agguato_testo || (k.tipo === 'scorta' ? 'Un agguato al carro del mercante!' : 'Vi tendono un agguato: vogliono la lettera.')); r.battaglia = true; } // la meta resta: vinto lo scontro, il carro riprende la strada
    else if (caso(s, 1, 100) <= P.cammino) capita(s, 'cammino', r); // la meta resta: finito l'evento, si riprende il cammino
  }
  s.mosso = false;
  if (s.contratto && s.giorno > s.contratto.scadenza && !(s.inBattaglia && s.inBattaglia.motivo?.tipo !== 'evento')) {
    const t = `Il contratto è scaduto: ${minuscola(testoContratto(s.contratto).titolo)}. Niente paga, e la voce gira.`; r.righe.push(t); scrivi(s, `Giorno ${s.giorno}: ${t}`); libera(s); perdi(s, r, false); rinomanza(s, 'fallito');
  }
  guerraDelGiorno(s, r); if (s.finita) return;
  if (!fermo(s)) seguito(s, r);
  ripopola(s); aggiornaOfferte(s); aggiornaReclute(s); aggiornaBottega(s);
}
/** La guerra, giorno per giorno: qualche giorno prima se ne parla; il giorno fissato i messi chiedono da che parte state;
 *  passato il tempo per prendere la citta', la pace si fa senza la compagnia, ed e' finita. */
function guerraDelGiorno(s, r) {
  const G = DATI.mondo.guerra;
  if (!s.guerra && s.giorno === G.giorno - G.avviso) r.righe.push(`Nelle osterie non si parla d'altro: Perugia e Assisi affilano le armi.`);
  if (!s.guerra && s.giorno >= G.giorno && !fermo(s) && DATI.eventi.guerra) { s.evento = { id: 'guerra' }; s.via = null; s.bersaglio = null; r.evento = true; } // con la guerra cambiano le porte aperte: la meta si sceglie di nuovo
  if (s.guerra && s.giorno > fineGuerra(s) && !s.inBattaglia) {
    s.finita = `${DATI.mondo.fazioni[s.guerra.parte].nome} e ${DATI.mondo.fazioni[s.guerra.nemico].nome} fanno la pace senza di voi, e ${citta(daPrendere(s)).nome} resta in piedi. Nessuno paga una compagnia che non ha vinto: la compagnia si scioglie.`;
    r.righe.push(s.finita); scrivi(s, `Giorno ${s.giorno}: ${s.finita}`);
  }
}
/** Il contratto e' perso (scaduto, o la battaglia che contava e' andata male): per la difesa, la citta' lasciata sola vi tiene il muso. */
function perdi(s, r, dire = true) {
  const k = s.contratto, t = k && DATI.mondo.contratti[k.tipo]; if (!k) return; s.contratto = null;
  if (k.tipo === 'difesa') s.malvisti[k.meta] = s.giorno + DATI.mondo.malvisti;
  if (dire && t.perso) { const x = t.perso.replace(/\{meta\}/g, citta(k.meta).nome); r.righe.push(x); scrivi(s, `Giorno ${s.giorno}: ${x}`); }
}
/** Il seguito di un evento di qualche giorno fa (un debito, un nemico che si ricorda), se e' arrivato il suo giorno. Quelli "fuori" (un posto da raggiungere) aspettano che si esca dalle mura. */
function seguito(s, r) {
  const i = (s.seguiti || []).findIndex((x) => x.giorno <= s.giorno && !(s.citta && DATI.eventi[x.id]?.fuori)); if (i < 0) return;
  s.evento = { id: s.seguiti[i].id }; s.seguiti.splice(i, 1); r.evento = true;
}
/** Il percorso della compagnia fino alla cella dest, girando attorno a chi sta li' vicino. */
function percorsoDi(s, dest) {
  const m = M.regione(), v = new Set(s.gruppi.filter((g) => g.cella !== dest && !m.citta.has(g.cella) && M.distanza(m, g.cella, s.cella) <= 8).map((g) => g.cella));
  return M.percorso(m, s.cella, dest, v);
}
/** La compagnia cammina verso la meta (una cella, o un gruppo da raggiungere) finche' ha punti di movimento. */
function cammina(s, r) {
  const m = M.regione(), b = s.bersaglio != null ? gruppo(s, s.bersaglio) : null, dest = b ? b.cella : s.via;
  if (dest == null) { s.via = null; s.bersaglio = null; return; }
  if (b && M.distanza(m, s.cella, b.cella) <= 1) { incontra(s, b, false, r); return; }
  const p = percorsoDi(s, dest); if (!p) { r.righe.push('Di là non si passa, per ora.'); s.via = null; s.bersaglio = null; return; }
  for (const c of p.celle) {
    const k = m.passo[c]; if (k > s.pm || (!m.citta.has(c) && gruppoIn(s, c))) break;
    s.pm -= k; s.cella = c; s.mosso = true; r.passi.push(c);
    if (b && M.distanza(m, c, b.cella) <= 1) { incontra(s, b, false, r); return; }
    const h = agguato(s, c, b); if (h) { incontra(s, h, true, r); return; }
    if (vicinoA(s, c, r)) return;
    if (c === dest) { s.via = null; if (m.citta.has(c)) entra(s, r); return; }
  }
}
/** Dove porterebbe un tocco sulla cella: le celle, in che turno si arriva a ognuna, se c'e' un gruppo o una citta'. Null se non ci si va. */
export function strada(s, cella) {
  const m = M.regione(); if (fermo(s) || s.citta || !Number.isInteger(cella) || cella < 0 || cella >= m.n) return null;
  const id = m.citta.get(cella) || '', assedio = !!id && id === daPrendere(s), dentro = !!id && !chiusa(s, id); // nelle citta' nemiche non si entra; sotto le mura di quella da prendere si da' l'assalto
  if (cella === s.cella) return dentro || assedio ? { celle: [], turni: [], gruppo: null, entra: dentro ? id : '', assedio } : null;
  const g = visibili(s).find((x) => x.cella === cella && !m.citta.has(cella)) || null, p = percorsoDi(s, cella); if (!p) return null;
  const celle = g ? p.celle.slice(0, -1) : p.celle; let pm = s.pm, t = 0;
  const turni = celle.map((c) => { const k = m.passo[c]; if (k > pm) { t++; pm = movimento(s); } pm -= k; return t; });
  return { celle, turni, gruppo: g, entra: !g && dentro ? id : '', assedio: !g && assedio };
}
/** Si va verso la cella (o verso il gruppo che ci sta): si cammina finche' bastano i punti, il resto nei prossimi turni. */
export function muovi(s, cella) {
  const p = strada(s, cella); if (!p) return null;
  const r = nuovoEsito();
  if (cella === s.cella) { entra(s, r); return r; }
  if (p.gruppo) { s.bersaglio = p.gruppo.id; s.via = null; } else { s.via = cella; s.bersaglio = null; }
  // senza punti per il primo passo il turno finisce da solo: il secondo tocco basta per partire
  if (p.turni[0] > 0) { turno(s, r); if (fermo(s) || s.citta) return r; }
  cammina(s, r); return r;
}
/** Fuori dalle mura e senza punti per nessuna cella vicina: resta solo da finire il turno. */
export function senzaPassi(s) { const m = M.regione(); return !s.citta && !M.vicini(m, s.cella).some((c) => m.passo[c] <= s.pm); }
/** Passa il turno: gli altri si muovono, poi la compagnia riprende il cammino che aveva in corso. */
export function passaTurno(s) {
  if (fermo(s)) return null;
  const r = nuovoEsito(); turno(s, r);
  if (!fermo(s) && !s.citta && (s.via != null || s.bersaglio != null)) cammina(s, r);
  return r;
}
/** Dentro le mura: la scorta si paga; offerte, reclute e bottega si guardano. */
function entra(s, r) {
  const m = M.regione(), id = m.citta.get(s.cella); s.via = null; s.bersaglio = null;
  if (chiusa(s, id)) {
    if (id === daPrendere(s)) { s.incontro = { assedio: id }; r.incontro = true; }
    else r.righe.push(`Le porte di ${citta(id).nome} sono sbarrate: è una città di ${DATI.mondo.fazioni[s.guerra.nemico].nome}.`);
    return;
  }
  s.citta = id;
  const c = citta(s.citta), k = s.contratto; r.righe.push(`Entrate a ${c.nome}.`); r.entrata = s.citta;
  const T = k && DATI.mondo.contratti[k.tipo];
  if (k && ((T.consegna && k.meta === s.citta) || (k.reliquia && k.da === s.citta))) {
    s.fiorini += k.premio; s.contratto = null; rinomanza(s, 'contratto');
    const dm = DATI.mondo.merci[k.merce]?.detto || 'il carico';
    const t = { carico: `Scaricate ${dm} nei magazzini del comune di ${c.nome}: ${k.premio} fiorini.`, scorta: `Il mercante arriva sano e salvo a ${c.nome} e paga ${k.premio} fiorini.`, messaggio: `La lettera arriva al consiglio di ${c.nome}, con il sigillo intatto: ${k.premio} fiorini.`, reliquia: `Il reliquiario torna nel duomo di ${c.nome}, tra le campane a festa: ${k.premio} fiorini.` }[k.tipo];
    r.righe.push(t); scrivi(s, `Giorno ${s.giorno}: ${t}`);
  } else if (k && T.arrivo === 'battaglia' && k.meta === s.citta) {
    if (preparaBattaglia(s, campoPer(s), k.banda, { tipo: 'contratto' }, k.forza)) { r.righe.push(`Arrivate appena in tempo: la banda è già sui casali attorno a ${c.nome}.`); r.battaglia = true; }
    else { r.righe.push(`Nessuno è in grado di combattere: ${c.nome} resta senza difesa.`); perdi(s, r); }
  }
  else if (s.registro[0] !== `Giorno ${s.giorno}: arrivo a ${c.nome}.`) scrivi(s, `Giorno ${s.giorno}: arrivo a ${c.nome}.`);
  aggiornaOfferte(s); aggiornaReclute(s); aggiornaBottega(s);
}
/** Fuori dalle mura, sulla mappa: il turno continua. */
export function esci(s) {
  if (fermo(s) || !s.citta) return null;
  const r = nuovoEsito(); r.righe.push(`Fuori dalle mura di ${citta(s.citta).nome}.`); s.citta = ''; return r;
}
/** Il campo di battaglia che somiglia al posto: un fiume vicino, un colle. Altrimenti a caso. */
export function campoPer(s) {
  const m = M.regione(), F = DATI.campi; if (s.cella == null) return null;
  const dove = [s.cella, ...M.vicini(m, s.cella)].some((i) => m.fiume[i]) ? 'fiume' : m.strada[s.cella] && !m.citta.has(s.cella) ? 'strada' : M.TERRENI[m.terreno[s.cella]]; // vicino al fiume, al guado
  return F.per_terreno[dove] || null;
}
/** Il campo esiste: un tipo di campo procedurale (o un campo fisso, che nel gioco non ci sono piu' ma i controlli usano). */
export const campoValido = (k) => typeof k === 'string' && k !== 'leggenda' && !!(DATI.mappe[k] || DATI.campi.tipi[k]);
/** Quanti posti ha lo schieramento della compagnia in quel campo: nei campi generati, i posti di base piu' quelli dello stendardo. */
export const postiIn = (s, k) => DATI.mappe[k]?.noi?.length ?? DATI.campi.schieramento.posti + dono(s, 'stendardo');

// ---------------------------------------------------------------- incontri
/** Quante probabilita' ci sono di sganciarsi: si scappa meglio se si e' piu' veloci, peggio con dei feriti da portare. */
export function fuga(s, g) {
  const F = DATI.mondo.fuga, v = F.base + dono(s, 'astuzia') + (movimento(s) - DATI.mondo.gruppi[g.tipo].movimento) * F.per_punto - 5 * s.uomini.filter((u) => u.letto).length;
  return Math.max(F.minimo, Math.min(F.massimo, v));
}
/** Quanto vogliono i briganti per lasciar passare. */
export const pedaggio = (g, s) => Math.max(10, Math.round((DATI.mondo.pedaggio.base + g.forza * DATI.mondo.pedaggio.per_forza) * (1 - (s ? dono(s, 'trattativa') : 0) / 100)));
/** L'incontro in sospeso, pronto da mostrare: chi e', cosa si puo' fare. */
export function incontroOra(s) {
  const i = s.incontro; if (i?.assedio) return assedioOra(s);
  const g = i && gruppo(s, i.gruppo); if (!g) return null;
  const W = DATI.mondo, G = W.gruppi[g.tipo], bd = DATI.bande[g.banda || G.banda], n = quantiGruppo(s, g), nessuno = pronti(s).length ? '' : 'Nessuno è in grado di combattere', v = [];
  let testo;
  if (contro(s, g)) {
    testo = G.per_fazione ? `${nomeGruppo(g)}, ${n} uomini: siete in guerra. ${i.loro ? 'Vi sbarrano la strada.' : 'Non vi hanno ancora visti.'}` : G.fermo ? `Tra gli alberi le capanne e i fuochi di un accampamento: ${n} uomini, e altri vanno e vengono. Se lo distruggete, da qui non partiranno più bande.` : `${bd.pericolo}, ${n} uomini. ${i.loro ? 'Vi sbarrano la strada.' : 'Sono a un tiro di balestra, e non vi hanno ancora visti.'}${g.capo ? ` Li guida ${g.capo}: è lui quello della taglia.` : g.contratto ? ' È la banda del contratto.' : ''}`;
    v.push({ id: 'combatti', testo: i.loro ? 'Combattere' : 'Attaccare', no: i.loro ? '' : nessuno });
    if (i.loro) v.push({ id: 'fuggi', testo: `Fuggire (${fuga(s, g)}%)`, no: '' });
    if (i.loro && !g.contratto && !G.per_fazione) v.push({ id: 'paga', testo: `Pagare ${pedaggio(g, s)} fiorini`, no: s.fiorini < pedaggio(g, s) ? 'Non bastano i fiorini' : '' });
    if (!i.loro) v.push({ id: 'lascia', testo: 'Lasciarli stare', no: '' });
  } else {
    const q = W.carovana_viveri;
    testo = g.tipo === 'mercanti' ? `Una carovana di mercanti diretta a ${citta(g.a).nome}, con ${n} guardie armate.` : G.per_fazione ? `${nomeGruppo(g)} di pattuglia, ${n} uomini ben armati. Con voi non ce l’hanno.` : `Villici in cammino verso ${citta(g.a).nome}, ${n} uomini con le roncole.`;
    v.push({ id: 'parla', testo: 'Chiedere notizie', no: g.parlato ? 'Già chiesto' : '' });
    if (g.tipo === 'mercanti') v.push({ id: 'compra', testo: `Comprare ${q.quanti} razioni (${q.quanti * q.prezzo} fiorini)`, no: g.venduto ? 'Non ne hanno altre' : s.fiorini < q.quanti * q.prezzo ? 'Non bastano i fiorini' : '' });
    v.push({ id: 'attacca', testo: 'Assaltarli', no: nessuno }, { id: 'lascia', testo: 'Salutare e proseguire', no: '' });
  }
  return { gruppo: g, nome: nomeGruppo(g), banda: bd, ostile: contro(s, g), loro: !!i.loro, testo, scelte: v };
}
/** Sotto le mura della citta' da prendere: si da' l'assalto, o ci si ritira. */
function assedioOra(s) {
  const W = DATI.mondo, c = s.incontro.assedio, n = difensori(s), bd = DATI.bande[W.guerra.guarnigione], r = s.guerra.riserve;
  const testo = `Sulle mura di ${citta(c).nome} ${n} uomini, e le balestre già puntate. ${r ? `${W.fazioni[s.guerra.nemico].nome} ha ancora riserve per ${r} pattuglie: finché non le manda in campo, restano qui a difendere.` : 'Le riserve sono finite: sulle mura restano solo quelli di guardia.'}`;
  return { gruppo: null, assedio: c, nome: `Le mura di ${citta(c).nome}`, banda: bd, ostile: true, loro: false, testo,
    scelte: [{ id: 'combatti', testo: `Dare l’assalto (${n} difensori)`, no: pronti(s).length ? '' : 'Nessuno è in grado di combattere' }, { id: 'lascia', testo: 'Ritirarsi', no: '' }] };
}
/** Le voci che girano: dove stanno le bande piu' vicine. Per un po' si vedono sulla mappa. */
function notizie(s) {
  const m = M.regione(), t = adesso(s), v = s.gruppi.filter(ostile).map((x) => [x, M.distanza(m, x.cella, s.cella)]).filter(([, d]) => d <= 40).sort((a, b) => a[1] - b[1]).slice(0, 2);
  if (!v.length) return '«Strade tranquille, di questi tempi.»';
  for (const [x] of v) { x.svelato = Math.max(x.svelato || 0, t + DATI.mondo.notizie); if (fisso(x)) x.visto = true; } // un accampamento, una volta saputo dov'e', resta segnato
  return `«${v.map(([x, d]) => `${DATI.bande[x.banda].nome} ${M.verso(m, s.cella, x.cella)}, ${d <= 9 ? 'a poche ore di cammino' : d <= 20 ? 'a una giornata' : 'a un paio di giorni'}`).join('; ')}.»`;
}
/** Ci si allontana di corsa da g: un paio di celle, senza spendere punti. */
function scappa(s, g, r) {
  const m = M.regione();
  for (let k = 0; k < 2; k++) {
    const v = M.vicini(m, s.cella).filter((j) => m.passo[j] < Infinity && !gruppoIn(s, j)).sort((a, b) => M.distanza(m, b, g.cella) - M.distanza(m, a, g.cella) || m.passo[a] - m.passo[b]);
    if (!v.length || M.distanza(m, v[0], g.cella) <= M.distanza(m, s.cella, g.cella)) break; s.cella = v[0]; r.passi.push(v[0]);
  }
}
/** Si risponde all'incontro in sospeso. Puo' finire in battaglia (gia' preparata). Null se la scelta non si puo' fare. */
export function rispondi(s, id) {
  const o = incontroOra(s), c = o?.scelte.find((x) => x.id === id); if (!c || c.no) return null;
  if (o.assedio) {
    const G = DATI.mondo.guerra, r = { ...nuovoEsito(), testo: '' }; s.incontro = null;
    if (id === 'combatti') { s.pm = 0; if (preparaBattaglia(s, G.campo, G.guarnigione, { tipo: 'assedio', citta: o.assedio, fazione: s.guerra.nemico }, forzaNemici(s, G.guarnigione), difensori(s))) { r.battaglia = true; r.testo = 'All’assalto delle mura!'; } }
    else r.testo = 'Vi ritirate fuori dal tiro delle balestre.';
    return r;
  }
  const W = DATI.mondo, g = o.gruppo, G = W.gruppi[g.tipo], t = adesso(s), r = { ...nuovoEsito(), testo: '' };
  const battaglia = (tipo) => {
    s.incontro = null; s.pm = 0;
    if (preparaBattaglia(s, G.fermo ? 'selva' : campoPer(s), g.banda || G.banda, { tipo, gruppo: g.id, ...(g.capo ? { capo: g.capo } : {}), ...(o.loro ? { sorpresi: true } : {}), ...(g.fazione ? { fazione: g.fazione } : {}) }, g.forza ?? forzaNemici(s, G.banda), quantiGruppo(s, g))) { r.battaglia = true; return; }
    s.viveri = Math.floor(s.viveri / 2); g.calma = t + W.calma.pagati; r.testo += ' Nessuno è in grado di combattere: ve la date a gambe, lasciando indietro metà dei viveri.';
  };
  const tipo = g.contratto ? 'contratto' : 'gruppo';
  if (id === 'combatti') { r.testo = o.loro ? 'Si combatte!' : 'All’attacco!'; battaglia(tipo); }
  else if (id === 'fuggi') {
    if (caso(s, 1, 100) <= fuga(s, g)) { s.incontro = null; scappa(s, g, r); g.calma = t + W.calma.fuggiti; r.testo = 'Vi sganciate in fretta: per ora vi hanno persi di vista.'; }
    else { r.testo = 'Non riuscite a sganciarvi: si combatte.'; battaglia(tipo); }
  } else if (id === 'paga') { const p = pedaggio(g, s); s.fiorini -= p; s.incontro = null; g.calma = t + W.calma.pagati; r.testo = `Pagate ${p} fiorini. Vi lasciano passare, e per qualche giorno vi lasceranno in pace.`; }
  else if (id === 'lascia') { s.incontro = null; r.testo = G.ostile ? 'Meglio non provocarli.' : 'Vi salutate, e ognuno va per la sua strada.'; }
  else if (id === 'parla') { g.parlato = true; r.testo = notizie(s); }
  else if (id === 'compra') { const q = W.carovana_viveri; s.fiorini -= q.quanti * q.prezzo; s.viveri += q.quanti; g.venduto = true; r.testo = `Comprate ${q.quanti} razioni dai mercanti.`; }
  else if (id === 'attacca') {
    rinomanza(s, 'assalto'); for (const x of offese(g)) s.malvisti[x] = s.giorno + W.malvisti;
    r.testo = `Assaltate ${g.tipo === 'mercanti' ? 'la carovana' : G.per_fazione ? `i soldati di ${W.fazioni[g.fazione].nome}` : 'i villici'}. La voce arriverà ${voceOffese(g)}.`; scrivi(s, `Giorno ${s.giorno}: assalto a ${nomeGruppo(g).toLowerCase()}.`); battaglia('assalto');
  }
  return r;
}

// ---------------------------------------------------------------- le giornate
/** Cosa si puo' fare: in citta' locanda, riposo, addestramento e l'uscita; fuori caccia, riposo, addestramento. Prendono il resto della giornata. */
export function azioni(s) {
  const W = DATI.mondo, v = [], costo = W.locanda * s.uomini.length;
  if (s.citta) v.push({ id: 'locanda', nome: 'Locanda', descr: `Letto e minestra, ferite curate il triplo: ${costo} fiorini`, conferma: `Tocca ancora: ${costo} fiorini per la giornata`, no: s.fiorini < costo ? 'Non bastano i fiorini' : '' });
  else v.push({ id: 'caccia', nome: 'Caccia', descr: 'Viveri per la compagnia, e qualche incontro' });
  v.push({ id: 'riposa', nome: 'Riposo', descr: 'Le ferite guariscono il doppio' }, { id: 'addestra', nome: 'Addestramento', descr: `+${W.addestramento + dono(s, 'addestratore')} esperienza a chi è in piedi` });
  if (s.citta) v.push({ id: 'esci', nome: 'Esci dalla città', descr: 'Sulla mappa, verso dove vuoi' });
  return v;
}
// ---------------------------------------------------------------- i trucchi
/** I trucchi, per provare il gioco o giocarlo senza fatica: si accendono dalle impostazioni e stanno nel salvataggio della compagnia. */
export const TRUCCHI = {
  fiorini: { nome: 'Fiorini infiniti', descr: 'La cassa non si svuota mai.' },
  viveri: { nome: 'Viveri infiniti', descr: 'Nessuno patisce la fame.' },
  guarigione: { nome: 'Guarigione immediata', descr: 'Le ferite si chiudono subito, nessuno resta a letto.' },
  immortali: { nome: 'Nessuno muore', descr: 'Chi cade si rialza, senza ferite permanenti.' },
  esperienza: { nome: 'Esperienza tripla', descr: 'Si cresce di livello tre volte più in fretta.' },
  vittoria: { nome: 'Vittoria immediata', descr: 'Nella pausa della battaglia, un tasto la vince.' },
};
export const PIENO = { fiorini: 9999, viveri: 999 };
export const trucco = (s, k) => !!s.trucchi?.[k];
/** Accende o spegne un trucco, e lo applica subito. */
export function cambiaTrucco(s, k) { if (!TRUCCHI[k]) return false; s.trucchi = { ...s.trucchi, [k]: !trucco(s, k) }; if (!s.trucchi[k]) delete s.trucchi[k]; if (!Object.keys(s.trucchi).length) delete s.trucchi; trucca(s); return true; }
/** Applica i trucchi accesi: la cassa e la dispensa piene, le ferite chiuse. Si chiama dopo ogni giorno, battaglia e salvataggio. */
export function trucca(s) {
  if (trucco(s, 'fiorini')) s.fiorini = Math.max(s.fiorini, PIENO.fiorini);
  if (trucco(s, 'viveri')) { s.viveri = Math.max(s.viveri, PIENO.viveri); s.fame = 0; }
  if (trucco(s, 'guarigione')) for (const u of s.uomini) { u.ferita = 0; u.letto = 0; }
}
/** Passa un giorno: si mangia, si paga, le ferite si chiudono (k volte piu' in fretta riposando). Senza paga o senza cibo, dopo un po' qualcuno se ne va. */
export function passaGiorno(s, riposo = false, pasto = false) {
  const C = DATI.compagnia, k = riposo === true ? C.riposo : riposo || 1, guariti = [], righe = [];
  s.giorno++; trucca(s); recuperaPrezzi(s);
  const n = consumo(s); if (pasto) s.fame = 0; // alla locanda la minestra e' compresa
  else if (s.viveri >= n) { s.viveri -= n; s.fame = 0; } else { s.viveri = 0; s.fame++; righe.push('Non c’è abbastanza da mangiare: nessuno guarisce, e la fame logora.'); }
  const p = pagaTotale(s); if (s.fiorini >= p) { s.fiorini -= p; s.senzaPaga = 0; } else { s.fiorini = 0; s.senzaPaga++; righe.push('Non ci sono fiorini per la paga di oggi. Gli uomini mugugnano.'); }
  for (const u of s.uomini) {
    const era = u.letto; u.letto = Math.max(0, u.letto - k); if (era && !u.letto) guariti.push(u.nome);
    u.ferita = s.fame ? Math.min(vitaMax(u) - 1, u.ferita + C.fame_danno) : Math.max(0, u.ferita - (C.vita_al_giorno + dono(s, 'cerusico')) * k);
  }
  if ((s.fame >= C.diserzione || s.senzaPaga >= C.diserzione) && s.uomini.length > 1) {
    const via = s.uomini.filter((u) => u.id !== s.eroe).sort((a, b) => paga(b) - paga(a))[0];
    if (via) { s.uomini = s.uomini.filter((u) => u !== via); s.disertori.push(via.nome); const t = `${via.nome} se ne va: ${s.fame >= C.diserzione ? 'con la pancia vuota' : 'senza paga'} non si combatte.`; righe.push(t); scrivi(s, `Giorno ${s.giorno}: ${t}`); }
    s.fame = 0; s.senzaPaga = 0; // il prossimo, se le cose non cambiano, tra qualche giorno
  }
  if (guariti.length) righe.push(`Di nuovo in piedi: ${guariti.join(', ')}.`);
  trucca(s); return { giorno: s.giorno, guariti, righe };
}
/** Un evento a caso tra quelli che possono capitare qui ("cammino" o "caccia"); resta in sospeso finche' non si sceglie.
 *  Uno gia' capitato torna solo dopo qualche settimana (eventi_pausa); se sono capitati tutti, torna il piu' vecchio. */
function capita(s, dove, r) {
  const tutti = Object.entries(DATI.eventi).filter(([, e]) => e.dove.includes(dove)), R = s.recenti || (s.recenti = {}), freschi = tutti.filter(([id]) => !(R[id] > s.giorno - DATI.mondo.eventi_pausa)), v = freschi.length ? freschi : tutti.filter(([id]) => R[id] === Math.min(...tutti.map(([j]) => R[j]))); if (!v.length) return;
  let t = caso(s, 1, v.reduce((a, [, e]) => a + e.peso, 0)); const [id] = v.find(([, e]) => (t -= e.peso) <= 0);
  s.evento = { id }; r.evento = true; R[id] = s.giorno;
}
/** Gli eventi legati a una citta' capitano una volta sola: la prima volta che la compagnia ci passa vicino (alcuni solo quando ha abbastanza fama). */
function vicinoA(s, c, r) {
  const m = M.regione(); if (!Array.isArray(s.visti)) s.visti = [];
  const e = Object.entries(DATI.eventi).find(([id, x]) => x.vicino && !s.visti.includes(id) && s.fama >= (x.vicino.fama || 0) && m.dove[x.vicino.citta] != null && M.distanza(m, c, m.dove[x.vicino.citta]) <= x.vicino.celle);
  if (!e) return false;
  s.visti.push(e[0]); s.evento = { id: e[0] }; r.evento = true; return true;
}
/** L'evento in sospeso, pronto da mostrare. */
export function eventoOra(s) {
  const e = s.evento && DATI.eventi[s.evento.id]; if (!e) return null;
  const pieno = s.uomini.length >= massimo();
  return { titolo: e.titolo || 'Un incontro', testo: e.testo, figura: e.figura || '', scelte: e.scelte.map((c) => ({ testo: c.testo, no: Object.entries(c.serve || {}).some(([k, n]) => s[k] < n) ? 'Non basta' : pieno && c.esiti.some((x) => x.recluta) ? 'La compagnia è al completo' : '' })) };
}
/** Sceglie la risposta i all'evento in sospeso. Puo' finire in battaglia (gia' preparata). */
export function scegliEvento(s, i) {
  const e = s.evento && DATI.eventi[s.evento.id], c = e?.scelte[i]; if (!c || eventoOra(s).scelte[i].no) return null;
  let t = caso(s, 1, c.esiti.reduce((a, x) => a + x.peso, 0)); const x = c.esiti.find((y) => (t -= y.peso) <= 0);
  s.evento = null; const chi = pronti(s).length ? scegli(s, pronti(s)) : scegli(s, s.uomini), r = { testo: x.testo.replace(/\{uomo\}/g, chi.nome), righe: [], conti: [], battaglia: false, evento: false };
  // i conti: ogni cifra che cambia, col segno (+ buono, − cattivo per la compagnia)
  const conto = (d, cosa) => { if (d) r.conti.push(`${d > 0 ? '+' : '−'}${Math.abs(d)} ${cosa}`); };
  if (x.fiorini) { const d = s.fiorini; s.fiorini = Math.max(0, s.fiorini + x.fiorini); conto(s.fiorini - d, 'fiorini'); }
  if (x.viveri) { const d = s.viveri; s.viveri = Math.max(0, s.viveri + x.viveri); conto(s.viveri - d, s.viveri - d === 1 || s.viveri - d === -1 ? 'razione' : 'razioni'); }
  // le ferite: in piu' (mai fino a morire) o in meno (una benedizione, un buon riposo)
  if (x.ferita) { const d = chi.ferita; chi.ferita = Math.max(0, Math.min(vitaMax(chi) - 1, chi.ferita + x.ferita)); conto(d - chi.ferita, `vita a ${primoNome(chi.nome)}`); }
  if (x.ferita_tutti) { let tocca = false; for (const u of s.uomini) { const d = u.ferita; u.ferita = Math.max(0, Math.min(vitaMax(u) - 1, u.ferita + x.ferita_tutti)); tocca ||= u.ferita !== d; } if (tocca) conto(-x.ferita_tutti, 'vita a testa'); }
  if (x.fama) { const d = s.fama; s.fama = Math.max(0, s.fama + x.fama); conto(s.fama - d, 'fama'); }
  if (x.esperienza_uomo) { conto(x.esperienza_uomo, `esperienza a ${primoNome(chi.nome)}`); if (cresci(s, chi, x.esperienza_uomo)) r.righe.push(`${chi.nome} sale al livello ${chi.livello}.`); }
  if (x.pezzo && pezzo(x.pezzo.tipo, x.pezzo.id)) { if (s.bagagli.length < EQ().bagagli_max) { s.bagagli.push({ tipo: x.pezzo.tipo, id: x.pezzo.id }); r.righe.push(`Nei bagagli: ${pezzo(x.pezzo.tipo, x.pezzo.id).nome.toLowerCase()}.`); } else r.righe.push('I bagagli sono pieni: il pezzo resta lì.'); }
  if (x.guerra) iniziaGuerra(s, x.guerra, r.righe);
  if (x.poi && DATI.eventi[x.poi[0]]) (s.seguiti || (s.seguiti = [])).push({ id: x.poi[0], giorno: s.giorno + x.poi[1] });
  if (x.battaglia) {
    if (preparaBattaglia(s, (DATI.campi.tipi[x.campo] && x.campo) || campoPer(s), x.battaglia, { tipo: 'evento', premio: x.premio || 0, esperienza: x.esperienza || 0 })) r.battaglia = true;
    else r.righe.push('Nessuno è in grado di combattere: ve la date a gambe, lasciando indietro un po’ di roba.'), (s.viveri = Math.floor(s.viveri / 2));
  } else if (x.esperienza) { conto(x.esperienza, 'esperienza a testa'); for (const u of s.uomini) if (cresci(s, u, x.esperienza)) r.righe.push(`${u.nome} sale al livello ${u.livello}.`); }
  // chi si unisce per niente, e il seguito dell'evento
  if (x.recluta && DATI.unita[x.recluta] && !s.uomini.some((u) => u.id === x.recluta) && s.uomini.length < massimo()) {
    const u = nuovoUomo(DATI.unita[x.recluta], x.recluta); s.uomini.push(u); r.righe.push(`${u.nome} si unisce alla compagnia.`); scrivi(s, `Giorno ${s.giorno}: si unisce alla compagnia ${u.nome}, senza chiedere un fiorino.`);
  }
  if (x.evento && DATI.eventi[x.evento] && !r.battaglia) { s.evento = { id: x.evento }; r.evento = true; }
  return r;
}
/** Il resto della giornata a fare una cosa (locanda, riposo, caccia, addestramento): i turni passano e gli altri si muovono.
 *  Se qualcuno vi raggiunge prima di sera, la giornata si interrompe. Null se l'azione non si puo' fare. */
export function giornata(s, azione) {
  const W = DATI.mondo, P = W.probabilita, a = azioni(s).find((x) => x.id === azione); if (fermo(s) || !a || a.no) return null;
  if (azione === 'esci') return esci(s);
  if (azione === 'locanda') s.fiorini -= W.locanda * s.uomini.length;
  const r = nuovoEsito(), g0 = s.giorno, riposo = { riposa: true, locanda: W.locanda_cura }[azione] || 1; s.via = null; s.bersaglio = null;
  while (s.giorno === g0 && !s.finita) { turno(s, r, riposo, azione === 'locanda'); if (s.giorno === g0 && fermo(s)) break; }
  if (s.finita) return r;
  if (s.giorno === g0) { r.righe.push('La giornata si interrompe.'); return r; }
  if (azione === 'caccia') { if (!fermo(s)) { if (caso(s, 1, 100) <= P.caccia) capita(s, 'caccia', r); else { const n = caso(s, ...W.caccia); s.viveri += n; r.righe.push(`La caccia porta ${n} razioni.`); } } }
  else if (azione === 'riposa') r.righe.unshift('Una giornata di riposo.');
  else if (azione === 'locanda') r.righe.unshift('Una giornata alla locanda, con letti veri e minestra calda.');
  else if (azione === 'addestra') { r.righe.unshift('Una giornata di addestramento.'); for (const u of pronti(s)) if (cresci(s, u, W.addestramento + dono(s, 'addestratore'))) r.righe.push(`${u.nome} sale al livello ${u.livello}.`); }
  // le serate: alla locanda o attorno al fuoco qualcosa succede
  const sera = azione === 'locanda' ? 'locanda' : azione === 'riposa' || azione === 'addestra' ? 'riposo' : '';
  if (sera && !fermo(s) && caso(s, 1, 100) <= (P[sera] || 0)) capita(s, sera, r);
  return r;
}
/** Fissa la prossima battaglia (campo, seme, banda nemica e perche' si combatte), cosi' ricaricando la pagina si ritrova la stessa. Null se non c'e' chi combatta. */
export function preparaBattaglia(s, mappa = null, banda = 'briganti', motivo = null, forza = null, quanti = null) {
  if (s.finita || !pronti(s).length || (mappa && !campoValido(mappa)) || !DATI.bande[banda]) return null;
  // come ci si schiera: nell'agguato (al carro, o quando ci assalgono loro) i nemici arrivano anche dal fianco; assaltando dei viaggiatori, li si sorprende in colonna
  const campo = mappa || scegli(s, Object.keys(DATI.campi.tipi));
  const come = motivo?.tipo === 'scorta' || motivo?.sorpresi ? 'agguato' : motivo?.tipo === 'assalto' ? 'marcia' : '';
  const seme = caso(s, 0, 2 ** 31 - 1);
  s.inBattaglia = { mappa: campo, seme, banda, forza: forza ?? forzaNemici(s, banda), quanti: quanti ?? quantiBanda(s, banda, seme >>> 4), motivo, ...(come ? { come } : {}) }; return s.inBattaglia;
}
/** Il campo della battaglia preparata p: un campo generato (col suo schieramento e i posti per noi e loro), o il nome di un campo fisso. */
export function campoDi(p, noi = null, loro = null) { return DATI.campi.tipi[p.mappa] && (p.come || noi) ? generaCampo(semeCampo(p.seme), p.mappa, p.come || 'fronte', noi && loro ? [noi, loro] : null) : p.mappa;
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
      const t = trucco(s, 'immortali') ? 101 : caso(s, 1, 100), k = df.caduti;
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
  s.battaglie++; s.inBattaglia = null; trucca(s);
  if (!(vinta && motivo.tipo === 'assalto')) r.fama += rinomanza(s, vinta ? 'vittoria' : 'sconfitta'); // assaltare dei viaggiatori non fa onore
  const furbi = 1 + dono(s, 'astuzia', 2) / 100;
  if (vinta) { const x = raccogli(s, b, morti); r.bottino = x.pezzi; r.viveri = x.viveri; s.viveri += x.viveri; }
  if (vinta) { s.vinte++; r.fiorini = Math.round(Math.max(10, caso(s, ...C.bottino) + (p.forza || 0) * C.bottino_per_forza + rinforzi(p) * C.bottino_per_rinforzo) * furbi); } else r.fiorini = -Math.round(s.fiorini * C.sconfitta_perdita);
  s.fiorini += r.fiorini; s.bottino = vinta && r.bottino.length ? { pezzi: r.bottino, fiorini: r.fiorini, viveri: r.viveri } : null;
  const g = motivo.gruppo != null ? gruppo(s, motivo.gruppo) : null;
  if (g && vinta) {
    s.gruppi = s.gruppi.filter((x) => x !== g); const G = DATI.mondo.gruppi[g.tipo];
    if (G.fermo) { // l'accampamento distrutto: il suo bottino, molta fama, e uno nuovo nascera' altrove fra un po'
      const f = caso(s, ...G.bottino), v = caso(s, ...G.viveri); s.fiorini += f; s.viveri += v; r.fiorini += f; r.viveri = (r.viveri || 0) + v; s.fama += G.fama; r.fama += G.fama; s.rinascite.push(s.giorno + G.rinasce);
      r.righe.push(`L’accampamento brucia. Nelle capanne: ${f} fiorini e ${v} razioni. Da qui non partiranno più bande.`); scrivi(s, `Giorno ${s.giorno}: distrutto un accampamento di briganti.`);
    }
    if (nemicoDi(s, g)) { const f = DATI.mondo.guerra.taglia; s.fiorini += f; r.fiorini += f; r.righe.push(`Il comune di ${DATI.mondo.fazioni[s.guerra.parte].nome} vi paga ${f} fiorini per la pattuglia di ${DATI.mondo.fazioni[s.guerra.nemico].nome}.`); }
    if (motivo.tipo === 'assalto') { const f = caso(s, ...G.bottino), v = caso(s, ...G.viveri); s.fiorini += f; s.viveri += v; r.fiorini += f; r.viveri = (r.viveri || 0) + v; r.righe.push(`${G.per_fazione ? 'Addosso a loro' : 'Nei carri'}: ${f} fiorini e ${v} razioni.`); }
  } else if (g) g.calma = adesso(s) + DATI.mondo.calma.vinti; // vi hanno battuti: si prendono quel che vogliono e vi lasciano stare
  const k = s.contratto;
  // il capo caduto resta caduto anche se la battaglia e' persa: la taglia e' di chi lo butta giu', e i suoi vanno avanti senza di lui
  const capoGiu = !!motivo.capo && b.uomini.some((u) => u.squadra && u.nome === motivo.capo && !u.vivo);
  if (capoGiu && !vinta && g) { delete g.capo; r.righe.push(`${motivo.capo} resta sul campo: i suoi se ne vanno senza di lui.`); }
  if (vinta && motivo.tipo === 'contratto' && k?.tipo === 'reliquia' && !k.reliquia && k.gruppo === motivo.gruppo) { k.reliquia = true; k.gruppo = null; r.righe.push(`Il reliquiario è vostro: ora va riportato a ${citta(k.da).nome}, entro il giorno ${k.scadenza}.`); scrivi(s, `Giorno ${s.giorno}: ripreso il reliquiario di ${citta(k.da).nome}.`); }
  else if ((vinta || (capoGiu && k?.capo === motivo.capo)) && motivo.tipo === 'contratto' && k && (k.gruppo == null || k.gruppo === motivo.gruppo)) {
    const T = DATI.mondo.contratti[k.tipo]; if (!vinta) libera(s);
    if (T.pezzo_raro && caso(s, 1, 100) <= T.pezzo_raro) { const id = superiore('arma', DATI.unita.capobanda.arma, 3); r.bottino.unshift({ tipo: 'arma', id }); s.bottino = { pezzi: r.bottino, fiorini: r.fiorini, viveri: r.viveri }; r.righe.push(`Addosso a ${k.capo} c'è ${pezzo('arma', id).nome.toLowerCase()}.`); }
    r.premio = k.premio; s.fiorini += k.premio; s.contratto = null; r.fama += rinomanza(s, 'contratto'); r.righe.push(`Contratto compiuto: ${k.premio} fiorini dal consiglio di ${citta(k.da).nome}.`); scrivi(s, `Giorno ${s.giorno}: contratto compiuto, ${minuscola(testoContratto(k).titolo)}.`); }
  if (!vinta && k && (motivo.tipo === 'scorta' || (motivo.tipo === 'contratto' && k.tipo === 'difesa') || DATI.mondo.contratti[k.tipo].carico)) { libera(s); perdi(s, r); r.fama += rinomanza(s, 'fallito'); s.via = null; s.bersaglio = null; } // perso il carico, la meta non conta piu'
  // battuti: nella rotta si lascia indietro una parte delle merci
  if (!vinta && Object.keys(s.merci).length) {
    const q = DATI.mondo.commercio.perdita / 100, via = [];
    for (const m of Object.keys(s.merci)) { const n = s.merci[m], x = Math.ceil(n * q); if (!x) continue; s.pagato[m] = Math.round(((s.pagato[m] || 0) * (n - x)) / n); if (!(s.merci[m] = n - x)) { delete s.merci[m]; delete s.pagato[m]; } via.push(`${x} di ${DATI.mondo.merci[m].nome.toLowerCase()}`); }
    if (via.length) r.righe.push(`Nella rotta restano indietro delle merci: ${via.join(', ')}.`);
  }
  if (vinta && motivo.tipo === 'evento') {
    if (motivo.premio) { r.premio = motivo.premio; s.fiorini += motivo.premio; r.righe.push(`Per ringraziarvi vi danno ${motivo.premio} fiorini.`); }
    if (motivo.esperienza) for (const v of r.uomini) { const sc = s.uomini.find((x) => x.id === v.id); if (sc) { v.livelli = (v.livelli || 0) + cresci(s, sc, motivo.esperienza); v.esperienza = (v.esperienza || 0) + motivo.esperienza; } }
  }
  const note = r.uomini.filter((v) => v.esito === 'morto' || v.esito === 'segnato').map((v) => (v.esito === 'morto' ? `muore ${v.nome}` : `${v.nome}: ${v.ferita.toLowerCase()}`));
  for (const v of r.uomini) if (v.livelli) note.push(`${v.nome} sale al livello ${s.uomini.find((x) => x.id === v.id).livello}`);
  scrivi(s, `Giorno ${s.giorno}: ${vinta ? 'vittoria' : 'sconfitta'}${r.banda ? ` contro ${r.banda.replace(/^./, (c) => c.toLowerCase())}` : `, ${b.nome}`}.${note.length ? ' ' + note.join('; ').replace(/^./, (c) => c.toUpperCase()) + '.' : ''}`);
  if (!s.uomini.length) s.finita = 'Della compagnia non resta nessuno.';
  else if (df.eroe_fine && !eroe(s)) s.finita = `Senza ${r.uomini.find((v) => v.id === s.eroe)?.nome || 'il suo capo'} la compagnia si scioglie.`;
  if (vinta && motivo.tipo === 'assedio' && s.guerra) {
    s.trionfo = true; s.finita = `${citta(motivo.citta).nome} cade, e ${DATI.mondo.fazioni[s.guerra.parte].nome} vince la guerra. ${/^compagnia\b/i.test(s.nome) ? `La ${s.nome}` : `La compagnia «${s.nome}»`} entra in città con le bandiere spiegate.`;
  }
  if (s.finita) { r.fine = s.finita; scrivi(s, `Giorno ${s.giorno}: ${s.finita}`); }
  if (s.bottino) Object.assign(s.bottino, { fiorini: r.fiorini, premio: r.premio || 0, viveri: r.viveri, fama: r.fama }); // per la schermata del bottino: quanto ha reso la vittoria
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
  8: (s) => { s.migliorie = {}; s.versione = 9; }, // le migliorie della compagnia: nessuna, si comprano in citta'
  7: (s) => { // la mappa a celle e turni: si parte dalla citta' dov'eri, o dalla cella piu' vicina al punto del viaggio
    const W = DATI.mondo, m = M.regione(), meta = s.meta;
    if (!s.citta && !s.pos) s.citta = W.partenza;
    s.cella = s.citta && W.citta[s.citta] ? m.dove[s.citta] : M.percorribile(m, s.pos.x, s.pos.y);
    Object.assign(s, { turno: 0, pm: W.movimento, via: !s.citta && W.citta[meta] ? m.dove[meta] : null, bersaglio: null, mosso: false, gruppi: [], prossimo: 1, incontro: null, malvisti: {}, versione: 8 }); delete s.pos; delete s.meta;
  },
  4: (s) => { const F = DATI.compagnia.fama; Object.assign(s, { bagagli: [], bottega: null, fama: Math.max(0, (s.vinte || 0) * F.vittoria + ((s.battaglie || 0) - (s.vinte || 0)) * F.sconfitta), versione: 5 }); }, // la fama: stimata dalle battaglie fatte
};
/** Legge un salvataggio (testo o oggetto), lo porta alla versione attuale e lo controlla. Se non va, lancia un errore da mostrare. */
export function carica(testo) {
  let s; try { s = typeof testo === 'string' ? JSON.parse(testo) : structuredClone(testo); } catch { throw new Error('Il file non è un salvataggio leggibile.'); }
  if (!s || typeof s !== 'object' || !Number.isInteger(s.versione) || !Array.isArray(s.uomini)) throw new Error('Questo non è un salvataggio della compagnia.');
  if (s.versione > VERSIONE) throw new Error('Il salvataggio viene da una versione più nuova del gioco: aggiorna la pagina.');
  while (s.versione < VERSIONE) { if (!AGGIORNA[s.versione]) throw new Error(`Non so leggere i salvataggi della versione ${s.versione}.`); AGGIORNA[s.versione](s); }
  for (const u of s.uomini) if (u && u.nome === 'Berta') u.nome = 'Berto'; // per ora nella compagnia non ci sono donne
  const volti = new Set(Object.values(DATI.unita).map((d) => d.volto)), P = DATI.protezioni;
  const buono = (u) => u && typeof u.id === 'string' && typeof u.nome === 'string' && volti.has(u.volto) && DATI.armi[u.arma] && (!u.corpo || P.corpi[u.corpo]) && (!u.elmo || P.elmi[u.elmo]) && (!u.scudo || P.scudi[u.scudo])
    && STATS.every((k) => Number.isFinite(u[k])) && Number.isFinite(u.ferita) && Number.isFinite(u.letto) && Array.isArray(u.ferite) && u.ferite.every((f) => DATI.compagnia.ferite_permanenti[f])
    && Number.isFinite(u.esperienza) && u.arti && typeof u.arti === 'object' && Object.values(u.arti).every(Number.isFinite) && Array.isArray(u.talenti) && Array.isArray(u.scelte);
  // se un talento o un'arte spariscono dai dati, si lasciano cadere invece di buttare il salvataggio
  for (const u of s.uomini) if (buono(u)) { u.talenti = u.talenti.filter(talento); for (const k of Object.keys(u.arti)) if (!DATI.arti[k]) delete u.arti[k]; u.scelte = u.scelte.filter((c) => (c.tipo === 'livello' ? Array.isArray(c.opzioni) : DATI.arti[c.arte]?.talenti[c.soglia])); }
  if (!DATI.difficolta[s.difficolta] || !Number.isFinite(s.giorno) || !Number.isFinite(s.fiorini) || !Number.isFinite(s.dado) || !s.uomini.every(buono) || new Set(s.uomini.map((u) => u.id)).size !== s.uomini.length || !Array.isArray(s.registro))
    throw new Error('Il salvataggio è rovinato: mancano dei pezzi.');
  s.nome = pulisciNome(s.nome) || nomeACaso((Math.abs(s.dado | 0) % 1000) / 1000);
  const W = DATI.mondo, posto = (id) => id === '' || !!W.citta[id], m = M.regione(), cella = (c) => Number.isInteger(c) && c >= 0 && c < m.n;
  if (!Number.isFinite(s.viveri) || !cella(s.cella) || !posto(s.citta) || !Number.isFinite(s.fame) || !Number.isFinite(s.senzaPaga))
    throw new Error('Il salvataggio è rovinato: non si capisce dove sia la compagnia.');
  // la mappa: se i dati della regione sono cambiati, la compagnia si sposta sulla cella buona piu' vicina
  if (s.citta) s.cella = m.dove[s.citta]; else if (m.passo[s.cella] === Infinity) s.cella = M.percorribile(m, ...M.inMondo(m, s.cella));
  if (!Number.isInteger(s.turno) || s.turno < 0 || s.turno >= W.turni_al_giorno) s.turno = 0;
  if (!Number.isFinite(s.pm)) s.pm = movimento(s);
  if (!(s.via == null || cella(s.via))) s.via = null;
  s.mosso = s.mosso === true; if (!s.malvisti || typeof s.malvisti !== 'object') s.malvisti = {};
  const Gu = s.guerra; s.guerra = Gu && W.fazioni[Gu.parte] && W.fazioni[Gu.nemico] && Gu.parte !== Gu.nemico && Number.isInteger(Gu.giorno) && Number.isInteger(Gu.riserve) && Gu.riserve >= 0 ? Gu : null; s.trionfo = s.trionfo === true;
  s.rinascite = Array.isArray(s.rinascite) ? s.rinascite.filter(Number.isInteger) : []; // i giorni in cui nascera' un accampamento al posto di uno distrutto
  // quello che dipende dai dati (bande, citta', eventi) si lascia cadere se nel frattempo e' sparito
  const k = s.contratto; if (k && !(W.contratti[k.tipo] && W.citta[k.meta] && W.citta[k.da] && DATI.bande[k.banda] && Number.isFinite(k.premio) && Number.isFinite(k.scadenza) && (!W.contratti[k.tipo].carico || W.merci[k.merce]))) s.contratto = null;
  // le merci sui carri: solo quelle che ci sono nei dati, in numeri interi
  const intero = (v) => Number.isInteger(v) && v > 0, mappa = (o, ok) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(ok));
  s.merci = mappa(s.merci, ([m, n]) => W.merci[m] && intero(n)); s.pagato = mappa(s.pagato, ([m, n]) => s.merci[m] && Number.isFinite(n) && n >= 0);
  s.spaccio = mappa(s.spaccio, ([c, v]) => W.citta[c] && v && typeof v === 'object'); for (const c in s.spaccio) s.spaccio[c] = mappa(s.spaccio[c], ([m, n]) => W.merci[m] && Number.isInteger(n) && n !== 0);
  if (s.offerte && !(Array.isArray(s.offerte.lista) && s.offerte.lista.every((o) => W.contratti[o.tipo] && W.citta[o.meta] && W.citta[o.da] && (W.contratti[o.tipo].in_citta ? W.contratti[o.tipo].lavori[o.lavoro] : DATI.bande[o.banda])))) s.offerte = null;
  if (s.evento && !DATI.eventi[s.evento.id]) s.evento = null;
  // i gruppi in giro: chi non torna con i dati si lascia cadere; la banda del contratto, se manca, si riaccampa
  s.gruppi = (Array.isArray(s.gruppi) ? s.gruppi : []).filter((g) => g && Number.isInteger(g.id) && W.gruppi[g.tipo] && cella(g.cella) && (W.gruppi[g.tipo].ostile ? DATI.bande[g.banda] && cella(g.tana) && Number.isFinite(g.forza) : W.citta[g.da] && W.citta[g.a]) && (!W.gruppi[g.tipo].per_fazione || (W.fazioni?.[g.fazione] && W.fazioni[g.fazione].citta.includes(g.a))));
  // quanti uomini: fra i suoi e tutti i rinforzi; se no (salvataggi di prima, dati cambiati) si rifa' dal numero del gruppo
  const giusti = (n, banda) => Number.isInteger(n) && n >= 1 && n <= uominiBanda(banda, 99).length;
  for (const g of s.gruppi) { if (!Array.isArray(g.strada) || !g.strada.every(cella)) g.strada = []; if (g.meta != null && !cella(g.meta)) g.meta = null; if ('quanti' in g && !giusti(g.quanti, g.banda || W.gruppi[g.tipo].banda)) delete g.quanti;
    if (fisso(g)) { g.visto = g.visto === true; if (!Number.isInteger(g.pronto)) g.pronto = s.giorno; } }
  if (!Number.isInteger(s.prossimo) || s.gruppi.some((g) => g.id >= s.prossimo)) s.prossimo = Math.max(0, ...s.gruppi.map((g) => g.id)) + 1;
  if (s.incontro && !(s.incontro.assedio ? s.guerra && s.incontro.assedio === daPrendere(s) : gruppo(s, s.incontro.gruppo))) s.incontro = null;
  if (s.bersaglio != null && !gruppo(s, s.bersaglio)) s.bersaglio = null;
  if (!s.gruppi.length) popola(s);
  if (s.contratto && W.contratti[s.contratto.tipo].sul_posto && !s.contratto.reliquia && !gruppo(s, s.contratto.gruppo)) { if (W.contratti[s.contratto.tipo].sul_posto === 'campo') s.contratto = null; else s.contratto.gruppo = covo(s, s.contratto).id; }
  s.seguiti = Array.isArray(s.seguiti) ? s.seguiti.filter((x) => x && DATI.eventi[x.id] && Number.isFinite(x.giorno)) : [];
  if (!Array.isArray(s.disertori)) s.disertori = [];
  s.visti = Array.isArray(s.visti) ? s.visti.filter((x) => typeof x === 'string') : [];
  s.recenti = s.recenti && typeof s.recenti === 'object' ? Object.fromEntries(Object.entries(s.recenti).filter(([id, g]) => DATI.eventi[id] && Number.isFinite(g))) : {};
  for (const u of s.uomini) if (u.senza_elmo && u.elmo) { (Array.isArray(s.bagagli) ? s.bagagli : (s.bagagli = [])).push({ tipo: 'elmo', id: u.elmo }); u.elmo = ''; }
  const P2 = DATI.protezioni, recluta_ = (d) => d && typeof d.nome === 'string' && volti.has(d.volto) && DATI.armi[d.arma] && (!d.corpo || P2.corpi[d.corpo]) && (!d.elmo || P2.elmi[d.elmo]) && (!d.scudo || P2.scudi[d.scudo]) && STATS.every((k) => Number.isFinite(d[k])) && Number.isFinite(d.livello) && Number.isFinite(d.costo);
  if (s.reclute && !(W.citta[s.reclute.citta] && Number.isFinite(s.reclute.giorno) && Array.isArray(s.reclute.lista) && s.reclute.lista.every(recluta_))) s.reclute = null;
  if (!Number.isFinite(s.reclutati)) s.reclutati = 0;
  if (!Number.isFinite(s.fama) || s.fama < 0) s.fama = 0;
  // bagagli e bottega: i pezzi spariti dai dati si lasciano cadere
  for (const u of s.uomini) for (const t of TIPI) if (u[t] && riservato(t, u[t])) u[t] = ''; // le tabarde dei soldati non sono della compagnia
  s.bagagli = Array.isArray(s.bagagli) ? s.bagagli.filter((x) => x && TIPI.includes(x.tipo) && pezzo(x.tipo, x.id) && !riservato(x.tipo, x.id)).map((x) => ({ tipo: x.tipo, id: x.id })) : [];
  // le migliorie: un grado intero per ognuna di quelle che ci sono nei dati; le altre si lasciano cadere
  const mg = s.migliorie && typeof s.migliorie === 'object' ? { ...s.migliorie } : {}; s.migliorie = {};
  if (mg.sentinelle && !mg.astuzia) mg.astuzia = mg.sentinelle; // le sentinelle sono diventate l'astuzia
  for (const [id, x] of Object.entries(DATI.migliorie.elenco)) if (Number.isInteger(mg[id]) && mg[id] > 0) s.migliorie[id] = Math.min(mg[id], x.valori.length);
  // il bottino in attesa: solo pezzi che ci sono nei dati
  const bt = s.bottino; s.bottino = bt && typeof bt === 'object' && Array.isArray(bt.pezzi) ? { pezzi: bt.pezzi.filter((p) => p && TIPI.includes(p.tipo) && pezzo(p.tipo, p.id) && !riservato(p.tipo, p.id)), fiorini: Number.isFinite(bt.fiorini) ? bt.fiorini : 0, viveri: Number.isFinite(bt.viveri) ? bt.viveri : 0, premio: Number.isFinite(bt.premio) ? bt.premio : 0, fama: Number.isFinite(bt.fama) ? bt.fama : 0 } : null;
  if (s.bottino && !s.bottino.pezzi.length) s.bottino = null;
  if (s.bottega && !(W.citta[s.bottega.citta] && Number.isFinite(s.bottega.giorno) && Array.isArray(s.bottega.lista) && s.bottega.lista.every((x) => x && pezzo(x.tipo, x.id) && !riservato(x.tipo, x.id) && Number.isFinite(x.prezzo)))) s.bottega = null;
  for (const u of s.uomini) if ('riserva' in u && (typeof u.riserva !== 'boolean' || u.id === s.eroe)) u.riserva = false;
  for (const u of s.uomini) if (typeof u.pozione !== 'string' || (u.pozione && !DATI.pozioni[u.pozione])) u.pozione = '';
  const tr = Object.keys(TRUCCHI).filter((k) => s.trucchi?.[k] === true); delete s.trucchi; if (tr.length) { s.trucchi = Object.fromEntries(tr.map((k) => [k, true])); trucca(s); }
  if (s.inBattaglia?.mappa === 'villaggio') s.inBattaglia.mappa = 'aperto'; // il borgo con case e muretti c'e' stato per poco: la battaglia si combatte in campo aperto
  if (s.inBattaglia && (!campoValido(s.inBattaglia.mappa) || !DATI.bande[s.inBattaglia.banda])) s.inBattaglia = null;
  if (s.inBattaglia && 'come' in s.inBattaglia && !DATI.campi.schieramenti[s.inBattaglia.come]) delete s.inBattaglia.come;
  if (s.inBattaglia && 'quanti' in s.inBattaglia && !giusti(s.inBattaglia.quanti, s.inBattaglia.banda)) delete s.inBattaglia.quanti;
  aggiornaOfferte(s); aggiornaReclute(s); aggiornaBottega(s);
  return s;
}
