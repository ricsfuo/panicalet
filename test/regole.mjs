import fs from 'fs'; import { fileURLToPath } from 'url'; import path from 'path';
import * as R from '../js/regole.js';
const qui = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const DATI = Object.fromEntries(['abilita', 'armi', 'protezioni', 'unita', 'mappe', 'difficolta', 'morale'].map((n) => [n, JSON.parse(fs.readFileSync(`${qui}/dati/${n}.json`))])); R.imposta(DATI);
let n = 0, no = 0; const ok = (v, t) => { n++; if (!v) { no++; console.log('  NO  ' + t); } }; const c_ = (f) => fs.existsSync(`${qui}/grafica/${f}.webp`);
for (const c of [[4, 4], [5, 4]]) for (let d = 0; d < 6; d++) { const v = R.vicino(c, d); ok(R.distanza(c, v) === 1, 'vicino a 1'); ok(R.uguali(R.vicino(v, d + 3), c), 'direzione opposta'); ok(R.direzione(c, v) === d, 'direzione'); }
ok(R.distanza([0, 0], [4, 0]) === 4 && R.distanza([2, 1], [2, 6]) === 5, 'distanze');
for (const [k, d] of Object.entries(DATI.unita)) { ok(DATI.armi[d.arma], k + ' arma'); for (const [g, id, f] of [['corpi', d.corpo, 'corpo_'], ['elmi', d.elmo, 'elmo_'], ['scudi', d.scudo, 'scudo_']]) if (id) { ok(DATI.protezioni[g][id], `${k} ${id}`); ok(c_('pedine/' + f + id), 'disegno ' + f + id); } ok(c_('pedine/testa_' + d.volto) && c_('pedine/capelli_' + d.volto), 'volto ' + k); }
for (const [k, a] of Object.entries(DATI.armi)) { ok(c_('pedine/arma_' + k), 'arma ' + k); a.abilita.forEach((x) => ok(DATI.abilita[x], x)); }
for (const a of Object.values(DATI.abilita)) ok(c_('icone/' + a.icona), 'icona ' + a.icona);
const mappe = Object.keys(DATI.mappe).filter((k) => k !== 'leggenda');
for (const m of mappe) { ok(new Set(DATI.mappe[m].righe.map((r) => r.length)).size === 1, 'righe ' + m); const b = new R.Battaglia(m, 1), s = new Set(); for (const u of b.uomini) { ok(b.cas(u.cella)?.tipo !== 'masso' && b.cas(u.cella) && !s.has(R.K(u.cella)), `${u.nome} in ${m}`); s.add(R.K(u.cella)); } const q = b.raggiungibili(b.uomini[0], true); ok(b.vivi(1).every((u) => R.vicini(u.cella).some((v) => q.has(R.K(v)))), 'nemici raggiungibili in ' + m); }
const tocca = (b, id) => { const u = b.uomini.find((x) => x.id === id); b.attivo = u; u.pa = 9; u.fatica = 0; return u; };
const b = new R.Battaglia('guado', 7); b.inizia(); const lapo = tocca(b, 'lapo'); lapo.cella = [4, 4]; const e = b.raggiungibili(lapo);
ok([...e.values()].every((q) => q.pa <= 9), 'entro i punti azione'); ok(!e.has('7,5'), 'massi chiusi');
ok(b.muovi(lapo, [[5, 3]]) && R.uguali(lapo.cella, [5, 3]), 'un passo'); ok(!b.muovi(lapo, [[9, 3]]), 'niente salti');
const m = b.uomini.find((u) => u.id === 'masnadiero'); m.cella = [6, 4]; const berta = tocca(b, 'berta'); berta.cella = [6, 3]; const pr = m.scudo;
ok(b.usa(berta, 'spezza', m) && m.scudo < pr && berta.pa === 5 && berta.fatica === 15, 'spezza scudo e costi'); m.scudo = 0; ok(!b.usa(berta, 'spezza', m) && !m.abilita().includes('scudo_alto'), 'senza scudo');
m.stordito = true; ok(!b.minacce([5, 3], lapo).includes(m), 'stordito non minaccia'); m.stordito = false; ok(b.minacce([5, 3], lapo).includes(m), 'minaccia');
const vanni = tocca(b, 'vanni'); ok(b.usa(vanni, 'tiro', m) && !vanni.carica && vanni.abilita().includes('ricarica'), 'tiro'); if (m.vivo) { ok(b.usa(vanni, 'ricarica') && vanni.carica, 'ricarica'); ok(!b.usa(vanni, 'tiro', m), 'punti finiti'); }
for (let i = 0; i < 600; i++) { const z = new R.Battaglia('guado', i); z.inizia(); const a = tocca(z, ['lapo', 'berta', 'ubaldo'][i % 3]), d = z.uomini[5 + (i % 5)]; a.cella = [6, 4]; d.cella = [7, 3]; const s = d.corpo + d.testa, p = z.probabilita(a, a.arma.abilita[0], d).p; z.usa(a, a.arma.abilita[0], d); ok(d.vita >= 0 && d.corpo >= 0 && d.testa >= 0 && d.corpo + d.testa <= s && p >= 5 && p <= 95, 'valori sensati'); }
{ // la percentuale mostrata e' quella vera
  let c = 0, t = 0, p = 0; for (let i = 0; i < 4000; i++) { const z = new R.Battaglia('guado', i * 7 + 1); z.inizia(); const a = tocca(z, 'lapo'), d = z.uomini[6]; a.cella = [6, 4]; d.cella = [7, 3]; p = z.probabilita(a, 'fendente', d).p; z.prendi(); z.usa(a, 'fendente', d); c += z.prendi().find((x) => x.t === 'colpo').preso; t++; } ok(Math.abs((100 * c) / t - p) < 2.5, `percentuale onesta: ${((100 * c) / t).toFixed(1)} contro ${p}`); }
{ const z = new R.Battaglia('guado', 2); z.inizia(); const l = tocca(z, 'lapo'), r = z.uomini[6]; r.cella = [6, 3]; l.cella = [5, 3]; z.prendi(); z.muovi(l, [[4, 4]].filter((c) => z.libera(c)).length ? [[4, 4]] : [R.vicini([5, 3]).find((c) => z.libera(c))]); ok(z.prendi().some((x) => x.t === 'colpo' && x.gratis), 'chi scappa rischia un colpo'); }
const w = new R.Battaglia('poggio', 3); w.inizia(); const pu = w.attivo; ok(w.attendi() && w.attivo !== pu && w.ordine.at(-1) === pu, 'attendere');
{ // morale
  const z = new R.Battaglia('guado', 5); z.inizia(); const l = tocca(z, 'lapo'), base = l.mischiaOra; l.morale = 1; ok(l.mischiaOra < base && l.difesaOra < l.difesa, 'chi e’ spezzato combatte peggio'); l.morale = 4; ok(l.mischiaOra > base, 'chi e’ fiducioso combatte meglio'); l.morale = 3;
  ok(z.fermezza(l) >= 5 && z.fermezza(l) <= 95, 'fermezza nei limiti'); const f0 = z.fermezza(l); z.uomini[5].cella = R.vicini(l.cella).find((c) => z.libera(c)); ok(z.fermezza(l) < f0, 'un nemico addosso toglie coraggio');
  z.uomini[5].morale = 0; ok(!z.minacce(l.cella, l).includes(z.uomini[5]), 'chi scappa non minaccia');
  let giu = 0, su = 0; for (let i = 0; i < 300; i++) { const y = new R.Battaglia('guado', i + 1); y.inizia(); y.uomini[3].vita = 0; y._muore(y.uomini[3], y.uomini[5]); giu += y.vivi(0).filter((u) => u.morale < 3).length; su += y.vivi(1).filter((u) => u.morale > 3).length; } ok(giu > 60 && su > 30, `una morte pesa sugli uni (${giu}) e rincuora gli altri (${su})`);
  const y = new R.Battaglia('guado', 3); y.inizia(); const v = tocca(y, 'vanni'); v.cella = [0, 4]; v.morale = 0; y._scappa(v); ok(v.fuori && v.vivo && !v.inCampo && !y.chi([0, 4]) && !y.ordine.includes(v), 'dal bordo si esce vivi');
  const k = new R.Battaglia('guado', 4); k.inizia(); const la = tocca(k, 'lapo'), du = k.uomini[1]; let ri = 0; for (let i = 0; i < 60; i++) { la.pa = 9; la.fatica = 0; du.morale = 0; k.usa(la, 'incita'); ri += du.morale > 0; } ok(ri > 25, 'incitare ferma chi scappa'); ok(!k.uomini[1].abilita().includes('incita'), 'solo i capi incitano');
}
console.log(`${n} controlli, ${no} falliti`);
// ---- equilibrio: computer contro computer
const N = +(process.argv[2] || 300);
for (const id of mappe) for (const df of ['facile', 'normale', 'dura']) {
  let vinte = 0, giri = 0, ferme = 0, sup = 0, fug = [0, 0], col = [0, 0]; const cad = {}, dan = {};
  for (let i = 0; i < N; i++) { const b = new R.Battaglia(id, i + 1, df); b.inizia(); let g = 0; while (b.vincitore < 0 && g++ < 5000) { if (!R.IA.agisci(b) && b.attivo.inCampo) b.fineTurno(); b.avanzaSeMorto(); for (const x of b.prendi()) { if (x.t === 'colpo') { col[0]++; col[1] += x.preso; dan[x.u.id] = (dan[x.u.id] || 0) + x.vita + x.armatura * 0.4; } if (x.t === 'morte') cad[x.u.id] = (cad[x.u.id] || 0) + 1; } }
    if (b.vincitore < 0) ferme++; if (b.vincitore === 0) { vinte++; sup += b.vivi(0).length; } giri += b.round; for (const u of b.uomini) if (u.fuori) fug[u.squadra]++; }
  console.log(`${id} ${df}: vinte ${((100 * vinte) / N).toFixed(0)}%, round ${(giri / N).toFixed(1)}, superstiti ${(sup / vinte).toFixed(1)}, a segno ${((100 * col[1]) / col[0]).toFixed(0)}%, bloccate ${ferme}, scappati ${(fug[0] / N).toFixed(1)} dei nostri e ${(fug[1] / N).toFixed(1)} dei loro`);
  console.log('   ' + Object.keys(DATI.unita).map((k) => `${k} ${Math.round((dan[k] || 0) / N)}/${Math.round((100 * (cad[k] || 0)) / N)}%`).join('  '));
}
process.exit(no ? 1 : 0);
