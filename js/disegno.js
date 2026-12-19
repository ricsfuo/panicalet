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
export const icona = (n) => dove(`grafica/icone/${n}${n.includes('.') ? '' : '.webp'}`);
export async function carica(avanti) {
  const n = new Set(['sangue', 'danni', 'base_0', 'base_1', 'mano_0', 'mano_1', 'mano_2', 'mano_3', 'mani_balestra_0', 'mani_balestra_1', 'mani_balestra_2', 'mani_balestra_3'].map((x) => 'pedine/' + x));
  for (const d of Object.values(DATI.unita)) { n.add(`pedine/testa_${d.volto}`); n.add(`pedine/capelli_${d.volto}`); }
  for (const k of Object.keys(DATI.armi)) n.add(`pedine/arma_${figura('arma', k)}`);
  for (const [g, f] of [['corpi', 'corpo'], ['elmi', 'elmo'], ['scudi', 'scudo']]) for (const k of Object.keys(DATI.protezioni[g])) n.add(`pedine/${f}_${figura(f, k)}`);
  for (let i = 0; i < 5; i++) n.add(`campo/albero_${i}`); n.add('campo/masso_0'); n.add('campo/masso_1'); n.add('icone/muro'); n.add('icone/muro_lance'); n.add('icone/stordisci'); n.add('pedine/cappuccio_losco');
  let fatte = 0; const tutte = [...n];
  await Promise.all(tutte.map((k) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { IMG[k] = i; avanti(++fatte / tutte.length); ok(); }; i.onerror = () => no(new Error('Manca il disegno ' + k)); i.src = dove(`grafica/${k}.webp`); })));
}
const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };

// ---------------------------------------------------------------- pedine a strati
const memoria = new Map();
/** Compone la pedina dai pezzi, secondo lo stato mostrato v {vita, corpo, testa, scudo}. */
export function pedina(u, v, armi = true) {
  const d = u.d, elmo = d.elmo && v.testa > 0, sc = d.scudo && v.scudo > 0, ferito = v.vita < u.vitaMax * 0.5, rotta = v.corpo < u.corpoMax * 0.35;
  const k = [u.id, d.volto, d.pelle, d.corpo, d.elmo, d.scudo, d.arma, elmo, sc, ferito, rotta, armi].join(); if (memoria.has(k)) return memoria.get(k);
  const c = tela(UW * SP, UH * SP), g = c.getContext('2d'), m = (n) => g.drawImage(IMG['pedine/' + n], 0, 0), f = (t) => figura(t, d[t]);
  m('corpo_' + f('corpo')); if (rotta) m('danni');
  if (!(elmo && f('elmo') === 'elmo')) m('testa_' + d.volto);
  m(elmo ? 'elmo_' + f('elmo') : 'capelli_' + d.volto); if (ferito) m('sangue');
  if (armi) { m('arma_' + f('arma')); m((f('arma') === 'balestra' ? 'mani_balestra_' : 'mano_') + d.pelle); if (sc) m('scudo_' + f('scudo')); }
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
export function pezzo(tipo, id, lato) {
  const k = [tipo, id, lato].join(), copia = (o) => { const c = tela(lato, lato); c.getContext('2d').drawImage(o, 0, 0); return c; };
  if (ritagli.has(k)) return copia(ritagli.get(k));
  const c = tela(lato, lato), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (tipo === 'pozione') fiasca(g, DATI.pozioni[id]?.colore || '#888888', lato);
  else { const i = IMG[`pedine/${tipo}_${figura(tipo, id)}`]; if (i) { const b = scatola(i), s = (lato * 0.9) / Math.max(b.w, b.h); if (gradoDi(tipo, id) >= 4) { g.shadowColor = '#f2c14e'; g.shadowBlur = lato * 0.12; } g.drawImage(i, b.x, b.y, b.w, b.h, (lato - b.w * s) / 2, (lato - b.h * s) / 2, b.w * s, b.h * s); } }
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
    if (tipo === 'casa') { const v = Math.floor(r() * 4), cx = x, cy = y + 4; cose.push({ disegna: (gg) => casa(gg, cx, cy, v), x, y: y + 4, cella: p }); }
  }
  // la strada e i muretti, sopra le caselle: tratti da un centro all'altro delle caselle vicine dello stesso tipo
  const di = (p, t) => b.cas(p)?.tipo === t, tratti = (t) => { const v = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const p = [x, y]; if (!di(p, t)) continue; const accanto = vicini(p).filter((q) => di(q, t));
      for (const q of accanto) if (q[1] * nx + q[0] > y * nx + x) v.push([centro(p), centro(q)]);
      if (t === 'strada' && (x === 0 || x === nx - 1)) v.push([centro(p), centro([x ? nx : -1, y])]); // fuori dal bordo la strada continua (la casella accanto nella stessa riga e' sempre vicina)
      if (!accanto.length && t === 'muretto') { const [cx, cy] = centro(p); v.push([[cx - 15, cy + 2], [cx + 15, cy - 2]]); } }
    return v; };
  const linea = (v, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (const [a, z] of v) { g.moveTo(...a); g.lineTo(...z); } g.stroke(); };
  const strada = tratti('strada');
  if (strada.length) { linea(strada, 25, '#2a2418'); linea(strada, 22, '#8a7750'); linea(strada, 12, '#97845a');
    g.fillStyle = 'rgba(60,48,30,.45)'; for (const [a, z] of strada) for (let i = 0; i < 4; i++) { const t = r(); g.beginPath(); g.ellipse(a[0] + (z[0] - a[0]) * t + r() * 10 - 5, a[1] + (z[1] - a[1]) * t + r() * 8 - 4, 1.6, 1.1, 0, 0, 7); g.fill(); }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (di([x, y], 'strada')) { const [cx, cy] = centro([x, y]); esagono(g, cx, cy); g.strokeStyle = 'rgba(57,66,42,.55)'; g.lineWidth = 1.1; g.stroke(); } } // le caselle si vedono anche sulla strada
  const muri = tratti('muretto');
  if (muri.length) { linea(muri, 10, INCH); linea(muri, 7, '#a59c86');
    g.strokeStyle = 'rgba(40,34,26,.7)'; g.lineWidth = 1; for (const [a, z] of muri) { const l = Math.hypot(z[0] - a[0], z[1] - a[1]), nx2 = -(z[1] - a[1]) / l, ny2 = (z[0] - a[0]) / l;
      for (let s = 5; s < l; s += 7) { const px = a[0] + ((z[0] - a[0]) * s) / l, py = a[1] + ((z[1] - a[1]) * s) / l; g.beginPath(); g.moveTo(px - nx2 * 3, py - ny2 * 3); g.lineTo(px + nx2 * 3, py + ny2 * 3); g.stroke(); } } }
  cose.filter((o) => !o.cella).forEach((o) => disegnaCosa(g, o));
  return { tela: c, x: ox, y: oy, w, h, cose: cose.filter((o) => o.cella), limiti: [centro([0, 0])[0] - R, centro([0, 0])[1] - 60, centro([nx - 1, 0])[0] + R, centro([0, ny - 1])[1] + 50] };
}
export function disegnaCosa(g, o, alfa = 1) { g.globalAlpha = alfa; if (o.disegna) { o.disegna(g); g.globalAlpha = 1; return; } g.drawImage(IMG[o.img], o.x - o.ax * o.s, o.y - o.ay * o.s, o.w * o.s, o.h * o.s); g.globalAlpha = 1; }

/** Una casa di pietra col tetto di coppi, vista un po' dall'alto come le pedine: facciata, fianco in ombra, tetto a falda. v cambia misure e colori. */
function casa(g, x0c, y0c, v) {
  g.save(); g.translate(x0c, y0c); g.scale(1.6, 1.6); const x = 0, y = 0; // riempie la sua casella; con qualcuno dentro si fa trasparente (gioco.js)
  const w = 28 + (v & 1) * 6, h = 17 + (v >> 1) * 4, d = 11, x0 = x - w / 2 - 4, x1 = x0 + w, base = y + 6, cima = base - h;
  const muro = ['#c4b493', '#bcab88', '#c9b99a', '#b8a684'][v], tetto = ['#a3512f', '#9a4a2a', '#ad5a35', '#934528'][v];
  g.save(); g.lineJoin = 'round'; g.strokeStyle = INCH; g.lineWidth = 1.6;
  g.fillStyle = 'rgba(18,15,10,.35)'; g.beginPath(); g.ellipse(x + 2, base + 3, w * 0.8, 8, 0, 0, 7); g.fill(); // ombra
  const poli = (pt, f) => { g.beginPath(); pt.forEach(([a, b]) => g.lineTo(a, b)); g.closePath(); g.fillStyle = f; g.fill(); g.stroke(); };
  poli([[x1, base], [x1 + d, base - d * 0.6], [x1 + d, cima - d * 0.6], [x1, cima]], '#9a8a6c'); // fianco
  poli([[x0, base], [x1, base], [x1, cima], [x0, cima]], muro); // facciata
  g.strokeStyle = 'rgba(70,58,40,.55)'; g.lineWidth = 1; for (const [a, b, l] of [[x0 + 4, cima + 5, 7], [x1 - 11, cima + 9, 6], [x0 + 9, base - 4, 8]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a + l, b); g.stroke(); } // conci
  g.strokeStyle = INCH; g.lineWidth = 1.6;
  poli([[x0 + w * 0.38, base], [x0 + w * 0.38, base - 10], [x0 + w * 0.38 + 7, base - 10], [x0 + w * 0.38 + 7, base]], '#3b2b1c'); // porta
  if (v !== 2) poli([[x1 + 3, cima + 4], [x1 + 7, cima + 1.6], [x1 + 7, cima + 7], [x1 + 3, cima + 9.4]], '#2a2117'); // finestrella sul fianco
  poli([[x0 - 3, cima + 2], [x1 + 2, cima + 2], [x1 + d + 3, cima - d * 0.6 - 7], [x0 + d - 2, cima - d * 0.6 - 7]], tetto); // tetto
  g.strokeStyle = 'rgba(70,25,12,.6)'; g.lineWidth = 1; for (let i = 1; i < 5; i++) { const t = i / 5; g.beginPath(); g.moveTo(x0 - 3 + (x1 + 5 - x0) * t, cima + 2); g.lineTo(x0 + d - 2 + (x1 + 5 - x0) * t, cima - d * 0.6 - 7); g.stroke(); } // file di coppi
  g.restore(); g.restore();
}
