// Tutto quello che finisce sulla tela: terreno, pedine, effetti. Le misure sono in "unita' mondo".
import { DATI, vicino, vicini, figura, datiPezzo } from './regole.js';

export const R = 38, SCH = 0.64, COL = 57, RIGA = 42.1, ALT = 11, INCH = '#17130f';
const X0 = -160, Y0 = -300, UW = 330, UH = 340, SP = 1.6; // riquadro delle pedine e sua risoluzione
export const PEDINA = 0.31;
export const centro = (c, alt = 0) => [40 + COL * c[0], 40 + RIGA * c[1] + (c[0] & 1 ? RIGA / 2 : 0) - alt * ALT];

// ---------------------------------------------------------------- immagini
const IMG = {};
/** Nella versione in un solo file (strumenti/unico.mjs) i disegni sono gia' dentro la pagina. */
const dove = (p) => globalThis.PACCO?.[p] ?? p;
/** I capelli di un volto: di solito i suoi. La testa di Berto porta i capelli corti di Duccio: quelli lunghi erano di Berta, e per ora non ci sono donne. */
const CAPELLI = { berta: 'duccio' }, capelli = (v) => CAPELLI[v] || v;
export const icona = (n) => dove(`grafica/icone/${n}${n.includes('.') ? '' : '.webp'}`);
export async function carica(avanti) {
  const n = new Set(['sangue', 'danni', 'base_0', 'base_1', 'mano_0', 'mano_1', 'mano_2', 'mano_3', 'mani_balestra_0', 'mani_balestra_1', 'mani_balestra_2', 'mani_balestra_3'].map((x) => 'pedine/' + x));
  for (const d of Object.values(DATI.unita)) { n.add(`pedine/testa_${d.volto}`); n.add(`pedine/capelli_${capelli(d.volto)}`); }
  for (const c of DATI.compagnia?.eroe?.capelli || []) if (c !== 'rasato') n.add(`pedine/capelli_${c}`);
  for (const k of Object.keys(DATI.armi)) n.add(`pedine/arma_${figura('arma', k)}`);
  for (const [g, f] of [['corpi', 'corpo'], ['elmi', 'elmo'], ['scudi', 'scudo']]) for (const k of Object.keys(DATI.protezioni[g])) n.add(`pedine/${f}_${figura(f, k)}`);
  for (let i = 0; i < 5; i++) n.add(`campo/albero_${i}`); n.add('campo/masso_0'); n.add('campo/masso_1'); n.add('icone/muro'); n.add('icone/muro_lance'); n.add('icone/stordisci'); n.add('pedine/cappuccio_losco');
  let fatte = 0; const tutte = [...n];
  await Promise.all(tutte.map((k) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { IMG[k] = i; avanti(++fatte / tutte.length); ok(); }; i.onerror = () => no(new Error('Manca il disegno ' + k)); i.src = dove(`grafica/${k}.webp`); })));
}
const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };

// ---------------------------------------------------------------- tabarde araldiche
// Le figure dello stemma, in un quadrato di 100 punti, rampanti e rivolte a sinistra (verso il lato destro dello scudo).
// Grifo e leone hanno lo stesso corpo da leone e la stessa coda; cambiano la testa e le ali.
const RAMPANTE = [[36, 26], [46, 28], [56, 36], [66, 50], [74, 64], [72, 74], [64, 84], [70, 93], [79, 98], [60, 98], [53, 87], [46, 80], [36, 82], [28, 77], [33, 72], [46, 68], [47, 59], [38, 52], [27, 55], [15, 53], [15, 47], [25, 47], [33, 43], [25, 38], [14, 36], [15, 30], [26, 32], [32, 30]];
const FIGURE = {
  grifo: { ala: [[44, 30], [60, 18], [84, 2], [82, 12], [95, 12], [84, 22], [97, 28], [82, 32], [91, 41], [66, 44], [56, 36]],
    orecchio: [[33, 9], [39, 0], [40, 11]], testa: { centro: [30, 16], raggio: 10 }, becco: [[22, 11], [8, 15], [12, 23], [17, 19], [23, 22]], occhio: [28, 14], corona: [31, 6], artigli: [[14, 33], [15, 50]] },
  leone: { criniera: { centro: [32, 18], raggio: 14 }, testa: [[22, 10], [30, 8], [38, 14], [36, 24], [26, 28], [16, 27], [12, 21], [16, 15]], lingua: [[13, 24], [6, 27], [10, 29], [15, 27]], occhio: [24, 16], ciuffo: true },
};
/** Una figura dello stemma nel rettangolo (x, y, w, h): bianca o d'oro, con l'inchiostro attorno; il grifo ha le zampe davanti d'aquila. */
function figuraAraldica(g, f, x, y, w, h) {
  const F = FIGURE[f.tipo], p = ([a, b]) => [x + (a * w) / 100, y + (b * h) / 100], lw = Math.max(2.5, w * 0.03), u = w / 100;
  const poli = (pp, colore) => { g.fillStyle = colore; g.beginPath(); pp.forEach((q, i) => (i ? g.lineTo(...p(q)) : g.moveTo(...p(q)))); g.closePath(); g.fill(); g.stroke(); };
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INCH; g.lineWidth = lw;
  if (f.tipo === 'croce') { // la croce latina: il braccio lungo in basso
    const s = w * 0.15, cx = x + w / 2, by = y + h * 0.24; g.fillStyle = f.colore; g.beginPath();
    for (const [X, Y] of [[cx - s, y], [cx + s, y], [cx + s, by - s], [x + w, by - s], [x + w, by + s], [cx + s, by + s], [cx + s, y + h], [cx - s, y + h], [cx - s, by + s], [x, by + s], [x, by - s], [cx - s, by - s]]) g.lineTo(X, Y);
    g.closePath(); g.fill(); g.stroke(); g.restore(); return;
  }
  // la coda, che sale dietro le spalle: un tratto largo d'inchiostro e dentro il colore, col ciuffo in fondo
  const coda = () => { g.beginPath(); g.moveTo(...p([72, 66])); g.quadraticCurveTo(...p([99, 72]), ...p([90, 38])); };
  g.lineWidth = w * 0.08 + lw * 2; coda(); g.stroke(); g.strokeStyle = f.colore; g.lineWidth = w * 0.08; coda(); g.stroke(); g.strokeStyle = INCH; g.lineWidth = lw;
  g.fillStyle = f.colore; g.beginPath(); g.arc(...p([90, 36]), 6 * u, 0, 7); g.fill(); g.stroke();
  if (F.ala) poli(F.ala, f.colore);
  poli(RAMPANTE, f.colore);
  if (F.criniera) { const [cx, cy] = p(F.criniera.centro), r = F.criniera.raggio * u; g.fillStyle = f.colore; g.beginPath(); for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI * 2, q = r * (k % 2 ? 0.8 : 1.08); g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); }
  if (F.orecchio) poli(F.orecchio, f.colore);
  if (Array.isArray(F.testa)) poli(F.testa, f.colore); else { g.fillStyle = f.colore; g.beginPath(); g.arc(...p(F.testa.centro), F.testa.raggio * u, 0, 7); g.fill(); g.stroke(); }
  if (F.becco) poli(F.becco, f.colore);
  for (const [a, b] of F.artigli || []) for (const d of [-4, 0, 4]) { g.beginPath(); g.moveTo(...p([a + 1, b + d])); g.quadraticCurveTo(...p([a - 6, b + d - 1]), ...p([a - 7, b + d + 3])); g.stroke(); } // gli artigli d'aquila
  if (F.lingua) poli(F.lingua, '#b3322b');
  g.fillStyle = INCH; g.beginPath(); g.arc(...p(F.occhio), 2.6 * u, 0, 7); g.fill();
  if (f.corona && F.corona) { const [cx, cy] = p(F.corona); g.fillStyle = f.corona; g.beginPath(); for (const [a, b] of [[-9, 3], [-9, -8], [-4, -2], [0, -10], [4, -2], [9, -8], [9, 3]]) g.lineTo(cx + a * u, cy + b * u); g.closePath(); g.fill(); g.stroke(); }
  g.restore();
}
/** Il pannello della sopravveste (in punti del suo strato), coperto dalla tabarda: il campo dello stemma, partito se ha due colori, e le figure. */
const PANNELLO = { x0: 181, x1: 336, y0: 338, y1: 503 };
function tabarda(g, st, specchio) {
  const { x0, x1, y0, y1 } = PANNELLO, cx = (x0 + x1) / 2, forma = () => {
    g.beginPath(); g.moveTo(x0 - 1, y1 - 4); g.lineTo(x0 - 1, 382); g.quadraticCurveTo(x0 + 1, 348, x0 + 18, 340); g.lineTo(cx - 32, y0 - 3);
    g.quadraticCurveTo(cx, y0 + 24, cx + 32, y0 - 3); g.lineTo(x1 - 14, 340); g.quadraticCurveTo(x1 + 1, 348, x1 + 2, 382); g.lineTo(x1 + 2, y1 - 4); g.quadraticCurveTo(cx, y1 + 4, x0 - 1, y1 - 4); g.closePath();
  };
  g.save(); forma(); g.clip(); if (specchio) { g.translate(2 * cx, 0); g.scale(-1, 1); }
  const [a, b] = st.campo; g.fillStyle = a; g.fillRect(x0 - 5, y0 - 5, x1 - x0 + 10, y1 - y0 + 10); if (b) { g.fillStyle = b; g.fillRect(cx, y0 - 5, x1 - cx + 5, y1 - y0 + 10); }
  for (const f of st.figure) {
    const meta = f.lato === 0 || f.lato === 1, l = meta ? (f.lato ? cx : x0) : x0, w = meta ? cx - x0 : x1 - x0, alto = y1 - y0;
    if (f.terreno) { g.fillStyle = f.terreno; g.fillRect(l, y1 - alto * 0.12, w, alto * 0.2); g.strokeStyle = INCH; g.lineWidth = 3; g.beginPath(); g.moveTo(l, y1 - alto * 0.12); g.lineTo(l + w, y1 - alto * 0.12); g.stroke(); }
    const lato = Math.min(w * (meta ? 0.98 : 0.8), alto * 0.72), fx = l + (w - lato) / 2, fy = f.terreno ? y1 - alto * 0.12 - lato * 0.975 : y0 + 30 + (alto - 30 - lato) / 2;
    if (f.tipo === 'croce') figuraAraldica(g, f, l + w * 0.2, y0 + 34, w * 0.6, alto * 0.62); else figuraAraldica(g, f, fx, fy, lato, lato);
  }
  if (b) { g.strokeStyle = INCH; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, y0); g.lineTo(cx, y1 + 5); g.stroke(); }
  g.restore(); g.strokeStyle = INCH; g.lineWidth = 7; g.lineJoin = 'round'; forma(); g.stroke();
}
const corpi = new Map();
/** Lo strato del corpo: il disegno, e per le tabarde lo stemma sopra (rovesciato per chi sara' specchiato, i nemici). */
function strato(tipo, id, specchio = false) {
  const i = IMG[`pedine/${tipo}_${figura(tipo, id)}`], st = tipo === 'corpo' && datiPezzo('corpo', id)?.stemma; if (!st || !i) return i;
  const k = id + (specchio ? '<' : '');
  if (!corpi.has(k)) { const c = tela(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); tabarda(g, st, specchio); corpi.set(k, c); }
  return corpi.get(k);
}

// ---------------------------------------------------------------- pedine a strati
const memoria = new Map(), tinte = new Map();
/** Il colore della pelle di un disegno: il piu' frequente tra i punti pieni, non d'inchiostro e caldi (rosso > verde > blu). */
function tono(i) {
  const c = tela(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); const p = g.getImageData(0, 0, c.width, c.height).data, conta = new Map();
  for (let j = 0; j < p.length; j += 8) { const [r, v, b, a] = [p[j], p[j + 1], p[j + 2], p[j + 3]]; if (a < 250 || r + v + b < 150 || !(r > v && v > b) || r - b < 30) continue; const q = (r >> 4) << 8 | (v >> 4) << 4 | b >> 4, x = conta.get(q) || [0, 0, 0, 0]; x[0]++; x[1] += r; x[2] += v; x[3] += b; conta.set(q, x); }
  const m = [...conta.values()].sort((a, b) => b[0] - a[0])[0] || [1, 200, 150, 120]; return [m[1] / m[0], m[2] / m[0], m[3] / m[0]];
}
/** La testa con un'altra carnagione: i punti del colore della pelle (e le loro ombre e luci) prendono il tono della mano scelta. Inchiostro, occhi, barba e capelli restano. */
function tinta(volto, k) {
  const key = volto + '/' + k; if (tinte.has(key)) return tinte.get(key);
  const i = IMG['pedine/testa_' + volto], da = tono(i), a = tono(IMG['pedine/mano_' + k]), c = tela(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), p = im.data, s0 = da[0] + da[1] + da[2], n0 = da.map((x) => x / s0), f = a.map((x, j) => x / da[j]);
  for (let j = 0; j < p.length; j += 4) { if (!p[j + 3]) continue; const s = p[j] + p[j + 1] + p[j + 2]; if (s < s0 * 0.45 || s > s0 * 1.6) continue;
    if (Math.abs(p[j] / s - n0[0]) + Math.abs(p[j + 1] / s - n0[1]) + Math.abs(p[j + 2] / s - n0[2]) > 0.09) continue;
    for (let q = 0; q < 3; q++) p[j + q] = Math.min(255, p[j + q] * f[q]); }
  g.putImageData(im, 0, 0); tinte.set(key, c); return c;
}
/** Compone la pedina dai pezzi, secondo lo stato mostrato v {vita, corpo, testa, scudo}. */
export function pedina(u, v, armi = true) {
  const d = u.d, elmo = d.elmo && v.testa > 0, sc = d.scudo && v.scudo > 0, ferito = v.vita < u.vitaMax * 0.5, rotta = v.corpo < u.corpoMax * 0.35;
  const k = [u.id, d.volto, d.pelle, d.capelli, d.carnagione, d.corpo, d.elmo, d.scudo, d.arma, elmo, sc, ferito, rotta, armi, !!u.squadra].join(); if (memoria.has(k)) return memoria.get(k);
  const c = tela(UW * SP, UH * SP), g = c.getContext('2d'), m = (n) => g.drawImage(IMG['pedine/' + n], 0, 0), f = (t) => figura(t, d[t]);
  g.drawImage(strato('corpo', d.corpo, !!u.squadra), 0, 0); if (rotta) m('danni');
  if (!(elmo && f('elmo') === 'elmo')) g.drawImage(d.carnagione != null ? tinta(d.volto, d.carnagione) : IMG['pedine/testa_' + d.volto], 0, 0);
  const ch = IMG['pedine/capelli_' + d.capelli] || d.capelli === 'rasato' ? d.capelli : capelli(d.volto);
  if (elmo) m('elmo_' + f('elmo')); else if (ch !== 'rasato') m('capelli_' + ch); if (ferito) m('sangue');
  // i pugni ferrati: il guanto di ferro va sopra la mano
  if (armi) { const pugni = f('arma') === 'pugni'; if (!pugni) m('arma_' + f('arma')); m((f('arma') === 'balestra' ? 'mani_balestra_' : 'mano_') + d.pelle); if (pugni) m('arma_pugni'); if (sc) m('scudo_' + f('scudo')); }
  memoria.set(k, c); return c;
}
export function ritratto(u, v, lato) {
  const c = tela(lato, lato), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (u.squadra) { g.translate(lato, 0); g.scale(-1, 1); }
  g.drawImage(pedina(u, v, false), (-58 - X0) * SP, (-220 - Y0) * SP, 124 * SP, 124 * SP, 0, 0, lato, lato); return c;
}
/** Testa e spalle, piu' largo del ritratto: per chi si incontra negli eventi. Col cappuccio calato sugli occhi, se serve. */
export function busto(u, lato, cappuccio = false) {
  const c = tela(lato, lato), g = c.getContext('2d'), p = pedina(u, u, false), x = (-94 - X0) * SP, y = (-219 - Y0) * SP, w = 188 * SP; g.imageSmoothingQuality = 'high';
  if (cappuccio) { const q = tela(p.width, p.height), h = q.getContext('2d'); h.drawImage(p, 0, 0); h.drawImage(IMG['pedine/cappuccio_losco'], 0, 0); g.drawImage(q, x, y, w, w, 0, 0, lato, lato); } else g.drawImage(p, x, y, w, w, 0, 0, lato, lato);
  return c;
}
// ---------------------------------------------------------------- pezzi dell'equipaggiamento, da soli
const ritagli = new Map(), scatole = new Map();
/** Dove sta il disegno dentro il suo strato: il rettangolo dei punti non trasparenti. */
function scatola(i) {
  if (scatole.has(i)) return scatole.get(i);
  const c = tela(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const b = x1 < x0 ? { x: 0, y: 0, w: i.width, h: i.height } : { x: Math.max(0, x0 - 2), y: Math.max(0, y0 - 2), w: Math.min(i.width, x1 + 3) - Math.max(0, x0 - 2), h: Math.min(i.height, y1 + 3) - Math.max(0, y0 - 2) };
  scatole.set(i, b); return b;
}
/** Una fiaschetta a contorno d'inchiostro, del colore della pozione (disegnata su 120 punti). */
function fiasca(g, colore, lato) {
  g.save(); g.scale(lato / 120, lato / 120); g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = INCH;
  g.beginPath(); g.moveTo(50, 28); g.lineTo(70, 28); g.lineTo(70, 48); g.bezierCurveTo(96, 56, 104, 76, 100, 92); g.bezierCurveTo(96, 110, 78, 114, 60, 114); g.bezierCurveTo(42, 114, 24, 110, 20, 92); g.bezierCurveTo(16, 76, 24, 56, 50, 48); g.closePath();
  g.fillStyle = '#d9e3e3'; g.fill(); g.save(); g.clip(); g.fillStyle = colore; g.fillRect(0, 70, 120, 50); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(44, 84, 6, 12, -0.4, 0, 7); g.fill(); g.restore(); g.stroke();
  g.fillStyle = '#8a5a32'; g.beginPath(); g.rect(46, 12, 28, 18); g.fill(); g.stroke(); g.restore();
}
/** Il pezzo da solo, centrato in un quadrato di lato punti: ritagliato dal suo strato, o la fiaschetta per le pozioni. Ogni volta una tela nuova, che si puo' mettere dove si vuole. */
const gradoDi = (tipo, id) => datiPezzo(tipo, id)?.grado || 1;
/** Nell'inventario i pugni ferrati si mostrano vicini: il pugno destro della pedina, due volte, uno un po' davanti all'altro. */
function coppia(i) {
  if (!i) return i; if (corpi.has('pugni')) return corpi.get('pugni');
  const c = tela(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 368, 384, 66, 102, 210, 200, 66, 102); g.drawImage(i, 368, 384, 66, 102, 252, 214, 66, 102);
  corpi.set('pugni', c); return c;
}
export function pezzo(tipo, id, lato) {
  const k = [tipo, id, lato].join(), copia = (o) => { const c = tela(lato, lato); c.getContext('2d').drawImage(o, 0, 0); return c; };
  if (ritagli.has(k)) return copia(ritagli.get(k));
  const c = tela(lato, lato), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (tipo === 'pozione') fiasca(g, DATI.pozioni[id]?.colore || '#888888', lato);
  else { const i = tipo === 'arma' && figura(tipo, id) === 'pugni' ? coppia(strato(tipo, id)) : strato(tipo, id); if (i) { const b = scatola(i), s = (lato * 0.9) / Math.max(b.w, b.h); if (gradoDi(tipo, id) >= 4) { g.shadowColor = '#f2c14e'; g.shadowBlur = lato * 0.12; } g.drawImage(i, b.x, b.y, b.w, b.h, (lato - b.w * s) / 2, (lato - b.h * s) / 2, b.w * s, b.h * s); } }
  ritagli.set(k, c); return copia(c);
}
export const COL_MORALE = ['#ffffff', '#ff7a5c', '#e6ae3f', '#ece7da', '#9fd06a'];
export function disegnaUomo(g, u, v, attivo, eroe) {
  const s = PEDINA; g.save(); g.translate(v.x + v.dx, v.y + 4 + v.dy); g.globalAlpha = v.alfa;
  if (attivo) { g.strokeStyle = '#f4c64a'; g.lineWidth = 2.6; g.beginPath(); g.ellipse(0, 1.4, 98 * s, 33 * s, 0, 0, 7); g.stroke(); }
  g.drawImage(IMG['pedine/base_' + u.squadra], X0 * s, Y0 * s, UW * s, UH * s);
  g.rotate(v.rot); g.scale(u.squadra ? -1 : 1, 1); if (v.lampo > 0) g.filter = `brightness(${1 + v.lampo})`;
  g.drawImage(pedina(u, v), X0 * s, Y0 * s, UW * s, UH * s); g.restore();
  if (v.alfa < 1) return;
  const b = (y, q, c) => { g.fillStyle = c; g.fillRect(v.x + v.dx - 19.5, v.y + y, 39 * Math.max(0, Math.min(1, q)), 2.9); };
  g.fillStyle = '#0d0b0a'; g.fillRect(v.x + v.dx - 21, v.y + 11.5, 42, 9.2); b(12.8, (v.corpo + v.testa) / Math.max(1, u.corpoMax + u.testaMax), '#c5cfd0'); b(16.6, v.vita / u.vitaMax, '#d9482f');
  const m = v.morale, bx = v.x + v.dx - 30, by = v.y + 13; // bandierina del morale: niente se e' saldo
  if (m !== 3) {
    g.lineJoin = 'round'; g.strokeStyle = INCH; g.lineWidth = 2; g.fillStyle = COL_MORALE[m];
    if (m === 0) { const o = Math.sin(performance.now() / 160) * 1.5; g.beginPath(); g.moveTo(bx - 4, by + 8); g.lineTo(bx - 4, by - 18); g.stroke(); g.beginPath(); g.moveTo(bx - 4, by - 18); g.lineTo(bx + 12, by - 13 + o); g.lineTo(bx - 4, by - 5); g.closePath(); g.stroke(); g.fill(); }
    else for (let i = 0; i < (m === 1 ? 2 : 1); i++) { const s = m === 4 ? -1 : 1, y = by + i * 8 - (m === 1 ? 4 : 0); g.beginPath(); g.moveTo(bx - 8, y - 5 * s); g.lineTo(bx, y + 4.5 * s); g.lineTo(bx + 8, y - 5 * s); g.lineTo(bx, y - 1.5 * s); g.closePath(); g.stroke(); g.fill(); }
  }
  if (eroe) { const y = v.y - 72 - (u.d.elmo.startsWith('capp') && u.d.elmo !== 'cappello' ? 4 : 0); g.fillStyle = '#e6ae3f'; g.strokeStyle = INCH; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(v.x - 9, y); g.lineTo(v.x - 10, y - 10); g.lineTo(v.x - 4.5, y - 5); g.lineTo(v.x, y - 12); g.lineTo(v.x + 4.5, y - 5); g.lineTo(v.x + 10, y - 10); g.lineTo(v.x + 9, y); g.closePath(); g.stroke(); g.fill(); }
  const st = u.stordito ? 'stordisci' : u.muro ? 'muro_lance' : u.scudoAlto ? 'muro' : '';
  if (st) { const y = v.y - (eroe ? 96 : 76); g.fillStyle = '#1d2327'; g.strokeStyle = '#e6ae3f'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(v.x - 9, y - 9, 18, 18, 4); g.fill(); g.stroke(); g.drawImage(IMG['icone/' + st], v.x - 6.5, y - 6.5, 13, 13); }
}

// ---------------------------------------------------------------- terreno
function caso(seme) { let a = seme | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function esagono(g, x, y, k = 1) { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + R * k * Math.cos((i * Math.PI) / 3), y + R * k * SCH * Math.sin((i * Math.PI) / 3)); g.closePath(); }
const ACQUA = ['#3f6470', '#3b5e6a', '#43697a'], GUADO = ['#62888a', '#5d8385'];
const ERBA = ['#6b7a48', '#647344', '#718050', '#5f6f42'], FANGO = ['#7d6a48', '#766343', '#84704d'], BOSCO = ['#4d5d3b', '#485838'], COLLE = ['#8a8f5c', '#848958'];
const BORDO = 4;
/** Disegna una volta sola il terreno e prepara la lista di alberi e massi. */
export function terreno(b, scala) {
  const righe = b.righe, nx = righe[0].length, ny = righe.length, r = caso(nx * 31 + b.nome.length * 7), sc = (v) => v[Math.floor(r() * v.length)];
  const ox = -BORDO * COL, oy = -(BORDO + 1) * RIGA, w = (nx + BORDO * 2) * COL + R, h = (ny + BORDO * 2 + 2) * RIGA, c = tela(w * scala, h * scala), g = c.getContext('2d'), cose = [];
  g.scale(scala, scala); g.translate(-ox, -oy); g.lineJoin = 'round'; g.fillStyle = '#39422a'; g.fillRect(ox, oy, w, h);
  const celle = []; for (let y = -BORDO - 2; y < ny + BORDO + 2; y++) for (let x = -BORDO; x < nx + BORDO; x++) celle.push([x, y]);
  celle.sort((p, q) => centro(p)[1] - centro(q)[1] || p[0] - q[0]);
  // dove il fiume esce dal campo, in cima e in fondo: li' l'acqua continua nell'ombra del bordo
  const fiumeA = (y) => [...(righe[y] || '')].findIndex((t) => t === 'a' || t === 'g'), su = fiumeA(0), giu = fiumeA(ny - 1);
  for (const p of celle) {
    const q = b.cas(p), fuori = !q, alt = q ? q.alt : 0, [x, y] = centro(p, alt);
    const tipo = q ? q.tipo : (p[1] < 0 && su >= 0 && p[0] === su) || (p[1] >= ny && giu >= 0 && p[0] === giu) ? 'acqua' : r() < 0.34 ? 'bosco' : 'erba';
    if (alt) {
      g.fillStyle = '#57492f'; g.strokeStyle = '#2c2417'; g.lineWidth = 1.2; g.beginPath(); const e = R * SCH * 0.866;
      [[-R, 0], [-R / 2, e], [R / 2, e], [R, 0], [R, ALT], [R / 2, e + ALT], [-R / 2, e + ALT], [-R, ALT]].forEach(([a, d]) => g.lineTo(x + a, y + d)); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#3f3420'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { const a = x - 17 + r() * 34; g.beginPath(); g.moveTo(a, y + e + 2); g.lineTo(a + r() * 2 - 1, y + e + 4 + r() * 5); g.stroke(); }
    }
    esagono(g, x, y); g.fillStyle = tipo === 'acqua' ? sc(ACQUA) : tipo === 'guado' ? sc(GUADO) : tipo === 'fango' ? sc(FANGO) : tipo === 'bosco' ? sc(BOSCO) : alt ? sc(COLLE) : sc(ERBA); g.fill(); g.strokeStyle = '#39422a'; g.lineWidth = 1.1; g.stroke();
    if (tipo === 'acqua') { g.strokeStyle = 'rgba(190,220,225,.35)'; g.lineWidth = 1.4; for (let i = 0; i < 3; i++) { const a = x - 16 + r() * 22, d = y - 8 + r() * 16; g.beginPath(); g.moveTo(a, d); g.quadraticCurveTo(a + 5, d - 3, a + 10, d); g.quadraticCurveTo(a + 15, d + 3, a + 20, d); g.stroke(); } }
    else if (tipo === 'guado') { g.fillStyle = '#8b8a78'; g.strokeStyle = '#3a3a30'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x - 17 + r() * 34, y - 8 + r() * 16, 2.5 + r() * 3, 1.6 + r() * 1.5, 0, 0, 7); g.fill(); g.stroke(); } g.strokeStyle = 'rgba(190,220,225,.3)'; g.beginPath(); g.moveTo(x - 14, y + 2); g.quadraticCurveTo(x, y - 2, x + 14, y + 2); g.stroke(); }
    else if (tipo === 'fango') { g.fillStyle = 'rgba(94,77,50,.6)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x - 18 + r() * 36, y - 9 + r() * 18, 3 + r() * 5, 1.4 + r() * 1.6, 0, 0, 7); g.fill(); } }
    else if (r() < 0.75) { g.strokeStyle = tipo === 'bosco' ? '#36422a' : '#48552f'; g.lineWidth = 1.3; for (let i = 0; i < 3; i++) { const a = x - 20 + r() * 40, d = y - 9 + r() * 18; g.beginPath(); for (const [m, n] of [[-3, -6], [0, -8], [3, -6]]) { g.moveTo(a, d); g.lineTo(a + m, d + n); } g.stroke(); } }
    if (fuori) { esagono(g, x, y, 1.02); g.fillStyle = 'rgba(14,18,12,.45)'; g.fill(); } // fuori dal campo e' tutto in ombra
    if (tipo === 'bosco') for (const [dx, dy, s] of [[-15, -6, 0.5], [14, -2, 0.58], [-2, 8, 0.5]]) cose.push({ img: `campo/albero_${r() < 0.55 ? Math.floor(r() * 2) : 2 + Math.floor(r() * 3)}`, x: x + dx + r() * 4, y: y + dy, s: s * (0.92 + r() * 0.2), cella: fuori ? null : p, w: 112, h: 128, ax: 56, ay: 116 });
    if (tipo === 'masso') cose.push({ img: `campo/masso_${Math.floor(r() * 2)}`, x, y: y + 6, s: 0.72, cella: p, w: 112, h: 68, ax: 56, ay: 50 });
  }
  // la strada, sopra le caselle: tratti da un centro all'altro delle caselle di strada vicine
  const di = (p, t) => b.cas(p)?.tipo === t, tratti = (t) => { const v = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const p = [x, y]; if (!di(p, t)) continue; const accanto = vicini(p).filter((q) => di(q, t));
      for (const q of accanto) if (q[1] * nx + q[0] > y * nx + x) v.push([centro(p), centro(q)]);
      if (t === 'strada' && (x === 0 || x === nx - 1)) v.push([centro(p), centro([x ? nx : -1, y])]); // fuori dal bordo la strada continua (la casella accanto nella stessa riga e' sempre vicina)
    }
    return v; };
  const linea = (v, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (const [a, z] of v) { g.moveTo(...a); g.lineTo(...z); } g.stroke(); };
  const strada = tratti('strada');
  if (strada.length) { linea(strada, 25, '#2a2418'); linea(strada, 22, '#8a7750'); linea(strada, 12, '#97845a');
    g.fillStyle = 'rgba(60,48,30,.45)'; for (const [a, z] of strada) for (let i = 0; i < 4; i++) { const t = r(); g.beginPath(); g.ellipse(a[0] + (z[0] - a[0]) * t + r() * 10 - 5, a[1] + (z[1] - a[1]) * t + r() * 8 - 4, 1.6, 1.1, 0, 0, 7); g.fill(); }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (di([x, y], 'strada')) { const [cx, cy] = centro([x, y]); esagono(g, cx, cy); g.strokeStyle = 'rgba(57,66,42,.55)'; g.lineWidth = 1.1; g.stroke(); } } // le caselle si vedono anche sulla strada
  cose.filter((o) => !o.cella).forEach((o) => disegnaCosa(g, o));
  return { tela: c, x: ox, y: oy, w, h, cose: cose.filter((o) => o.cella), limiti: [centro([0, 0])[0] - R, centro([0, 0])[1] - 60, centro([nx - 1, 0])[0] + R, centro([0, ny - 1])[1] + 50] };
}
export function disegnaCosa(g, o, alfa = 1) { g.globalAlpha = alfa; g.drawImage(IMG[o.img], o.x - o.ax * o.s, o.y - o.ay * o.s, o.w * o.s, o.h * o.s); g.globalAlpha = 1; }

