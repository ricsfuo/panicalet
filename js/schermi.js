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
function capilettera(f) {
  for (const h of f.querySelectorAll('h2')) {
    const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode()) && !n.data.trim());
    const i = n ? n.data.search(/\S/) : -1; if (i < 0 || !/[\p{L}\p{N}]/u.test(n.data[i])) continue;
    const l = n.splitText(i); l.splitText(1); const s = document.createElement('span'); s.className = 'capolettera'; l.replaceWith(s); s.append(l);
  }
}
export const mappe = () => Object.keys(RG.DATI.mappe).filter((k) => k !== 'leggenda');
/** Quanti dei nostri scendono in campo: i posti della mappa piu' piccola. */
export const posti = () => Math.min(...mappe().map((k) => RG.DATI.mappe[k].noi.length));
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
