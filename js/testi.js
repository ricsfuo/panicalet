// Le lingue del gioco. I testi si scrivono nell'italiano di oggi; per l'italiano antico c'e' un dizionario
// (dati/antico.json) che va da una frase di oggi alla frase antica. Nella frase di oggi {} sta per un pezzo che cambia
// (un nome, un numero, un'altra frase): quel pezzo si traduce a sua volta. Nella frase antica {} prende i pezzi in ordine,
// {1} {2}... in un ordine diverso. Qui niente pagina: la traduzione della pagina sta in schermi.js.
let esatte = new Map(), modelli = [];
/** Le frasi lette ma non trovate nel dizionario (per scovare quelle da scrivere). */
export const mancanti = new Set();
const FRASE = /(?<=[.!?…])\s+(?=[A-ZÀ-Ú«"({])/; // dove finisce una frase e ne comincia un'altra
const LUNGO = 12; // caratteri fissi da cui un modello e' "lungo": dice abbastanza da provarlo prima di dividere in pezzi
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Sceglie la lingua: un dizionario (anche diviso in sezioni) per l'italiano antico, null per quello di oggi. */
export function lingua(diz) {
  esatte = new Map(); modelli = []; mancanti.clear();
  if (!diz) return;
  const metti = (k, v) => {
    if (!k.includes('{}')) { esatte.set(k, v); return; }
    const peso = k.replace(/\{\}/g, '').length;
    modelli.push({ re: new RegExp('^' + k.split('{}').map(esc).join('([\\s\\S]+?)') + '$'), v, tipo: FRASE.test(k) ? 'frasi' : peso >= LUNGO ? 'lunghi' : 'corti', peso });
  };
  // una voce di piu' frasi vale anche frase per frase (se le frasi sono tante quante), per i testi in cui compare insieme ad altre
  const voce = (k, v) => { metti(k, v); const a = k.split(FRASE), b = v.split(FRASE); if (a.length > 1 && a.length === b.length) a.forEach((x, i) => { if (!esatte.has(x) && x.replace(/\{\}/g, '').replace(/[\s.,;:!?]/g, '').length >= 3) metti(x, b[i]); }); };
  const giro = (o) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'string') voce(k, v); else if (v && typeof v === 'object') giro(v); };
  giro(diz); modelli.sort((a, b) => b.peso - a.peso); // prima i modelli che dicono di piu'
}
/** Se si parla l'italiano antico. */
/** La tipografia di ogni testo che va sullo schermo, in tutte e due le lingue: l'apostrofo curvo (d’acqua, po’) e il trattino lungo tra due numeri (32–42). */
export const tipografia = (s) => (typeof s === 'string' ? s.replace(/(\p{L})'/gu, '$1’').replace(/(\d)-(\d)/g, '$1–$2') : s);
export const antico = () => esatte.size > 0 || modelli.length > 0;

/** La frase nella lingua scelta. Gli spazi all'inizio e alla fine restano com'erano. */
export function traduci(s) {
  if (!antico() || typeof s !== 'string' || !/[A-Za-zÀ-ÿ]/.test(s)) return s;
  const [, a, corpo, z] = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return a + una(corpo, 0) + z;
}
/** Prova i modelli di un tipo (piu' frasi, lunghi, corti): la frase tradotta, o null. */
function modello(s, prof, tipo) {
  if (prof >= 4) return null;
  for (const m of modelli) {
    if (m.tipo !== tipo) continue;
    const x = s.match(m.re); if (!x) continue;
    const pezzi = x.slice(1).map((p) => una(p, prof + 1)); let i = 0;
    return m.v.replace(/\{(\d*)\}/g, (_, n) => pezzi[n ? n - 1 : i++] ?? '');
  }
  return null;
}
// L'ordine dei tentativi: la frase intera e i modelli di piu' frasi; poi frase per frase; i modelli lunghi;
// pezzo per pezzo (Giorno 3 · 150 fiorini); per ultimi i modelli corti, che altrimenti prenderebbero troppo.
function una(s, prof) {
  if (esatte.has(s)) return esatte.get(s);
  const f = modello(s, prof, 'frasi'); if (f !== null) return f;
  const frasi = s.split(FRASE); if (frasi.length > 1) return frasi.map((x) => una(x, prof)).join(' ');
  const l = modello(s, prof, 'lunghi'); if (l !== null) return l;
  const pezzi = s.split(' · '); if (pezzi.length > 1) return pezzi.map((p) => una(p, prof)).join(' · ');
  const c = modello(s, prof, 'corti'); if (c !== null) return c;
  // un pezzo che comincia col punto in mezzo (dopo un nome in grassetto): il resto a parte
  if (s.startsWith('· ')) return '· ' + una(s.slice(2), prof);
  if (s.endsWith(' ·')) return una(s.slice(0, -2), prof) + ' ·';
  // tra parentesi: dentro si traduce a parte
  const p = s.match(/^\((.+)\)([.,;:]?)$/); if (p) return `(${una(p[1], prof)})${p[2]}`;
  // scritta in minuscolo (un nome dei dati messo dentro una frase): si prova con la maiuscola
  if (/^[a-zà-ù]/.test(s)) { const m = s[0].toUpperCase() + s.slice(1), t = una(m, prof + 1); if (t !== m) return t[0].toLowerCase() + t.slice(1); }
  // per ultimo, pezzo per pezzo tra le virgole o i due punti (Gherardo, guardia del comune)
  for (const sep of [', ', ': ']) { const v = s.split(sep); if (v.length > 1) { const t = v.map((x) => una(x, prof)).join(sep); if (t !== s) return t; } }
  if (prof === 0 && /[a-zà-ù]{3}/i.test(s)) mancanti.add(s); // i pezzi dentro un modello (nomi, numeri) non contano
  return s;
}
