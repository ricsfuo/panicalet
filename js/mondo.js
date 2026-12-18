// La mappa della regione fuori dalle battaglie: celle esagonali piccole, terreno, fiumi, strade e citta'.
// Si costruisce dai dati (regione.json e le citta' di mondo.json), sempre uguale: nel salvataggio va solo il numero della cella.
// Come regole.js non tocca pagina, tela o tempo.
import { DATI } from './regole.js';

export const SQ3 = Math.sqrt(3);
/** I terreni, nell'ordine dei numeri con cui stanno nella mappa. */
export const TERRENI = ['prato', 'colle', 'bosco', 'monte', 'lago'];
const PRATO = 0, COLLE = 1, BOSCO = 2, MONTE = 3, LAGO = 4;
let tenuta = null, daDati = null;

/** La mappa della regione: si costruisce la prima volta, poi resta la stessa finche' non cambiano i dati. */
export function regione() {
  if (!tenuta || daDati !== DATI.regione) { tenuta = costruisci(DATI.regione, DATI.mondo.citta); daDati = DATI.regione; }
  return tenuta;
}

// ---------------------------------------------------------------- geometria delle celle (righe sfalsate, punta in alto)
/** Il centro della cella i, in raggi di cella. */
export function centro(m, i) { const c = i % m.cols, r = (i / m.cols) | 0; return [SQ3 * (c + 0.5 * (r & 1)), 1.5 * r]; }
/** Il punto della cella i nelle unita' delle citta' (quelle di mondo.json). */
export function inMondo(m, i) { const [px, py] = centro(m, i), k = m.S * SQ3; return [m.x0 + px / k, m.y0 + py / k]; }
/** La cella che contiene il punto (x, y), nelle unita' delle citta'. */
export function cellaDi(m, x, y) {
  const k = m.S * SQ3, px = (x - m.x0) * k, py = (y - m.y0) * k;
  const r = Math.max(0, Math.min(m.rows - 1, Math.round(py / 1.5))), c = Math.max(0, Math.min(m.cols - 1, Math.round(px / SQ3 - 0.5 * (r & 1))));
  let i = r * m.cols + c, d = Infinity;
  for (const j of [i, ...vicini(m, i)]) { const [cx, cy] = centro(m, j), e = (cx - px) ** 2 + (cy - py) ** 2; if (e < d) { d = e; i = j; } }
  return i;
}
/** La cella sotto un punto in raggi di cella (per i tocchi sulla mappa disegnata). Null se fuori. */
export function cellaSotto(m, px, py) {
  const k = m.S * SQ3; if (px < -SQ3 || py < -1.5 || px > SQ3 * (m.cols + 1) || py > 1.5 * m.rows + 1) return null;
  return cellaDi(m, m.x0 + px / k, m.y0 + py / k);
}
const PARI = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]], DISPARI = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
/** Le celle accanto alla cella i, dentro la mappa. */
export function vicini(m, i) {
  const c = i % m.cols, r = (i / m.cols) | 0, v = [];
  for (const [dc, dr] of r & 1 ? DISPARI : PARI) { const x = c + dc, y = r + dr; if (x >= 0 && y >= 0 && x < m.cols && y < m.rows) v.push(y * m.cols + x); }
  return v;
}
/** Quante celle ci sono tra a e b, in linea d'aria (coordinate cubiche, senza creare array: si chiama spesso). */
export function distanza(m, a, b) {
  const ra = (a / m.cols) | 0, rb = (b / m.cols) | 0, xa = (a % m.cols) - (ra - (ra & 1)) / 2, xb = (b % m.cols) - (rb - (rb & 1)) / 2, dx = xa - xb, dy = ra - rb;
  return Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dx + dy));
}

// ---------------------------------------------------------------- terreno
function hash(x, y, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 0x27d4eb2d); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function rumore(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Rumore a piu' scale, tra 0 e 1: colli e boschi, e i bordi irregolari di laghi e monti. */
export const frattale = (x, y, s) => rumore(x, y, s) * 0.55 + rumore(x * 2.1, y * 2.1, s + 7) * 0.3 + rumore(x * 4.3, y * 4.3, s + 13) * 0.15;
function dentro(f, x, y, seme) {
  const w = f.mosso ?? 0.25, mx = x + (frattale(x * 2, y * 2, seme + 3) - 0.5) * w, my = y + (frattale(x * 2, y * 2, seme + 5) - 0.5) * w;
  if (f.rx) return ((mx - f.x) / f.rx) ** 2 + ((my - f.y) / f.ry) ** 2 <= 1;
  let d = false; const p = f.punti;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > my) !== (p[j][1] > my) && mx < ((p[j][0] - p[i][0]) * (my - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d;
  return d;
}

function costruisci(R, CITTA) {
  const S = R.scala, [x0, y0, x1, y1] = R.limiti, cols = Math.ceil((x1 - x0) * S) + 1, rows = Math.ceil(((y1 - y0) * S * SQ3) / 1.5) + 1, n = cols * rows;
  const m = { cols, rows, n, S, x0, y0, terreno: new Uint8Array(n), fiume: new Uint8Array(n), strada: new Uint8Array(n), guado: new Uint8Array(n), citta: new Map(), dove: {}, fiumi: [], strade: [] };
  const sm = R.seme, rc = R.rumore;
  for (let i = 0; i < n; i++) {
    const [x, y] = inMondo(m, i); let t = PRATO;
    if (frattale(x * rc.colli.scala, y * rc.colli.scala, sm) > rc.colli.soglia || R.colli.some((f) => dentro(f, x, y, sm))) t = COLLE;
    if (frattale(x * rc.boschi.scala, y * rc.boschi.scala, sm + 50) > rc.boschi.soglia) t = BOSCO;
    if (R.monti.some((f) => dentro(f, x, y, sm))) t = MONTE;
    if (R.laghi.some((f) => dentro(f, x, y, sm))) t = LAGO;
    m.terreno[i] = t;
  }
  // attorno alle citta' si coltiva: campagna aperta
  for (const [id, c] of Object.entries(CITTA)) {
    const i = cellaDi(m, c.x, c.y); m.citta.set(i, id); m.dove[id] = i;
    for (let j = 0; j < n; j++) if (distanza(m, i, j) <= R.campagna && m.terreno[j] !== LAGO) m.terreno[j] = PRATO;
    m.terreno[i] = PRATO;
  }
  // i fiumi: una fila di celle che si passa solo ai guadi e sui ponti
  for (const f of R.fiumi) {
    const fila = [];
    for (let k = 0; k + 1 < f.punti.length; k++) {
      const [ax, ay] = f.punti[k], [bx, by] = f.punti[k + 1], passi = Math.ceil(Math.hypot(bx - ax, by - ay) * S * 4);
      for (let t = 0; t <= passi; t++) { const i = cellaDi(m, ax + ((bx - ax) * t) / passi, ay + ((by - ay) * t) / passi); if (fila.at(-1) !== i) fila.push(i); }
    }
    const celle = fila.filter((i) => m.terreno[i] !== LAGO && !m.citta.has(i));
    celle.forEach((i, k) => { m.fiume[i] = 1; if (k % R.guadi_ogni === R.guadi_ogni >> 1 && m.terreno[i] !== MONTE) m.guado[i] = 1; });
    m.fiumi.push({ nome: f.nome, celle: fila });
  }
  // le strade tra le citta': il percorso piu' comodo per chi le ha tracciate, coi ponti dove passano un fiume
  const traccia = (j) => (m.citta.has(j) ? 1 : m.terreno[j] === LAGO || m.terreno[j] === MONTE ? Infinity : m.strada[j] ? 0.6 : m.fiume[j] ? 8 : [2, 3.5, 3][m.terreno[j]]);
  for (const [a, b] of R.strade) {
    const p = cerca(m, m.dove[a], m.dove[b], traccia); if (!p) throw new Error(`Nessuna strada tra ${a} e ${b}`);
    for (const i of p.celle) m.strada[i] = 1; m.strade.push({ da: a, a: b, celle: [m.dove[a], ...p.celle] });
  }
  for (const i of m.citta.keys()) m.strada[i] = 1;
  const T = R.terreni, cc = [...m.citta.keys()];
  m.passo = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = m.terreno[i];
    m.passo[i] = m.citta.has(i) || m.strada[i] ? T.strada.costo : t === LAGO || t === MONTE ? Infinity : m.fiume[i] ? (m.guado[i] ? T.guado.costo : Infinity) : T[TERRENI[t]].costo;
  }
  // attorno alle citta' girano le guardie: i briganti non ci si avvicinano. Lontano da tutte, nei boschi e sui colli, i loro covi.
  m.zona = new Uint8Array(n); m.tane = [];
  for (let i = 0; i < n; i++) {
    const d = Math.min(...cc.map((c) => distanza(m, c, i))); if (d <= R.guardie) m.zona[i] = 1;
    if (d >= R.tane && (m.terreno[i] === BOSCO || m.terreno[i] === COLLE) && !m.fiume[i] && !m.strada[i] && vicini(m, i).filter((j) => m.passo[j] < Infinity).length >= 4) m.tane.push(i);
  }
  return m;
}
/** Quanto costa entrare nella cella i (Infinity se non ci si passa). */
export const costo = (m, i) => m.passo[i];
/** Dove si trova chi sta nella cella i, in parole: "Nel bosco", "Sulla strada". */
export function presso(m, i) { const T = DATI.regione.terreni; if (m.strada[i]) return m.fiume[i] ? 'Sul ponte' : T.strada.dove; return m.fiume[i] ? T.guado.dove : T[TERRENI[m.terreno[i]]].dove; }
/** Che cosa c'e' nella cella i, in parole: per l'anteprima dei movimenti. */
export function luogo(m, i) {
  const T = DATI.regione.terreni, c = m.citta.get(i);
  if (c) return DATI.mondo.citta[c].nome;
  if (m.strada[i]) return m.fiume[i] ? 'Ponte' : T.strada.nome;
  if (m.fiume[i]) return m.guado[i] ? T.guado.nome : 'Fiume';
  return T[TERRENI[m.terreno[i]]].nome;
}

// ---------------------------------------------------------------- percorsi
/** Da che parte sta b, vista da a: "a nord", "a sud-est"... */
export function verso(m, a, b) {
  const [x0, y0] = centro(m, a), [x1, y1] = centro(m, b), k = Math.round((Math.atan2(y0 - y1, x1 - x0) / Math.PI) * 4 + 8) % 8;
  return ['a est', 'a nord-est', 'a nord', 'a nord-ovest', 'a ovest', 'a sud-ovest', 'a sud', 'a sud-est'][k];
}
/** La cella percorribile piu' vicina al punto (x, y): per i salvataggi di prima della mappa. */
export function percorribile(m, x, y) {
  const a = cellaDi(m, x, y); let v = [a]; const visti = new Set(v);
  while (v.length) { const i = v.find((j) => m.passo[j] < Infinity && !m.fiume[j]); if (i !== undefined) return i; v = v.flatMap((j) => vicini(m, j)).filter((j) => !visti.has(j) && visti.add(j)); }
  return a;
}

/** Il percorso piu' corto da a fino a b (b compresa, a no), con il costo di ogni cella. Null se non ci si arriva. */
function cerca(m, a, b, prezzo = (j) => m.passo[j], vietate = null, limite = Infinity) {
  if (a === b) return { celle: [], costi: [], costo: 0 };
  const g = new Float64Array(m.n).fill(Infinity), da = new Int32Array(m.n).fill(-1), coda = [];
  const metti = (i, f) => { coda.push([f, i]); let k = coda.length - 1; while (k) { const p = (k - 1) >> 1; if (coda[p][0] <= coda[k][0]) break; [coda[p], coda[k]] = [coda[k], coda[p]]; k = p; } };
  const togli = () => { const t = coda[0], l = coda.pop(); if (coda.length) { coda[0] = l; let k = 0; for (;;) { const x = 2 * k + 1, y = x + 1; let s = k; if (x < coda.length && coda[x][0] < coda[s][0]) s = x; if (y < coda.length && coda[y][0] < coda[s][0]) s = y; if (s === k) break; [coda[s], coda[k]] = [coda[k], coda[s]]; k = s; } } return t; };
  g[a] = 0; metti(a, distanza(m, a, b));
  while (coda.length) {
    const [, i] = togli(); if (i === b) break;
    for (const j of vicini(m, i)) {
      if (vietate?.has(j) && j !== b) continue; const p = prezzo(j); if (p === Infinity) continue;
      const v = g[i] + p; if (v < g[j] && v <= limite) { g[j] = v; da[j] = i; metti(j, v + distanza(m, j, b)); }
    }
  }
  if (g[b] === Infinity) return null;
  const celle = []; for (let i = b; i !== a; i = da[i]) celle.push(i); celle.reverse();
  return { celle, costi: celle.map((i) => g[i]), costo: g[b] };
}
/** Il percorso per andare da a fino a b. vietate: celle da non attraversare (dove stanno gli altri). Null se non ci si arriva. */
export const percorso = (m, a, b, vietate = null, prezzo = undefined) => cerca(m, a, b, prezzo, vietate);
/** Le celle raggiungibili da a con mp punti di movimento, col costo per arrivarci. */
export function raggiungibili(m, a, mp, vietate = null) {
  const g = new Map([[a, 0]]), coda = [[0, a]];
  while (coda.length) {
    coda.sort((x, y) => y[0] - x[0]); const [c, i] = coda.pop(); if (c > g.get(i)) continue;
    for (const j of vicini(m, i)) { if (vietate?.has(j)) continue; const v = c + m.passo[j]; if (v <= mp && v < (g.get(j) ?? Infinity)) { g.set(j, v); coda.push([v, j]); } }
  }
  return g;
}
