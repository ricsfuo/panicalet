// La mappa della regione sullo schermo: il disegno, i tocchi, la compagnia e i gruppi che si muovono.
// Le regole (dove si puo' andare, chi si incontra) stanno in compagnia.js e mondo.js: qui si guarda e si anima.
import * as RG from './regole.js';
import * as D from './disegno.js';
import * as C from './compagnia.js';
import * as M from './mondo.js';
import { $, html, segno, ritrattoDi, segnaQui, avanti, daCapo } from './schermi.js';
import { camp, salvaCamp, accampamento, bivacco, compagnia } from './accampamento.js';

/** Raggio di una cella, in punti della mappa; dove sta la cella 0. */
const RC = 10, OX = (M.SQ3 / 2) * RC, OY = RC;
const COLORI = { prato: '#b7b676', colle: '#c4ab6c', bosco: '#86995a', monte: '#a2957f', lago: '#7aa3b3' };
/** Lo stato della mappa sullo schermo: la tela, il disegno di fondo, la vista, quello che si sta animando. */
const ct = { tela: null, g: null, fondo: null, w: 0, h: 0, dpr: 1, W: 0, H: 0, z: 1.7, x: 0, y: 0, pronta: false, attiva: false, sporco: true, gira: false,
  scelta: null, via: null, pos: new Map(), moti: [], occupato: false, dita: new Map(), pizzico: 0, mosso: false, volti: new Map(), raggio: null, avviso: 0, segui: false };
const pxCella = (m, i) => { const [x, y] = M.centro(m, i); return [x * RC + OX, y * RC + OY]; };
const hash = (i, s = 0) => { let h = Math.imul(i ^ Math.imul(s, 0x9e3779b1), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function esagonoCarta(g, x, y, r) { g.moveTo(x, y - r); for (let k = 1; k < 6; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 3; g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } g.closePath(); }

// ---------------------------------------------------------------- il disegno di fondo, fatto una volta sola
/** Linea morbida per i centri delle celle (fiumi, strade). */
function lineaMorbida(g, p) { g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(p.at(-1)[0], p.at(-1)[1]); }
/** Macchie con il bordo d'inchiostro: prima cerchi scuri un po' piu' grandi, poi quelli colorati sopra. Resta il contorno dell'insieme. */
function macchie(g, celle, m, colore, fuori = 1.32, dentro = 1.1) {
  g.fillStyle = D.INCH; g.beginPath(); for (const i of celle) { const [x, y] = pxCella(m, i); g.moveTo(x + fuori * RC, y); g.arc(x, y, fuori * RC, 0, 7); } g.fill();
  g.fillStyle = colore; g.beginPath(); for (const i of celle) { const [x, y] = pxCella(m, i); g.moveTo(x + dentro * RC, y); g.arc(x, y, dentro * RC, 0, 7); } g.fill();
}
function albero(g, x, y, s) {
  g.fillStyle = 'rgba(30,26,14,.25)'; g.beginPath(); g.ellipse(x + 1, y + 3.2 * s, 3.4 * s, 1.4 * s, 0, 0, 7); g.fill();
  g.strokeStyle = D.INCH; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y + 3 * s); g.lineTo(x, y); g.stroke();
  g.fillStyle = '#58733a'; g.beginPath(); g.arc(x, y - 1.2 * s, 3.5 * s, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#7c9a52'; g.beginPath(); g.arc(x - 1 * s, y - 2.2 * s, 1.6 * s, 0, 7); g.fill();
}
function picco(g, x, y, s, neve) {
  g.lineJoin = 'round'; g.fillStyle = '#cdc1a6'; g.beginPath(); g.moveTo(x - 8 * s, y + 5 * s); g.lineTo(x, y - 8 * s); g.lineTo(x + 1 * s, y + 5 * s); g.closePath(); g.fill();
  g.fillStyle = '#857a63'; g.beginPath(); g.moveTo(x, y - 8 * s); g.lineTo(x + 8 * s, y + 5 * s); g.lineTo(x + 1 * s, y + 5 * s); g.closePath(); g.fill();
  if (neve) { g.fillStyle = '#f3efe4'; g.beginPath(); g.moveTo(x - 3 * s, y - 3.2 * s); g.lineTo(x, y - 8 * s); g.lineTo(x + 3 * s, y - 3.2 * s); g.lineTo(x + 1 * s, y - 4.2 * s); g.lineTo(x - 1 * s, y - 3 * s); g.closePath(); g.fill(); }
  g.strokeStyle = D.INCH; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 8 * s, y + 5 * s); g.lineTo(x, y - 8 * s); g.lineTo(x + 8 * s, y + 5 * s); g.stroke();
}
function fondoCarta() {
  const m = M.regione(), k = Math.min(1.6, Math.max(1, (devicePixelRatio || 1) * 0.65));
  ct.w = M.SQ3 * (m.cols + 0.5) * RC; ct.h = (1.5 * (m.rows - 1) + 2) * RC;
  const c = document.createElement('canvas'); c.width = Math.round(ct.w * k); c.height = Math.round(ct.h * k); const g = c.getContext('2d'); g.scale(k, k);
  const tipo = (i) => M.TERRENI[m.terreno[i]], tutte = [...Array(m.n).keys()], di = (t) => tutte.filter((i) => tipo(i) === t);
  // colori del terreno, sfumati: si dipingono in piccolo e si ingrandiscono
  const q = 0.3, p = document.createElement('canvas'); p.width = Math.ceil(ct.w * q); p.height = Math.ceil(ct.h * q); const pg = p.getContext('2d'); pg.scale(q, q);
  pg.fillStyle = COLORI.prato; pg.fillRect(0, 0, ct.w, ct.h);
  for (const i of tutte) { const t = tipo(i); if (t === 'prato') continue; const [x, y] = pxCella(m, i); pg.fillStyle = COLORI[t]; pg.beginPath(); pg.arc(x, y, RC * 1.25, 0, 7); pg.fill(); }
  for (const i of tutte) if (m.zona[i] && tipo(i) === 'prato') { const [x, y] = pxCella(m, i); pg.fillStyle = '#c6c483'; pg.beginPath(); pg.arc(x, y, RC * 1.1, 0, 7); pg.fill(); }
  g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, ct.w, ct.h);
  // campi coltivati attorno alle citta'
  for (const i of tutte) if (m.zona[i] && tipo(i) === 'prato' && !m.strada[i] && hash(i, 3) < 0.7) {
    const [x, y] = pxCella(m, i); g.save(); g.translate(x, y); g.rotate((hash(i, 4) - 0.5) * 1.2);
    g.fillStyle = ['#cfc98a', '#b9b56e', '#d3bf7c'][Math.floor(hash(i, 5) * 3)]; g.globalAlpha = 0.55; g.fillRect(-RC * 0.8, -RC * 0.5, RC * 1.6, RC); g.globalAlpha = 0.25; g.strokeStyle = '#6b5f35'; g.lineWidth = 0.6;
    for (let s = -RC * 0.6; s < RC * 0.8; s += 3) { g.beginPath(); g.moveTo(-RC * 0.8, s); g.lineTo(RC * 0.8, s); g.stroke(); } g.restore();
  }
  // grana della carta
  for (let i = 0; i < 9000; i++) { g.fillStyle = hash(i, 9) < 0.5 ? 'rgba(60,45,20,.07)' : 'rgba(255,250,230,.08)'; g.fillRect(hash(i, 7) * ct.w, hash(i, 8) * ct.h, 1.4, 1.4); }
  // la griglia: appena accennata
  g.strokeStyle = 'rgba(45,35,15,.07)'; g.lineWidth = 0.6; g.beginPath(); for (const i of tutte) if (m.passo[i] < Infinity) { const [x, y] = pxCella(m, i); esagonoCarta(g, x, y, RC); } g.stroke();
  // boschi, colli, monti, laghi
  macchie(g, di('bosco'), m, '#7e9455', 1.22, 1.04);
  for (const i of di('colle')) if (hash(i, 11) < 0.32) { const [x, y] = pxCella(m, i), s = 0.8 + hash(i, 12) * 0.5; g.strokeStyle = D.INCH; g.lineWidth = 1.1; g.beginPath(); g.arc(x, y + 4 * s, 6 * s, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); g.strokeStyle = 'rgba(70,50,20,.35)'; g.beginPath(); g.moveTo(x + 2 * s, y - 1 * s); g.lineTo(x + 4.5 * s, y + 2 * s); g.stroke(); }
  macchie(g, di('monte'), m, '#a69a83', 1.28, 1.06);
  const monti = di('monte').filter((i) => hash(i, 13) < 0.5).sort((a, b) => a - b);
  for (const i of monti) { const [x, y] = pxCella(m, i), alto = M.vicini(m, i).every((j) => tipo(j) === 'monte'); picco(g, x + (hash(i, 14) - 0.5) * 5, y, (alto ? 1.15 : 0.85) + hash(i, 15) * 0.3, alto && hash(i, 16) < 0.6); }
  macchie(g, di('lago'), m, COLORI.lago, 1.3, 1.08);
  g.strokeStyle = 'rgba(235,245,245,.45)'; g.lineWidth = 0.9; for (const i of di('lago')) if (hash(i, 17) < 0.12) { const [x, y] = pxCella(m, i); g.beginPath(); g.arc(x, y, 4, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  for (const i of di('bosco').sort((a, b) => a - b)) for (let t = 0; t < 2; t++) if (hash(i, 20 + t) < 0.8) { const [x, y] = pxCella(m, i); albero(g, x + (hash(i, 22 + t) - 0.5) * 12, y + (hash(i, 24 + t) - 0.5) * 9, 0.85 + hash(i, 26 + t) * 0.35); }
  // fiumi, guadi
  for (const f of m.fiumi) { const pt = f.celle.map((i) => pxCella(m, i)); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = D.INCH; g.lineWidth = 6; g.beginPath(); lineaMorbida(g, pt); g.stroke(); g.strokeStyle = '#6d9db3'; g.lineWidth = 3.8; g.beginPath(); lineaMorbida(g, pt); g.stroke(); }
  for (let i = 0; i < m.n; i++) if (m.guado[i] && !m.strada[i]) { const [x, y] = pxCella(m, i); g.fillStyle = '#d9cfb4'; g.strokeStyle = D.INCH; g.lineWidth = 0.8; for (const [dx, dy] of [[-4, -2], [0, 0], [4, 2]]) { g.beginPath(); g.arc(x + dx, y + dy, 1.7, 0, 7); g.fill(); g.stroke(); } }
  // strade e ponti
  for (const s of m.strade) { const pt = s.celle.map((i) => pxCella(m, i)); g.lineCap = 'round'; g.strokeStyle = 'rgba(240,228,190,.7)'; g.lineWidth = 4.4; g.setLineDash([]); g.beginPath(); lineaMorbida(g, pt); g.stroke(); g.strokeStyle = '#5e4527'; g.lineWidth = 2; g.setLineDash([5, 3.5]); g.beginPath(); lineaMorbida(g, pt); g.stroke(); g.setLineDash([]); }
  for (const s of m.strade) s.celle.forEach((i, k) => {
    if (!m.fiume[i] || m.citta.has(i)) return; const [x, y] = pxCella(m, i), [ax, ay] = pxCella(m, s.celle[Math.max(0, k - 1)]), [bx, by] = pxCella(m, s.celle[Math.min(s.celle.length - 1, k + 1)]);
    g.save(); g.translate(x, y); g.rotate(Math.atan2(by - ay, bx - ax)); g.fillStyle = '#c9b48a'; g.strokeStyle = D.INCH; g.lineWidth = 1.2; g.beginPath(); g.rect(-6, -3.2, 12, 6.4); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.lineWidth = 0.6; g.stroke(); g.restore();
  });
  // il bordo della carta
  const v = g.createRadialGradient(ct.w / 2, ct.h / 2, Math.min(ct.w, ct.h) * 0.42, ct.w / 2, ct.h / 2, Math.max(ct.w, ct.h) * 0.72); v.addColorStop(0, 'rgba(60,40,10,0)'); v.addColorStop(1, 'rgba(60,40,10,.35)');
  g.fillStyle = v; g.fillRect(0, 0, ct.w, ct.h); g.strokeStyle = D.INCH; g.lineWidth = 3; g.strokeRect(1.5, 1.5, ct.w - 3, ct.h - 3);
  ct.fondo = c;
}

// ---------------------------------------------------------------- disegno di ogni fotogramma
const alloSchermo = (x, y) => [(x - ct.x) * ct.z + ct.W / 2, (y - ct.y) * ct.z + ct.H / 2];
const allaCarta = (x, y) => [(x - ct.W / 2) / ct.z + ct.x, (y - ct.H / 2) / ct.z + ct.y];
/** Il ritratto (in un medaglione) di chi guida il gruppo: l'eroe per la compagnia, il primo della banda per gli altri. */
function volto(chiave, fai) { if (!ct.volti.has(chiave)) { try { ct.volti.set(chiave, fai()); } catch { ct.volti.set(chiave, null); } } return ct.volti.get(chiave); }
function voltoGruppo(g) { const bd = RG.DATI.bande[g.banda || RG.DATI.mondo.gruppi[g.tipo].banda], id = bd.uomini[0]; return volto('g:' + id, () => { const u = new RG.Uomo(id, 1, [0, 0]); return D.ritratto(u, u, 72); }); }
function medaglione(g, x, y, r, ritratto, anello, spesso = 2.5) {
  g.fillStyle = 'rgba(20,15,5,.35)'; g.beginPath(); g.ellipse(x + 1.5, y + r * 0.9, r * 0.95, r * 0.35, 0, 0, 7); g.fill();
  g.fillStyle = '#2b2a25'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  if (ritratto) { g.save(); g.beginPath(); g.arc(x, y, r - spesso, 0, 7); g.clip(); g.drawImage(ritratto, x - r, y - r, r * 2, r * 2); g.restore(); }
  g.lineWidth = spesso; g.strokeStyle = anello; g.beginPath(); g.arc(x, y, r - spesso / 2, 0, 7); g.stroke();
  g.lineWidth = 1.4; g.strokeStyle = D.INCH; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
}
function carro(g, x, y, s) {
  g.lineWidth = 1.3; g.strokeStyle = D.INCH; g.fillStyle = '#a77d4b'; g.beginPath(); g.rect(x - 8 * s, y - 5 * s, 14 * s, 7 * s); g.fill(); g.stroke();
  g.fillStyle = '#e8dcc0'; g.beginPath(); g.moveTo(x - 7 * s, y - 5 * s); g.quadraticCurveTo(x - 1 * s, y - 13 * s, x + 5 * s, y - 5 * s); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#5a4128'; for (const dx of [-5, 3]) { g.beginPath(); g.arc(x + dx * s, y + 3 * s, 2.6 * s, 0, 7); g.fill(); g.stroke(); }
}
/** Una bandierina col colore della fazione, sull'asta che parte da (x, y). */
function bandierina(g, x, y, s, colore) {
  g.strokeStyle = D.INCH; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 9 * s); g.stroke();
  g.fillStyle = colore; g.beginPath(); g.moveTo(x, y - 9 * s); g.lineTo(x + 8 * s, y - 7.2 * s); g.lineTo(x, y - 5 * s); g.closePath(); g.fill(); g.lineWidth = 1; g.stroke();
}
/** L'accampamento dei briganti: due tende e un fuoco, in un cerchio rosso. */
function campoDisegnato(g, x, y, s) {
  g.fillStyle = '#cdbd8a'; g.beginPath(); g.ellipse(x + 1 * s, y + 4 * s, 16 * s, 10 * s, 0, 0, 7); g.fill(); // la radura
  g.fillStyle = 'rgba(20,15,5,.3)'; g.beginPath(); g.ellipse(x + 2, y + 8 * s, 14 * s, 4 * s, 0, 0, 7); g.fill();
  g.lineJoin = 'round'; g.strokeStyle = D.INCH; g.lineWidth = 1.4;
  for (const [dx, dy, w, h, tela] of [[-10, 4, 11, 11, '#8a6a45'], [1, 6, 12, 12, '#7a2c22']]) {
    g.fillStyle = tela; g.beginPath(); g.moveTo(x + dx * s, y + dy * s); g.lineTo(x + (dx + w / 2) * s, y + (dy - h) * s); g.lineTo(x + (dx + w) * s, y + dy * s); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#2b2a25'; g.beginPath(); g.moveTo(x + (dx + w / 2 - 1.6) * s, y + dy * s); g.lineTo(x + (dx + w / 2) * s, y + (dy - h * 0.45) * s); g.lineTo(x + (dx + w / 2 + 1.6) * s, y + dy * s); g.closePath(); g.fill();
  }
  g.fillStyle = '#5a4128'; g.beginPath(); g.ellipse(x - 1 * s, y + 9 * s, 4.5 * s, 1.8 * s, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#e8902e'; g.beginPath(); g.moveTo(x - 4 * s, y + 8.5 * s); g.quadraticCurveTo(x - 3 * s, y + 2 * s, x - 1 * s, y + 0.5 * s); g.quadraticCurveTo(x + 0.5 * s, y + 4 * s, x + 2 * s, y + 8.5 * s); g.closePath(); g.fill(); g.lineWidth = 1; g.stroke();
  g.fillStyle = '#f6d55c'; g.beginPath(); g.moveTo(x - 2.4 * s, y + 8.3 * s); g.quadraticCurveTo(x - 1.6 * s, y + 4.5 * s, x - 1 * s, y + 3.5 * s); g.quadraticCurveTo(x, y + 6 * s, x + 0.6 * s, y + 8.3 * s); g.closePath(); g.fill();
  g.strokeStyle = '#b8352a'; g.lineWidth = 2.2; g.setLineDash([5, 3]); g.beginPath(); g.ellipse(x + 1 * s, y + 2 * s, 18 * s, 14 * s, 0, 0, 7); g.stroke(); g.setLineDash([]);
}
function cittaDisegnata(g, x, y, s, nome, qui, colore = '') {
  g.fillStyle = 'rgba(20,15,5,.3)'; g.beginPath(); g.ellipse(x + 2, y + 9 * s, 13 * s, 4 * s, 0, 0, 7); g.fill();
  g.lineJoin = 'round'; g.strokeStyle = D.INCH; g.lineWidth = 1.5;
  g.fillStyle = '#ddd1b3'; g.beginPath(); g.ellipse(x, y + 3 * s, 12 * s, 7 * s, 0, 0, 7); g.fill(); g.stroke();
  const case_ = [[-6, 1, 6, 5], [2, 0, 6, 6], [-2, -3, 5, 7]];
  for (const [dx, dy, w, h] of case_) { g.fillStyle = '#efe6cf'; g.beginPath(); g.rect(x + dx * s, y + dy * s, w * s, h * s); g.fill(); g.stroke(); g.fillStyle = '#a5503a'; g.beginPath(); g.moveTo(x + (dx - 1) * s, y + dy * s); g.lineTo(x + (dx + w / 2) * s, y + (dy - 4) * s); g.lineTo(x + (dx + w + 1) * s, y + dy * s); g.closePath(); g.fill(); g.stroke(); }
  g.fillStyle = '#e7dcc1'; g.beginPath(); g.rect(x + 5 * s, y - 9 * s, 4 * s, 11 * s); g.fill(); g.stroke(); g.fillStyle = '#a5503a'; g.beginPath(); g.moveTo(x + 4.4 * s, y - 9 * s); g.lineTo(x + 7 * s, y - 13 * s); g.lineTo(x + 9.6 * s, y - 9 * s); g.closePath(); g.fill(); g.stroke();
  if (colore) bandierina(g, x + 7 * s, y - 13 * s, s * 1.7, colore);
  g.font = `600 ${Math.round(13 + 3 * s)}px Titoli, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(244,236,212,.92)'; g.strokeText(nome, x, y + 11 * s); g.fillStyle = qui ? '#7a1f12' : D.INCH; g.fillText(nome, x, y + 11 * s);
}
/** Oltre la vista della compagnia la mappa resta disegnata, ma velata: un esagono chiaro attorno alla compagnia dice fin dove vede.
 *  Le celle entro la vista formano un esagono con gli spigoli nelle sei direzioni dei vicini; lo si allarga di mezza cella per comprendere quelle del bordo. */
function nebbia(g) {
  const p = ct.pos.get('c'); if (!p) return;
  const r = (C.vista(camp) * M.SQ3 + 1) * RC, spigoli = [0, 1, 2, 3, 4, 5].map((k) => [p.x + r * Math.cos(k * Math.PI / 3), p.y + r * Math.sin(k * Math.PI / 3)]);
  const giro = () => { g.beginPath(); spigoli.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  g.save();
  g.beginPath(); g.rect(-ct.w, -ct.h, ct.w * 3, ct.h * 3); spigoli.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = 'rgba(30, 24, 16, .4)'; g.fill('evenodd');
  // appena fuori dal confine la nebbia sfuma (due passate), poi la linea d'inchiostro del confine
  g.clip('evenodd'); giro(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(30, 24, 16, .1)'; g.lineWidth = RC * 3.2; g.stroke(); g.lineWidth = RC * 1.4; g.stroke(); g.restore();
  g.save(); giro(); g.lineJoin = 'round'; g.setLineDash([RC * 0.9, RC * 0.6]); g.strokeStyle = 'rgba(23, 19, 15, .5)'; g.lineWidth = 1.3; g.stroke(); g.restore();
}
function disegnaCarta() {
  const g = ct.g, m = M.regione(), W = ct.W, H = ct.H;
  g.setTransform(ct.dpr, 0, 0, ct.dpr, 0, 0); g.fillStyle = '#2b2519'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H / 2); g.scale(ct.z, ct.z); g.translate(-ct.x, -ct.y); g.imageSmoothingQuality = 'high';
  g.drawImage(ct.fondo, 0, 0, ct.w, ct.h);
  nebbia(g);
  // dove si arriva in questo turno
  if (ct.raggio && !ct.occupato) { g.fillStyle = 'rgba(255,244,205,.16)'; g.beginPath(); for (const i of ct.raggio.keys()) { const [x, y] = pxCella(m, i); esagonoCarta(g, x, y, RC * 0.98); } g.fill(); }
  // l'anteprima del cammino: un punto per cella, piu' chiari quelli di questo turno, un numero dove finisce ogni turno
  const resto = ct.scelta == null && !ct.occupato ? ct.resto : null;
  if (resto) for (const i of resto.celle) { const [x, y] = pxCella(m, i); g.fillStyle = 'rgba(255,244,207,.7)'; g.strokeStyle = 'rgba(23,19,15,.6)'; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); g.stroke(); }
  if (ct.via && ct.scelta != null) {
    const p = ct.via; p.celle.forEach((i, k) => { const [x, y] = pxCella(m, i), t = p.turni[k]; g.fillStyle = t ? '#d2c49c' : '#fff4cf'; g.strokeStyle = D.INCH; g.lineWidth = 1; g.beginPath(); g.arc(x, y, t ? 2 : 2.6, 0, 7); g.fill(); g.stroke(); });
    p.celle.forEach((i, k) => { if (p.turni[k + 1] === p.turni[k] && k < p.celle.length - 1) return; const [x, y] = pxCella(m, i); g.fillStyle = p.turni[k] ? '#5b4a2c' : '#7a1f12'; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); g.strokeStyle = '#f4ecd4'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#f4ecd4'; g.font = '700 7px Testo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(p.turni[k] + 1), x, y + 0.5); });
    const [x, y] = pxCella(m, ct.scelta); g.strokeStyle = '#7a1f12'; g.lineWidth = 2; g.beginPath(); esagonoCarta(g, x, y, RC); g.stroke();
  }
  g.restore();
  // citta', gruppi, compagnia: sempre della stessa misura sullo schermo, piu' o meno
  const s = Math.max(0.75, Math.min(1.35, ct.z / 1.5));
  const metaK = camp.contratto && camp.contratto.gruppo == null ? C.metaContratto(camp) : null; // la citta' dove porta il contratto: un cerchio d'oro, come la banda
  for (const [id, c] of Object.entries(RG.DATI.mondo.citta)) { const [x, y] = alloSchermo(...pxCella(m, m.dove[id])); if (x > -80 && y > -60 && x < W + 80 && y < H + 60) {
    if (id === C.daPrendere(camp)) { g.strokeStyle = '#b8352a'; g.lineWidth = 2.5; g.setLineDash([5, 4]); g.beginPath(); g.ellipse(x, y + 1 * s, 24 * s, 18 * s, 0, 0, 7); g.stroke(); g.setLineDash([]); } // la citta' da prendere: un cerchio rosso
    if (m.dove[id] === metaK) { g.strokeStyle = '#f4c64a'; g.lineWidth = 2.5; g.setLineDash([5, 4]); g.beginPath(); g.ellipse(x, y + 1 * s, 22 * s, 16 * s, 0, 0, 7); g.stroke(); g.setLineDash([]); }
    cittaDisegnata(g, x, y, s, c.nome, camp.citta === id, RG.DATI.mondo.fazioni?.[C.fazioneDi(id)]?.colore); } }
  const vis = new Set(C.visibili(camp).map((x) => x.id));
  for (const gr of camp.gruppi) {
    const p = ct.pos.get(gr.id); if (!p || (!vis.has(gr.id) && !ct.moti.some((x) => x.k === gr.id))) continue;
    const [x, y] = alloSchermo(p.x, p.y), r = 12 * s, nemico = C.ostile(gr); if (x < -30 || y < -30 || x > W + 30 || y > H + 30) continue;
    if (C.fisso(gr)) { campoDisegnato(g, x, y - 3 * s, s * 1.5); continue; }
    if (gr.contratto) { g.strokeStyle = '#f4c64a'; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.stroke(); g.setLineDash([]); }
    const fz = gr.fazione && RG.DATI.mondo.fazioni[gr.fazione]?.colore; // i soldati: col colore della fazione, e la sua bandierina
    medaglione(g, x, y, r, voltoGruppo(gr), nemico ? '#b8352a' : fz || (gr.tipo === 'mercanti' ? '#d9c38a' : '#8fae6a'), fz ? 3.2 : 2.5);
    if (fz) bandierina(g, x + r * 0.7, y - r * 0.55, s * 1.1, fz);
    if (C.nemicoDi(camp, gr)) { g.strokeStyle = '#b8352a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + 2.5, 0, 7); g.stroke(); } // in guerra, i nemici: un anello rosso in piu'
    if (gr.tipo === 'mercanti') carro(g, x + r * 1.05, y + r * 0.55, 0.6 * s);
  }
  const pc = ct.pos.get('c'); if (pc) {
    const [x, y] = alloSchermo(pc.x, pc.y), r = 15 * s, eroe = C.eroe(camp) || camp.uomini[0];
    if (camp.contratto?.tipo === 'scorta') carro(g, x - r * 1.2, y + r * 0.5, 0.75 * s);
    g.strokeStyle = D.INCH; g.lineWidth = 2; g.beginPath(); g.moveTo(x + r * 0.55, y - r * 0.7); g.lineTo(x + r * 0.55, y - r * 2.1); g.stroke();
    g.fillStyle = '#c8402b'; g.beginPath(); g.moveTo(x + r * 0.55, y - r * 2.1); g.lineTo(x + r * 1.7, y - r * 1.8); g.lineTo(x + r * 0.55, y - r * 1.45); g.closePath(); g.fill(); g.lineWidth = 1.2; g.stroke();
    medaglione(g, x, y, r, eroe ? volto('e:' + eroe.id + eroe.elmo + eroe.corpo, () => ritrattoDi(eroe, 80)) : null, '#e6ae3f', 3);
  }
}
function giroCarta() {
  if (!ct.attiva) { ct.gira = false; return; }
  requestAnimationFrame(giroCarta);
  const ora = performance.now();
  for (const m of [...ct.moti]) {
    const t = Math.min(1, (ora - m.t0) / m.ms), n = m.punti.length - 1, f = t * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, a = m.punti[i], b = m.punti[i + 1] || a;
    ct.pos.set(m.k, { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u });
    if (m.k === 'c' && ct.segui) { const p = ct.pos.get('c'), [sx, sy] = alloSchermo(p.x, p.y); if (sx < ct.W * 0.25 || sx > ct.W * 0.75 || sy < ct.H * 0.25 || sy > ct.H * 0.7) { ct.x += (p.x - ct.x) * 0.06; ct.y += (p.y - ct.y) * 0.06; frenaCarta(); } }
    if (t >= 1) { ct.moti.splice(ct.moti.indexOf(m), 1); m.ok(); }
    ct.sporco = true;
  }
  if (ct.avviso && ora > ct.avviso) { ct.avviso = 0; const a = $('#viaggio .v-avviso'); if (a) a.hidden = true; }
  if (ct.sporco) { ct.sporco = false; disegnaCarta(); }
}
/** Muove i segnalini lungo le celle; si aspetta che arrivino tutti. */
function percorri(lista, ms) {
  const m = M.regione();
  return Promise.all(lista.map(({ k, celle }) => new Promise((ok) => {
    const da = ct.pos.get(k), punti = [[da?.x ?? pxCella(m, celle[0])[0], da?.y ?? pxCella(m, celle[0])[1]], ...celle.map((i) => pxCella(m, i))];
    ct.moti.push({ k, punti, t0: performance.now(), ms: Math.max(120, ms * celle.length), ok });
  })));
}
/** I segnalini al loro posto, senza animazioni: dopo ogni cambio di stato. */
function allinea() {
  const m = M.regione(), [x, y] = pxCella(m, camp.cella); ct.pos.set('c', { x, y });
  for (const k of [...ct.pos.keys()]) if (k !== 'c' && !C.gruppo(camp, k)) ct.pos.delete(k);
  for (const g of camp.gruppi) { const [a, b] = pxCella(m, g.cella); ct.pos.set(g.id, { x: a, y: b }); }
  ct.raggio = camp.citta || camp.incontro ? null : M.raggiungibili(m, camp.cella, camp.pm);
  const dest = camp.bersaglio != null ? C.gruppo(camp, camp.bersaglio)?.cella : camp.via; ct.resto = dest != null ? C.strada(camp, dest) : null; ct.sporco = true;
}

// ---------------------------------------------------------------- vista: misure, spostamenti, ingrandimento
function misuraCarta() {
  ct.W = innerWidth; ct.H = innerHeight; ct.dpr = Math.min(3, devicePixelRatio || 1);
  ct.tela.width = Math.round(ct.W * ct.dpr); ct.tela.height = Math.round(ct.H * ct.dpr); frenaCarta();
}
const zMinCarta = () => Math.max(0.3, Math.min(ct.W / ct.w, ct.H / ct.h) * 0.95), Z_MAX = 4;
function frenaCarta() {
  ct.z = Math.max(zMinCarta(), Math.min(Z_MAX, ct.z));
  const mx = ct.W / 2 / ct.z, my = ct.H / 2 / ct.z, stringi = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
  ct.x = stringi(ct.x, mx - 40, ct.w - mx + 40); ct.y = stringi(ct.y, my - 70, ct.h - my + 90); ct.sporco = true;
}
function zoomCarta(k, sx, sy) { const [x, y] = allaCarta(sx, sy); ct.z = Math.max(zMinCarta(), Math.min(Z_MAX, ct.z * k)); const [x2, y2] = allaCarta(sx, sy); ct.x += x - x2; ct.y += y - y2; frenaCarta(); }
function centraCarta() { const p = ct.pos.get('c'); if (p) { ct.x = p.x; ct.y = p.y + 30 / ct.z; } frenaCarta(); }
function legaTocchi() {
  const t = ct.tela;
  // il telefono non deve prendersi il gesto per scorrere la pagina: anche dove touch-action non basta, le dita restano alla mappa
  for (const k of ['touchstart', 'touchmove']) t.addEventListener(k, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  t.addEventListener('pointerdown', (e) => { try { t.setPointerCapture(e.pointerId); } catch { /* il dito resta nostro lo stesso */ } if (e.isPrimary) ct.dita.clear(); ct.dita.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (ct.dita.size === 1) ct.mosso = false; if (ct.dita.size === 2) { const [a, b] = ct.dita.values(); ct.pizzico = Math.hypot(a.x - b.x, a.y - b.y); ct.mosso = true; } });
  t.addEventListener('pointermove', (e) => {
    const d = ct.dita.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
    if (ct.dita.size === 2) { const [a, b] = ct.dita.values(), l = Math.hypot(a.x - b.x, a.y - b.y); ct.x -= dx / 2 / ct.z; ct.y -= dy / 2 / ct.z; zoomCarta(l / (ct.pizzico || l), (a.x + b.x) / 2, (a.y + b.y) / 2); ct.pizzico = l; return; }
    if (!ct.mosso && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9) return;
    if (!ct.mosso) { ct.mosso = true; ct.x -= (e.clientX - d.x0 - dx) / ct.z; ct.y -= (e.clientY - d.y0 - dy) / ct.z; }
    ct.x -= dx / ct.z; ct.y -= dy / ct.z; frenaCarta();
  });
  const su = (e) => { const d = ct.dita.get(e.pointerId); ct.dita.delete(e.pointerId); if (d && !ct.mosso && !ct.dita.size) toccaCarta(e.clientX, e.clientY); };
  t.addEventListener('pointerup', su); t.addEventListener('pointercancel', (e) => { ct.dita.delete(e.pointerId); ct.mosso = true; });
  t.addEventListener('wheel', (e) => { e.preventDefault(); zoomCarta(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  addEventListener('resize', () => { if (ct.attiva) misuraCarta(); });
}

// ---------------------------------------------------------------- tocchi: anteprima e conferma
/** Cosa c'e' sotto il dito: la compagnia, un gruppo che si vede, o una cella. */
function sotto(sx, sy) {
  const m = M.regione(), s = Math.max(0.75, Math.min(1.35, ct.z / 1.5)), pc = ct.pos.get('c');
  if (pc) { const [x, y] = alloSchermo(pc.x, pc.y); if (Math.hypot(sx - x, sy - y) < 20 * s) return { compagnia: true, cella: camp.cella }; }
  for (const g of C.visibili(camp)) { const p = ct.pos.get(g.id); if (!p) continue; const [x, y] = alloSchermo(p.x, p.y); if (Math.hypot(sx - x, sy - y) < 17 * s) return { cella: g.cella }; }
  const [x, y] = allaCarta(sx, sy), c = M.cellaSotto(m, (x - OX) / RC, (y - OY) / RC); return c == null ? null : { cella: c };
}
function toccaCarta(sx, sy) {
  if (ct.occupato || !camp || camp.citta || camp.incontro || camp.evento || camp.inBattaglia) return;
  const q = sotto(sx, sy); if (!q) return;
  // il secondo tocco conferma anche se cade un poco accanto: col dito le celle sono piccole
  if (ct.scelta != null && ct.via) { const [x, y] = alloSchermo(...pxCella(M.regione(), ct.scelta)); if (q.cella === ct.scelta || (!q.compagnia && Math.hypot(sx - x, sy - y) < 26)) { vai(ct.scelta); return; } }
  if (q.compagnia && !M.regione().citta.has(camp.cella)) { ct.scelta = null; ct.via = null; mostraAnteprima(); avanti(() => bivacco()); return; }
  const p = C.strada(camp, q.cella); ct.scelta = p ? q.cella : null; ct.via = p; mostraAnteprima(q.cella, p); ct.sporco = true;
}
/** Quel che dice l'anteprima: dove, quanti turni, cosa fa il secondo tocco. */
function mostraAnteprima(cella = null, p = null) {
  const n = $('#viaggio .v-anteprima'); if (!n) return; const m = M.regione();
  if (cella == null) { n.hidden = true; return; }
  n.hidden = false;
  if (!p) { n.innerHTML = `<b>${html(M.luogo(m, cella))}</b> · <span class="male">di qui non si passa</span>`; return; }
  const turni = (p.turni.at(-1) ?? 0) + 1, quando = turni === 1 ? 'questo turno' : `${turni} turni`, chi = p.gruppo ? C.nomeGruppo(p.gruppo) : p.entra || p.assedio ? C.citta(p.entra || C.daPrendere(camp)).nome : M.luogo(m, cella);
  n.innerHTML = `<b>${html(chi)}</b> · ${p.celle.length ? quando : 'qui'} · <span>${p.gruppo ? 'tocca ancora per raggiungerli' : p.assedio ? 'tocca ancora per andare sotto le mura' : p.entra ? 'tocca ancora per entrare' : 'tocca ancora per andare'}</span>`;
}
async function vai(cella) {
  const g0 = camp.giorno, r = C.muovi(camp, cella); ct.scelta = null; ct.via = null; mostraAnteprima(); if (!r) return; salvaCamp(); hudCarta();
  await animaCarta(r); accampamento([camp.giorno !== g0 ? `Giorno ${camp.giorno}.` : '', ...r.righe].filter(Boolean).join(' '));
}
async function animaCarta(r) {
  ct.occupato = true; ct.sporco = true; const vis = new Set(C.visibili(camp).map((g) => g.id));
  const loro = r.gruppi.filter((x) => vis.has(x.id)); if (loro.length) await percorri(loro.map((x) => ({ k: x.id, celle: x.celle })), 90);
  if (r.passi.length) { ct.segui = true; await percorri([{ k: 'c', celle: r.passi }], 120); ct.segui = false; }
  ct.occupato = false; allinea();
}
async function passaIlTurno() {
  if (ct.occupato) return; ct.scelta = null; ct.via = null; mostraAnteprima();
  const g0 = camp.giorno, r = C.passaTurno(camp); if (!r) { accampamento(); return; } salvaCamp(); hudCarta();
  await animaCarta(r); accampamento([camp.giorno !== g0 ? `Giorno ${camp.giorno}.` : '', ...r.righe].filter(Boolean).join(' '));
}

// ---------------------------------------------------------------- i pannelli sopra la mappa
function hudCarta() {
  const v = $('#viaggio'), basta = Math.floor(camp.viveri / C.consumo(camp)), k = camp.contratto, fm = C.fama(camp);
  v.querySelector('[data-turno]').textContent = C.senzaPassi(camp) ? 'Fine turno' : 'Passa il turno';
  v.querySelector('.v-chi').innerHTML = `<p class="insegna">${html(camp.nome)}</p><b>Giorno ${camp.giorno} · ${html(C.momento(camp))}</b><span data-spiega="Movimento: quanto puoi ancora andare in questo turno">${segno('azioni', 'Movimento')} ${camp.pm}/${C.movimento(camp)}</span>`;
  v.querySelector('.v-conto').innerHTML = `<span data-spiega="Fiorini in cassa: servono per paghe, reclute e bottega">${segno('fiorini')}${camp.fiorini}</span><span data-spiega="Viveri: la compagnia ne mangia ogni giorno; tra parentesi quanti giorni bastano" class="${basta < 3 ? 'male' : ''}">${segno('viveri')}${camp.viveri} <small>(${basta === 1 ? '1 giorno' : basta + ' giorni'})</small></span><span data-spiega="Fama: più cresce, più duri sono i nemici che incontri">${segno('fama')}${fm.punti}</span>${C.carico(camp) ? `<span data-spiega="Merci sui carri: quante ne porti e quante ce ne stanno">${segno('bagagli', 'Merci sui carri')}${C.carico(camp)}/${C.caricoMax(camp)}</span>` : ''}${k ? `<small class="v-contratto" data-dove>${html(C.testoContratto(k).titolo)} · ${k.scadenza - camp.giorno >= 0 ? `${k.scadenza - camp.giorno === 0 ? 'scade oggi' : `${k.scadenza - camp.giorno === 1 ? '1 giorno' : `${k.scadenza - camp.giorno} giorni`}`}` : 'scaduto'} · <u>dov’è</u></small>` : ''}`;
  // toccando un numero in testa o in fondo, una riga spiega cos'e'
  v.querySelectorAll('[data-spiega]').forEach((x) => { x.onclick = () => avvisa(x.dataset.spiega); });
  // toccando il contratto, la mappa va a mostrare dove porta
  const kd = v.querySelector('[data-dove]'); if (kd) kd.onclick = () => { const c = C.metaContratto(camp); if (c == null) return; const [x, y] = pxCella(M.regione(), c); ct.x = x; ct.y = y; frenaCarta(); };
}
/** Un messaggio sopra la mappa, che sparisce da solo. */
function avvisa(t) { const a = $('#viaggio .v-avviso'); if (!a || !t) return; a.textContent = t; a.hidden = false; ct.avviso = performance.now() + 4500 + t.length * 30; }

/** La mappa: la compagnia fuori dalle mura, i gruppi che si vedono, i tasti per passare il turno e per accamparsi. */
function preparaCarta() {
  if (!ct.tela) {
    ct.tela = $('#carta'); ct.g = ct.tela.getContext('2d'); legaTocchi(); const v = $('#viaggio');
    v.querySelector('[data-turno]').onclick = passaIlTurno; v.querySelector('[data-menu]').onclick = () => avanti(() => compagnia()); v.querySelector('[data-qui]').onclick = () => centraCarta();
    v.querySelector('[data-campo]').onclick = () => { if (ct.occupato) return; ct.scelta = null; ct.via = null; mostraAnteprima(); avanti(() => bivacco()); };
  }
  if (!ct.fondo) fondoCarta();
}
/** Il gesto Indietro sulla mappa: toglie la strada scelta; senza, avvisa che il gesto dopo esce dal gioco. */
function indietroCarta() {
  if (ct.scelta != null) { ct.scelta = null; ct.via = null; mostraAnteprima(); ct.sporco = true; return true; }
  avvisa('Ancora Indietro per uscire dal gioco.'); return false;
}
export function carta(avviso = '') {
  if (!camp) { compagnia(); return; }
  daCapo(indietroCarta); segnaQui(() => carta(), indietroCarta);
  preparaCarta();
  const prima = ct.attiva; ct.attiva = true; ct.tela.hidden = false; $('#viaggio').hidden = false; $('#velo').innerHTML = ''; $('#alto').hidden = $('#basso').hidden = true;
  misuraCarta(); if (!ct.occupato) allinea(); if (!prima) centraCarta();
  hudCarta(); mostraAnteprima(); avvisa(avviso);
  if (!ct.gira) { ct.gira = true; requestAnimationFrame(giroCarta); }
  document.fonts?.load('600 16px Titoli').then(() => { ct.sporco = true; });
}
/** Via dalla mappa (in battaglia, o senza compagnia). */
export function lasciaCarta() { ct.attiva = false; if (ct.tela) ct.tela.hidden = true; const v = $('#viaggio'); if (v) v.hidden = true; }
/** La mappa resta dietro ai fogli della citta' e dell'accampamento: si vede, ma non si tocca. */
export function cartaDietro() { if (!camp) return; preparaCarta(); const prima = ct.attiva; ct.attiva = true; ct.tela.hidden = false; $('#viaggio').hidden = true; misuraCarta(); if (!ct.occupato) allinea(); if (!prima) centraCarta(); if (!ct.gira) { ct.gira = true; requestAnimationFrame(giroCarta); } }
