// Impacchetta tutto il gioco in un solo file, unico/compagnia-di-ventura.html: si apre anche con un doppio clic.
import fs from 'fs';
const leggi = (p) => fs.readFileSync(p, 'utf8'), b64 = (p, t) => `data:${t};base64,${fs.readFileSync(p).toString('base64')}`;
const sciogli = (s) => s.replace(/^import .*$/gm, '').replace(/^export (let|const|function|async function|class) /gm, '$1 ');
const nomi = (s) => [...s.matchAll(/^export (?:let|const|function|async function|class) (\w+)(.*)$/gm)].flatMap((m) => [m[1], ...[...m[2].matchAll(/, ([A-Z]\w+) = /g)].map((x) => x[1])]);
const modulo = (n, f, prima = '') => { const s = leggi(f); return `const ${n} = (() => {\n${prima}${sciogli(s)}\nreturn { ${nomi(s).map((x) => `get ${x}() { return ${x}; }`).join(', ')} };\n})();\n`; };
// le schermate si importano a vicenda: vanno in un solo blocco, in quest'ordine (prima le parti comuni)
const SCHERMATE = ['js/schermi.js', 'js/accampamento.js', 'js/carta.js', 'js/gioco.js'];
const pacco = {};
for (const p of JSON.parse(leggi('elenco.json'))) { if (p.startsWith('dati/')) pacco[p] = JSON.parse(leggi(p)); else if (/^grafica\/(campo|icone|pedine)/.test(p)) pacco[p] = b64(p, p.endsWith('.svg') ? 'image/svg+xml' : 'image/webp'); }
const css = leggi('stile.css').replace(/url\((caratteri\/[^)]+)\)/g, (_, p) => `url(${b64(p, 'font/woff2')})`);
const js = `globalThis.PACCO = ${JSON.stringify(pacco)};\n` + modulo('T', 'js/testi.js') + modulo('RG', 'js/regole.js') + modulo('D', 'js/disegno.js', 'const { vicino, figura, datiPezzo } = RG;\n').replace(/\bDATI\b/g, 'RG.DATI').replace(/const RG = \(/, 'const RG = (').replace(/RG\.RG\./g, 'RG.') + modulo('M', 'js/mondo.js').replace(/\bDATI\b/g, 'RG.DATI') + modulo('C', 'js/compagnia.js', 'const { figura, datiPezzo } = RG;\n').replace(/\bDATI\b/g, 'RG.DATI') + `(() => {\n${SCHERMATE.map((f) => sciogli(leggi(f))).join('\n')}\n})();`;
const html = leggi('index.html').replace('<link rel="stylesheet" href="stile.css">', () => `<style>\n${css}</style>`).replace(/<link rel="manifest"[^>]*>\n/, '').replace(/href="(grafica\/app\/[^"]+)"/g, (_, p) => `href="${b64(p, 'image/png')}"`)
  .replace('<script type="module" src="js/gioco.js"></script>', () => `<script>\n${js.replace(/<\/script/g, '<\\/script')}\n</script>`);
fs.mkdirSync('unico', { recursive: true }); fs.writeFileSync('unico/compagnia-di-ventura.html', html); console.log(`${(html.length / 1e6).toFixed(2)} MB`);
