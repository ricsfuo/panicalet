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
