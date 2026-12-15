// Regole della battaglia. Nessuna grafica qui dentro: ogni cosa che succede finisce in "eventi".
export let DATI = {};
export function imposta(d) { DATI = d; }

// ---------------------------------------------------------------- esagoni (colonne dispari abbassate)
const PARI = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [0, 1]];
const DISPARI = [[1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const K = (c) => c[0] + ',' + c[1];
export const C = (k) => k.split(',').map(Number);
export const uguali = (a, b) => a[0] === b[0] && a[1] === b[1];
export function vicino(c, d) { const v = (c[0] & 1 ? DISPARI : PARI)[((d % 6) + 6) % 6]; return [c[0] + v[0], c[1] + v[1]]; }
export const vicini = (c) => [0, 1, 2, 3, 4, 5].map((d) => vicino(c, d));
export function distanza(a, b) {
  const r = (c) => c[1] - (c[0] - (c[0] & 1)) / 2, dq = a[0] - b[0], dr = r(a) - r(b);
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}
export const direzione = (a, b) => [0, 1, 2, 3, 4, 5].findIndex((d) => uguali(vicino(a, d), b));

// ---------------------------------------------------------------- un uomo
export const PA_MAX = 9, RECUPERO = 15;
export class Uomo {
  constructor(id, squadra, cella) {
    const d = DATI.unita[id], p = (g, k) => (k ? DATI.protezioni[g][k] : {});
    const c = p('corpi', d.corpo), e = p('elmi', d.elmo), s = p('scudi', d.scudo);
    Object.assign(this, { id, squadra, cella, d, nome: d.nome, livello: d.livello, vita: d.vita, vitaMax: d.vita, iniziativa: d.iniziativa - (c.peso || 0) - (e.peso || 0), mischia: d.mischia, tiro: d.tiro, difesa: d.difesa });
    this.corpo = this.corpoMax = c.armatura || 0; this.testa = this.testaMax = e.armatura || 0;
    this.scudo = this.scudoMax = s.tenuta || 0; this.difesaScudo = s.difesa || 0;
    this.faticaMax = d.fatica - (c.peso || 0) - (e.peso || 0) - (s.peso || 0);
    this.fatica = 0; this.pa = PA_MAX; this.arma = DATI.armi[d.arma]; this.armaId = d.arma;
    this.carica = true; this.stordito = this.scudoAlto = this.muro = this.atteso = false;
  }
  get vivo() { return this.vita > 0; }
  get daTiro() { return !!this.arma.distanza; }
  get prontezza() { return this.iniziativa - this.fatica / 2; }
  get difesaTotale() { return this.difesa + (this.scudo > 0 ? this.difesaScudo * (this.scudoAlto ? 2 : 1) : 0) - (this.stordito ? 15 : 0); }
  get colpoBase() { return this.daTiro ? '' : this.arma.abilita[0]; }
  abilita() {
    const a = this.arma.abilita.filter((x) => !((x === 'tiro' && !this.carica) || (x === 'ricarica' && this.carica)));
    if (this.scudo > 0) a.push('spinta', 'scudo_alto');
    return a;
  }
  /** Perche' adesso non si puo' usare. Vuoto se si puo'. */
  impedimento(id) {
    const a = DATI.abilita[id];
    if (this.pa < a.pa) return `Servono ${a.pa} punti azione`;
    if (this.fatica + a.fatica > this.faticaMax) return 'È troppo stanco';
    if ((id === 'scudo_alto' && this.scudoAlto) || (id === 'muro_lance' && this.muro)) return 'È già in guardia';
    return '';
  }
}

// ---------------------------------------------------------------- la battaglia
const COSTO = { erba: 2, fango: 3, bosco: 3 }, STANCA = { erba: 2, fango: 4, bosco: 3 };
const TIPO = { f: 'fango', b: 'bosco', B: 'bosco', r: 'masso' };
function dado(seme) { let a = seme >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Battaglia {
  constructor(mappa, seme = (Math.random() * 2 ** 32) >>> 0, difficolta = 'normale') {
    const m = DATI.mappe[mappa];
    this.mappa = mappa; this.nome = m.nome; this.seme = seme; this.rnd = dado(seme); this.caselle = new Map(); this.round = 0; this.vincitore = -1; this.eventi = []; this.ordine = [];
    m.righe.forEach((r, y) => [...r].forEach((t, x) => this.caselle.set(K([x, y]), { tipo: TIPO[t] || 'erba', alt: t === '^' || t === 'B' ? 1 : 0 })));
    this.uomini = [...m.noi.map((u) => new Uomo(u[0], 0, [u[1], u[2]])), ...m.loro.map((u) => new Uomo(u[0], 1, [u[1], u[2]]))];
    const k = DATI.difficolta[difficolta].nemici; this.difficolta = difficolta;
    for (const u of this.uomini) if (u.squadra) { u.mischia += k; u.tiro += k; u.difesa += k; }
  }
  inizia() { this._round(); }
  caso(a, b) { return a + Math.floor(this.rnd() * (b - a + 1)); }
  ev(t, d) { this.eventi.push({ t, ...d }); return this.eventi[this.eventi.length - 1]; }
  prendi() { const e = this.eventi; this.eventi = []; return e; }

  cas(c) { return this.caselle.get(K(c)); }
  chi(c) { return this.uomini.find((u) => u.vivo && uguali(u.cella, c)); }
  libera(c) { const k = this.cas(c); return !!k && k.tipo !== 'masso' && !this.chi(c); }
  vivi(s) { return this.uomini.filter((u) => u.vivo && u.squadra === s); }
  /** Nemici che dal loro posto minacciano la casella c. */
  minacce(c, u) { return vicini(c).map((v) => this.chi(v)).filter((n) => n && n.squadra !== u.squadra && !n.stordito && n.colpoBase); }
  costo(da, a) { return COSTO[this.cas(a).tipo] + (this.cas(a).alt > this.cas(da).alt ? 1 : 0); }
  stanca(da, a) { return STANCA[this.cas(a).tipo] + (this.cas(a).alt > this.cas(da).alt ? 2 : 0); }

  /** Map "x,y" -> {pa, fatica, da, c}. Con senzaLimiti ignora punti azione e fatica. */
  raggiungibili(u, senzaLimiti = false) {
    const e = new Map([[K(u.cella), { pa: 0, fatica: 0, da: null, c: u.cella }]]), coda = [u.cella];
    while (coda.length) {
      let i = 0; coda.forEach((c, j) => { if (e.get(K(c)).pa < e.get(K(coda[i])).pa) i = j; });
      const c = coda.splice(i, 1)[0], q = e.get(K(c));
      for (const n of vicini(c)) {
        if (!this.libera(n)) continue;
        const pa = q.pa + this.costo(c, n), fatica = q.fatica + this.stanca(c, n);
        if (!senzaLimiti && (pa > u.pa || u.fatica + fatica > u.faticaMax)) continue;
        const v = e.get(K(n)); if (!v || pa < v.pa) { e.set(K(n), { pa, fatica, da: c, c: n }); if (!coda.some((x) => uguali(x, n))) coda.push(n); }
      }
    }
    return e;
  }
  percorso(e, fine) { const v = []; let q = e.get(K(fine)); while (q && q.da) { v.unshift(q.c); q = e.get(K(q.da)); } return v; }

  aPortata(u, id, b, da = u.cella) {
    const a = DATI.abilita[id];
    if (!a.portata || b.squadra === u.squadra || !b.vivo || (a.tipo === 'spezza' && b.scudo <= 0)) return false;
    const d = distanza(da, b.cella); return d >= a.portata[0] && d <= a.portata[1];
  }
  probabilita(u, id, b, da = u.cella) {
    const a = DATI.abilita[id], motivi = [];
    if (a.tipo === 'spezza') return { p: 100, motivi };
    let v = (a.tipo === 'tiro' ? u.tiro : u.mischia) + a.mira - b.difesaTotale;
    const dh = this.cas(da).alt - this.cas(b.cella).alt;
    if (dh > 0) { v += 10; motivi.push('dall’alto +10'); } else if (dh < 0) { v -= 10; motivi.push('dal basso −10'); }
    if (a.tipo === 'tiro') {
      const l = (distanza(da, b.cella) - 2) * 3; if (l > 0) { v -= l; motivi.push(`distanza −${l}`); }
      if (this.cas(b.cella).tipo === 'bosco') { v -= 15; motivi.push('nel bosco −15'); }
    } else {
      const n = vicini(b.cella).map((c) => this.chi(c)).filter((x) => x && x !== u && x.squadra === u.squadra && !x.daTiro).length;
      if (n) { v += n * 6; motivi.push(`accerchiato +${n * 6}`); }
    }
    if (b.scudo > 0) motivi.push(`scudo −${b.difesaScudo * (b.scudoAlto ? 2 : 1)}`);
    return { p: Math.max(5, Math.min(95, v)), motivi };
  }
  danno(u, id) { const k = DATI.abilita[id].danno ?? 1; return u.arma.danno.map((x) => Math.round(x * k)); }
  bersagliArco(u, b) {
    const d = direzione(u.cella, b.cella);
    return [b, ...[-1, 1].map((k) => this.chi(vicino(u.cella, d + k))).filter((n) => n && n.squadra !== u.squadra)];
  }
  /** Casella migliore da cui usare l'abilita' su b muovendosi in questo turno. */
  avvicina(u, id, b) {
    const a = DATI.abilita[id], e = this.raggiungibili(u); let m = null;
    for (const q of e.values()) {
      if (!q.da || u.pa - q.pa < a.pa || u.fatica + q.fatica + a.fatica > u.faticaMax || !this.aPortata(u, id, b, q.c)) continue;
      const passi = this.percorso(e, q.c), v = this.probabilita(u, id, b, q.c).p - this.colpiSubiti(u, passi) * 40 - q.pa * 2;
      if (!m || v > m.v) m = { v, passi, c: q.c, pa: q.pa, fatica: q.fatica };
    }
    return m;
  }
  /** Quanti colpi gratuiti si rischiano lungo un percorso. */
  colpiSubiti(u, passi) {
    let n = 0, p = u.cella;
    for (const c of passi) { n += this.minacce(p, u).length + this.minacce(c, u).filter((m) => m.muro).length; p = c; }
    return n;
  }

  muovi(u, passi) {
    if (u !== this.attivo || this.vincitore >= 0) return false;
    for (const n of passi) {
      if (!this.libera(n) || distanza(u.cella, n) !== 1) return false;
      const c = this.costo(u.cella, n), f = this.stanca(u.cella, n);
      if (u.pa < c || u.fatica + f > u.faticaMax) return false;
      u.pa -= c; u.fatica += f; u.muro = false;
      for (const m of this.minacce(u.cella, u)) if (this._colpisci(m, m.colpoBase, u, true)) return true;
      const da = u.cella; u.cella = n; this.ev('muovi', { u, da, a: n });
      for (const m of this.minacce(n, u)) if (m.muro && this._colpisci(m, m.colpoBase, u, true)) return true;
    }
    return true;
  }
  usa(u, id, b = null) {
    if (u !== this.attivo || this.vincitore >= 0 || !u.abilita().includes(id) || u.impedimento(id)) return false;
    const a = DATI.abilita[id];
    if (a.portata && (!b || !this.aPortata(u, id, b))) return false;
    u.pa -= a.pa; u.fatica += a.fatica;
    switch (a.tipo) {
      case 'tiro': u.carica = false; this._colpisci(u, id, b); break;
      case 'arco': for (const x of this.bersagliArco(u, b)) if (x.vivo) this._colpisci(u, id, x); break;
      case 'spezza': { const d = (u.arma.contro_scudo || 12) + this.caso(-3, 5); b.scudo = Math.max(0, b.scudo - d); if (!b.scudo) b.scudoAlto = false; this.ev('scudo', { u, b, danno: d, rotto: !b.scudo }); break; }
      case 'spinta': this._spingi(u, id, b); break;
      case 'scudo_alto': u.scudoAlto = true; this.ev('stato', { u, testo: 'Scudo alto' }); break;
      case 'muro': u.muro = true; this.ev('stato', { u, testo: 'Muro di lance' }); break;
      case 'ricarica': u.carica = true; this.ev('stato', { u, testo: 'Balestra carica' }); break;
      default: this._colpisci(u, id, b);
    }
    return true;
  }
  _colpisci(u, id, b, gratis = false) {
    const a = DATI.abilita[id], w = u.arma, p = this.probabilita(u, id, b).p, tiro = this.caso(1, 100);
    const e = this.ev('colpo', { u, b, id, p, gratis, preso: tiro <= p, armatura: 0, vita: 0, testa: false, rotta: false });
    if (!e.preso) { b.fatica = Math.min(b.faticaMax, b.fatica + 2); return false; }
    e.testa = this.caso(1, 100) <= 25;
    const forza = (w.danno[0] + this.rnd() * (w.danno[1] - w.danno[0])) * (a.danno ?? 1), arm = e.testa ? b.testa : b.corpo, contro = forza * w.contro_armatura;
    const tolta = Math.min(arm, Math.round(contro)), resta = arm - tolta;
    let carne = arm > 0 ? forza * w.ignora - resta * 0.1 : forza;
    // quello che avanza dopo aver rotto l'armatura passa quasi tutto
    if (arm > 0 && !resta) carne += (Math.max(0, contro - arm) / w.contro_armatura) * (1 - w.ignora);
    if (e.testa) { carne *= 1.5; b.testa = resta; } else b.corpo = resta;
    const ferita = Math.max(arm ? 0 : 1, Math.round(carne));
    b.vita = Math.max(0, b.vita - ferita);
    Object.assign(e, { armatura: tolta, vita: ferita, rotta: arm > 0 && !resta });
    if (!b.vivo) this._muore(b);
    else if (a.tipo === 'stordisci') { b.stordito = true; b.scudoAlto = b.muro = false; this.ev('stato', { u: b, testo: 'Stordito' }); }
    return true;
  }
  _spingi(u, id, b) {
    const p = this.probabilita(u, id, b).p, a = vicino(b.cella, direzione(u.cella, b.cella)), da = b.cella;
    if (this.caso(1, 100) > p || !this.libera(a) || this.cas(a).alt > this.cas(da).alt) { this.ev('stato', { u: b, testo: 'Resiste', da: u }); return; }
    const cade = this.cas(da).alt > this.cas(a).alt;
    b.cella = a; b.scudoAlto = b.muro = false; this.ev('spinta', { u, b, da, a });
    if (cade) { const d = this.caso(8, 16); b.vita = Math.max(0, b.vita - d); this.ev('caduta', { u: b, vita: d }); if (!b.vivo) this._muore(b); }
  }
  _muore(b) {
    this.ev('morte', { u: b }); this.ordine = this.ordine.filter((x) => x !== b);
    for (const s of [0, 1]) if (!this.vivi(s).length && this.vincitore < 0) { this.vincitore = 1 - s; this.ev('fine', { vincitore: 1 - s }); }
  }

  _round() {
    this.round++; this.ordine = this.uomini.filter((u) => u.vivo); this.ordine.forEach((u) => { u.atteso = false; });
    this.ordine.sort((a, b) => b.prontezza - a.prontezza); this.ev('round', { n: this.round }); this._tocca(this.ordine[0]);
  }
  _tocca(u) {
    this.attivo = u;
    if (!u.atteso) { u.pa = PA_MAX; u.fatica = Math.max(0, u.fatica - RECUPERO); u.scudoAlto = u.muro = false; }
    if (u.stordito) { u.stordito = false; this.ev('stato', { u, testo: 'Salta il turno' }); this.fineTurno(); return; }
    this.ev('turno', { u });
  }
  _prossimo() { if (this.ordine.length) this._tocca(this.ordine[0]); else this._round(); }
  fineTurno() { if (this.vincitore >= 0) return; this.ordine = this.ordine.filter((x) => x !== this.attivo); this._prossimo(); }
  puoAttendere() { return !!this.attivo && !this.attivo.atteso && this.ordine.length > 1; }
  attendi() {
    if (!this.puoAttendere() || this.vincitore >= 0) return false;
    const u = this.attivo; u.atteso = true; this.ordine = [...this.ordine.filter((x) => x !== u), u];
    this.ev('stato', { u, testo: 'Attende' }); this._prossimo(); return true;
  }
  /** Chi muore nel proprio turno, per un colpo gratuito, cede il passo. */
  avanzaSeMorto() { if (this.vincitore < 0 && !this.attivo.vivo) this._prossimo(); }
}

// ---------------------------------------------------------------- il cervello dei nemici
export const IA = {
  /** Esegue una sola azione per l'uomo attivo. Falso quando il turno e' finito. */
  agisci(b) { const u = b.attivo, m = this.scegli(b, u); return m.fa === 'usa' ? b.usa(u, m.id, m.b) : m.fa === 'muovi' ? b.muovi(u, m.passi) : false; },
  scegli(b, u) {
    const nemici = b.vivi(1 - u.squadra), e = b.raggiungibili(u); let m = { fa: '', v: 0 };
    for (const q of e.values()) {
      const fermo = !q.da, passi = fermo ? [] : b.percorso(e, q.c), base = this.posto(b, u, q.c, nemici) - this.rischio(b, u, passi) - q.pa * 0.6;
      for (const id of u.abilita()) {
        const a = DATI.abilita[id]; if (!a.portata || a.pa > u.pa - q.pa || u.fatica + q.fatica + a.fatica > u.faticaMax) continue;
        for (const n of nemici) if (b.aPortata(u, id, n, q.c)) { const v = this.voto(b, u, id, n, q.c) + base; if (v > m.v) m = fermo ? { fa: 'usa', id, b: n, v } : { fa: 'muovi', passi, v }; }
      }
    }
    if (m.fa) return m;
    const puo = (id) => u.abilita().includes(id) && !u.impedimento(id);
    if (puo('ricarica')) return { fa: 'usa', id: 'ricarica' };
    if (u.daTiro) return this.arretra(b, u, e, nemici);
    const vic = Math.min(...nemici.map((n) => distanza(u.cella, n.cella)));
    if (vic > 1) { const av = this.avanza(b, u, e, nemici); if (av) return av; }
    for (const id of ['muro_lance', 'scudo_alto']) if (puo(id) && vic <= 3 && u.fatica < u.faticaMax * 0.6) return { fa: 'usa', id };
    return m;
  },
  voto(b, u, id, n, da) {
    const a = DATI.abilita[id], p = b.probabilita(u, id, n, da).p / 100, w = u.arma;
    if (a.tipo === 'spezza') return n.difesaScudo * (n.scudoAlto ? 2 : 1) >= 18 && u.mischia - n.difesaTotale < 40 ? 16 : 2;
    if (a.tipo === 'spinta') { const d = vicino(n.cella, direzione(da, n.cella)); return b.libera(d) ? p * (b.cas(n.cella).alt > b.cas(d).alt ? 22 : 3) : 0; }
    const [x, y] = b.danno(u, id), f = (x + y) / 2, arm = n.corpo * 0.75 + n.testa * 0.25, carne = f * w.ignora + Math.max(0, f * w.contro_armatura - arm) * 0.8;
    let v = p * (carne * 1.3 + Math.min(arm, f * w.contro_armatura) * 0.35) + (carne >= n.vita ? p * 30 : 0) + p * 12 * (1 - n.vita / n.vitaMax);
    if (a.tipo === 'stordisci' && !n.stordito) v += p * 16;
    if (a.tipo === 'arco' && uguali(da, u.cella)) v *= 0.75 * b.bersagliArco(u, n).length;
    return (v * 4) / a.pa + 4;
  },
  posto(b, u, c, nemici) {
    let v = 4 * b.cas(c).alt + (b.cas(c).tipo === 'bosco' && u.daTiro ? 3 : 0);
    for (const n of nemici) if (distanza(c, n.cella) === 1) v -= u.daTiro ? 14 : u.armaId === 'ronca' ? 5 : 0;
    return v;
  },
  rischio(b, u, passi) { let v = 0, p = u.cella; for (const c of passi) { v += b.minacce(p, u).length * 16 + b.minacce(c, u).filter((m) => m.muro).length * 9; p = c; } return v; },
  avanza(b, u, e, nemici) {
    const tutto = b.raggiungibili(u, true); let meta = null;
    for (const n of nemici) for (const v of vicini(n.cella)) { const q = tutto.get(K(v)); if (q && (!meta || q.pa < meta.pa)) meta = q; }
    if (!meta || !meta.da) return null;
    let fin = null; for (const c of b.percorso(tutto, meta.c)) { if (!e.has(K(c)) || this.rischio(b, u, b.percorso(e, c)) > 10) break; fin = c; }
    return fin && { fa: 'muovi', passi: b.percorso(e, fin) };
  },
  arretra(b, u, e, nemici) {
    const q = (c) => -Math.abs(Math.min(...nemici.map((n) => distanza(c, n.cella))) - 4.5) * 3 + 4 * b.cas(c).alt + (b.cas(c).tipo === 'bosco' ? 2 : 0);
    let fin = null, voto = q(u.cella) + 1;
    for (const x of e.values()) { if (!x.da) continue; const v = q(x.c) - this.rischio(b, u, b.percorso(e, x.c)) * 0.4 - x.fatica * 0.05; if (v > voto) { voto = v; fin = x.c; } }
    return fin ? { fa: 'muovi', passi: b.percorso(e, fin) } : { fa: '' };
  },
};
