import fs from 'fs'; import { fileURLToPath } from 'url'; import path from 'path';
import * as R from '../js/regole.js';
import * as C from '../js/compagnia.js';
const qui = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const DATI = Object.fromEntries(['abilita', 'armi', 'protezioni', 'unita', 'mappe', 'difficolta', 'morale', 'compagnia', 'arti'].map((n) => [n, JSON.parse(fs.readFileSync(`${qui}/dati/${n}.json`))])); R.imposta(DATI);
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
// ---- la compagnia tra le battaglie
const gioca = (b) => { b.inizia(); let g = 0; while (b.vincitore < 0 && g++ < 5000) { if (!R.IA.agisci(b) && b.attivo.inCampo) b.fineTurno(); b.avanzaSeMorto(); b.prendi(); } return b; };
ok(DATI.compagnia.fondatori.every((id) => DATI.unita[id]), 'fondatori esistenti');
for (const d of Object.values(DATI.difficolta)) ok(d.caduti.morte + d.caduti.permanente <= 100, 'caduti: percentuali sensate in ' + d.nome);
for (const [k, f] of Object.entries(DATI.compagnia.ferite_permanenti)) ok(Object.keys(f.effetto).every((x) => ['vita', 'fatica', 'iniziativa', 'mischia', 'tiro', 'difesa', 'coraggio'].includes(x)), 'ferita ' + k);
{
  const s = C.nuova('normale', 'berta', 11); ok(s.uomini.length === 5 && s.eroe === 'berta' && s.giorno === 1 && C.pronti(s).length === 5, 'compagnia nuova'); ok(C.nuova('normale', 'nessuno', 1).eroe === 'lapo', 'eroe di riserva');
  const du = s.uomini.find((u) => u.id === 'duccio'); du.ferite.push('occhio'); du.ferita = 20; const d = C.perBattaglia(du);
  ok(d.tiro === DATI.unita.duccio.tiro - 12 && d.ferita === 20 && du.tiro === DATI.unita.duccio.tiro, 'ferite permanenti in campo, scheda intatta');
  const b = new R.Battaglia('guado', 3, 'normale', C.schieramento(s, 'guado')), u = b.uomini.find((x) => x.id === 'duccio');
  ok(b.vivi(0).length === 5 && u.vita === u.vitaMax - 20 && u.tiro === d.tiro, 'in campo con la compagnia'); ok(R.uguali(b.uomini[0].cella, [DATI.mappe.guado.noi[0][1], DATI.mappe.guado.noi[0][2]]), 'nei posti della mappa');
  s.uomini[0].letto = 2; s.uomini[1].letto = 1; ok(new R.Battaglia('poggio', 1, 'normale', C.schieramento(s, 'poggio')).vivi(0).length === 3, 'chi e’ a letto non combatte');
  const g = C.passaGiorno(s); ok(s.giorno === 2 && s.uomini[0].letto === 1 && !s.uomini[1].letto && g.guariti.length === 1 && du.ferita === 20 - DATI.compagnia.vita_al_giorno, 'un giorno passa');
  C.passaGiorno(s, true); ok(!s.uomini[0].letto && du.ferita === 0, 'riposando si guarisce prima');
  ok(JSON.stringify(C.carica(C.salva(s))) === JSON.stringify(s), 'salvataggio salvato e riletto uguale');
  let rotto = 0; for (const t of ['', 'ciao', '{}', JSON.stringify({ ...s, versione: C.VERSIONE + 1 }), JSON.stringify({ ...s, uomini: [{ ...s.uomini[0], arma: 'bombarda' }] }), JSON.stringify({ ...s, uomini: [s.uomini[0], s.uomini[0]] })]) { try { C.carica(t); } catch { rotto++; } } ok(rotto === 6, 'salvataggi rovinati rifiutati');
  const c1 = C.carica(C.salva(s)), c2 = C.carica(C.salva(s)); ok(C.preparaBattaglia(c1, 'guado').seme === C.preparaBattaglia(c2, 'guado').seme && C.preparaBattaglia(c1, 'nessuna') === null, 'la battaglia preparata e’ sempre la stessa');
  for (let i = 0; i < 50; i++) C.passaGiorno(s, true); ok(s.registro.length === DATI.compagnia.registro_max, 'registro limitato');
}
{ // chi cade, per difficolta'
  const prova = (df, seme) => { const s = C.nuova(df, 'lapo', seme), b = new R.Battaglia('guado', seme, df, C.schieramento(s, 'guado')), [a, z, w] = b.vivi(0); a.vita = 0; z.fuori = true; w.vita -= 10; b.vincitore = 0; return { s, r: C.dopoBattaglia(s, b), b }; };
  const conta = {}; for (const df of Object.keys(DATI.difficolta)) { conta[df] = { morto: 0, segnato: 0 }; for (let i = 1; i <= 200; i++) { const { r } = prova(df, i); conta[df][r.uomini[0].esito] = (conta[df][r.uomini[0].esito] || 0) + 1; } }
  ok(!conta.facile.morto && !conta.facile.segnato, 'a Facile chi cade resta solo ferito'); ok(!conta.normale.morto && conta.normale.segnato > 20, `a Normale si resta segnati (${conta.normale.segnato}) ma non si muore`); ok(conta.dura.morto > 30, `a Dura si muore (${conta.dura.morto})`);
  const { s, r } = prova('normale', 4), [a, z, w] = r.uomini;
  ok(z.esito === 'scappato' && w.esito === 'ferito' && a.letto > 0 && s.uomini[0].letto === a.letto && r.fiorini > 0 && s.fiorini === DATI.compagnia.fiorini_iniziali + r.fiorini && s.giorno === 2 && s.vinte === 1, 'resoconto della battaglia');
  ok(C.esito(a) && C.esito(w).includes('/'), 'esiti in parole');
  DATI.difficolta.prova = { nome: 'Prova', nemici: 0, caduti: { morte: 100, permanente: 0 }, eroe_fine: true }; const t = C.nuova('prova', 'lapo', 1), b = new R.Battaglia('guado', 1, 'prova', C.schieramento(t, 'guado')); b.uomini[0].vita = 0; b.vincitore = 1; const f0 = t.fiorini, q = C.dopoBattaglia(t, b);
  ok(q.uomini[0].esito === 'morto' && t.uomini.length === 4 && t.caduti.length === 1 && t.finita && q.fine && t.fiorini < f0 && t.giorno === 1, 'a Dura, morto l’eroe, la compagnia si scioglie'); ok(C.preparaBattaglia(t, 'guado') === null, 'compagnia sciolta: niente battaglie'); delete DATI.difficolta.prova;
}
{ // esperienza, arti e talenti
  const FATTI = Object.keys(new R.Uomo('lapo', 0, [0, 0]).fatti), ids = new Set();
  for (const [k, a] of Object.entries(DATI.arti)) {
    ok(a.nome && a.ogni > 0 && Object.keys(a.pratica).every((x) => FATTI.includes(x)) && Object.keys(a.effetto).every((x) => C.NOMI[x]) && (a.armi || []).every((x) => DATI.armi[x]), 'arte ' + k);
    for (const [so, v] of Object.entries(a.talenti)) { ok(+so > 0 && v.length === 2 && v.every((t) => t.id && t.nome && Object.keys(t.effetto).every((x) => C.NOMI[x])), `talenti ${k} ${so}`); v.forEach((t) => { ok(!ids.has(t.id), 'talento unico ' + t.id); ids.add(t.id); }); }
  }
  ok(Object.keys(DATI.armi).every((w) => Object.values(DATI.arti).some((a) => a.armi?.includes(w))), 'ogni arma ha la sua arte');
  // le regole contano i fatti: i colpi a segno sono quelli raccontati
  let pari = true; for (let i = 1; i <= 20; i++) { const b = new R.Battaglia('guado', i); b.inizia(); const presi = {}; let g = 0; while (b.vincitore < 0 && g++ < 5000) { if (!R.IA.agisci(b) && b.attivo.inCampo) b.fineTurno(); b.avanzaSeMorto(); for (const x of b.prendi()) { if (x.t === 'colpo' && x.preso) presi[x.u.id] = (presi[x.u.id] || 0) + 1; if (x.t === 'scudo') presi[x.u.id] = (presi[x.u.id] || 0) + 1; } } for (const u of b.uomini) if (u.fatti.colpi !== (presi[u.id] || 0)) pari = false; if (!b.uomini.some((u) => u.fatti.passi > 0)) pari = false; }
  ok(pari, 'i fatti contati sono quelli successi');
  const forte = new R.Uomo('lapo', 0, [0, 0], { ...DATI.unita.lapo, danno: 50, difesaScudo: 4, tenutaScudo: 10 }), z = new R.Battaglia('guado', 1), base = z.danno(new R.Uomo('lapo', 0, [0, 0]), 'fendente');
  ok(z.danno(forte, 'fendente')[1] === Math.round(base[1] * 1.5) && forte.difesaScudo === DATI.protezioni.scudi.scudo_torre.difesa + 4 && forte.scudoMax === DATI.protezioni.scudi.scudo_torre.tenuta + 10, 'talenti di danno e di scudo in campo');
  const s = C.nuova('normale', 'lapo', 3), b = new R.Battaglia('guado', 3, 'normale', C.schieramento(s, 'guado')), [la, du] = b.uomini; Object.assign(la.fatti, { colpi: 8, mancati: 2, uccisi: 1 }); Object.assign(du.fatti, { colpi: 40, uccisi: 5, muri: 1 }); b.vincitore = 0;
  const r = C.dopoBattaglia(s, b), L = s.uomini[0], Du = s.uomini[1], E = DATI.compagnia.esperienza;
  ok(L.arti.spada === 8 * 3 + 2 + 4 && L.arti.comando === 1 && !L.arti.aste && r.uomini[0].esperienza === E.battaglia + E.vittoria + 8 * E.colpo + E.uccisione, 'esperienza e arti dai fatti');
  ok(L.scelte.length === 1 && L.scelte[0].tipo === 'talento' && C.proposta(L).voci.length === 2, 'soglia passata: un talento da scegliere');
  ok(Du.livello > DATI.unita.duccio.livello && Du.scelte.some((c) => c.tipo === 'livello') && r.uomini[1].livelli === Du.livello - DATI.unita.duccio.livello && Du.esperienza < C.serve(Du), 'si sale di livello');
  const m0 = C.perBattaglia(L).mischia; ok(C.scegliProposta(s, 'lapo', 1) && L.talenti[0] === 'fendente_rapido' && C.perBattaglia(L).mischia === m0 + 4 && !L.scelte.length, 'il talento scelto vale in campo');
  L.arma = 'mazza'; ok(C.perBattaglia(L).mischia === DATI.unita.lapo.mischia, 'con un’altra arma arte e talenti non valgono'); L.arma = 'spada';
  const lv = Du.scelte.find((c) => c.tipo === 'livello'); while (Du.scelte[0] !== lv) C.scegliProposta(s, 'duccio', 0); const [[st, val]] = Object.entries(lv.opzioni[0]), prima = Du[st]; ok(C.scegliProposta(s, 'duccio', 0) && Du[st] === prima + val, 'aumento di livello per sempre');
  ok(!C.scegliProposta(s, 'lapo', 0) && !C.scegliProposta(s, 'nessuno', 0), 'senza scelte non si sceglie');
  const vecchio = JSON.parse(C.salva(s)); vecchio.versione = 1; for (const u of vecchio.uomini) { delete u.esperienza; delete u.arti; delete u.talenti; delete u.scelte; }
  const nuovo = C.carica(JSON.stringify(vecchio)); ok(nuovo.versione === C.VERSIONE && nuovo.uomini.every((u) => u.esperienza === 0 && !u.talenti.length && !u.scelte.length), 'salvataggio della versione 1 portato alla 2');
  const strano = JSON.parse(C.salva(s)); strano.uomini[0].talenti.push('sparito'); strano.uomini[0].arti.magia = 5; const q = C.carica(JSON.stringify(strano)); ok(!q.uomini[0].talenti.includes('sparito') && !q.uomini[0].arti.magia, 'talenti e arti spariti dai dati si lasciano cadere');
}
console.log(`${n} controlli, ${no} falliti`);
{ // campagne simulate: venti giorni, si combatte se almeno quattro sono in piedi, se no si riposa; si sceglie sempre la prima proposta
  const K = Math.max(10, Math.round((+(process.argv[2] || 300)) / 10));
  for (const df of Object.keys(DATI.difficolta)) {
    let bat = 0, vin = 0, morti = 0, segni = 0, oro = 0, sciolte = 0, forze = 0, ferme = 0, liv = 0, tal = 0;
    for (let i = 0; i < K; i++) { const s = C.nuova(df, 'lapo', i + 1); while (s.giorno <= 20 && !s.finita) { for (const u of s.uomini) while (u.scelte.length) { if (u.scelte[0].tipo === 'livello') liv++; else tal++; C.scegliProposta(s, u.id, 0); } if (C.pronti(s).length >= 4) { const m = mappe[s.giorno % mappe.length], p = C.preparaBattaglia(s, m), b = gioca(new R.Battaglia(m, p.seme, df, C.schieramento(s, m))); if (b.vincitore < 0) { ferme++; b.vincitore = 1; } bat++; vin += b.vincitore === 0; C.dopoBattaglia(s, b); } else C.passaGiorno(s, true); }
      morti += s.caduti.length; segni += s.uomini.reduce((t, u) => t + u.ferite.length, 0); oro += s.fiorini; sciolte += !!s.finita; forze += C.pronti(s).length; }
    console.log(`campagna ${df}: ${(bat / K).toFixed(1)} battaglie in 20 giorni, vinte ${((100 * vin) / bat).toFixed(0)}%, morti ${(morti / K).toFixed(1)}, ferite permanenti ${(segni / K).toFixed(1)}, fiorini ${Math.round(oro / K)}, sciolte ${sciolte}/${K}, in piedi alla fine ${(forze / K).toFixed(1)}, livelli presi ${(liv / K).toFixed(1)}, talenti ${(tal / K).toFixed(1)}, bloccate ${ferme}`);
  }
}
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
