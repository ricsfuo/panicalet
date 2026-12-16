// La partita sullo schermo: tocchi, animazioni e pannelli. Le regole stanno in regole.js.
import * as RG from './regole.js';
import * as D from './disegno.js';
import * as C from './compagnia.js';
const { K, uguali, IA, Battaglia } = RG;
const $ = (s) => document.querySelector(s), html = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ico = (n) => `<span class="ico" style="--i:url(${D.icona(n)})"></span>`;
const ricordo = { leggi(k, v) { try { return localStorage.getItem('cdv-' + k) ?? v; } catch { return v; } }, scrivi(k, v) { try { localStorage.setItem('cdv-' + k, v); return true; } catch { return false; } }, togli(k) { try { localStorage.removeItem('cdv-' + k); } catch { /* niente */ } } };
/** La compagnia salvata (null se non ce n'e') e se la battaglia in corso e' sua. */
let camp = null, campagna = false;
const salvaCamp = () => ricordo.scrivi('compagnia', C.salva(camp));

const campo = $('#campo'), g = campo.getContext('2d');
let b = null, suolo = null, vista = new Map(), cam = { x: 0, y: 0, z: 1 }, W = 0, H = 0, dpr = 1, sporco = true;
let occupato = true, scelta = '', ante = null, guardato = null, passi = new Map(), partita = 0, inMenu = false;
let mappa = ricordo.leggi('mappa', 'guado'), difficolta = ricordo.leggi('difficolta', 'normale'), veloce = ricordo.leggi('veloce', '0') === '1';
let solo = ricordo.leggi('comando', 'tutti') === 'eroe', eroe = ricordo.leggi('eroe', 'lapo');
/** Vero se l'uomo lo muovi tu; falso se ci pensa il computer. */
const mio = (u) => !!u && !u.squadra && !u.inFuga && (!solo || u.id === eroe);
const eEroe = (u) => solo && !u.squadra && u.id === eroe;
const scritte = [], moti = new Set();

// ---------------------------------------------------------------- tempo e animazioni
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const durata = (ms) => ms * (veloce ? 0.5 : 1) * (calmo.matches ? 0.5 : 1);
function anima(ms, fn) { return new Promise((ok) => { const m = { t0: performance.now(), ms: Math.max(1, durata(ms)), fn, ok }; moti.add(m); sporco = true; }); }
const pausa = (ms) => new Promise((ok) => setTimeout(ok, durata(ms)));
const liscia = (t) => t * t * (3 - 2 * t);
function giro(ora) {
  requestAnimationFrame(giro); // per prima cosa: un errore non deve fermare il gioco
  for (const m of [...moti]) { const t = Math.min(1, (ora - m.t0) / m.ms); m.fn(Math.max(0, t)); if (t >= 1) { moti.delete(m); m.ok(); } sporco = true; }
  for (let i = scritte.length - 1; i >= 0; i--) { if (ora - scritte[i].t0 > scritte[i].ms) scritte.splice(i, 1); sporco = true; }
  if (sporco) { sporco = false; if (b) disegna(ora); }
}
function scrivi(u, testo, colore, grande = false) {
  const v = vista.get(u), n = scritte.filter((s) => s.u === u && performance.now() - s.t0 < 500).length;
  scritte.push({ u, testo, colore, grande, x: v.x, y: v.y - 62 - n * 15, t0: performance.now(), ms: durata(1250) }); sporco = true;
}

// ---------------------------------------------------------------- inquadratura
const alSchermo = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2];
const alMondo = (x, y) => [(x - W / 2) / cam.z + cam.x, (y - H / 2) / cam.z + cam.y];
const zMin = () => Math.max(0.62, Math.min(W / 960, H / 430)), zMax = 2.6;
/** Spazio libero fra i pannelli. */
function libero() {
  const a = $('#alto').getBoundingClientRect(), p = $('#basso').getBoundingClientRect();
  return { x0: 40, x1: W - 40, y0: a.bottom + 34, y1: ($('#basso').hidden ? H : p.top) - 12 };
}
function frena() {
  cam.z = Math.max(zMin(), Math.min(zMax, cam.z)); const [x0, y0, x1, y1] = suolo.limiti, mx = W / 2 / cam.z, my = H / 2 / cam.z, basso = (H - libero().y1) / cam.z;
  const stringi = (v, a, z) => (a > z ? (a + z) / 2 : Math.max(a, Math.min(z, v)));
  cam.x = stringi(cam.x, x0 + mx - 50, x1 - mx + 50); cam.y = stringi(cam.y, y0 + my - 50 / cam.z, y1 - my + basso); sporco = true;
}
function misura() {
  W = innerWidth; H = innerHeight; dpr = Math.min(3, devicePixelRatio || 1); campo.width = Math.round(W * dpr); campo.height = Math.round(H * dpr);
  if (suolo) frena(); sporco = true; posaNota();
}
async function inquadra(u, centra = false) {
  const v = vista.get(u), l = libero(), [sx, sy] = alSchermo(v.x, v.y - 25); let dx = 0, dy = 0;
  if (centra) { dx = sx - (l.x0 + l.x1) / 2; dy = sy - (l.y0 + l.y1) / 2; }
  else { const mx = Math.min(70, (l.x1 - l.x0) / 4), my = Math.min(38, (l.y1 - l.y0) / 4); dx = sx < l.x0 + mx ? sx - l.x0 - mx : sx > l.x1 - mx ? sx - l.x1 + mx : 0; dy = sy < l.y0 + my ? sy - l.y0 - my : sy > l.y1 - my ? sy - l.y1 + my : 0; }
  if (Math.abs(dx) + Math.abs(dy) < 2) return;
  const x = cam.x, y = cam.y; await anima(260, (t) => { cam.x = x + (dx / cam.z) * liscia(t); cam.y = y + (dy / cam.z) * liscia(t); frena(); posaNota(); });
}

// ---------------------------------------------------------------- disegno
function tinta(c, riempi, bordo, w = 1.6, k = 0.88) { const [x, y] = D.centro(c, b.cas(c).alt); D.esagono(g, x, y, k); if (riempi) { g.fillStyle = riempi; g.fill(); } if (bordo) { g.strokeStyle = bordo; g.lineWidth = w; g.stroke(); } }
function disegna(ora) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#222a20'; g.fillRect(0, 0, W, H); g.translate(W / 2, H / 2); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y); g.imageSmoothingQuality = 'high'; g.lineJoin = 'round';
  g.drawImage(suolo.tela, suolo.x, suolo.y, suolo.w, suolo.h);
  const u = b.attivo;
  if (mio(u) && !occupato) {
    for (const q of passi.values()) if (q.da) tinta(q.c, 'rgba(143,196,221,.19)', 'rgba(185,226,242,.62)', 1.2);
    if (scelta) for (const n of b.vivi(1)) if (b.aPortata(u, scelta, n) && !u.impedimento(scelta)) tinta(n.cella, 'rgba(210,74,42,.34)', '#ff9a6a', 2.2, 0.9);
    tinta(u.cella, 'rgba(244,198,74,.16)', '#f4c64a', 2, 0.9);
    if (ante?.passi) {
      for (const c of ante.passi) tinta(c, 'rgba(244,198,74,.26)', null, 0, 0.8);
      g.strokeStyle = '#f4c64a'; g.lineWidth = 3; g.setLineDash([2, 7]); g.lineCap = 'round'; g.beginPath(); g.moveTo(...D.centro(u.cella, b.cas(u.cella).alt)); for (const c of ante.passi) g.lineTo(...D.centro(c, b.cas(c).alt)); g.stroke(); g.setLineDash([]);
      tinta(ante.passi.at(-1), null, '#f4c64a', 2.4, 0.9);
    }
    if (ante?.b) for (const x of ante.tutti || [ante.b]) tinta(x.cella, 'rgba(210,74,42,.5)', '#ffd0a8', 2.8, 0.92);
  }
  const occ = new Set(b.uomini.filter((x) => x.inCampo).map((x) => K(x.cella))), lista = suolo.cose.map((o) => ({ y: o.y, f: () => D.disegnaCosa(g, o, occ.has(K(o.cella)) ? 0.42 : 1) }));
  for (const [x, v] of vista) if (v.alfa > 0) lista.push({ y: v.y + 5, f: () => D.disegnaUomo(g, x, v, x === u, eEroe(x)) });
  lista.sort((p, q) => p.y - q.y).forEach((o) => o.f());
  if (guardato && vista.get(guardato)?.alfa > 0 && guardato !== u) tinta(guardato.cella, null, '#ece7da', 1.8, 0.94);
  for (const p of dardi) { g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.strokeStyle = D.INCH; g.lineWidth = 4; g.beginPath(); g.moveTo(-11, 0); g.lineTo(8, 0); g.stroke(); g.strokeStyle = '#c5cfd0'; g.lineWidth = 1.8; g.stroke(); g.restore(); }
  g.textAlign = 'center';
  for (const s of scritte) { const t = (ora - s.t0) / s.ms; if (t < 0) continue; g.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1; g.font = `600 ${s.grande ? 23 : 16}px Titoli, Georgia, serif`; g.lineWidth = 4; g.strokeStyle = D.INCH; const y = s.y - 20 * liscia(Math.min(1, t * 1.5)); g.strokeText(s.testo, s.x, y); g.fillStyle = s.colore; g.fillText(s.testo, s.x, y); g.globalAlpha = 1; }
}
const dardi = new Set();

// ---------------------------------------------------------------- racconto degli eventi
async function racconta() {
  const questa = partita;
  for (const e of b.prendi()) {
    if (questa !== partita) return; while (inMenu) await new Promise((ok) => setTimeout(ok, 120));
    const v = e.u && vista.get(e.u), w = e.b && vista.get(e.b);
    switch (e.t) {
      case 'round': titolo(); break;
      case 'turno': guardato = null; titolo(); pannelli(); await inquadra(e.u); if (!mio(e.u)) await pausa(180); break;
      case 'muovi': { const [x, y] = D.centro(e.a, b.cas(e.a).alt), x0 = v.x, y0 = v.y; if (!mio(e.u)) await inquadra(e.u); await anima(190, (t) => { v.x = x0 + (x - x0) * t; v.y = y0 + (y - y0) * t; v.dy = -7 * Math.sin(Math.PI * t); }); v.dy = 0; break; }
      case 'colpo': await colpo(e, v, w); break;
      case 'scudo': await affondo(v, w); w.scudo = Math.max(0, w.scudo - e.danno); scrivi(e.b, e.rotto ? 'Scudo rotto!' : `Scudo −${e.danno}`, '#e6ae3f', e.rotto); await scossa(w, 0.5); break;
      case 'stato': if (e.da) await affondo(vista.get(e.da), v); scrivi(e.u, e.testo, '#ece7da'); await pausa(e.testo === 'Attende' ? 220 : 420); break;
      case 'spinta': { await affondo(v, w); const [x, y] = D.centro(e.a, b.cas(e.a).alt), x0 = w.x, y0 = w.y; scrivi(e.b, 'Spinto via', '#ece7da'); await anima(230, (t) => { w.x = x0 + (x - x0) * liscia(t); w.y = y0 + (y - y0) * liscia(t); }); break; }
      case 'morale': v.morale = e.livello; scrivi(e.u, RG.DATI.morale.livelli[e.livello].nome + (e.livello ? '' : '!'), D.COL_MORALE[e.livello], !e.livello); if (!e.livello) vibra(40); await pausa(e.livello ? 170 : 520); if ((guardato || b.attivo) === e.u) schedaAggiorna(); break;
      case 'esce': { await inquadra(e.u); scrivi(e.u, 'Lascia il campo', '#ece7da'); const c = suolo.limiti, dx = v.x < (c[0] + c[2]) / 2 ? -1 : 1, x0 = v.x; await anima(620, (t) => { v.x = x0 + dx * 70 * t; v.dy = -6 * Math.abs(Math.sin(t * 12)); v.alfa = Math.max(0, 1 - t * t); }); v.alfa = 0; titolo(); cadutoEroe(e.u); break; }
      case 'pozione': v.vita += e.vita; scrivi(e.u, e.vita ? `${e.nome}: +${e.vita} vita` : e.fatica ? `${e.nome}: −${e.fatica} fatica` : e.nome, '#9fd06a'); await pausa(480); if ((guardato || b.attivo) === e.u) schedaAggiorna(); break;
      case 'caduta': v.vita -= e.vita; scrivi(e.u, `Cade −${e.vita}`, '#ff7a5c', true); await scossa(v, 1); break;
      case 'morte': { vibra(70); const m = e.u.squadra ? -1 : 1; await anima(520, (t) => { v.rot = -m * 1.2 * liscia(t); v.alfa = Math.max(0, 0.99 - Math.max(0, t - 0.35) / 0.65); }); v.alfa = 0; titolo(); cadutoEroe(e.u); break; }
      case 'fine': await pausa(700); if (questa === partita) fine(e.vincitore); break;
    }
    sporco = true;
  }
  for (const [u, v] of vista) if (u.vivo) Object.assign(v, { vita: u.vita, corpo: u.corpo, testa: u.testa, scudo: u.scudo, morale: u.morale });
}
async function affondo(v, w) { const dx = w.x - v.x, dy = w.y - v.y, l = Math.hypot(dx, dy) || 1; await anima(150, (t) => { const k = t < 0.45 ? -0.3 * Math.sin((t / 0.45) * Math.PI) : Math.sin(((t - 0.45) / 0.55) * (Math.PI / 2)); v.dx = (dx / l) * 15 * k; v.dy = (dy / l) * 15 * k; }); anima(170, (t) => { v.dx = (dx / l) * 15 * (1 - t); v.dy = (dy / l) * 15 * (1 - t); }); }
async function scossa(v, k) { await anima(230, (t) => { v.dx = Math.sin(t * 26) * 5 * k * (1 - t); v.lampo = (1 - t) * 1.1 * k; }); v.dx = 0; v.lampo = 0; }
const vibra = (ms) => { try { navigator.vibrate?.(ms); } catch { /* non tutti i telefoni */ } };
async function colpo(e, v, w) {
  if (e.gratis) { scrivi(e.u, 'Colpo libero!', '#e6ae3f'); await pausa(260); }
  if (RG.DATI.abilita[e.id].tipo === 'tiro') { const a = { x: v.x, y: v.y - 22 }, z = { x: w.x + (e.preso ? 0 : 16), y: w.y - (e.preso ? 30 : 56) }, p = { ...a, a: Math.atan2(z.y - a.y, z.x - a.x) }; dardi.add(p); await anima(90 + Math.hypot(z.x - a.x, z.y - a.y) * 0.7, (t) => { p.x = a.x + (z.x - a.x) * t; p.y = a.y + (z.y - a.y) * t; }); dardi.delete(p); } else await affondo(v, w);
  if (!e.preso) { scrivi(e.b, 'Mancato', '#b3bab6'); await anima(200, (t) => { w.dx = Math.sign(w.x - v.x || 1) * 7 * Math.sin(Math.PI * t); }); w.dx = 0; await pausa(140); return; }
  if (e.testa) w.testa -= e.armatura; else w.corpo -= e.armatura; w.vita -= e.vita; vibra(e.vita > 15 ? 35 : 15);
  if (e.armatura) scrivi(e.b, `−${e.armatura}`, '#c5cfd0'); if (e.vita) scrivi(e.b, `${e.testa ? 'Testa ' : ''}−${e.vita}`, '#ff7a5c', true); if (e.rotta) scrivi(e.b, e.testa ? 'Elmo rotto!' : 'Armatura rotta!', '#e6ae3f');
  schedaAggiorna(); await scossa(w, Math.min(1.2, 0.5 + e.vita / 30)); await pausa(200);
}

// ---------------------------------------------------------------- giro dei turni
async function dopo() {
  const questa = partita; occupato = true; ante = null; nota(); azioni(); await racconta(); if (questa !== partita) return; b.avanzaSeMorto(); await racconta();
  while (questa === partita && b.vincitore < 0 && !mio(b.attivo)) { if (!IA.agisci(b) && b.attivo.inCampo) b.fineTurno(); b.avanzaSeMorto(); await racconta(); }
  if (questa !== partita || b.vincitore >= 0) return;
  occupato = false; const u = b.attivo; if (!u.abilita().includes(scelta) || !RG.DATI.abilita[scelta].portata) scelta = u.abilita().find((x) => RG.DATI.abilita[x].portata && x !== 'spinta') || '';
  passi = b.raggiungibili(u); pannelli(); sporco = true;
}
function esegui(f) { if (occupato || b.vincitore >= 0) return; if (f()) dopo(); }
const finisci = () => esegui(() => { b.fineTurno(); return true; });

// ---------------------------------------------------------------- tocchi sul campo
function cosaTocca(x, y) {
  let m = null; for (const [u, v] of vista) if (u.inCampo && Math.abs(x - v.x) < 14 && y > v.y - (u.squadra ? 60 : 28) && y < v.y + 8 && (!m || v.y > vista.get(m).y)) m = u;
  let c = null, d = 1.05; for (const [k, q] of b.caselle) { const p = RG.C(k), [cx, cy] = D.centro(p, q.alt), e = ((x - cx) / 36) ** 2 + ((y - cy) / 23) ** 2; if (e < d) { d = e; c = p; } }
  const qui = c && b.chi(c); return { u: qui || m, c, dietro: !qui && !!m };
}
function tocco(sx, sy) {
  if (!b || b.vincitore >= 0) return; const u = b.attivo, t = cosaTocca(...alMondo(sx, sy)), c = t.c; let n = t.u;
  if (occupato) { guardato = n && n !== guardato ? n : null; pannelli(); return; }
  // la casella libera dietro un nemico che non si puo' colpire conta come casella
  if (t.dietro && n.squadra && passi.get(K(c))?.da && !(scelta && (b.aPortata(u, scelta, n) || b.avvicina(u, scelta, n)))) n = null;
  if (n && n.squadra) { bersaglio(u, n); return; }
  if (n) { togli(); guardato = n === u || n === guardato ? null : n; pannelli(); return; }
  const q = c && passi.get(K(c));
  if (!q || !q.da) { togli(); guardato = null; if (c && b.cas(c).tipo !== 'masso') { nota(`<div>${c && b.raggiungibili(u, true).has(K(c)) ? 'Troppo lontano per questo turno' : 'Non ci si arriva'}</div>`, c); setTimeout(() => { if (!ante) nota(); }, 1300); } pannelli(); return; }
  if (ante?.tipo === 'muovi' && uguali(ante.c, c)) { const p = ante.passi; esegui(() => b.muovi(u, p)); return; }
  const p = b.percorso(passi, c), r = b.colpiSubiti(u, p); ante = { tipo: 'muovi', c, passi: p, pa: q.pa }; guardato = null;
  nota(`<div><span>${{ erba: 'Prato', fango: 'Fango', bosco: 'Bosco' }[b.cas(c).tipo]}${b.cas(c).alt ? ', in alto' : ''}</span><strong>${q.pa}<small> PA</small></strong></div>Fatica +${q.fatica}${r ? `<p class="male">Rischi ${r === 1 ? 'un colpo libero' : r + ' colpi liberi'}</p>` : ''}<p class="poi">Tocca ancora per muovere</p>`, c); pannelli();
}
function bersaglio(u, n) {
  guardato = n; const a = RG.DATI.abilita[scelta], diretto = scelta && b.aPortata(u, scelta, n), no = scelta ? u.impedimento(scelta) : 'Scegli prima un’azione';
  if (ante?.b === n) { const p = ante; if (p.tipo === 'colpo') { esegui(() => b.usa(u, scelta, n)); return; } avvicinati(u, n, p); return; }
  if (diretto && !no) { ante = { tipo: 'colpo', b: n, pa: a.pa, tutti: a.tipo === 'arco' ? b.bersagliArco(u, n) : null }; nota(testoColpo(u, n, u.cella) + '<p class="poi">Tocca ancora per colpire</p>', n.cella, true); }
  else {
    const m = scelta && b.avvicina(u, scelta, n);
    if (m) { const r = b.colpiSubiti(u, m.passi); ante = { tipo: 'avvicina', b: n, passi: m.passi, pa: m.pa + a.pa }; nota(testoColpo(u, n, m.c) + (r ? `<p class="male">Rischi ${r === 1 ? 'un colpo libero' : r + ' colpi liberi'}</p>` : '') + `<p class="poi">Tocca ancora: ${m.passi.length === 1 ? 'un passo' : m.passi.length + ' passi'} e colpisci</p>`, n.cella, true); }
    else { togli(); const d = RG.distanza(u.cella, n.cella), vicino = scelta && a.portata && d < a.portata[0]; nota(`<div>${html(n.nome)}</div>${html(diretto && no ? no : a?.tipo === 'spezza' && n.scudo <= 0 ? 'Non ha uno scudo' : vicino ? 'Troppo vicino per tirare' : 'Non puoi colpirlo in questo turno')}`, n.cella, true); }
  }
  pannelli(); sporco = true;
}
async function avvicinati(u, n, p) {
  if (occupato) return; const questa = partita, id = scelta, fin = p.passi.at(-1); if (!b.muovi(u, p.passi)) return; occupato = true; ante = null; nota(); azioni(); await racconta(); if (questa !== partita) return;
  occupato = false; if (u.inCampo && uguali(u.cella, fin) && n.inCampo && b.vincitore < 0) b.usa(u, id, n); dopo();
}
function testoColpo(u, n, da) {
  const a = RG.DATI.abilita[scelta], { p, motivi } = b.probabilita(u, scelta, n, da), [x, y] = b.danno(u, scelta);
  return `<div><span>${html(n.nome)}</span><strong>${p}%</strong></div>${a.tipo === 'spinta' ? 'Lo spinge via di una casella' : a.tipo === 'spezza' ? `Scudo: ${n.scudo} di ${n.scudoMax}` : `Danni ${x}-${y}`}${motivi.length ? `<br>${motivi.map(html).join(', ')}` : ''}`;
}
function togli() { ante = null; nota(); sporco = true; }

const dita = new Map(); let mosso = false, pizzico = 0;
campo.addEventListener('pointerdown', (e) => { campo.setPointerCapture(e.pointerId); dita.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (dita.size === 1) mosso = false; if (dita.size === 2) { const [p, q] = dita.values(); pizzico = Math.hypot(p.x - q.x, p.y - q.y); mosso = true; } });
campo.addEventListener('pointermove', (e) => {
  const d = dita.get(e.pointerId); if (!d || !suolo) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
  if (dita.size === 2) { const [p, q] = dita.values(), l = Math.hypot(p.x - q.x, p.y - q.y); cam.x -= dx / 2 / cam.z; cam.y -= dy / 2 / cam.z; zoom(l / (pizzico || l), (p.x + q.x) / 2, (p.y + q.y) / 2); pizzico = l; return; }
  if (!mosso && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9) return; if (!mosso) { mosso = true; cam.x -= (e.clientX - d.x0 - dx) / cam.z; cam.y -= (e.clientY - d.y0 - dy) / cam.z; }
  cam.x -= dx / cam.z; cam.y -= dy / cam.z; frena(); posaNota();
});
const lascia = (e) => { const d = dita.get(e.pointerId); dita.delete(e.pointerId); if (d && !mosso && e.type === 'pointerup') tocco(e.clientX, e.clientY); };
campo.addEventListener('pointerup', lascia); campo.addEventListener('pointercancel', lascia);
campo.addEventListener('wheel', (e) => { e.preventDefault(); if (suolo) zoom(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY); }, { passive: false });
function zoom(k, x, y) { const [mx, my] = alMondo(x, y); cam.z = Math.max(zMin(), Math.min(zMax, cam.z * k)); const [nx, ny] = alMondo(x, y); cam.x += mx - nx; cam.y += my - ny; frena(); posaNota(); }
addEventListener('keydown', (e) => {
  if ($('#velo').childElementCount || !b) return; const n = +e.key;
  if (n >= 1 && n <= 9) $('#azioni').querySelectorAll('[data-a]')[n - 1]?.click(); else if (e.key === ' ') { e.preventDefault(); finisci(); } else if (e.key.toLowerCase() === 'a') esegui(() => b.attendi()); else if (e.key === 'Escape') { togli(); guardato = null; pannelli(); }
});

// ---------------------------------------------------------------- pannelli
let notaDove = null;
function nota(t = '', c = null, testa = false) { const n = $('#nota'); n.hidden = !t; if (!t) { notaDove = null; return; } n.innerHTML = t; notaDove = c instanceof Element ? c : { c, testa }; posaNota(); }
function posaNota() {
  const n = $('#nota'); if (n.hidden || !notaDove) return; const r = n.getBoundingClientRect(); let x, y;
  if (notaDove instanceof Element) { const t = notaDove.getBoundingClientRect(); x = t.left + t.width / 2 - r.width / 2; y = t.top - r.height - 8; }
  else { const [mx, my] = D.centro(notaDove.c, b.cas(notaDove.c).alt), [sx, sy] = alSchermo(mx, my), su = (notaDove.testa ? 70 : 26) * cam.z, l = libero(); x = sx - r.width / 2; y = sy - su - r.height; if (y < l.y0 - 30) { y = Math.max(l.y0 - 30, sy - su / 2 - r.height / 2); x = sx + 34 * cam.z; if (x + r.width > W - 8) x = sx - 34 * cam.z - r.width; } }
  n.style.transform = `translate(${Math.round(Math.max(8, Math.min(W - r.width - 8, x)))}px, ${Math.round(Math.max(8, Math.min(H - r.height - 8, y)))}px)`;
}
function titolo() {
  const u = b.attivo; $('#titolo h1').textContent = b.nome; $('#titolo p').textContent = `Round ${b.round}, tocca a ${u.nome.split(' ')[0] === 'Il' ? u.nome : u.nome.split(' ')[0]}`;
  const o = $('#ordine'); o.replaceChildren(...b.ordine.filter((x) => x.inCampo).map((x, i) => { const t = document.createElement('button'); t.className = (x.squadra ? 'loro' : '') + (i ? '' : ' ora') + (eEroe(x) ? ' eroe' : ''); t.setAttribute('aria-label', x.nome); t.append(D.ritratto(x, vista.get(x), i ? 96 : 120)); t.onclick = () => { guardato = x; pannelli(); inquadra(x); }; return t; }));
}
const barra = (n, v, m, c) => `<div class="riga"><span>${n}</span><i style="--v:${(100 * Math.max(0, v)) / Math.max(1, m)}%;--c:${c}"></i><b>${Math.max(0, v)}/${m}</b></div>`;
function schedaAggiorna() {
  const u = guardato || b.attivo, v = vista.get(u), s = $('#scheda'); s.className = 'riquadro'; const pa = u === b.attivo ? u.pa : 0, uso = u === b.attivo && ante ? ante.pa || 0 : 0;
  s.innerHTML = `<div class="foto ${u.squadra ? 'loro' : ''}"></div><div class="dati"><h2>${html(u.nome)}<small style="color:${D.COL_MORALE[v.morale]}">${RG.DATI.morale.livelli[v.morale].nome}</small></h2>${barra('Vita', v.vita, u.vitaMax, 'var(--rosso)')}${barra('Corpo', v.corpo, u.corpoMax, 'var(--acciaio)')}${barra('Testa', v.testa, u.testaMax, 'var(--acciaio)')}${barra('Fatica', u.fatica, u.faticaMax, 'var(--azzurro)')}${u === b.attivo ? `<div class="riga"><span>Azioni</span><div class="punti" aria-label="${pa} punti azione">${Array.from({ length: RG.PA_MAX }, (_, i) => `<em class="${i < pa - uso ? 'si' : i < pa ? 'uso' : ''}"></em>`).join('')}</div></div>` : `<div class="riga" style="grid-template-columns:1fr"><span>${html(u.arma.nome)}. ${u.daTiro ? `Tiro ${u.tiroOra}` : `Mischia ${u.mischiaOra}`}, difesa ${u.difesaTotale}, coraggio ${Math.round(u.coraggio * u.effetto)}</span></div>`}</div>`;
  s.firstChild.append(D.ritratto(u, v, 200));
}
function azioni() {
  const z = $('#azioni'), u = b.attivo, libero_ = !occupato; if (!mio(u)) { z.replaceChildren(); return; }
  z.replaceChildren(...u.abilita().map((id) => {
    const a = id === 'bevi' ? { ...RG.DATI.abilita[id], nome: RG.DATI.pozioni[u.pozione].breve, descr: `${RG.DATI.pozioni[u.pozione].descr} ${RG.DATI.abilita[id].descr}` } : RG.DATI.abilita[id], t = document.createElement('button'), no = u.impedimento(id); t.dataset.a = id; t.disabled = !libero_; t.className = (id === scelta || ante?.id === id ? 'scelta ' : '') + (no ? 'no' : ''); t.innerHTML = `${ico(a.icona)}<span>${html(a.nome)}</span><small>${a.pa}</small>`;
    t.onclick = () => {
      if (occupato) return; guardato = null;
      if (!a.portata && ante?.id === id && !no) { esegui(() => b.usa(u, id)); return; }
      ante = null; if (a.portata) scelta = id; else if (!no) ante = { id, pa: a.pa }; azioni(); schedaAggiorna(); sporco = true;
      const q = [...z.querySelectorAll('[data-a]')].find((x) => x.dataset.a === id); nota(`<div><span>${html(a.nome)}</span><strong>${a.pa}<small> PA</small></strong></div>${html(a.descr)} Fatica +${a.fatica}.${no ? `<p class="male">${html(no)}</p>` : `<p class="poi">${a.portata ? 'Scegli un nemico' : 'Tocca ancora per usare'}</p>`}`, q);
    }; return t;
  }), Object.assign(document.createElement('button'), { innerHTML: ico('attendi') + '<span>Attendi</span>', disabled: !libero_ || !b.puoAttendere(), onclick: () => esegui(() => b.attendi()) }), Object.assign(document.createElement('button'), { className: 'oro', innerHTML: 'Fine<br>turno', disabled: !libero_, onclick: finisci }));
}
function pannelli() { $('#basso').hidden = false; schedaAggiorna(); azioni(); sporco = true; }

// ---------------------------------------------------------------- fogli: inizio, menu, regole, fine
function foglio(t, stretto = false) { const v = $('#velo'); v.innerHTML = `<section class="foglio riquadro ${stretto ? 'stretto' : ''}">${t}</section>`; return v.firstChild; }
function chiudi() { $('#velo').replaceChildren(); inMenu = false; }
const mappe = () => Object.keys(RG.DATI.mappe).filter((k) => k !== 'leggenda');
const schede = (ora) => `<div class="schede" role="tablist">${[['comp', 'Compagnia'], ['campo', 'Battaglia'], ['imp', 'Impostazioni']].map(([k, n]) => `<button role="tab" data-t="${k}" aria-selected="${k === ora}">${n}</button>`).join('')}</div>`;
const legaSchede = (f) => { f.querySelector('[data-t=comp]').onclick = () => compagnia(); f.querySelector('[data-t=campo]').onclick = inizio; f.querySelector('[data-t=imp]').onclick = () => impostazioni(); };
const battagliaVeloce = () => { campagna = false; nuova(); };
function inizio() {
  ricordo.scrivi('scheda', 'campo');
  const f = foglio(`<div class="testata"><h2>Compagnia di ventura</h2>${schede('campo')}</div><div class="scelte mappe">${mappe().map((k) => `<button data-m="${k}"><canvas></canvas><span>${html(RG.DATI.mappe[k].nome)}</span></button>`).join('')}</div><div class="scelte">${Object.entries(RG.DATI.difficolta).map(([k, d]) => `<button data-d="${k}">${html(d.nome)}</button>`).join('')}</div><div class="scelte" style="grid-template-columns:2fr 1fr"><button class="oro grande" data-via>Alle armi</button><button data-regole>Come si gioca</button></div>`);
  const segna = () => { f.querySelectorAll('[data-m]').forEach((x) => { x.className = x.dataset.m === mappa ? 'scelta' : ''; x.setAttribute('aria-pressed', x.dataset.m === mappa); }); f.querySelectorAll('[data-d]').forEach((x) => { x.className = x.dataset.d === difficolta ? 'scelta' : ''; x.setAttribute('aria-pressed', x.dataset.d === difficolta); }); };
  f.querySelectorAll('[data-m]').forEach((x) => { D.miniatura(new Battaglia(x.dataset.m, 1), x.firstChild); x.onclick = () => { mappa = x.dataset.m; ricordo.scrivi('mappa', mappa); segna(); }; });
  f.querySelectorAll('[data-d]').forEach((x) => { x.onclick = () => { difficolta = x.dataset.d; ricordo.scrivi('difficolta', difficolta); segna(); }; });
  legaSchede(f); f.querySelector('[data-via]').onclick = battagliaVeloce; f.querySelector('[data-regole]').onclick = () => regole(inizio); segna();
}
/** Chi comanda e quanto corrono le animazioni. Con "poi" si apre dalla pausa, senza si apre dall'inizio. */
function impostazioni(poi) {
  const ids = RG.DATI.mappe[mappa].noi.map((x) => x[0]); if (!ids.includes(eroe)) eroe = ids[0];
  const f = foglio(`${poi ? '<h2>Impostazioni</h2>' : `<div class="testata"><h2>Compagnia di ventura</h2>${schede('imp')}</div>`}
    <h3>Chi comandi</h3><div class="scelte due"><button data-c="tutti">Tutta la compagnia</button><button data-c="eroe">Solo il mio eroe</button></div>
    <div data-eroi><h3>Il tuo eroe</h3><p class="spento" data-detto></p><div class="scelte eroi">${ids.map((id) => `<button data-e="${id}"><i></i><span>${html(RG.DATI.unita[id].nome.split(' ')[0])}</span><small>${html(RG.DATI.armi[RG.DATI.unita[id].arma].nome.split(' ')[0])}</small></button>`).join('')}</div></div>
    <div class="coda"><h3>Animazioni</h3><div class="scelte due"><button data-v="0">Normali</button><button data-v="1">Veloci</button></div>
    <button class="oro grande" data-ok>${poi ? 'Fatto' : 'Alle armi'}</button></div>`);
  const segna = () => {
    const s = (q, si) => f.querySelectorAll(q).forEach((x) => { x.className = si(x) ? 'scelta' : ''; x.setAttribute('aria-pressed', si(x)); });
    s('[data-c]', (x) => (x.dataset.c === 'eroe') === solo); s('[data-e]', (x) => x.dataset.e === eroe); s('[data-v]', (x) => (x.dataset.v === '1') === veloce);
    f.querySelector('[data-eroi]').hidden = !solo; const d = RG.DATI.unita[eroe]; f.querySelector('[data-detto]').textContent = `Muovi ${d.nome}. Gli altri quattro li guida il computer.`;
    if (fisso) { f.querySelector('.eroi').hidden = true; f.querySelector('[data-detto]').textContent = `Muovi ${C.eroe(camp)?.nome || 'l’eroe'}, l’eroe della compagnia. Gli altri li guida il computer.`; }
  };
  const fisso = poi && campagna && camp; // in battaglia con la compagnia l'eroe e' quello scelto alla fondazione
  f.querySelectorAll('[data-e]').forEach((x) => { const u = new RG.Uomo(x.dataset.e, 0, [0, 0]); x.firstChild.append(D.ritratto(u, u, 120)); x.onclick = () => { eroe = x.dataset.e; ricordo.scrivi('eroe', eroe); segna(); }; });
  f.querySelectorAll('[data-c]').forEach((x) => { x.onclick = () => { solo = x.dataset.c === 'eroe'; ricordo.scrivi('comando', x.dataset.c); segna(); }; });
  f.querySelectorAll('[data-v]').forEach((x) => { x.onclick = () => { veloce = x.dataset.v === '1'; ricordo.scrivi('veloce', x.dataset.v); segna(); }; });
  if (!poi) legaSchede(f); f.querySelector('[data-ok]').onclick = poi || battagliaVeloce; segna();
}
/** Chiude la pausa e, se nel frattempo e' cambiato chi comanda, rimette in moto il turno. */
function riprendi() { chiudi(); titolo(); pannelli(); if (!occupato && b.vincitore < 0 && !mio(b.attivo)) dopo(); }
/** L'eroe e' fuori gioco ma la battaglia continua: si guarda o si prende il comando degli altri. */
function cadutoEroe(u) {
  if (!eEroe(u) || b.vincitore >= 0 || !b.vivi(0).length) return; inMenu = true;
  const n = u.nome.split(' ')[0], f = foglio(`<h2>${html(n)} ${u.vivo ? 'è scappato' : 'è caduto'}</h2><p>La compagnia combatte ancora, con ${b.vivi(0).length === 1 ? 'un uomo' : b.vivi(0).length + ' uomini'}.</p><button class="oro grande" data-p>Prendi il comando</button><button data-g>Guarda come va a finire</button>`, true);
  f.querySelector('[data-p]').onclick = () => { solo = false; chiudi(); }; f.querySelector('[data-g]').onclick = chiudi;
}
function regole(poi) {
  foglio(`<h2>Come si gioca</h2><ul><li><b>Un tocco mostra, il secondo conferma.</b> Vale per muoversi, colpire e usare le azioni senza bersaglio.</li><li>Ogni uomo ha <b>9 punti azione</b> per turno. Prato 2, fango e bosco 3, salire costa 1 in più.</li><li>Ogni gesto affatica e se ne recupera solo una parte. Chi è stanco agisce dopo.</li><li><b>Chi lascia il fianco di un nemico rischia un colpo libero.</b> Se va a segno, il movimento si ferma.</li><li>L’armatura assorbe i colpi finché regge. La mazza la sfonda, la scure spacca gli scudi.</li><li><b>Il morale conta.</b> Ferite gravi e compagni morti lo abbassano, i nemici uccisi lo alzano. Chi lo perde del tutto scappa: il capo può fermarlo con Incita.</li><li>Dall’alto si colpisce meglio. Più compagni attorno a un nemico, più è facile prenderlo.</li><li>Trascina per spostare la vista, due dita per ingrandire. Da PC: rotella, tasti 1-9, A per attendere, spazio per finire il turno.</li></ul><button class="oro grande" data-ok>Ho capito</button>`).querySelector('[data-ok]').onclick = poi;
}
function menu() {
  if (!b || b.vincitore >= 0) return; inMenu = true; const f = foglio(`<h2>Pausa</h2><button class="oro grande" data-ok>Torna in battaglia</button><button data-i>Impostazioni</button><button data-s hidden>Schermo intero</button><button data-r>Come si gioca</button><button data-n>${campagna ? 'Ritirati dal campo' : 'Abbandona e ricomincia'}</button>`, true); const s = f.querySelector('[data-s]');
  f.querySelector('[data-i]').onclick = () => impostazioni(menu);
  if (document.fullscreenEnabled) { s.hidden = false; s.onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } } catch { /* il browser puo' rifiutare */ } riprendi(); }; }
  f.querySelector('[data-ok]').onclick = riprendi; f.querySelector('[data-r]').onclick = () => regole(menu); f.querySelector('[data-n]').onclick = () => { partita++; inMenu = false; $('#alto').hidden = $('#basso').hidden = true; nota(); if (campagna) ritirata(); else inizio(); };
}
/** Con la compagnia non si ricomincia: chi e' ancora in campo scappa e la battaglia e' persa. */
function ritirata() { for (const u of b.vivi(0)) u.fuori = true; b.vincitore = 1; const r = C.dopoBattaglia(camp, b); salvaCamp(); resoconto(r); }
function fine(v) {
  if (campagna) { const r = C.dopoBattaglia(camp, b); salvaCamp(); resoconto(r); return; }
  const f = foglio(`<h2>${v ? 'La compagnia è caduta' : 'Vittoria'}</h2><p>${v ? 'Il Corvo si tiene la strada e i vostri stivali.' : b.uomini.filter((u) => !u.squadra && u.inCampo).length === 5 ? 'Tutti in piedi. Una giornata da raccontare.' : `Il campo è vostro, dopo ${b.round} round.`}</p><div class="bollettino">${b.uomini.filter((u) => !u.squadra).map((u) => `<div><span>${html(u.nome)}</span><b style="color:${!u.vivo ? '#ff9c7c' : u.fuori ? 'var(--oro)' : 'var(--testo)'}">${u.fuori ? 'Scappato' : u.vivo ? (u.vita === u.vitaMax ? 'Illeso' : `Ferito, ${u.vita}/${u.vitaMax}`) : 'Caduto'}</b></div>`).join('')}</div><div class="scelte"><button class="oro" data-r>Rivincita</button><button data-c>Cambia campo</button></div>`, true);
  f.querySelector('[data-r]').onclick = battagliaVeloce; f.querySelector('[data-c]').onclick = inizio;
}
/** Con campagna vera, la battaglia preparata nella compagnia (camp.inBattaglia); se no quella scelta nella scheda Battaglia. */
async function nuova() {
  partita++; solo = ricordo.leggi('comando', solo ? 'eroe' : 'tutti') === 'eroe'; const questa = partita; chiudi(); moti.clear(); dardi.clear(); scritte.length = 0; togli(); guardato = null; scelta = ''; occupato = true; passi = new Map();
  if (campagna) { const p = camp.inBattaglia; eroe = camp.eroe; b = new Battaglia(p.mappa, p.seme, camp.difficolta, C.schieramento(camp, p.mappa), C.nemici(camp)); } else { eroe = ricordo.leggi('eroe', 'lapo'); b = new Battaglia(mappa, undefined, difficolta); }
  if (!b.uomini.some((u) => !u.squadra && u.id === eroe)) solo = false; // l'eroe e' a letto: comanda tutti
  suolo = D.terreno(b, Math.min(2.2, Math.max(1.4, dpr * 0.85)));
  vista = new Map(b.uomini.map((u) => { const [x, y] = D.centro(u.cella, b.cas(u.cella).alt); return [u, { x, y, dx: 0, dy: 0, rot: 0, alfa: 1, lampo: 0, vita: u.vita, corpo: u.corpo, testa: u.testa, scudo: u.scudo, morale: u.morale }]; }));
  $('#alto').hidden = false; b.inizia(); titolo(); pannelli(); const l = libero(); cam.z = Math.max(zMin(), Math.min(1.5, W > H ? Math.max(1.02, (l.y1 - l.y0) / 290) : 1.05)); const [x0, y0, x1, y1] = suolo.limiti; cam.x = (x0 + x1) / 2; cam.y = (y0 + y1) / 2 + (H / 2 - (l.y0 + l.y1) / 2) / cam.z; frena(); if (questa === partita) await dopo();
}

// ---------------------------------------------------------------- la compagnia tra una battaglia e l'altra
/** Quanti dei nostri scendono in campo: i posti della mappa piu' piccola. */
const posti = () => Math.min(...mappe().map((k) => RG.DATI.mappe[k].noi.length));
const primo = (n) => (n.split(' ')[0] === 'Il' ? n : n.split(' ')[0]);
const ritrattoDi = (sc, lato) => { const u = new RG.Uomo(sc.id, 0, [0, 0], C.perBattaglia(sc)); return D.ritratto(u, u, lato); };
const metti = (f, sel, sc, lato = 120) => f.querySelector(sel).append(ritrattoDi(sc, lato));
/** La scheda Compagnia: fondarne una, oppure continuare, salvare su file, caricare, sciogliere. */
function compagnia(avviso = '') {
  ricordo.scrivi('scheda', 'comp'); campagna = false;
  const top = `<div class="testata"><h2>Compagnia di ventura</h2>${schede('comp')}</div>${avviso ? `<p class="male">${html(avviso)}</p>` : ''}`;
  if (!camp) {
    let df = RG.DATI.difficolta[difficolta] ? difficolta : 'normale', chi = RG.DATI.compagnia.fondatori.includes(eroe) ? eroe : RG.DATI.compagnia.fondatori[0];
    const f = foglio(`${top}<p>Cinque uomini, poche monete e la strada davanti. Dopo ogni battaglia si torna all’accampamento, e quello che succede resta.</p>
      <h3>Difficoltà</h3><div class="scelte">${Object.entries(RG.DATI.difficolta).map(([k, d]) => `<button data-d="${k}">${html(d.nome)}</button>`).join('')}</div><p class="spento" data-dd></p>
      <h3>Il tuo eroe</h3><div class="scelte eroi">${RG.DATI.compagnia.fondatori.map((id) => `<button data-e="${id}"><i></i><span>${html(primo(RG.DATI.unita[id].nome))}</span><small>${html(RG.DATI.armi[RG.DATI.unita[id].arma].nome.split(' ')[0])}</small></button>`).join('')}</div>
      <div class="scelte" style="grid-template-columns:2fr 1fr"><button class="oro grande" data-fonda>Fonda la compagnia</button><button data-carica>Carica da file</button></div>`);
    const segna = () => { f.querySelectorAll('[data-d]').forEach((x) => { x.className = x.dataset.d === df ? 'scelta' : ''; x.setAttribute('aria-pressed', x.dataset.d === df); }); f.querySelectorAll('[data-e]').forEach((x) => { x.className = x.dataset.e === chi ? 'scelta' : ''; x.setAttribute('aria-pressed', x.dataset.e === chi); }); f.querySelector('[data-dd]').textContent = RG.DATI.difficolta[df].descr; };
    f.querySelectorAll('[data-d]').forEach((x) => { x.onclick = () => { df = x.dataset.d; segna(); }; });
    f.querySelectorAll('[data-e]').forEach((x) => { const u = new RG.Uomo(x.dataset.e, 0, [0, 0]); x.firstChild.append(D.ritratto(u, u, 120)); x.onclick = () => { chi = x.dataset.e; segna(); }; });
    f.querySelector('[data-fonda]').onclick = () => { camp = C.nuova(df, chi); salvaCamp(); accampamento(); };
    f.querySelector('[data-carica]').onclick = carica; legaSchede(f); segna(); return;
  }
  const df = RG.DATI.difficolta[camp.difficolta];
  const f = foglio(`${top}<p>${camp.finita ? `La compagnia si è sciolta al giorno ${camp.giorno}. ${html(camp.finita)}` : `Giorno ${camp.giorno}, ${html(C.dove(camp)).replace(/^./, (c) => c.toLowerCase())}. ${camp.uomini.length === 1 ? 'Un uomo' : camp.uomini.length + ' uomini'}, ${camp.fiorini} fiorini, fama ${camp.fama} (${html(C.fama(camp).titolo.toLowerCase())}). Difficoltà ${html(df.nome).toLowerCase()}.`}</p>
    <div class="scelte" style="grid-template-columns:2fr 1fr"><button class="oro grande" data-via>${camp.finita ? 'Fonda una compagnia nuova' : camp.inBattaglia ? 'Torna in battaglia' : 'Continua'}</button><button data-salva>Salva su file</button></div>
    <div class="scelte due"><button data-carica>Carica da file</button><button data-sciogli>Sciogli la compagnia</button></div>
    <p class="spento">Il gioco salva da solo nel browser, che però può cancellare i dati: ogni tanto salva su file.</p>`);
  f.querySelector('[data-via]').onclick = () => { if (camp.finita) { camp = null; ricordo.togli('compagnia'); compagnia(); } else if (camp.inBattaglia) { campagna = true; nuova(); } else accampamento(); };
  f.querySelector('[data-salva]').onclick = esporta; f.querySelector('[data-carica]').onclick = carica;
  const sc = f.querySelector('[data-sciogli]'); sc.onclick = () => { if (sc.dataset.ok) { camp = null; ricordo.togli('compagnia'); compagnia(); return; } sc.dataset.ok = 1; sc.className = 'scelta'; sc.textContent = 'Tocca ancora: si perde tutto'; };
  legaSchede(f);
}
function esporta() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(camp, null, 1)], { type: 'application/json' })); a.download = `compagnia-giorno-${camp.giorno}.json`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function carica() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    const file = i.files[0]; if (!file) return; let s; try { s = C.carica(await file.text()); } catch (e) { compagnia(e.message); return; }
    const usa = () => { camp = s; salvaCamp(); compagnia(); };
    if (!camp || camp.finita) { usa(); return; }
    const f = foglio(`<h2>Sostituire la compagnia?</h2><p>Quella di adesso, al giorno ${camp.giorno}, va persa se non l’hai salvata su file. Quella del file è al giorno ${s.giorno}, con ${s.uomini.length === 1 ? 'un uomo' : s.uomini.length + ' uomini'}.</p><button class="oro grande" data-ok>Sostituisci</button><button data-no>Lascia stare</button>`, true);
    f.querySelector('[data-ok]').onclick = usa; f.querySelector('[data-no]').onclick = () => compagnia();
  };
  i.click();
}
/** Sotto il nome nel resoconto: esperienza, arti cresciute, livelli e talenti nuovi. */
function guadagni(v) {
  if (v.esperienza === undefined) return '';
  const p = [`+${v.esperienza} esperienza`, ...Object.entries(v.arti).map(([k, n]) => `${RG.DATI.arti[k].nome} +${n}`), ...(v.bevuta ? [`bevuto: ${v.bevuta.toLowerCase()}`] : [])];
  return `<small>${html(p.join(' · '))}${v.livelli ? ` · <em>${v.livelli === 1 ? 'nuovo livello' : `${v.livelli} livelli`}!</em>` : ''}${v.talenti ? ` · <em>${v.talenti === 1 ? 'un talento' : `${v.talenti} talenti`}!</em>` : ''}</small>`;
}
/** Il resoconto del giorno: chi si e' fatto male, chi e' caduto, quanto si e' preso o perso. */
function resoconto(r) {
  const colore = { morto: '#ff9c7c', segnato: '#ff9c7c', caduto: 'var(--oro)', scappato: 'var(--oro)' };
  const f = foglio(`<h2>${r.vinta ? 'Vittoria' : 'Sconfitta'}</h2><p>${r.banda ? `${html(r.banda)}, ${html(r.campo).toLowerCase()}` : html(r.campo)}, giorno ${r.giorno}. ${r.fiorini > 0 ? `Bottino: ${r.fiorini} fiorini.` : r.fiorini < 0 ? `Nella fuga si perdono ${-r.fiorini} fiorini.` : 'Non c’era niente da perdere.'}${r.fama ? ` Fama ${r.fama > 0 ? '+' : '−'}${Math.abs(r.fama)}.` : ''}</p>${r.righe.length ? `<p><b>${html(r.righe.join(' '))}</b></p>` : ''}${r.bottino?.length ? `<p class="spento">Nei bagagli: ${html(r.bottino.map((p) => C.pezzo(p.tipo, p.id).nome.toLowerCase()).join(', '))}. Si danno agli uomini dall’Inventario.</p>` : ''}
    <div class="bollettino">${r.uomini.map((v) => `<div><span>${html(v.nome)}${guadagni(v)}</span><b style="color:${colore[v.esito] || 'var(--testo)'}">${html(C.esito(v))}</b></div>`).join('')}</div>
    ${r.uomini.some((v) => v.livelli || v.talenti) ? '<p class="spento">Le scelte di livelli e talenti si fanno all’accampamento, toccando l’uomo.</p>' : ''}
    ${r.fine ? `<p class="male">${html(r.fine)}</p>` : ''}
    <button class="oro grande" data-ok>${r.fine ? 'Fine della compagnia' : 'All’accampamento'}</button>`, true);
  f.querySelector('[data-ok]').onclick = () => (r.fine ? sciolta() : accampamento());
}
function sciolta() {
  const f = foglio(`<h2>La compagnia si scioglie</h2><p>${html(camp.finita)}</p><div class="bollettino"><div><span>Giorni</span><b>${camp.giorno}</b></div><div><span>Battaglie</span><b>${camp.battaglie}, vinte ${camp.vinte}</b></div><div><span>Fama</span><b>${camp.fama}, ${html(C.fama(camp).titolo.toLowerCase())}</b></div><div><span>Fiorini</span><b>${camp.fiorini}</b></div></div>${camp.caduti.length ? `<p class="spento">Caduti: ${html(camp.caduti.map((c) => `${primo(c.nome)} (giorno ${c.giorno})`).join(', '))}.</p>` : ''}<button class="oro grande" data-ok>Torna all’inizio</button>`, true);
  f.querySelector('[data-ok]').onclick = () => compagnia();
}
/** Ogni giorno all'accampamento si sceglie cosa fare: in citta' mercato, locanda e contratti; ovunque caccia, riposo, addestramento, strada. */
function accampamento(avviso = '') {
  campagna = false; $('#alto').hidden = $('#basso').hidden = true; nota();
  if (camp.finita) { sciolta(); return; } if (camp.evento) { evento(); return; } if (camp.inBattaglia) { allarme(); return; }
  const n = camp.uomini.length, k = camp.contratto, of = C.offerte(camp), rc = C.reclute(camp), basta = Math.floor(camp.viveri / n);
  const fm = C.fama(camp), conto = `Giorno ${camp.giorno} · ${camp.fiorini} fiorini · viveri ${camp.viveri} <small class="${basta < 3 ? 'male' : ''}">(${basta === 1 ? '1 giorno' : basta + ' giorni'})</small> · paga ${C.pagaTotale(camp)} al giorno · fama ${fm.punti} <small>(${html(fm.titolo.toLowerCase())})</small>`;
  const lavoro = k ? `<p class="contratto"><b>${html(C.testoContratto(k).titolo)}</b> · ${k.premio} fiorini · ${k.scadenza - camp.giorno >= 0 ? `scade tra ${k.scadenza - camp.giorno === 0 ? 'oggi' : k.scadenza - camp.giorno === 1 ? '1 giorno' : `${k.scadenza - camp.giorno} giorni`}` : 'scaduto'}</p>` : '';
  const inv = { id: 'inventario', nome: 'Inventario', descr: `${camp.bagagli.length === 1 ? '1 pezzo' : `${camp.bagagli.length} pezzi`} nei bagagli` };
  const az = C.azioni(camp), citta = camp.citta ? [{ id: 'lavoro', nome: 'Cercare lavoro', descr: k ? 'Avete già un contratto' : of.length ? `${of.length === 1 ? 'Un’offerta' : `${of.length} offerte`} in città` : 'Nessuno cerca soldati, per ora', no: k ? 'x' : '' }, { id: 'mercato', nome: 'Mercato', descr: `Viveri a ${RG.DATI.mondo.prezzo_viveri} fiorini la razione` }, { id: 'reclute', nome: 'Reclute', descr: n >= C.massimo() ? `Siete al completo: ${C.massimo()} uomini` : rc.length ? `${rc.length === 1 ? 'Un uomo cerca' : `${rc.length} uomini cercano`} ingaggio` : 'Nessuno cerca ingaggio, per ora' }] : [];
  const f = foglio(`<div class="testata"><div><h2>${html(C.dove(camp))}</h2><p class="spento">${conto}</p></div><button data-menu>Menu</button></div>
    ${avviso ? `<p>${html(avviso)}</p>` : camp.registro[0] ? `<p class="spento">${html(camp.registro[0])}</p>` : ''}${lavoro}
    <div class="scelte eroi gente" style="--n:${Math.max(5, n)}">${camp.uomini.map((sc) => `<button data-u="${sc.id}" class="${sc.id === camp.eroe ? 'eroe' : ''}"><i></i><span>${html(primo(sc.nome))}</span><small class="${sc.letto ? 'male' : ''}">${html(sc.riserva && !sc.letto ? 'In riserva' : C.salute(sc))}</small>${sc.scelte.length ? `<em class="segno" aria-label="${sc.scelte.length} da scegliere">${sc.scelte.length}</em>` : ''}</button>`).join('')}</div>
    <h3>Che si fa oggi?</h3>
    <div class="scelte oggi">${[...citta, inv, ...az].map((a) => `<button data-a="${a.id}" ${a.no ? 'disabled' : ''} class="${a.id === 'attacca' ? 'meta' : ''}"><b>${html(a.nome)}</b><span class="spento">${html(a.no && a.no !== 'x' ? a.no : a.descr)}</span></button>`).join('')}</div>`);
  camp.uomini.forEach((sc) => { const x = f.querySelector(`[data-u="${sc.id}"]`); x.firstChild.append(ritrattoDi(sc, 120)); x.onclick = () => uomo(sc); });
  f.querySelectorAll('[data-a]').forEach((x) => { const a = x.dataset.a; x.onclick = () => (a === 'lavoro' ? lavori() : a === 'mercato' ? mercato() : a === 'reclute' ? reclute() : a === 'inventario' ? inventario() : a === 'parti' ? partenza() : giornata(a)); });
  f.querySelector('[data-menu]').onclick = () => compagnia();
}
/** Una giornata: l'azione, poi quello che capita (un evento, una battaglia o solo il resoconto del giorno). */
function giornata(azione, arg) { const r = C.giornata(camp, azione, arg); if (!r) return; salvaCamp(); if (camp.evento) evento(r.righe); else if (camp.inBattaglia) allarme(r.righe); else accampamento(r.righe.join(' ')); }
/** Si combatte: chi sono i nemici, poi in campo. */
function allarme(righe = []) {
  const p = camp.inBattaglia, bd = RG.DATI.bande[p.banda], pronti = C.pronti(camp).length;
  const f = foglio(`<h2>Alle armi!</h2>${righe.length ? `<p class="spento">${html(righe.join(' '))}</p>` : ''}<p><b>${html(bd.nome)}</b>: ${html(bd.pericolo.toLowerCase())}, ${bd.uomini.length === 1 ? 'un uomo' : bd.uomini.length + ' uomini'}${p.forza > bd.forza ? ', più temprati del solito: la vostra fama attira gente dura' : ''}. Scendono in campo i vostri ${pronti === 1 ? 'unico uomo in piedi' : `${Math.min(pronti, RG.DATI.mappe[p.mappa].noi.length)} uomini in piedi`}.</p><button class="oro grande" data-ok>In campo</button>`, true);
  f.querySelector('[data-ok]').onclick = () => { campagna = true; nuova(); };
}
/** L'evento in sospeso, se c'e': si sceglie una risposta, poi si vede com'e' andata. */
function evento(righe = []) {
  const e = C.eventoOra(camp); if (!e) { if (camp.inBattaglia) allarme(righe); return; }
  const f = foglio(`<h2>Un incontro</h2>${righe.length ? `<p class="spento">${html(righe.join(' '))}</p>` : ''}<p>${html(e.testo)}</p><div class="risposte">${e.scelte.map((c, i) => `<button data-s="${i}" ${c.no ? 'disabled' : ''}>${html(c.testo)}${c.no ? ` <small>(${html(c.no.toLowerCase())})</small>` : ''}</button>`).join('')}</div>`, true);
  f.querySelectorAll('[data-s]').forEach((x) => { x.onclick = () => {
    const r = C.scegliEvento(camp, +x.dataset.s); if (!r) return; salvaCamp();
    if (camp.inBattaglia) { allarme([r.testo, ...r.righe]); return; }
    const g = foglio(`<h2>Un incontro</h2><p>${html(r.testo)}</p>${r.righe.length ? `<p class="spento">${html(r.righe.join(' '))}</p>` : ''}<button class="oro grande" data-ok>Avanti</button>`, true);
    g.querySelector('[data-ok]').onclick = () => accampamento();
  }; });
}
/** Dove andare: le citta' con i giorni di cammino. Un tocco e si parte (il primo giorno di strada e' oggi). */
function partenza() {
  const W = RG.DATI.mondo, k = camp.contratto, lista = Object.keys(W.citta).filter((x) => x !== camp.citta && x !== camp.meta).sort((a, b) => C.giorniPer(camp, a) - C.giorniPer(camp, b));
  const f = foglio(`<div class="testata"><div><h2>Partire</h2><p class="spento">${html(C.dove(camp))}. Viveri per ${Math.floor(camp.viveri / camp.uomini.length)} giorni.</p></div><button data-ok>Indietro</button></div>
    <div class="scelte oggi">${lista.map((x) => `<button data-c="${x}" class="${k?.meta === x ? 'meta' : ''}"><b>${html(W.citta[x].nome)}</b><span class="spento">${C.giorniPer(camp, x) === 1 ? '1 giorno' : C.giorniPer(camp, x) + ' giorni'}${k?.meta === x ? ' · il contratto' : ''}</span></button>`).join('')}</div>`);
  f.querySelector('[data-ok]').onclick = () => accampamento();
  f.querySelectorAll('[data-c]').forEach((x) => { x.onclick = () => giornata('parti', x.dataset.c); });
}
function mercato(avviso = '') {
  const P = RG.DATI.mondo.prezzo_viveri, n = camp.uomini.length, pacchi = [n * 3, n * 7, n * 14], bt = C.bottega(camp), pz = C.pozioni(camp), EQ = RG.DATI.compagnia.equipaggiamento;
  const voce = (p, k, i) => { const x = C.pezzo(p.tipo, p.id), chi = C.aChiServe(camp, p.tipo, p.id); return `<button data-${k}="${i}"><i data-pz="${p.tipo}:${p.id}"></i><b>${html(x.nome)}</b><small>${p.tipo === 'pozione' ? html(x.descr) : `${C.NOMI_TIPI[p.tipo]} · ${cifre(p.tipo, p.id)}`}</small><span class="spento">${p.prezzo} fiorini${!chi.length ? '' : chi.length === camp.uomini.length ? (p.tipo === 'pozione' ? ' · nessuno ne porta una' : ' · meglio per tutti') : ` · ${p.tipo === 'pozione' ? 'senza pozione' : 'meglio per'} ${html(chi.map(primo).join(', '))}`}</span></button>`; };
  const f = foglio(`<div class="testata"><div><h2>Mercato di ${html(C.citta(camp.citta).nome)}</h2><p class="spento">${camp.fiorini} fiorini · viveri ${camp.viveri}, ogni giorno se ne mangiano ${n} · bagagli ${camp.bagagli.length}/${EQ.bagagli_max}</p></div><button data-ok>Indietro</button></div>
    ${avviso ? `<p>${html(avviso)}</p>` : ''}
    <h3>Viveri</h3><div class="scelte oggi">${pacchi.map((q) => `<button data-q="${q}" ${camp.fiorini < q * P ? 'disabled' : ''}><b>${q} razioni</b><span class="spento">${q * P} fiorini, ${Math.round(q / n)} giorni</span></button>`).join('')}</div>
    <h3>Pozioni</h3><div class="scelte pezzi">${pz.map((p) => voce(p, 'p', p.id)).join('')}</div>
    <h3>Armi e protezioni</h3>${bt.length ? `<div class="scelte pezzi">${bt.map((p, i) => voce(p, 'v', i)).join('')}</div>` : '<p class="spento">Venduto tutto. Ripassate tra qualche giorno.</p>'}
    <p class="spento">Quello che si compra va nei bagagli: dall’Inventario lo si dà a chi lo deve portare, e lì si vende quello che non serve.</p>`);
  f.querySelector('[data-ok]').onclick = () => accampamento(); disegniIn(f);
  f.querySelectorAll('[data-q]').forEach((x) => { x.onclick = () => { if (C.compra(camp, +x.dataset.q)) { salvaCamp(); mercato(`Comprate ${x.dataset.q} razioni.`); } }; });
  // primo tocco: si vede perche' non si puo' o si chiede conferma; secondo tocco: si compra
  const due = (x, no, fa) => {
    if (x.classList.contains('scelta')) { if (!no) fa(); return; }
    f.querySelectorAll('[data-p], [data-v]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); });
    x.classList.add('scelta'); x.insertAdjacentHTML('beforeend', no ? `<em class="male">${html(no)}</em>` : '<em>Tocca ancora per comprare</em>');
  };
  f.querySelectorAll('[data-p]').forEach((x) => { const id = x.dataset.p; x.onclick = () => due(x, C.noPozione(camp, id), () => { if (C.compraPozione(camp, id)) { salvaCamp(); mercato(`Comprata: ${C.pezzo('pozione', id).nome.toLowerCase()}, nei bagagli.`); } }); });
  f.querySelectorAll('[data-v]').forEach((x) => { const i = +x.dataset.v, p = bt[i]; x.onclick = () => due(x, C.noCompra(camp, i), () => { if (C.compraPezzo(camp, i)) { salvaCamp(); mercato(`Comprato: ${C.pezzo(p.tipo, p.id).nome.toLowerCase()}, nei bagagli.`); } }); });
}
/** Le offerte di lavoro della citta': primo tocco per leggere, secondo per firmare. */
function lavori() {
  const of = C.offerte(camp);
  const f = foglio(`<div class="testata"><div><h2>Lavoro a ${html(C.citta(camp.citta).nome)}</h2><p class="spento">Si firma un contratto alla volta. Le offerte cambiano ogni pochi giorni.</p></div><button data-ok>Indietro</button></div>
    ${of.length ? `<div class="scelte offerte">${of.map((o, i) => { const t = C.testoContratto(o); return `<button data-o="${i}"><b>${html(t.titolo)}</b><small>${html(t.descr)}</small><span class="spento">${o.premio} fiorini · entro ${o.scadenza - camp.giorno} giorni · ${html(t.banda.pericolo.toLowerCase())}</span></button>`; }).join('')}</div>` : '<p>Nessuno, oggi, cerca soldati.</p>'}`);
  f.querySelector('[data-ok]').onclick = () => accampamento();
  f.querySelectorAll('[data-o]').forEach((x) => { x.onclick = () => {
    if (x.classList.contains('scelta')) { if (C.accetta(camp, +x.dataset.o)) { salvaCamp(); accampamento(`Contratto firmato. ${C.testoContratto(camp.contratto).titolo}.`); } return; }
    f.querySelectorAll('[data-o]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); }); x.classList.add('scelta'); x.insertAdjacentHTML('beforeend', '<em>Tocca ancora per firmare</em>');
  }; });
}
/** Un pezzo in poche parole: cosa fa e quanto pesa. */
function cifre(tipo, id) {
  const p = C.pezzo(tipo, id); if (!p) return '';
  return tipo === 'pozione' ? p.descr.replace(/\.$/, '').toLowerCase() : tipo === 'arma' ? `danni ${p.danno[0]}-${p.danno[1]}${p.due_mani ? ', due mani' : ''}` : tipo === 'scudo' ? `difesa ${p.difesa}, tenuta ${p.tenuta}, peso ${p.peso}` : `armatura ${p.armatura}, peso ${p.peso}`;
}
/** Il numero che conta di un pezzo; le pozioni non ne hanno. */
function valore(t, id) { const p = C.pezzo(t, id); return !p || t === 'pozione' ? '' : t === 'arma' ? `danni ${p.danno[0]}-${p.danno[1]}` : t === 'scudo' ? `difesa ${p.difesa}` : `armatura ${p.armatura}`; }
/** I cinque posti di un uomo come cartellini attorno al suo ritratto: elmo, arma e pozione a sinistra, corpo e scudo a destra. */
function figura(sc) {
  const c = (t) => { const id = sc[t], p = C.pezzo(t, id); return `<button class="cartellino${p ? '' : ' vuoto'}" data-posto="${t}"><i data-pz="${t}:${p ? id : ''}"></i><span><b>${p ? html(p.breve || p.nome) : C.NOMI_TIPI[t]}</b><small>${p ? valore(t, id) : t === 'scudo' && C.pezzo('arma', sc.arma).due_mani ? 'due mani' : 'niente'}</small></span></button>`; };
  return `<div class="figura"><div class="cartellini">${['elmo', 'arma', 'pozione'].map(c).join('')}</div><div class="ritr" data-ritr></div><div class="cartellini dx">${['corpo', 'scudo'].map(c).join('')}</div></div>`;
}
/** Mette i disegni nei segnaposto: i pezzi (data-pz="tipo:id") e il ritratto dell'uomo. */
function disegniIn(f, sc = null) {
  f.querySelectorAll('[data-pz]').forEach((x) => { const [t, id] = x.dataset.pz.split(':'); if (id) x.replaceChildren(D.pezzo(t, id, 120)); });
  const r = f.querySelector('[data-ritr]'); if (r && sc) r.replaceChildren(ritrattoDi(sc, 240));
}
/** Il pezzo ingrandito, con la descrizione; si chiude con la X o toccando fuori. extra: tasti in fondo, che dopo(l) collega. */
function lente(t, id, extra = '', dopo = null) {
  const p = C.pezzo(t, id); if (!p) return; $('#velo .lente')?.remove();
  const l = document.createElement('div'); l.className = 'lente';
  l.innerHTML = `<div class="riquadro"><button class="chiudi" aria-label="Chiudi">✕</button><i></i><div><h3>${html(p.nome)}</h3><p class="spento">${C.NOMI_TIPI[t]}${t === 'pozione' ? '' : ` · ${cifre(t, id)}`}${p.prezzo ? ` · vale ${p.prezzo} fiorini` : ''}</p><p>${html(p.descr || '')}</p>${t === 'arma' ? `<p class="spento">Colpi: ${p.abilita.map((a) => RG.DATI.abilita[a].nome).join(', ')}.</p>` : ''}${t === 'pozione' ? '<p class="spento">Si beve in battaglia, una volta sola: costa 3 punti azione.</p>' : ''}${extra}</div></div>`;
  l.querySelector('i').append(D.pezzo(t, id, 240)); const chiudi = () => l.remove();
  l.querySelector('.chiudi').onclick = chiudi; l.onclick = (e) => { if (e.target === l) chiudi(); };
  $('#velo').append(l); dopo?.(l); return l;
}
/** L'inventario: si sceglie un uomo e gli si cambia l'equipaggiamento coi pezzi dei bagagli; in citta' si compra e si vende alla bottega.
 *  Primo tocco su un pezzo: cosa cambierebbe. Secondo tocco: fatto. */
function inventario(chi = camp.eroe, avviso = '') {
  const sc = camp.uomini.find((u) => u.id === chi) || camp.uomini[0], bg = camp.bagagli, EQ = RG.DATI.compagnia.equipaggiamento, n = camp.uomini.length;
  const pz = (p, extra) => `<i data-pz="${p.tipo}:${p.id}"></i><b>${html(C.pezzo(p.tipo, p.id).nome)}</b><small>${C.NOMI_TIPI[p.tipo]}${p.tipo === 'pozione' ? '' : ` · ${cifre(p.tipo, p.id)}`}</small>${extra ? `<span class="spento">${extra}</span>` : ''}`;
  const f = foglio(`<div class="testata"><div><h2>Inventario</h2><p class="spento">${camp.fiorini} fiorini · bagagli ${bg.length}/${EQ.bagagli_max}${camp.citta ? ` · a ${html(C.citta(camp.citta).nome)} si vende, e al mercato si compra` : ' · si compra e si vende in città'}</p></div><button data-ok>Indietro</button></div>
    ${avviso ? `<p>${html(avviso)}</p>` : ''}
    <div class="scelte eroi gente" style="--n:${Math.max(5, n)}">${camp.uomini.map((u) => `<button data-u="${u.id}" class="${u.id === sc.id ? 'scelta' : ''}" aria-pressed="${u.id === sc.id}"><i></i><span>${html(primo(u.nome))}</span><small>${html(C.pezzo('arma', u.arma).nome.split(' ')[0])}</small></button>`).join('')}</div>
    <div class="inv">
      <div><h3>${html(sc.nome)}</h3>${figura(sc)}</div>
      <div><h3>Bagagli</h3>${bg.length ? `<div class="scelte pezzi">${bg.map((p, i) => `<button data-b="${i}">${pz(p, camp.citta ? `si vende a ${C.prezzoVendita(p)}` : '')}</button>`).join('')}</div>` : '<p class="spento">Vuoti. Ci finiscono quello che si toglie, il bottino delle vittorie e quello che si compra.</p>'}</div>
    </div>
    <div data-anteprima></div>`);
  f.querySelector('[data-ok]').onclick = () => accampamento();
  camp.uomini.forEach((u) => { const x = f.querySelector(`[data-u="${u.id}"]`); x.firstChild.append(ritrattoDi(u, 120)); x.onclick = () => inventario(u.id); }); disegniIn(f, sc);
  const box = f.querySelector('[data-anteprima]'), tutti = () => f.querySelectorAll('[data-posto], [data-b]');
  const segna = (x, em) => { tutti().forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); }); x.classList.add('scelta'); if (em) x.insertAdjacentHTML('beforeend', em); };
  const cambia = (tipo, id) => {
    if (tipo === 'pozione') return `<p>${html(C.pezzo(tipo, id).descr)} Si beve in battaglia, una volta sola.</p>${sc.pozione ? `<p class="spento">Quella che porta ora torna nei bagagli.</p>` : ''}`;
    const c = C.confronto(sc, tipo, id), righe = c.righe.map((r) => `<div><span>${r.nome}</span><b class="${r.meglio ? 'bene' : 'male'}">${r.prima} → ${r.dopo}</b></div>`).join('');
    return `${righe ? `<div class="bollettino due">${righe}</div>` : '<p class="spento">Non cambia niente.</p>'}${c.perse.length ? `<p class="male">Con quest’arma non valgono più: ${html(c.perse.join(', '))}. I punti restano, tornano a valere riprendendo l’arma giusta.</p>` : ''}${c.riprese.length ? `<p class="bene">Tornano a valere: ${html(c.riprese.join(', '))}.</p>` : ''}${c.posaScudo ? '<p class="spento">Con un’arma a due mani lo scudo va nei bagagli.</p>' : ''}`;
  };
  // l'anteprima resta attaccata in fondo allo schermo; se copre il pezzo appena toccato, si scorre quel tanto che basta
  const mostra = (titolo, corpo) => {
    box.innerHTML = `<div class="proposta anteprima"><button class="chiudi" aria-label="Chiudi">✕</button><h3>${titolo}</h3>${corpo}</div>`; disegniIn(box);
    box.querySelector('.chiudi').onclick = () => { box.replaceChildren(); tutti().forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); }); }; const x = f.querySelector('.scelta[data-posto], .scelta[data-b]');
    if (x) { const giu = x.getBoundingClientRect().bottom + 8 - box.getBoundingClientRect().top; if (giu > 0) $('#velo').scrollBy(0, giu); }
  };
  f.querySelectorAll('[data-posto]').forEach((x) => { x.onclick = () => {
    const t = x.dataset.posto;
    if (!sc[t]) { segna(x); mostra(`${C.NOMI_TIPI[t]}: niente`, `<p class="spento">${t === 'scudo' && C.pezzo('arma', sc.arma).due_mani ? 'Con un’arma a due mani non si regge uno scudo.' : 'Scegli un pezzo dai bagagli per darglielo.'}</p>`); return; }
    lente(t, sc[t], C.siToglie(t) ? '<button data-togli>Togli e metti nei bagagli</button>' : '<p class="spento">Si cambia soltanto: scegli un pezzo dai bagagli.</p>', (l) => {
      const tg = l.querySelector('[data-togli]'); if (tg) tg.onclick = () => { if (C.togli(camp, sc.id, t)) { salvaCamp(); inventario(sc.id, `${C.NOMI_TIPI[t]} nei bagagli.`); } };
    });
  }; });
  f.querySelectorAll('[data-b]').forEach((x) => { x.onclick = () => {
    const i = +x.dataset.b, p = bg[i], no = C.noEquipaggia(camp, sc.id, i);
    if (x.classList.contains('scelta')) { if (!no && C.equipaggia(camp, sc.id, i)) { salvaCamp(); inventario(sc.id, `${primo(sc.nome)} prende ${C.pezzo(p.tipo, p.id).nome.toLowerCase()}.`); } return; }
    segna(x, no ? `<em class="male">${html(no)}</em>` : '<em>Tocca ancora per darglielo</em>');
    mostra(`${html(C.pezzo(p.tipo, p.id).nome)} a ${html(primo(sc.nome))}`, `<div class="grande"><i data-pz="${p.tipo}:${p.id}"></i><p>${html(C.pezzo(p.tipo, p.id).descr || '')}</p></div>` + (no ? '' : cambia(p.tipo, p.id)) + (camp.citta ? `<button data-vendi>Vendi per ${C.prezzoVendita(p)} fiorini</button>` : ''));
    const vd = box.querySelector('[data-vendi]'); if (vd) vd.onclick = () => {
      if (!vd.dataset.ok) { vd.dataset.ok = 1; vd.className = 'scelta'; vd.textContent = `Tocca ancora: vendi per ${C.prezzoVendita(p)}`; return; }
      if (C.vendi(camp, i)) { salvaCamp(); inventario(sc.id, `Venduto: ${C.pezzo(p.tipo, p.id).nome.toLowerCase()}, ${C.prezzoVendita(p)} fiorini.`); }
    };
  }; });
}
/** Gli uomini in cerca di ingaggio: primo tocco per leggerne la scheda, secondo per ingaggiarlo. */
function reclute(avviso = '') {
  const v = C.reclute(camp), P = RG.DATI.protezioni, M = RG.DATI.reclute.mestieri, n = camp.uomini.length;
  const f = foglio(`<div class="testata"><div><h2>Reclute a ${html(C.citta(camp.citta).nome)}</h2><p class="spento">${camp.fiorini} fiorini · ${n} uomini su ${C.massimo()} · paga ${C.pagaTotale(camp)} al giorno</p></div><button data-ok>Indietro</button></div>
    ${avviso ? `<p>${html(avviso)}</p>` : ''}
    ${v.length ? `<div class="scelte reclute">${v.map((d, i) => `<button data-r="${i}"><i></i><span><b>${html(d.nome)}</b><small>${html(M[d.mestiere]?.nome || '')}, livello ${d.livello}</small><span class="spento">${d.costo} fiorini · paga ${C.paga(d)}</span></span></button>`).join('')}</div><div data-scheda></div>` : '<p>Nessuno, oggi, cerca ingaggio. Gli uomini cambiano ogni pochi giorni.</p>'}
    ${n >= C.massimo() ? `<p class="spento">In campo scendono ${posti()} uomini; più di ${C.massimo()} non si riesce a sfamarli e a tenerli in riga.</p>` : ''}`);
  f.querySelector('[data-ok]').onclick = () => accampamento();
  const scheda = (i) => {
    const d = v[i], no = C.noIngaggio(camp, i), x = f.querySelector(`[data-r="${i}"]`), u = new RG.Uomo(`offerta_${i}`, 0, [0, 0], d);
    f.querySelectorAll('[data-r]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); }); x.classList.add('scelta'); x.querySelector('span').insertAdjacentHTML('beforeend', no ? `<em class="male">${html(no)}</em>` : '<em>Tocca ancora per ingaggiarlo</em>');
    const roba = [RG.DATI.armi[d.arma].nome, d.corpo && P.corpi[d.corpo].nome, d.elmo && P.elmi[d.elmo].nome, d.scudo && P.scudi[d.scudo].nome].filter(Boolean).join(' · ');
    const righe = [['Vita', d.vita], ['Mischia', d.mischia], ['Tiro', d.tiro], ['Difesa', d.difesa], ['Iniziativa', d.iniziativa], ['Coraggio', d.coraggio], ['Fatica', d.fatica], ['Corazza', `${u.corpoMax + u.testaMax}`]];
    f.querySelector('[data-scheda]').innerHTML = `<div class="proposta recluta"><div class="testata uomo"><i></i><div><h3>${html(d.nome)}, ${html((M[d.mestiere]?.nome || '').toLowerCase())}</h3><p class="spento">Livello ${d.livello} · ingaggio ${d.costo} fiorini · paga ${C.paga(d)} al giorno</p><p class="spento">${html(roba)}</p></div></div><div class="bollettino due">${righe.map(([k, w]) => `<div><span>${k}</span><b>${w}</b></div>`).join('')}</div></div>`;
    f.querySelector('.recluta i').append(D.ritratto(u, u, 160));
  };
  f.querySelectorAll('[data-r]').forEach((x) => {
    const i = +x.dataset.r, u = new RG.Uomo(`offerta_${i}`, 0, [0, 0], v[i]); x.firstChild.append(D.ritratto(u, u, 120));
    x.onclick = () => {
      if (!x.classList.contains('scelta')) { scheda(i); return; }
      const sc = C.ingaggia(camp, i); if (!sc) return; salvaCamp(); reclute(`${sc.nome} si unisce alla compagnia.${camp.uomini.length > posti() ? ` In battaglia scendono ${posti()} uomini: chi resta indietro si sceglie nella scheda di ciascuno.` : ''}`);
    };
  });
}
/** Scheda di un uomo della compagnia. */
function uomo(sc) {
  const A = RG.DATI.arti, d = C.perBattaglia(sc), e = C.effetto(sc), P = RG.DATI.protezioni, pr = C.proposta(sc);
  const val = (k) => `${k === 'vita' ? `${d.vita - sc.ferita}/${d.vita}` : d[k]}${e[k] ? ` <small class="${e[k] > 0 ? 'bene' : 'male'}">(${e[k] > 0 ? '+' : '−'}${Math.abs(e[k])})</small>` : ''}`;
  const righe = [['Vita', val('vita')], ['Mischia', val('mischia')], ['Tiro', val('tiro')], ['Difesa', val('difesa')], ['Iniziativa', val('iniziativa')], ['Coraggio', val('coraggio')], ['Fatica', val('fatica')]];
  // le arti che puo' esercitare: punti e prossima soglia di talento
  const arti = Object.keys(A).filter((k) => C.arteVale(sc, k)).map((k) => { const n = sc.arti[k] || 0, so = Object.keys(A[k].talenti).map(Number).sort((x, y) => x - y).find((x) => x > n); return [A[k].nome, `${n}${so ? `<small> / ${so}</small>` : ''}`]; });
  const talenti = sc.talenti.map(C.talento).filter(Boolean);
  const f = foglio(`<div class="testata uomo"><div><h2>${html(sc.nome)}</h2><p class="spento">${sc.mestiere && RG.DATI.reclute.mestieri[sc.mestiere] ? `${html(RG.DATI.reclute.mestieri[sc.mestiere].nome)} · ` : ''}Livello ${sc.livello} · esperienza ${sc.esperienza}/${C.serve(sc)} · paga ${C.paga(sc)} · ${html(C.salute(sc))}${sc.id === camp.eroe ? ' · il tuo eroe' : ''}</p></div><button data-ok>Indietro</button></div>
    ${pr ? `<div class="proposta"><h3>${html(pr.titolo)}: scegli${sc.scelte.length > 1 ? ` <small>(poi altre ${sc.scelte.length - 1})</small>` : ''}</h3><div class="scelte due">${pr.voci.map((v, i) => `<button data-p="${i}"><b>${html(v.nome)}</b>${v.descr ? `<small>${html(v.descr)}</small>` : ''}</button>`).join('')}</div></div>` : ''}
    ${sc.id !== camp.eroe && (sc.riserva || camp.uomini.length > posti()) ? `<div class="riserva"><p class="spento">${sc.riserva ? 'In riserva: scende in campo solo se mancano gli altri.' : `In campo scendono ${posti()} uomini, l’eroe sempre.`}</p><button data-ris>${sc.riserva ? 'Rimettilo in campo' : 'Mettilo in riserva'}</button></div>` : ''}
    <div class="colonne">${figura(sc)}<div class="bollettino due">${righe.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div></div>
    <div class="colonne"><div><h3>Arti</h3><div class="bollettino due">${arti.map(([k, v]) => `<div><span>${html(k)}</span><b>${v}</b></div>`).join('')}</div>
    ${talenti.length ? `<p class="spento">Talenti: ${talenti.map((t) => `<b>${html(t.nome)}</b> (${html(C.descrivi(t.effetto))})`).join(', ')}.</p>` : ''}
    ${sc.ferite.length ? `<p class="male">Ferite che non guariscono: ${html(sc.ferite.map((x) => RG.DATI.compagnia.ferite_permanenti[x].nome.toLowerCase()).join(', '))}.</p>` : ''}</div>
    ${C.noCongedo(camp, sc.id) ? '' : `<div class="congedo"><button data-congeda>Congeda ${html(primo(sc.nome))}</button></div>`}</div>`);
  disegniIn(f, sc); f.querySelector('[data-ok]').onclick = () => accampamento();
  f.querySelectorAll('[data-posto]').forEach((x) => { x.onclick = () => { if (sc[x.dataset.posto]) lente(x.dataset.posto, sc[x.dataset.posto], '<p class="spento">Si cambia dall’Inventario, all’accampamento.</p>'); }; });
  // congedo: il primo tocco avvisa, il secondo lo manda via
  const cg = f.querySelector('[data-congeda]'); if (cg) cg.onclick = () => {
    if (!cg.dataset.ok) { cg.dataset.ok = 1; cg.className = 'scelta'; cg.textContent = `Tocca ancora: ${primo(sc.nome)} se ne va per sempre`; return; }
    const r = C.congeda(camp, sc.id); if (!r) return; salvaCamp();
    accampamento(`${r.nome} lascia la compagnia.${r.tenuti ? ' La sua roba resta nei bagagli.' : ''}${r.lasciati ? ` I bagagli sono pieni: ${r.lasciati === 1 ? 'un pezzo resta' : `${r.lasciati} pezzi restano`} a lui.` : ''}`);
  };
  const ris = f.querySelector('[data-ris]'); if (ris) ris.onclick = () => { if (C.riserva(camp, sc.id)) { salvaCamp(); uomo(sc); } };
  // primo tocco: anteprima; secondo tocco sulla stessa proposta: conferma
  f.querySelectorAll('[data-p]').forEach((x) => { x.onclick = () => {
    if (x.classList.contains('scelta')) { C.scegliProposta(camp, sc.id, +x.dataset.p); salvaCamp(); uomo(sc); return; }
    f.querySelectorAll('[data-p]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); }); x.classList.add('scelta'); x.insertAdjacentHTML('beforeend', '<em>Tocca ancora per scegliere</em>');
  }; });
}

// ---------------------------------------------------------------- avvio
$('#apri-menu').innerHTML = ico('menu'); $('#apri-menu').onclick = menu; addEventListener('resize', misura); addEventListener('contextmenu', (e) => e.preventDefault());
(async () => {
  try {
    misura(); foglio('<h2>Compagnia di ventura</h2><p data-c>Si sellano i cavalli…</p>', true);
    const nomi = ['abilita', 'armi', 'protezioni', 'unita', 'mappe', 'difficolta', 'morale', 'compagnia', 'arti', 'mondo', 'bande', 'eventi', 'reclute', 'pozioni']; RG.imposta(Object.fromEntries(await Promise.all(nomi.map(async (n) => { const p = globalThis.PACCO?.[`dati/${n}.json`]; if (p) return [n, p]; const r = await fetch(`dati/${n}.json`); if (!r.ok) throw new Error(`Manca dati/${n}.json`); return [n, await r.json()]; }))));
    if (!mappe().includes(mappa)) mappa = mappe()[0]; if (!RG.DATI.difficolta[difficolta]) difficolta = 'normale';
    await Promise.all([D.carica((q) => { const p = $('[data-c]'); if (p) p.textContent = `Si sellano i cavalli… ${Math.round(q * 100)}%`; }), document.fonts.load('600 20px Titoli').catch(() => 0), document.fonts.load('400 14px Testo').catch(() => 0)]);
    let rotto = ''; const salvato = ricordo.leggi('compagnia', ''); if (salvato) try { camp = C.carica(salvato); } catch (e) { rotto = `Il salvataggio nel browser non si legge (${e.message}). Se ne hai una copia su file, caricala.`; }
    requestAnimationFrame(giro); if (rotto || ricordo.leggi('scheda', 'comp') !== 'campo') compagnia(rotto); else inizio();
  } catch (e) { foglio(`<h2>Non parte</h2><p>${html(e.message)}</p><p class="spento">Ricarica la pagina. Se il gioco è sul tuo computer, va aperto da un server locale: vedi il README.</p>`, true); }
})();
if (!globalThis.PACCO && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { /* senza, il gioco funziona solo in linea */ });
// per le prove automatiche
window.__cdv = { RG, get scelta() { return scelta; }, get b() { return b; }, get occupato() { return occupato; }, get solo() { return solo; }, get vista() { return vista; }, mio, punto: (c) => alSchermo(...D.centro(c, b.cas(c).alt)), veloce: () => { veloce = true; } };
