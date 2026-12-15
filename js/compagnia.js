// La compagnia tra una battaglia e l'altra: chi c'e', ferite, giorni, fiorini, salvataggi.
// Come regole.js non tocca pagina, tela o tempo: lo stato e' un oggetto semplice che si salva in JSON.
import { DATI } from './regole.js';

export const VERSIONE = 1;
const STATS = ['vita', 'fatica', 'iniziativa', 'mischia', 'tiro', 'difesa', 'coraggio'];

/** Numero a caso tra a e b, dal dado del salvataggio: la stessa compagnia da' sempre gli stessi esiti. */
function caso(s, a, b) {
  s.dado = (s.dado + 0x6d2b79f5) | 0; let t = Math.imul(s.dado ^ (s.dado >>> 15), 1 | s.dado); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return a + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a + 1));
}
const scegli = (s, v) => v[caso(s, 0, v.length - 1)];
export const giorni = (n) => `${n} ${n === 1 ? 'giorno' : 'giorni'}`;
function scrivi(s, t) { s.registro.unshift(t); s.registro.length = Math.min(s.registro.length, DATI.compagnia.registro_max); }

/** Una compagnia appena fondata. L'eroe e' l'uomo che guidi nel modo "solo il mio eroe" e, a Dura, quello senza cui si scioglie. */
export function nuova(difficolta = 'normale', chi = '', seme = (Math.random() * 2 ** 32) >>> 0) {
  const C = DATI.compagnia, f = C.fondatori;
  return {
    versione: VERSIONE, difficolta: DATI.difficolta[difficolta] ? difficolta : 'normale', dado: seme | 0, giorno: 1, fiorini: C.fiorini_iniziali, eroe: f.includes(chi) ? chi : f[0],
    uomini: f.map((id) => ({ ...DATI.unita[id], id, ferita: 0, letto: 0, ferite: [], battaglie: 0 })),
    caduti: [], registro: ['Giorno 1: nasce la compagnia.'], battaglie: 0, vinte: 0, inBattaglia: null, finita: '',
  };
}

// ---------------------------------------------------------------- uomini
/** Quanto tolgono (o danno) le ferite permanenti, caratteristica per caratteristica. */
export function effetto(sc) {
  const e = {}; for (const f of sc.ferite) for (const [k, v] of Object.entries(DATI.compagnia.ferite_permanenti[f].effetto)) e[k] = (e[k] || 0) + v;
  return e;
}
/** La scheda come scende in campo: con le ferite permanenti e la vita che ancora manca. */
export function perBattaglia(sc) {
  const e = effetto(sc), d = { ...sc }; for (const k of STATS) if (e[k]) d[k] = Math.max(1, d[k] + e[k]);
  d.ferita = Math.max(0, Math.min(d.vita - 1, sc.ferita)); return d;
}
export const vitaMax = (sc) => perBattaglia(sc).vita;
export const pronti = (s) => s.uomini.filter((u) => !u.letto);
export const eroe = (s) => s.uomini.find((u) => u.id === s.eroe) || null;
/** Chi scende in campo, nei posti della mappa: per ora i primi che sono in piedi. */
export const schieramento = (s, mappa) => pronti(s).slice(0, DATI.mappe[mappa].noi.length).map(perBattaglia);
/** Come sta, in poche parole. */
export function salute(sc) { const m = vitaMax(sc); return sc.letto ? `A letto, ${giorni(sc.letto)}` : sc.ferita ? `Vita ${m - sc.ferita}/${m}` : 'In forze'; }

// ---------------------------------------------------------------- giorni e battaglie
/** Fissa la prossima battaglia (campo e seme), cosi' ricaricando la pagina si ritrova la stessa. Null se non c'e' chi combatta. */
export function preparaBattaglia(s, mappa) {
  if (s.finita || !pronti(s).length || !DATI.mappe[mappa]) return null;
  s.inBattaglia = { mappa, seme: caso(s, 0, 2 ** 31 - 1) }; return s.inBattaglia;
}
/** Passa un giorno: le ferite si chiudono, chi e' a letto si rialza. Riposando si guarisce piu' in fretta. */
export function passaGiorno(s, riposo = false) {
  const C = DATI.compagnia, k = riposo ? C.riposo : 1, guariti = [];
  if (riposo) scrivi(s, `Giorno ${s.giorno}: riposo all'accampamento.`);
  s.giorno++;
  for (const u of s.uomini) { const era = u.letto; u.letto = Math.max(0, u.letto - k); u.ferita = Math.max(0, u.ferita - C.vita_al_giorno * k); if (era && !u.letto) guariti.push(u.nome); }
  return { giorno: s.giorno, guariti };
}
/** Dopo la battaglia b: ferite, caduti, bottino, fine della compagnia. Il giorno passa. Restituisce il resoconto. */
export function dopoBattaglia(s, b) {
  const C = DATI.compagnia, df = DATI.difficolta[s.difficolta], vinta = b.vincitore === 0;
  const r = { giorno: s.giorno, campo: b.nome, vinta, uomini: [], fiorini: 0, guariti: [], fine: '' };
  for (const u of b.uomini) {
    const sc = !u.squadra && s.uomini.find((x) => x.id === u.id); if (!sc) continue;
    sc.battaglie++; const v = { id: sc.id, nome: sc.nome, vita: u.vita, vitaMax: u.vitaMax, esito: '' };
    if (u.vivo) { sc.ferita = u.vitaMax - u.vita; v.esito = u.fuori ? 'scappato' : sc.ferita ? 'ferito' : 'illeso'; }
    else {
      const t = caso(s, 1, 100), k = df.caduti;
      if (t <= k.morte) { v.esito = 'morto'; s.uomini = s.uomini.filter((x) => x !== sc); s.caduti.push({ nome: sc.nome, giorno: s.giorno, campo: b.nome }); }
      else {
        v.esito = 'caduto'; const libere = Object.keys(C.ferite_permanenti).filter((f) => !sc.ferite.includes(f));
        if (t <= k.morte + k.permanente && libere.length) { const f = scegli(s, libere); sc.ferite.push(f); v.esito = 'segnato'; v.ferita = C.ferite_permanenti[f].nome; }
        sc.letto = v.letto = caso(s, ...C.a_letto); sc.ferita = vitaMax(sc) - 1;
      }
    }
    r.uomini.push(v);
  }
  s.battaglie++; s.inBattaglia = null;
  if (vinta) { s.vinte++; r.fiorini = caso(s, ...C.bottino); } else r.fiorini = -Math.round(s.fiorini * C.sconfitta_perdita);
  s.fiorini += r.fiorini;
  const note = r.uomini.filter((v) => v.esito === 'morto' || v.esito === 'segnato').map((v) => (v.esito === 'morto' ? `muore ${v.nome}` : `${v.nome}: ${v.ferita.toLowerCase()}`));
  scrivi(s, `Giorno ${s.giorno}: ${vinta ? 'vittoria' : 'sconfitta'}, ${b.nome}.${note.length ? ' ' + note.join('; ').replace(/^./, (c) => c.toUpperCase()) + '.' : ''}`);
  if (!s.uomini.length) s.finita = 'Della compagnia non resta nessuno.';
  else if (df.eroe_fine && !eroe(s)) s.finita = `Senza ${r.uomini.find((v) => v.id === s.eroe)?.nome || 'il suo capo'} la compagnia si scioglie.`;
  if (s.finita) { r.fine = s.finita; scrivi(s, `Giorno ${s.giorno}: ${s.finita}`); } else r.guariti = passaGiorno(s).guariti;
  for (const v of r.uomini) if (v.letto) v.letto = s.uomini.find((x) => x.id === v.id)?.letto || v.letto; // i giorni che restano da domani
  return r;
}
/** Come e' andata a un uomo, in poche parole. */
export function esito(v) {
  return { illeso: 'Senza un graffio', ferito: `Vita ${v.vita}/${v.vitaMax}`, scappato: 'In salvo con la fuga', caduto: `A terra, a letto ${giorni(v.letto)}`, segnato: `${v.ferita}, a letto ${giorni(v.letto)}`, morto: 'Morte in battaglia' }[v.esito] || '';
}

// ---------------------------------------------------------------- salvataggi
export const salva = (s) => JSON.stringify(s);
/** Per portare un salvataggio da una versione alla successiva: AGGIORNA[1] trasforma la 1 nella 2, e cosi' via. */
const AGGIORNA = {};
/** Legge un salvataggio (testo o oggetto), lo porta alla versione attuale e lo controlla. Se non va, lancia un errore da mostrare. */
export function carica(testo) {
  let s; try { s = typeof testo === 'string' ? JSON.parse(testo) : structuredClone(testo); } catch { throw new Error('Il file non è un salvataggio leggibile.'); }
  if (!s || typeof s !== 'object' || !Number.isInteger(s.versione) || !Array.isArray(s.uomini)) throw new Error('Questo non è un salvataggio della compagnia.');
  if (s.versione > VERSIONE) throw new Error('Il salvataggio viene da una versione più nuova del gioco: aggiorna la pagina.');
  while (s.versione < VERSIONE) { if (!AGGIORNA[s.versione]) throw new Error(`Non so leggere i salvataggi della versione ${s.versione}.`); AGGIORNA[s.versione](s); }
  const volti = new Set(Object.values(DATI.unita).map((d) => d.volto)), P = DATI.protezioni;
  const buono = (u) => u && typeof u.id === 'string' && typeof u.nome === 'string' && volti.has(u.volto) && DATI.armi[u.arma] && (!u.corpo || P.corpi[u.corpo]) && (!u.elmo || P.elmi[u.elmo]) && (!u.scudo || P.scudi[u.scudo])
    && STATS.every((k) => Number.isFinite(u[k])) && Number.isFinite(u.ferita) && Number.isFinite(u.letto) && Array.isArray(u.ferite) && u.ferite.every((f) => DATI.compagnia.ferite_permanenti[f]);
  if (!DATI.difficolta[s.difficolta] || !Number.isFinite(s.giorno) || !Number.isFinite(s.fiorini) || !Number.isFinite(s.dado) || !s.uomini.every(buono) || new Set(s.uomini.map((u) => u.id)).size !== s.uomini.length || !Array.isArray(s.registro))
    throw new Error('Il salvataggio è rovinato: mancano dei pezzi.');
  if (s.inBattaglia && !DATI.mappe[s.inBattaglia.mappa]) s.inBattaglia = null;
  return s;
}
