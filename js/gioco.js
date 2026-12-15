// La partita sullo schermo: tocchi, animazioni e pannelli. Le regole stanno in regole.js.
import * as RG from './regole.js';
import * as D from './disegno.js';
const { K, uguali, IA, Battaglia } = RG;
const $ = (s) => document.querySelector(s), html = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ico = (n) => `<span class="ico" style="--i:url(${D.icona(n)})"></span>`;
const ricordo = { leggi(k, v) { try { return localStorage.getItem('cdv-' + k) ?? v; } catch { return v; } }, scrivi(k, v) { try { localStorage.setItem('cdv-' + k, v); } catch { /* va bene anche senza */ } } };

const campo = $('#campo'), g = campo.getContext('2d');
let b = null, suolo = null, vista = new Map(), cam = { x: 0, y: 0, z: 1 }, W = 0, H = 0, dpr = 1, sporco = true;
let occupato = true, scelta = '', ante = null, guardato = null, passi = new Map(), partita = 0, inMenu = false;
let mappa = ricordo.leggi('mappa', 'guado'), difficolta = ricordo.leggi('difficolta', 'normale'), veloce = ricordo.leggi('veloce', '0') === '1';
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
  const u = b.attivo, mio = u && !u.squadra && !occupato;
  if (mio) {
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
  const occ = new Set(b.uomini.filter((x) => x.vivo).map((x) => K(x.cella))), lista = suolo.cose.map((o) => ({ y: o.y, f: () => D.disegnaCosa(g, o, occ.has(K(o.cella)) ? 0.42 : 1) }));
  for (const [x, v] of vista) if (v.alfa > 0) lista.push({ y: v.y + 5, f: () => D.disegnaUomo(g, x, v, x === u) });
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
      case 'turno': guardato = null; titolo(); pannelli(); await inquadra(e.u); if (e.u.squadra) await pausa(180); break;
      case 'muovi': { const [x, y] = D.centro(e.a, b.cas(e.a).alt), x0 = v.x, y0 = v.y; if (e.u.squadra) await inquadra(e.u); await anima(190, (t) => { v.x = x0 + (x - x0) * t; v.y = y0 + (y - y0) * t; v.dy = -7 * Math.sin(Math.PI * t); }); v.dy = 0; break; }
      case 'colpo': await colpo(e, v, w); break;
      case 'scudo': await affondo(v, w); w.scudo = Math.max(0, w.scudo - e.danno); scrivi(e.b, e.rotto ? 'Scudo rotto!' : `Scudo −${e.danno}`, '#e6ae3f', e.rotto); await scossa(w, 0.5); break;
      case 'stato': if (e.da) await affondo(vista.get(e.da), v); scrivi(e.u, e.testo, '#ece7da'); await pausa(e.testo === 'Attende' ? 220 : 420); break;
      case 'spinta': { await affondo(v, w); const [x, y] = D.centro(e.a, b.cas(e.a).alt), x0 = w.x, y0 = w.y; scrivi(e.b, 'Spinto via', '#ece7da'); await anima(230, (t) => { w.x = x0 + (x - x0) * liscia(t); w.y = y0 + (y - y0) * liscia(t); }); break; }
      case 'caduta': v.vita -= e.vita; scrivi(e.u, `Cade −${e.vita}`, '#ff7a5c', true); await scossa(v, 1); break;
      case 'morte': { vibra(70); const m = e.u.squadra ? -1 : 1; await anima(520, (t) => { v.rot = -m * 1.2 * liscia(t); v.alfa = Math.max(0, 0.99 - Math.max(0, t - 0.35) / 0.65); }); v.alfa = 0; titolo(); break; }
      case 'fine': await pausa(700); if (questa === partita) fine(e.vincitore); break;
    }
    sporco = true;
  }
  for (const [u, v] of vista) if (u.vivo) Object.assign(v, { vita: u.vita, corpo: u.corpo, testa: u.testa, scudo: u.scudo });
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
  if (!b.attivo.squadra || e.b === b.attivo) schedaAggiorna(); await scossa(w, Math.min(1.2, 0.5 + e.vita / 30)); await pausa(200);
}

// ---------------------------------------------------------------- giro dei turni
async function dopo() {
  const questa = partita; occupato = true; ante = null; nota(); azioni(); await racconta(); if (questa !== partita) return; b.avanzaSeMorto(); await racconta();
  while (questa === partita && b.vincitore < 0 && b.attivo.squadra) { if (!IA.agisci(b) && b.attivo.vivo) b.fineTurno(); b.avanzaSeMorto(); await racconta(); }
  if (questa !== partita || b.vincitore >= 0) return;
  occupato = false; const u = b.attivo; if (!u.abilita().includes(scelta) || !RG.DATI.abilita[scelta].portata) scelta = u.abilita().find((x) => RG.DATI.abilita[x].portata && x !== 'spinta') || '';
  passi = b.raggiungibili(u); pannelli(); sporco = true;
}
function esegui(f) { if (occupato || b.vincitore >= 0) return; if (f()) dopo(); }
const finisci = () => esegui(() => { b.fineTurno(); return true; });

// ---------------------------------------------------------------- tocchi sul campo
function cosaTocca(x, y) {
  let m = null; for (const [u, v] of vista) if (u.vivo && Math.abs(x - v.x) < 14 && y > v.y - (u.squadra ? 60 : 28) && y < v.y + 8 && (!m || v.y > vista.get(m).y)) m = u;
  let c = null, d = 1.05; for (const [k, q] of b.caselle) { const p = RG.C(k), [cx, cy] = D.centro(p, q.alt), e = ((x - cx) / 36) ** 2 + ((y - cy) / 23) ** 2; if (e < d) { d = e; c = p; } }
  const qui = c && b.chi(c); return { u: qui || m, c };
}
function tocco(sx, sy) {
  if (!b || b.vincitore >= 0) return; const { u: n, c } = cosaTocca(...alMondo(sx, sy)), u = b.attivo;
  if (occupato) { guardato = n && n !== guardato ? n : null; pannelli(); return; }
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
  occupato = false; if (u.vivo && uguali(u.cella, fin) && n.vivo && b.vincitore < 0) b.usa(u, id, n); dopo();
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
  const o = $('#ordine'); o.replaceChildren(...b.ordine.filter((x) => x.vivo).map((x, i) => { const t = document.createElement('button'); t.className = (x.squadra ? 'loro' : '') + (i ? '' : ' ora'); t.setAttribute('aria-label', x.nome); t.append(D.ritratto(x, vista.get(x), i ? 96 : 120)); t.onclick = () => { guardato = x; pannelli(); inquadra(x); }; return t; }));
}
const barra = (n, v, m, c) => `<div class="riga"><span>${n}</span><i style="--v:${(100 * Math.max(0, v)) / Math.max(1, m)}%;--c:${c}"></i><b>${Math.max(0, v)}/${m}</b></div>`;
function schedaAggiorna() {
  const u = guardato || b.attivo, v = vista.get(u), s = $('#scheda'); s.className = 'riquadro'; const pa = u === b.attivo ? u.pa : 0, uso = u === b.attivo && ante ? ante.pa || 0 : 0;
  s.innerHTML = `<div class="foto ${u.squadra ? 'loro' : ''}"></div><div class="dati"><h2>${html(u.nome)}<small>${html(u.arma.nome)}</small></h2>${barra('Vita', v.vita, u.vitaMax, 'var(--rosso)')}${barra('Corpo', v.corpo, u.corpoMax, 'var(--acciaio)')}${barra('Testa', v.testa, u.testaMax, 'var(--acciaio)')}${barra('Fatica', u.fatica, u.faticaMax, 'var(--azzurro)')}${u === b.attivo ? `<div class="riga"><span>Azioni</span><div class="punti" aria-label="${pa} punti azione">${Array.from({ length: RG.PA_MAX }, (_, i) => `<em class="${i < pa - uso ? 'si' : i < pa ? 'uso' : ''}"></em>`).join('')}</div></div>` : `<div class="riga" style="grid-template-columns:1fr"><span>Mischia ${u.mischia}, tiro ${u.tiro}, difesa ${u.difesaTotale}</span></div>`}</div>`;
  s.firstChild.append(D.ritratto(u, v, 200));
}
function azioni() {
  const z = $('#azioni'), u = b.attivo, mio = !u.squadra && !occupato; if (u.squadra) { z.replaceChildren(); return; }
  z.replaceChildren(...u.abilita().map((id) => {
    const a = RG.DATI.abilita[id], t = document.createElement('button'), no = u.impedimento(id); t.dataset.a = id; t.disabled = !mio; t.className = (id === scelta || ante?.id === id ? 'scelta ' : '') + (no ? 'no' : ''); t.innerHTML = `${ico(a.icona)}<span>${html(a.nome)}</span><small>${a.pa}</small>`;
    t.onclick = () => {
      if (occupato) return; guardato = null;
      if (!a.portata && ante?.id === id && !no) { esegui(() => b.usa(u, id)); return; }
      ante = null; if (a.portata) scelta = id; else if (!no) ante = { id, pa: a.pa }; azioni(); schedaAggiorna(); sporco = true;
      const q = [...z.querySelectorAll('[data-a]')].find((x) => x.dataset.a === id); nota(`<div><span>${html(a.nome)}</span><strong>${a.pa}<small> PA</small></strong></div>${html(a.descr)} Fatica +${a.fatica}.${no ? `<p class="male">${html(no)}</p>` : `<p class="poi">${a.portata ? 'Scegli un nemico' : 'Tocca ancora per usare'}</p>`}`, q);
    }; return t;
  }), Object.assign(document.createElement('button'), { innerHTML: ico('attendi') + '<span>Attendi</span>', disabled: !mio || !b.puoAttendere(), onclick: () => esegui(() => b.attendi()) }), Object.assign(document.createElement('button'), { className: 'oro', innerHTML: 'Fine<br>turno', disabled: !mio, onclick: finisci }));
}
function pannelli() { $('#basso').hidden = false; schedaAggiorna(); azioni(); sporco = true; }

// ---------------------------------------------------------------- fogli: inizio, menu, regole, fine
function foglio(t, stretto = false) { const v = $('#velo'); v.innerHTML = `<section class="foglio riquadro ${stretto ? 'stretto' : ''}">${t}</section>`; return v.firstChild; }
function chiudi() { $('#velo').replaceChildren(); inMenu = false; }
const mappe = () => Object.keys(RG.DATI.mappe).filter((k) => k !== 'leggenda');
function inizio() {
  const f = foglio(`<h2>Compagnia di ventura</h2><p>Lapo e i suoi contro la banda del Corvo. Scegli dove combattere.</p><div class="scelte mappe">${mappe().map((k) => `<button data-m="${k}"><canvas></canvas><span>${html(RG.DATI.mappe[k].nome)}</span></button>`).join('')}</div><div class="scelte">${Object.entries(RG.DATI.difficolta).map(([k, d]) => `<button data-d="${k}">${html(d.nome)}</button>`).join('')}</div><div class="scelte" style="grid-template-columns:2fr 1fr"><button class="oro grande" data-via>Alle armi</button><button data-regole>Come si gioca</button></div>`);
  const segna = () => { f.querySelectorAll('[data-m]').forEach((x) => { x.className = x.dataset.m === mappa ? 'scelta' : ''; x.setAttribute('aria-pressed', x.dataset.m === mappa); }); f.querySelectorAll('[data-d]').forEach((x) => { x.className = x.dataset.d === difficolta ? 'scelta' : ''; x.setAttribute('aria-pressed', x.dataset.d === difficolta); }); };
  f.querySelectorAll('[data-m]').forEach((x) => { D.miniatura(new Battaglia(x.dataset.m, 1), x.firstChild); x.onclick = () => { mappa = x.dataset.m; ricordo.scrivi('mappa', mappa); segna(); }; });
  f.querySelectorAll('[data-d]').forEach((x) => { x.onclick = () => { difficolta = x.dataset.d; ricordo.scrivi('difficolta', difficolta); segna(); }; });
  f.querySelector('[data-via]').onclick = nuova; f.querySelector('[data-regole]').onclick = () => regole(inizio); segna();
}
function regole(poi) {
  foglio(`<h2>Come si gioca</h2><ul><li><b>Un tocco mostra, il secondo conferma.</b> Vale per muoversi, colpire e usare le azioni senza bersaglio.</li><li>Ogni uomo ha <b>9 punti azione</b> per turno. Prato 2, fango e bosco 3, salire costa 1 in più.</li><li>Ogni gesto affatica e se ne recupera solo una parte. Chi è stanco agisce dopo.</li><li><b>Chi lascia il fianco di un nemico rischia un colpo libero.</b> Se va a segno, il movimento si ferma.</li><li>L’armatura assorbe i colpi finché regge. La mazza la sfonda, la scure spacca gli scudi.</li><li>Dall’alto si colpisce meglio. Più compagni attorno a un nemico, più è facile prenderlo.</li><li>Trascina per spostare la vista, due dita per ingrandire. Da PC: rotella, tasti 1-9, A per attendere, spazio per finire il turno.</li></ul><button class="oro grande" data-ok>Ho capito</button>`).querySelector('[data-ok]').onclick = poi;
}
function menu() {
  if (!b || b.vincitore >= 0) return; inMenu = true; const f = foglio(`<h2>Pausa</h2><button class="oro grande" data-ok>Torna in battaglia</button><button data-v></button><button data-s hidden>Schermo intero</button><button data-r>Come si gioca</button><button data-n>Abbandona e ricomincia</button>`, true), v = f.querySelector('[data-v]'), s = f.querySelector('[data-s]');
  const dice = () => { v.textContent = `Animazioni: ${veloce ? 'veloci' : 'normali'}`; }; dice(); v.onclick = () => { veloce = !veloce; ricordo.scrivi('veloce', veloce ? '1' : '0'); dice(); };
  if (document.fullscreenEnabled) { s.hidden = false; s.onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } } catch { /* il browser puo' rifiutare */ } chiudi(); }; }
  f.querySelector('[data-ok]').onclick = chiudi; f.querySelector('[data-r]').onclick = () => regole(menu); f.querySelector('[data-n]').onclick = () => { partita++; inMenu = false; $('#alto').hidden = $('#basso').hidden = true; nota(); inizio(); };
}
function fine(v) {
  const vivi = b.vivi(0), f = foglio(`<h2>${v ? 'La compagnia è caduta' : 'Vittoria'}</h2><p>${v ? 'Il Corvo si tiene la strada e i vostri stivali.' : vivi.length === 5 ? 'Tutti in piedi. Una giornata da raccontare.' : `Il campo è vostro, dopo ${b.round} round.`}</p><div class="bollettino">${b.uomini.filter((u) => !u.squadra).map((u) => `<div><span>${html(u.nome)}</span><b style="color:${u.vivo ? 'var(--testo)' : '#ff9c7c'}">${u.vivo ? (u.vita === u.vitaMax ? 'Illeso' : `Ferito, ${u.vita}/${u.vitaMax}`) : 'Caduto'}</b></div>`).join('')}</div><div class="scelte"><button class="oro" data-r>Rivincita</button><button data-c>Cambia campo</button></div>`, true);
  f.querySelector('[data-r]').onclick = nuova; f.querySelector('[data-c]').onclick = inizio;
}
async function nuova() {
  partita++; const questa = partita; chiudi(); moti.clear(); dardi.clear(); scritte.length = 0; togli(); guardato = null; scelta = ''; occupato = true; passi = new Map(); b = new Battaglia(mappa, undefined, difficolta); suolo = D.terreno(b, Math.min(2.2, Math.max(1.4, dpr * 0.85)));
  vista = new Map(b.uomini.map((u) => { const [x, y] = D.centro(u.cella, b.cas(u.cella).alt); return [u, { x, y, dx: 0, dy: 0, rot: 0, alfa: 1, lampo: 0, vita: u.vita, corpo: u.corpo, testa: u.testa, scudo: u.scudo }]; }));
  $('#alto').hidden = false; b.inizia(); titolo(); pannelli(); const l = libero(); cam.z = Math.max(zMin(), Math.min(1.5, W > H ? Math.max(1.02, (l.y1 - l.y0) / 290) : 1.05)); const [x0, y0, x1, y1] = suolo.limiti; cam.x = (x0 + x1) / 2; cam.y = (y0 + y1) / 2 + (H / 2 - (l.y0 + l.y1) / 2) / cam.z; frena(); if (questa === partita) await dopo();
}

// ---------------------------------------------------------------- avvio
$('#apri-menu').innerHTML = ico('menu'); $('#apri-menu').onclick = menu; addEventListener('resize', misura); addEventListener('contextmenu', (e) => e.preventDefault());
(async () => {
  try {
    misura(); foglio('<h2>Compagnia di ventura</h2><p data-c>Si sellano i cavalli…</p>', true);
    const nomi = ['abilita', 'armi', 'protezioni', 'unita', 'mappe', 'difficolta']; RG.imposta(Object.fromEntries(await Promise.all(nomi.map(async (n) => { const p = globalThis.PACCO?.[`dati/${n}.json`]; if (p) return [n, p]; const r = await fetch(`dati/${n}.json`); if (!r.ok) throw new Error(`Manca dati/${n}.json`); return [n, await r.json()]; }))));
    if (!mappe().includes(mappa)) mappa = mappe()[0]; if (!RG.DATI.difficolta[difficolta]) difficolta = 'normale';
    await Promise.all([D.carica((q) => { const p = $('[data-c]'); if (p) p.textContent = `Si sellano i cavalli… ${Math.round(q * 100)}%`; }), document.fonts.load('600 20px Titoli').catch(() => 0), document.fonts.load('400 14px Testo').catch(() => 0)]);
    requestAnimationFrame(giro); inizio();
  } catch (e) { foglio(`<h2>Non parte</h2><p>${html(e.message)}</p><p class="spento">Ricarica la pagina. Se il gioco è sul tuo computer, va aperto da un server locale: vedi il README.</p>`, true); }
})();
if (!globalThis.PACCO && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { /* senza, il gioco funziona solo in linea */ });
// per le prove automatiche
window.__cdv = { RG, get scelta() { return scelta; }, get b() { return b; }, get occupato() { return occupato; }, punto: (c) => alSchermo(...D.centro(c, b.cas(c).alt)), veloce: () => { veloce = true; } };
