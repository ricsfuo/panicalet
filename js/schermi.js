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
  return v.firstChild;
}
export const mappe = () => Object.keys(RG.DATI.mappe).filter((k) => k !== 'leggenda');
/** Quanti dei nostri scendono in campo: i posti della mappa piu' piccola. */
export const posti = () => Math.min(...mappe().map((k) => RG.DATI.mappe[k].noi.length));
export const primo = (n) => (n.split(' ')[0] === 'Il' ? n : n.split(' ')[0]);
export const ritrattoDi = (sc, lato) => { const u = new RG.Uomo(sc.id, 0, [0, 0], C.perBattaglia(sc)); return D.ritratto(u, u, lato); };

// ---------------------------------------------------------------- lingua della pagina
// Le schermate scrivono nell'italiano di oggi; con l'italiano antico ogni testo che compare si traduce (testi.js).
// In tutte e due le lingue ogni testo passa dalla tipografia (apostrofi curvi, trattini tra i numeri).
// Di ogni testo cambiato si tiene l'originale, per tornare indietro senza rifare le schermate.
const tenuti = new WeakMap();
const daSaltare = (n) => /^(SCRIPT|STYLE)$/.test(n.parentNode?.nodeName);
function voltaTesto(n) {
  if (daSaltare(n)) return; const r = tenuti.get(n); if (r && n.data === r.tradotto) return;
  const o = n.data, t = T.tipografia(T.traduci(o)); tenuti.set(n, { originale: o, tradotto: t }); if (t !== o) n.data = t;
}
// anche i nomi che non si vedono (suggerimenti e voce): title e aria-label
const ATTR = ['title', 'aria-label'], tenutiAttr = new WeakMap();
function voltaAttr(el) {
  const r = tenutiAttr.get(el) || {};
  for (const a of ATTR) { const v = el.getAttribute(a); if (v === null || v === r[a]?.tradotto) continue; const t = T.tipografia(T.traduci(v)); r[a] = { originale: v, tradotto: t }; if (t !== v) el.setAttribute(a, t); }
  tenutiAttr.set(el, r);
}
const conAttr = (el) => [...(el.matches?.('[title],[aria-label]') ? [el] : []), ...el.querySelectorAll('[title],[aria-label]')];
const testiSotto = (el) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), v = []; for (let n; (n = w.nextNode());) v.push(n); return v; };
new MutationObserver((lista) => {
  for (const m of lista) {
    if (m.type === 'characterData') voltaTesto(m.target);
    else for (const n of m.addedNodes) if (n.nodeType === 3) voltaTesto(n); else if (n.nodeType === 1) { testiSotto(n).forEach(voltaTesto); conAttr(n).forEach(voltaAttr); }
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true });
/** Le lingue che si possono scegliere. */
export const LINGUE = { oggi: 'Italiano', antico: 'Italiano antico' };
/** La lingua scelta, ricordata nel browser. */
export const linguaScelta = () => (ricordo.leggi('lingua', 'oggi') === 'antico' ? 'antico' : 'oggi');
/** Passa a una lingua: rimette gli originali di tutto quello che c'e' sullo schermo e li ripassa nella lingua nuova. */
export function cambiaLingua(l) {
  ricordo.scrivi('lingua', l); T.lingua(l === 'antico' ? RG.DATI.antico : null);
  for (const n of testiSotto(document.body)) { const r = tenuti.get(n); if (r && n.data === r.tradotto) n.data = r.originale; tenuti.delete(n); voltaTesto(n); }
  for (const el of conAttr(document.body)) { const r = tenutiAttr.get(el) || {}; for (const a of ATTR) if (r[a] && el.getAttribute(a) === r[a].tradotto) el.setAttribute(a, r[a].originale); tenutiAttr.delete(el); voltaAttr(el); }
}
