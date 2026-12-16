// Rigenera elenco.json, la lista dei file da tenere fuori linea. Da lanciare quando si aggiungono file.
import fs from 'fs';
const v = ['index.html', 'stile.css', 'manifest.webmanifest'];
const gira = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${f.name}`; if (f.isDirectory()) gira(p); else if (/\.(js|json|webp|png|svg|woff2)$/.test(p)) v.push(p); } };
['js', 'dati', 'caratteri', 'grafica'].forEach(gira);
fs.writeFileSync('elenco.json', JSON.stringify(v.sort(), null, 1) + '\n'); console.log(v.length + ' file');
