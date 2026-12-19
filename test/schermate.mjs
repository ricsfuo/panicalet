// Prova delle schermate: apre il gioco in un Chrome (o Edge) nascosto e percorre le schermate principali, in verticale e in orizzontale.
// Fallisce se una pagina va in errore o se una schermata attesa non arriva. Senza librerie: un piccolo server e il protocollo DevTools.
//   node test/schermate.mjs            (il browser si cerca da solo; se no: BROWSER=percorso\chrome.exe node test/schermate.mjs)
import fs from 'fs'; import http from 'http'; import os from 'os'; import path from 'path'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url';
const qui = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = await import('../js/regole.js'), C = await import('../js/compagnia.js'), M = await import('../js/mondo.js');
const nomi = ['abilita', 'armi', 'protezioni', 'unita', 'mappe', 'difficolta', 'morale', 'compagnia', 'arti', 'mondo', 'bande', 'eventi', 'reclute', 'pozioni', 'regione', 'migliorie', 'campi'];
R.imposta(Object.fromEntries(nomi.map((n) => [n, JSON.parse(fs.readFileSync(`${qui}/dati/${n}.json`, 'utf8'))])));

// ---------------------------------------------------------------- i salvataggi da cui partire, fatti con le regole del gioco
const compagnia = () => { const s = C.nuova('normale', { tipo: 'balestriere', volto: 'orso', nome: 'Tiberio' }, 5, 'Compagnia della Prova'); s.trucchi = { vittoria: true }; return s; };
const fuori = (s) => { const m = M.regione(); s.citta = ''; s.cella = M.vicini(m, s.cella).find((c) => !m.citta.has(c) && m.passo[c] < 50); return s; };
const salvataggi = {
  citta: () => C.salva(compagnia()),
  incontro: () => { const s = fuori(compagnia()), g = s.gruppi.find((x) => R.DATI.mondo.gruppi[x.tipo].ostile); s.incontro = { gruppo: g.id, loro: false }; return C.salva(s); },
  evento: () => { const s = fuori(compagnia()), m = M.regione(); // si cammina finche' capita un evento
    for (let i = 0; i < 2000 && !s.evento; i++) { if (s.incontro) s.incontro = null; if (s.inBattaglia) s.inBattaglia = null; if (s.citta) s.citta = '';
      if (s.via == null && s.bersaglio == null) { const v = M.vicini(m, s.cella).filter((c) => m.passo[c] < 50); C.muovi(s, v[i % v.length]); }
      if (!C.passaTurno(s)) s.pm = 99; }
    return s.evento ? C.salva(s) : null; },
};

// ---------------------------------------------------------------- il server e il browser
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const p = path.join(qui, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(qui) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': TIPI[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(p).pipe(r);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); const sito = `http://127.0.0.1:${server.address().port}/`;
const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
const candidati = [process.env.BROWSER, ...pf.flatMap((d) => [`${d}/Google/Chrome/Application/chrome.exe`, `${d}/Microsoft/Edge/Application/msedge.exe`]),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
const browser = candidati.find((p) => fs.existsSync(p));
if (!browser) { console.log('Nessun Chrome o Edge trovato: prova delle schermate saltata (BROWSER=percorso per indicarlo).'); server.close(); process.exit(0); }
const profilo = fs.mkdtempSync(path.join(os.tmpdir(), 'schermate-'));
const ch = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profilo}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const indirizzo = await new Promise((ok, no) => { let t = ''; ch.stderr.on('data', (d) => { t += d; const m = t.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]); }); ch.on('exit', () => no(new Error('Il browser si è chiuso subito:\n' + t))); setTimeout(() => no(new Error('Il browser non risponde')), 20000); });

const ws = new WebSocket(indirizzo); await new Promise((ok) => ws.addEventListener('open', ok));
let id = 0, sessione = null; const attese = new Map(), errori = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data);
  if (m.id && attese.has(m.id)) { const [ok, no] = attese.get(m.id); attese.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') errori.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errori.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
});
const cdp = (method, params = {}) => new Promise((ok, no) => { const i = ++id; attese.set(i, [ok, no]); ws.send(JSON.stringify({ id: i, method, params, ...(sessione ? { sessionId: sessione } : {}) })); });
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }); ({ sessionId: sessione } = await cdp('Target.attachToTarget', { targetId, flatten: true }));
await cdp('Page.enable'); await cdp('Runtime.enable');
// le promesse rifiutate e non raccolte non passano da exceptionThrown in tutte le versioni: le si scrive in console.error
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('unhandledrejection', (e) => console.error('promessa rifiutata:', e.reason && e.reason.stack || e.reason));` });

// ---------------------------------------------------------------- i gesti
const dorme = (ms) => new Promise((ok) => setTimeout(ok, ms));
const valuta = async (expr) => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const testo = () => valuta(`[...document.querySelectorAll('.foglio, #alto, #viaggio')].filter((x) => !x.hidden && x.offsetParent).map((x) => x.innerText).join('\\n')`);
const aspetta = async (cosa, cond, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (errori.length) break; if (await valuta(cond)) return; await dorme(100); }
  throw new Error(`non arriva ${cosa}${errori.length ? '' : `; sullo schermo:\n${(await testo()).slice(0, 400)}`}`); };
const vede = (t) => `[...document.querySelectorAll('button, h2, h3')].some((b) => b.offsetParent && b.innerText.trim().startsWith(${JSON.stringify(t)}))`;
const tocca = async (t) => { await aspetta(`il tasto «${t}»`, `[...document.querySelectorAll('button')].some((b) => b.offsetParent && !b.disabled && b.innerText.trim().startsWith(${JSON.stringify(t)}))`);
  await valuta(`[...document.querySelectorAll('button')].find((b) => b.offsetParent && !b.disabled && b.innerText.trim().startsWith(${JSON.stringify(t)})).click()`); await dorme(150); };
const piccoli = new Set(); // i tasti sotto i 44px, per schermata: si segnalano, non fanno fallire
// quanto e' alto un tasto da toccare: il riquadro, piu' quel che il ::before gli aggiunge sopra e sotto (inset negativo)
const alto = `const alto = (b) => { const h = b.getBoundingClientRect().height, p = getComputedStyle(b, '::before'), px = (v) => (v.endsWith('px') ? -parseFloat(v) : 0);
  return p.content !== 'none' && p.position === 'absolute' ? Math.max(h, h + Math.max(0, px(p.top)) + Math.max(0, px(p.bottom))) : h; };`;
const misura = async (dove) => { for (const b of await valuta(`(() => { ${alto} return [...document.querySelectorAll('button')].filter((b) => b.offsetParent && alto(b) < 43.5).map((b) => (b.innerText.trim() || b.getAttribute('aria-label') || b.className).slice(0, 30) + ' ' + Math.round(alto(b)) + 'px'); })()`)) piccoli.add(`${schermo} ${dove}: ${b}`); };
const apri = async (salvataggio) => {
  await cdp('Page.navigate', { url: sito }); await aspetta('la pagina', `document.readyState === 'complete'`);
  await valuta(`localStorage.clear(); ${salvataggio ? `localStorage.setItem('cdv-compagnia', ${JSON.stringify(salvataggio)});` : ''} 1`);
  await cdp('Page.reload'); await dorme(300); await aspetta('il menù principale', `!!document.querySelector('[data-via]')`);
};

// ---------------------------------------------------------------- i percorsi
const percorsi = {
  'fondazione': async () => { await apri(null); await tocca('Fonda una compagnia'); await aspetta('«Fonda la compagnia»', vede('Fonda la compagnia')); await misura('fondazione'); },
  'città': async () => { await apri(salvataggi.citta()); await misura('menù'); await tocca('Continua'); await aspetta('il foglio della città', vede('In città')); await misura('città');
    await aspetta('la città senza i riquadri degli uomini', `!document.querySelector('.gente') && !document.querySelector('[data-scheda]')`);
    await tocca('Inventario'); await aspetta('l’inventario', vede('Inventario')); await misura('inventario in città'); await tocca('Indietro'); await aspetta('il ritorno in città', vede('In città')); },
  'incontro, battaglia, vittoria': async () => {
    await apri(salvataggi.incontro()); await tocca('Continua'); await aspetta('l’incontro', vede('Attaccare')); await misura('incontro');
    await tocca('Attaccare'); await aspetta('«Alle armi!»', vede('Alle armi!')); await misura('alle armi');
    await tocca('In campo'); await aspetta('la battaglia', `!document.querySelector('#alto').hidden && document.querySelector('#alto').innerText.trim().length > 0`); await dorme(500); await misura('battaglia');
    await valuta(`document.querySelector('#apri-menu').click()`); await tocca('Vinci subito');
    await aspetta('«Vittoria»', vede('Vittoria'), 20000); await misura('resoconto');
    for (let i = 0; i < 4 && !(await valuta(vede('Che si fa oggi?') + ` || !!document.querySelector('#viaggio:not([hidden])')`)); i++) {
      if (await valuta(vede('Lascia il resto'))) { await misura('bottino'); await tocca('Lascia il resto'); } else await valuta(`document.querySelector('.foglio [data-ok]')?.click()`);
      await dorme(400);
    }
    await aspetta('la mappa dopo la battaglia', `!!document.querySelector('#viaggio:not([hidden])') || ${vede('Che si fa oggi?')}`);
  },
  'evento': async () => { const s = salvataggi.evento(); if (!s) throw new Error('nessun evento in 2000 turni sulla mappa');
    await apri(s); await tocca('Continua'); await aspetta('le scelte dell’evento', `!!document.querySelector('.foglio [data-s]:not([disabled])')`); await misura('evento');
    await valuta(`document.querySelector('.foglio [data-s]:not([disabled])').click()`); await dorme(300);
    await aspetta('il seguito dell’evento', `!document.querySelector('.foglio [data-s]')`); },
};
const schermi = { verticale: [412, 840], orizzontale: [915, 412] };
let falliti = 0, fatti = 0, schermo = '';
try {
  for (const [nome, [w, h]] of Object.entries(schermi)) {
    schermo = nome; await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
    for (const [p, f] of Object.entries(percorsi)) { if (process.argv[2] && !p.includes(process.argv[2])) continue;
      errori.length = 0; fatti++;
      try { await f(); if (errori.length) throw new Error('errore nella pagina'); console.log(`  ok  ${nome}: ${p}`); }
      catch (e) { falliti++; console.log(`  NO  ${nome}: ${p}: ${e.message}${errori.length ? '\n      ' + [...new Set(errori)].join('\n      ') : ''}`); }
    }
  }
} finally { ws.close(); ch.kill(); server.close(); setTimeout(() => { try { fs.rmSync(profilo, { recursive: true, force: true }); } catch { /* Chrome a volte tiene i file ancora un attimo */ } }, 500); }
if (piccoli.size) console.log(`Tasti sotto i 44px (da guardare, non fanno fallire):\n  ${[...piccoli].join('\n  ')}`);
console.log(`${fatti} percorsi, ${falliti} falliti`);
process.exitCode = falliti ? 1 : 0;
