// Le parti in comune tra le schermate: pagina, fogli, ricordi nel browser, ritratti degli uomini.
import * as RG from './regole.js';
import * as D from './disegno.js';
import * as C from './compagnia.js';
import * as T from './testi.js';
export const $ = (s) => document.querySelector(s);
export const html = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const ico = (n) => `<span class="ico" style="--i:url(${D.icona(n)})"></span>`;
/** I segni al posto delle parole: un'icona per ogni valore di un uomo. Il nome resta per chi legge con la voce e nel suggerimento. */
export const SEGNI = { vita: 'Vita', corpo: 'Corpo', testa: 'Testa', fatica: 'Fatica', azioni: 'Azioni', morale: 'Morale', mischia: 'Mischia', tiro: 'Tiro', difesa: 'Difesa', iniziativa: 'Iniziativa', coraggio: 'Coraggio', danni: 'Danni', giorno: 'Giorno', fiorini: 'Fiorini', viveri: 'Viveri', paga: 'Paga al giorno', fama: 'Fama', bagagli: 'Bagagli' };
export const segno = (k, nome = SEGNI[k]) => `<span class="ico segno s-${k}" role="img" aria-label="${nome}" title="${nome}" style="--i:url(${D.icona(k + '.svg')})"></span>`;
/** Quello che resta nel browser tra una visita e l'altra (le chiavi cominciano per cdv-). */
export const ricordo = { leggi(k, v) { try { return localStorage.getItem('cdv-' + k) ?? v; } catch { return v; } }, scrivi(k, v) { try { localStorage.setItem('cdv-' + k, v); return true; } catch { return false; } }, togli(k) { try { localStorage.removeItem('cdv-' + k); } catch { /* niente */ } } };
/** Un foglio sopra il campo: menu, accampamento, resoconti. Restituisce la sezione, per collegarne i tasti. */
export function foglio(t, stretto = false) {
  const v = $('#velo');
  v.innerHTML = `<section class="foglio riquadro ${stretto ? 'stretto' : ''}">${t}</section>`;
  capilettera(v.firstChild); return v.firstChild;
}
/** Il capolettera: la prima lettera di ogni titolo del foglio in un riquadro miniato. E' un elemento vero, non ::first-letter,
 *  cosi' la riga gli fa posto e il riquadro non copre i testi sopra e sotto. */
export function capilettera(f, quali = 'h2') {
  for (const h of f.querySelectorAll(quali)) { if (h.querySelector('.capolettera')) continue;
    const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode()) && !n.data.trim());
    const i = n ? n.data.search(/\S/) : -1; if (i < 0 || !/[\p{L}\p{N}]/u.test(n.data[i])) continue;
    const l = n.splitText(i); l.splitText(1); const s = document.createElement('span'); s.className = 'capolettera'; l.replaceWith(s); s.append(l);
  }
}
export const primo = (n) => (n.split(' ')[0] === 'Il' ? n : n.split(' ')[0]);
export const ritrattoDi = (sc, lato) => { const u = new RG.Uomo(sc.id, 0, [0, 0], C.perBattaglia(sc)); return D.ritratto(u, u, lato); };

// ---------------------------------------------------------------- dove si torna
// Ogni schermata dice come ridisegnarsi (segnaQui). Chi ne apre un'altra con avanti() la mette in pila, e Indietro ci riporta.
// Le schermate da cui si riparte (la mappa, la citta', la battaglia, i resoconti) svuotano la pila con daCapo().
// Il gesto Indietro del telefono (o Esc) preme il tasto segnato data-indietro: prima quelli sopra (data-indietro="2": lente, anteprime),
// a pari livello l'ultimo. Se non ce n'e', torna indietro nella pila; in fondo decide la schermata (radice):
// vero se il gesto e' servito, falso per lasciar uscire dal gioco al gesto dopo.
const pila = []; let qui = null, radice = () => true;
export function segnaQui(fn, r = null) { qui = fn; radice = r || (() => true); }
export function avanti(fn) { if (qui) pila.push(qui); qui = null; fn(); }
export function indietro(altrimenti) { const f = pila.pop(); if (f) f(); else altrimenti(); }
export function daCapo(r = null) { pila.length = 0; qui = null; radice = r || (() => true); }
export const profondita = () => pila.length;
export function tastoIndietro() {
  const v = [...document.querySelectorAll('[data-indietro]')].filter((x) => x.getClientRects().length && !x.disabled && !x.closest('[hidden]'));
  const t = v.reduce((m, x) => (!m || +(x.dataset.indietro || 1) >= +(m.dataset.indietro || 1) ? x : m), null);
  if (t) { t.click(); return true; }
  if (pila.length) { pila.pop()(); return true; }
  return radice();
}
// una voce in piu' nella cronologia, che il gesto Indietro consuma: si rimette se il gesto e' servito, e al primo tocco dopo
const armaIndietro = () => { if (!history.state?.cdv) history.pushState({ cdv: 1 }, ''); };
addEventListener('pointerdown', armaIndietro, true);
addEventListener('popstate', () => { if (tastoIndietro()) armaIndietro(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !/^(INPUT|TEXTAREA)$/.test(e.target.nodeName)) tastoIndietro(); });

// ---------------------------------------------------------------- tipografia della pagina
// Ogni testo che compare passa dalla tipografia (testi.js): apostrofi curvi, trattini tra i numeri. Anche title e aria-label.
const daSaltare = (n) => /^(SCRIPT|STYLE)$/.test(n.parentNode?.nodeName);
function voltaTesto(n) { if (daSaltare(n)) return; const t = T.tipografia(n.data); if (t !== n.data) n.data = t; }
const ATTR = ['title', 'aria-label'];
function voltaAttr(el) { for (const a of ATTR) { const v = el.getAttribute(a); if (v === null) continue; const t = T.tipografia(v); if (t !== v) el.setAttribute(a, t); } }
const conAttr = (el) => [...(el.matches?.('[title],[aria-label]') ? [el] : []), ...el.querySelectorAll('[title],[aria-label]')];
const testiSotto = (el) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), v = []; for (let n; (n = w.nextNode());) v.push(n); return v; };
new MutationObserver((lista) => {
  for (const m of lista) {
    if (m.type === 'characterData') voltaTesto(m.target);
    else for (const n of m.addedNodes) if (n.nodeType === 3) voltaTesto(n); else if (n.nodeType === 1) { testiSotto(n).forEach(voltaTesto); conAttr(n).forEach(voltaAttr); }
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true });
/** La tipografia anche dei testi che c'erano gia' prima (quelli della pagina di partenza). */
export function tipografiaPagina() { testiSotto(document.body).forEach(voltaTesto); conAttr(document.body).forEach(voltaAttr); }
/** La compagnia in marcia, per il titolo e per la fondazione: cielo della sera, colline a contorno d'inchiostro, una citta' lontana
 *  e gli uomini in fila, l'eroe in mezzo. uomini: gli uomini della compagnia (come in camp.uomini), il primo e' l'eroe. */
export function corteo(uomini, w = 720, h = 220) {
  const k = 2, c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k);
  const INK = '#0f100b', cielo = g.createLinearGradient(0, 0, 0, h); cielo.addColorStop(0, '#2f4656'); cielo.addColorStop(0.55, '#9a7a55'); cielo.addColorStop(1, '#d9a35f');
  g.fillStyle = cielo; g.fillRect(0, 0, w, h); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK;
  g.fillStyle = '#f3d79a'; g.globalAlpha = 0.85; g.beginPath(); g.arc(w * 0.8, h * 0.38, h * 0.09, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  const colle = (y0, amp, onde, fase, colore, spessore) => { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y0 + Math.sin(x / w * Math.PI * onde + fase) * amp + Math.sin(x / w * Math.PI * onde * 2.3 + fase) * amp * 0.35); g.lineTo(w, h); g.closePath(); g.fillStyle = colore; g.fill(); g.lineWidth = spessore; g.stroke(); };
  colle(h * 0.5, h * 0.05, 3, 0.6, '#6b6f58', 2);
  // la citta' sul colle lontano: mura, torri e una cupola
  const cx = w * 0.24, cy = h * 0.47; g.fillStyle = '#4a4c3e'; g.lineWidth = 2;
  for (const [dx, tw, th] of [[-34, 9, 26], [-20, 26, 14], [-2, 8, 34], [8, 22, 16], [30, 9, 24]]) { g.beginPath(); g.rect(cx + dx, cy - th, tw, th + 6); g.fill(); g.stroke(); }
  g.beginPath(); g.arc(cx + 19, cy - 16, 8, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
  colle(h * 0.64, h * 0.04, 2, 2.1, '#58693b', 2.5);
  colle(h * 0.86, h * 0.03, 1.5, 4, '#748746', 3);
  // gli uomini: l'eroe in mezzo, gli altri ai lati, chi sta piu' indietro un po' piu' in alto
  const n = Math.min(uomini.length, 7), ordine = [0]; for (let i = 1; i < n; i++) (i % 2 ? ordine.push(i) : ordine.unshift(i));
  const ph = h * 0.98, pw = (ph * 528) / 544, passo = Math.min(pw * 0.62, (w * 0.86) / Math.max(1, n));
  ordine.map((j, pos) => [j, pos]).sort((a, b) => Math.abs(b[1] - (n - 1) / 2) - Math.abs(a[1] - (n - 1) / 2)).forEach(([j, pos]) => { const sc = uomini[j]; if (!sc) return; const u = new RG.Uomo(sc.id, 0, [0, 0], C.perBattaglia(sc)), p = D.pedina(u, u), lontano = Math.abs(pos - (n - 1) / 2), x = w / 2 + (pos - (n - 1) / 2) * passo, piedi = h * 0.97 - lontano * h * 0.015;
    g.fillStyle = 'rgba(15,16,11,.35)'; g.beginPath(); g.ellipse(x, piedi - 2, pw * 0.2, h * 0.025, 0, 0, Math.PI * 2); g.fill();
    g.drawImage(p, x - pw * 0.485, piedi - ph * 0.83, pw, ph); });
  return c;
}

// ---------------------------------------------------------------- le scene delle testate
// Ogni menu dice dove si e' con una scena dietro la testata: la citta' con le sue mura, il mercato, la bottega del fabbro, la locanda,
// l'accampamento, il carro, il campo di battaglia. Il soggetto sta a destra, perche' a sinistra ci sono i testi. Stesso inchiostro del titolo.
const INK = '#0f100b', CIELI = [['#6f9fc0', '#d8e4d6'], ['#5b86a6', '#ecc98a'], ['#2f4656', '#d9a35f']], scene = new Map();
/** Un numero fisso da un nome: la stessa citta' ha sempre le stesse torri. */
const semeDi = (t) => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 2 ** 32); };
/** La scena come immagine da usare per sfondo (si disegna una volta sola per ogni combinazione).
 *  tipo: citta, mercato, fabbro, lavoro, locanda, campo, carro, bottino, vittoria, sconfitta, strada. o: { nome, colore, ora (0-2) }. */
export function scena(tipo, o = {}) {
  const key = JSON.stringify([tipo, o]); if (scene.has(key)) return scene.get(key);
  const W = 720, H = 160, k = 1.5, c = document.createElement('canvas'); c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k);
  const ora = o.ora ?? 1, caso = semeDi(o.nome || tipo), buio = tipo === 'sconfitta';
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK;
  const forma = (fai, colore, l = 2.2) => { g.beginPath(); fai(); g.fillStyle = colore; g.fill(); g.lineWidth = l; g.stroke(); };
  const rett = (x, y, w, h, colore, l) => forma(() => g.rect(x, y, w, h), colore, l);
  // il cielo, il sole (o la luna la sera) e i colli
  const cl = buio ? ['#3b3f45', '#8a6a52'] : CIELI[ora] || CIELI[1], cg = g.createLinearGradient(0, 0, 0, H); cg.addColorStop(0, cl[0]); cg.addColorStop(1, cl[1]); g.fillStyle = cg; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.85; g.fillStyle = ora === 2 ? '#f3d79a' : '#fbf0c8'; g.beginPath(); g.arc(W * (0.42 + ora * 0.08), H * (0.22 + ora * 0.08), 13, 0, 7); g.fill(); g.globalAlpha = 1;
  const colle = (y0, amp, onde, fase, colore) => forma(() => { g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, y0 + Math.sin((x / W) * Math.PI * onde + fase) * amp); g.lineTo(W, H); g.closePath(); }, colore, 2);
  colle(H * 0.62, 6, 3, caso() * 6, buio ? '#4e5148' : '#6b6f58');
  colle(H * 0.8, 5, 2, caso() * 6, buio ? '#4a5536' : '#5f7440');
  const tetto = (x, y, w, h, colore = '#9a4a32') => forma(() => { g.moveTo(x - 4, y); g.lineTo(x + w / 2, y - h); g.lineTo(x + w + 4, y); g.closePath(); }, colore);
  const merli = (x, y, w, colore) => { const n = Math.max(2, Math.round(w / 9)), m = w / (n * 2 - 1); for (let i = 0; i < n; i++) rett(x + i * 2 * m, y - 6, m, 6, colore, 1.6); };
  const bandiera = (x, y, colore, alta = 26, s = 1) => { g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - alta); g.stroke(); const t = y - alta; forma(() => { g.moveTo(x, t); g.quadraticCurveTo(x + 12 * s, t + 2 * s, x + 22 * s, t + 4 * s); g.lineTo(x + 18 * s, t + 9 * s); g.lineTo(x + 22 * s, t + 14 * s); g.quadraticCurveTo(x + 10 * s, t + 12 * s, x, t + 13 * s); g.closePath(); }, colore, 1.8); };
  const porta = (x, y, w, h, colore = '#2a2016') => forma(() => { g.moveTo(x, y); g.lineTo(x, y - h + w / 2); g.arc(x + w / 2, y - h + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y); g.closePath(); }, colore, 1.8);
  const pietra = '#b9a888', pietra2 = '#a8946f', legno = '#7a5434', terra = H * 0.86;
  if (tipo === 'citta') { // le mura con la porta, torri di altezza diversa, una cupola o un campanile, la bandiera della parte
    const x0 = W * 0.46, x1 = W * 0.98, base = H * 0.9, mur = base - 34, cap = !!o.capitale;
    for (let i = 0, n = cap ? 6 : 4; i < n; i++) { const tw = 18 + caso() * 10, x = x0 + 10 + (i + 0.5) * ((x1 - x0 - 20) / n) - tw / 2, th = 46 + caso() * (cap ? 56 : 36);
      rett(x, base - th, tw, th, i % 2 ? pietra : pietra2); merli(x - 2, base - th, tw + 4, i % 2 ? pietra : pietra2); rett(x + tw / 2 - 2, base - th + 12, 4, 8, '#2a2016', 1.2); }
    if (caso() < 0.5) { const x = x0 + (x1 - x0) * 0.55; rett(x - 26, mur - 26, 52, 26, pietra); forma(() => g.arc(x, mur - 26, 24, Math.PI, 0), '#8f9a96'); bandiera(x, mur - 50, o.colore || '#8e2a1e', 16); }
    else { const x = x0 + (x1 - x0) * 0.55; rett(x - 11, mur - 60, 22, 60, pietra2); tetto(x - 11, mur - 60, 22, 20); bandiera(x, mur - 80, o.colore || '#8e2a1e', 18); }
    rett(x0, mur, x1 - x0, base - mur, pietra); merli(x0, mur, x1 - x0, pietra); porta(x0 + (x1 - x0) * 0.3, base, 22, 28);
    bandiera(x0 + 14, mur - 6, o.colore || '#8e2a1e');
  } else if (tipo === 'mercato') { // tre banchi con le tende a strisce, merce, ceste e una botte
    const tende = [['#b8402c', '#efe0b8'], ['#3f6a9c', '#efe0b8'], ['#5f7440', '#e8c46a']], merce = ['#c9442c', '#e0a838', '#7a9a3a', '#7a4a8a', '#c98a3a'];
    for (let i = 0; i < 3; i++) { const x = W * 0.46 + i * 128, w = 112, y = terra - 44;
      g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + 4, terra); g.lineTo(x + 4, y - 24); g.moveTo(x + w - 4, terra); g.lineTo(x + w - 4, y - 24); g.stroke();
      rett(x, y, w, 20, legno); rett(x + 6, y + 20, w - 12, terra - y - 20, '#5e4028');
      for (let j = 0; j < 7; j++) { g.fillStyle = merce[(i * 3 + j) % merce.length]; g.beginPath(); g.arc(x + 12 + j * 15, y - 5, 6, 0, 7); g.fill(); g.lineWidth = 1.4; g.stroke(); }
      for (let j = 0; j < 6; j++) forma(() => { const sx = x - 8 + j * ((w + 16) / 6), sw = (w + 16) / 6; g.moveTo(sx, y - 40); g.lineTo(sx + sw, y - 40); g.lineTo(sx + sw, y - 24); g.quadraticCurveTo(sx + sw / 2, y - 16, sx, y - 24); g.closePath(); }, tende[i][j % 2], 1.8); }
    forma(() => g.ellipse(W * 0.43, terra - 14, 13, 17, 0, 0, 7), legno); g.lineWidth = 1.6; g.beginPath(); g.moveTo(W * 0.43 - 13, terra - 20); g.lineTo(W * 0.43 + 13, terra - 20); g.moveTo(W * 0.43 - 13, terra - 8); g.lineTo(W * 0.43 + 13, terra - 8); g.stroke();
  } else if (tipo === 'fabbro') { // la bottega di pietra col fuoco acceso, il camino che fuma, l'incudine davanti e le scintille
    const x = W * 0.56, y = terra - 70; rett(x + 146, y - 44, 22, 34, pietra); rett(x, y, 200, 70, pietra2); tetto(x, y, 200, 28, '#7a3a28');
    g.fillStyle = 'rgba(210,210,210,.6)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x + 158 + i * 9, y - 52 - i * 12, 6 + i * 3, 0, 7); g.fill(); }
    const fuoco = g.createRadialGradient(x + 70, terra - 26, 4, x + 70, terra - 26, 46); fuoco.addColorStop(0, '#ffe08a'); fuoco.addColorStop(0.5, '#f08a2a'); fuoco.addColorStop(1, '#5a1e10');
    porta(x + 40, terra, 60, 54, fuoco); porta(x + 130, terra, 36, 46);
    forma(() => { const ax = W * 0.44, ay = terra - 26; g.moveTo(ax - 30, ay); g.lineTo(ax + 34, ay); g.quadraticCurveTo(ax + 30, ay + 8, ax + 14, ay + 9); g.lineTo(ax + 10, ay + 22); g.lineTo(ax + 18, terra); g.lineTo(ax - 18, terra); g.lineTo(ax - 10, ay + 22); g.lineTo(ax - 14, ay + 9); g.quadraticCurveTo(ax - 26, ay + 8, ax - 30, ay); g.closePath(); }, '#4a4f55');
    g.fillStyle = '#ffd36a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(W * 0.44 + (caso() - 0.5) * 60, terra - 36 - caso() * 34, 1.8, 0, 7); g.fill(); }
  } else if (tipo === 'lavoro') { // il palazzo del comune: loggia ad archi, finestre, la torre con la campana e la bandiera
    const x = W * 0.52, y = terra - 70; rett(x, y, 230, 70, pietra); merli(x, y, 230, pietra);
    for (let i = 0; i < 5; i++) porta(x + 12 + i * 44, terra, 30, 34, '#3a2c1e');
    for (let i = 0; i < 5; i++) porta(x + 18 + i * 44, y + 28, 16, 18, '#2a2016');
    rett(x + 186, y - 44, 34, 44, pietra2); merli(x + 184, y - 44, 38, pietra2); porta(x + 194, y - 18, 18, 20, '#2a2016');
    forma(() => g.arc(x + 203, y - 8, 6, 0, Math.PI), '#d9a441', 1.4); bandiera(x + 203, y - 50, o.colore || '#8e2a1e', 26);
  } else if (tipo === 'locanda') { // la locanda: muri a graticcio, l'insegna col boccale, la porta e la finestra accese, una panca e una botte
    const x = W * 0.54, y = terra - 84; rett(x, y, 190, 84, '#d8c49a'); tetto(x, y, 190, 40, '#8a3e2a');
    g.lineWidth = 3; g.strokeStyle = '#4a3020'; g.beginPath(); g.moveTo(x, y + 30); g.lineTo(x + 190, y + 30); for (const dx of [40, 95, 150]) { g.moveTo(x + dx, y); g.lineTo(x + dx, y + 84); } g.moveTo(x, y); g.lineTo(x + 40, y + 30); g.moveTo(x + 190, y); g.lineTo(x + 150, y + 30); g.stroke(); g.strokeStyle = INK; rett(x, y, 190, 84, 'rgba(0,0,0,0)');
    const luce = g.createLinearGradient(0, terra - 50, 0, terra); luce.addColorStop(0, '#ffd27a'); luce.addColorStop(1, '#c0702a');
    porta(x + 56, terra, 30, 46, luce); rett(x + 110, y + 42, 26, 20, luce, 1.8);
    g.lineWidth = 2.2; g.beginPath(); g.moveTo(x - 4, y + 10); g.lineTo(x - 40, y + 10); g.moveTo(x - 30, y + 10); g.lineTo(x - 30, y + 16); g.stroke(); rett(x - 44, y + 16, 28, 26, '#6a4a2a', 1.8);
    forma(() => { g.rect(x - 36, y + 22, 12, 15); }, '#e0b04a', 1.4); g.lineWidth = 1.6; g.beginPath(); g.arc(x - 22, y + 29, 4, -1.4, 1.4); g.stroke();
    forma(() => g.ellipse(W * 0.47, terra - 14, 12, 16, 0, 0, 7), legno); rett(x + 140, terra - 14, 44, 6, legno, 1.6);
  } else if (tipo === 'campo' || tipo === 'carro') { // l'accampamento: tende a strisce e il fuoco col fumo; per il carro, il carro coi bauli davanti
    const tenda = (x, w, h, a, b) => { forma(() => { g.moveTo(x, terra); g.lineTo(x + w / 2, terra - h); g.lineTo(x + w, terra); g.closePath(); }, a); g.save(); g.beginPath(); g.moveTo(x, terra); g.lineTo(x + w / 2, terra - h); g.lineTo(x + w, terra); g.closePath(); g.clip(); g.fillStyle = b; for (let i = 0; i < 6; i++) if (i % 2) g.fillRect(x + (i * w) / 6, terra - h, w / 6, h); g.restore(); forma(() => { g.moveTo(x + w / 2, terra - h); g.lineTo(x + w / 2 - 10, terra); g.lineTo(x + w / 2 + 10, terra); g.closePath(); }, '#2a2016', 1.6); g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, terra); g.lineTo(x + w / 2, terra - h); g.lineTo(x + w, terra); g.stroke(); };
    tenda(W * 0.76, 120, 74, '#efe0b8', '#b8402c'); tenda(W * 0.6, 100, 60, '#efe0b8', '#3f6a9c');
    if (tipo === 'carro') { const x = W * 0.43, y = terra - 46; rett(x, y, 120, 26, legno); rett(x + 10, y - 22, 34, 22, '#8a5a30'); rett(x + 50, y - 18, 30, 18, '#6a4a2a'); forma(() => g.ellipse(x + 98, y - 10, 16, 12, 0, 0, 7), '#c9b48a');
      for (const wx of [x + 22, x + 98]) { forma(() => g.arc(wx, terra - 14, 14, 0, 7), '#5e4028'); g.lineWidth = 1.6; g.beginPath(); for (let a = 0; a < 6; a++) { g.moveTo(wx, terra - 14); g.lineTo(wx + Math.cos(a) * 14, terra - 14 + Math.sin(a) * 14); } g.stroke(); } }
    else { const fx = W * 0.5; g.fillStyle = 'rgba(210,210,210,.5)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(fx + i * 6, terra - 34 - i * 16, 6 + i * 3, 0, 7); g.fill(); }
      forma(() => { g.moveTo(fx - 16, terra - 4); g.quadraticCurveTo(fx - 12, terra - 30, fx, terra - 40); g.quadraticCurveTo(fx + 12, terra - 30, fx + 16, terra - 4); g.closePath(); }, '#f08a2a', 1.8); forma(() => { g.moveTo(fx - 7, terra - 5); g.quadraticCurveTo(fx, terra - 26, fx + 7, terra - 5); g.closePath(); }, '#ffe08a', 1.2);
      rett(fx - 22, terra - 6, 44, 6, legno, 1.6); bandiera(W * 0.7, terra - 60, o.colore || '#b8402c', 34); }
  } else if (tipo === 'bottino') { // il forziere aperto, le monete che luccicano, armi ammucchiate
    const x = W * 0.6, y = terra - 44; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 70, terra - 4); g.lineTo(x - 10, terra - 60); g.moveTo(x - 80, terra - 50); g.lineTo(x - 30, terra - 2); g.stroke(); rett(x - 78, terra - 58, 4, 14, '#d9a441', 1.4);
    const oro = g.createRadialGradient(x + 50, y, 2, x + 50, y, 60); oro.addColorStop(0, 'rgba(255,230,140,.9)'); oro.addColorStop(1, 'rgba(255,230,140,0)'); g.fillStyle = oro; g.fillRect(x - 20, y - 60, 140, 80);
    forma(() => { g.moveTo(x, y); g.lineTo(x + 6, y - 40); g.lineTo(x + 94, y - 40); g.lineTo(x + 100, y); g.closePath(); }, '#7a4a28'); rett(x, y, 100, 44, '#8a5a30'); rett(x + 44, y + 8, 12, 14, '#d9a441', 1.6);
    g.fillStyle = '#e8b840'; for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(x + 10 + caso() * 80, y - 2 - caso() * 8, 6, 3, 0, 0, 7); g.fill(); g.lineWidth = 1; g.stroke(); }
    for (let i = 0; i < 5; i++) { g.fillStyle = '#e8b840'; g.beginPath(); g.ellipse(x + 112 + i * 9, terra - 3, 6, 3, 0, 0, 7); g.fill(); g.lineWidth = 1; g.stroke(); }
  } else if (tipo === 'vittoria' || tipo === 'sconfitta') { // il campo dopo la battaglia: lance piantate, scudi a terra e lo stendardo, dritto o caduto
    g.lineWidth = 2.4; for (let i = 0; i < 6; i++) { const x = W * 0.48 + i * 52 + caso() * 20, a = (caso() - 0.5) * 0.5; g.beginPath(); g.moveTo(x, terra); g.lineTo(x + Math.sin(a) * 60, terra - Math.cos(a) * 60); g.stroke(); }
    for (let i = 0; i < 3; i++) forma(() => g.ellipse(W * 0.52 + i * 90, terra - 4, 16, 7, 0, 0, 7), ['#8e2a1e', '#3f6a9c', '#c9b48a'][i], 1.8);
    if (tipo === 'vittoria') bandiera(W * 0.8, terra, o.colore || '#b8402c', 104, 2);
    else { g.lineWidth = 2.6; g.beginPath(); g.moveTo(W * 0.72, terra); g.lineTo(W * 0.9, terra - 22); g.stroke(); forma(() => { g.moveTo(W * 0.9, terra - 22); g.lineTo(W * 0.96, terra - 8); g.lineTo(W * 0.92, terra - 2); g.lineTo(W * 0.86, terra - 12); g.closePath(); }, o.colore || '#b8402c', 1.8);
      g.fillStyle = 'rgba(40,40,40,.45)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(W * 0.6 + i * 7, H * 0.5 - i * 12, 7 + i * 3, 0, 7); g.fill(); } }
  } else { // la strada: un sentiero che sale tra i colli, alberi, un cippo
    forma(() => { g.moveTo(W * 0.5, H); g.quadraticCurveTo(W * 0.62, H * 0.82, W * 0.74, H * 0.68); g.lineTo(W * 0.78, H * 0.68); g.quadraticCurveTo(W * 0.7, H * 0.84, W * 0.66, H); g.closePath(); }, '#c9b07a', 1.8);
    for (const [x, y, s] of [[0.86, 0.82, 1], [0.94, 0.86, 1.2], [0.58, 0.74, 0.8], [0.52, 0.8, 0.9]]) { rett(W * x - 3 * s, H * y - 10 * s, 6 * s, 22 * s, legno, 1.6); forma(() => g.arc(W * x, H * y - 22 * s, 16 * s, 0, 7), '#4f6a34', 2); }
    rett(W * 0.7, terra - 14, 10, 18, pietra, 1.6);
  }
  const url = c.toDataURL('image/webp', 0.82); scene.set(key, url); return url;
}
/** Mette la scena dietro la testata del foglio (o dietro il primo titolo, che diventa una testata). */
export function intesta(f, tipo, o = {}) {
  let t = f.querySelector('.testata');
  if (!t) { const h = f.querySelector('h2'); if (!h) return; const p = h.nextElementSibling; t = document.createElement('div'); t.className = 'testata'; const d = document.createElement('div'); h.before(t); t.append(d); d.append(h); if (p?.matches('p.spento')) d.append(p); }
  t.classList.add('con-scena'); t.style.setProperty('--scena', `url(${scena(tipo, o)})`);
}
