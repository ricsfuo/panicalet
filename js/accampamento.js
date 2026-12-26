// La compagnia tra una battaglia e l'altra: accampamento, mercato, inventario, reclute e la scheda di ogni uomo.
import * as RG from './regole.js';
import * as D from './disegno.js';
import * as C from './compagnia.js';
import { $, html, ricordo, foglio, primo, ritrattoDi, segno, segnaQui, avanti, indietro, daCapo, profondita, corteo, intesta } from './schermi.js';
/** Il segno di un valore della scheda, dal suo nome (Vita, Mischia...), col nome accanto. */
const DI = { corazza: 'corpo', 'armatura del corpo': 'corpo', 'armatura della testa': 'testa', 'difesa dello scudo': 'difesa', 'tenuta dello scudo': 'difesa' };
const conSegno = (k) => `${segno(DI[k.toLowerCase()] || k.toLowerCase(), k)} ${k}`;
import { nota, allaBattaglia, impostazioni, regole } from './gioco.js';
import { carta, cartaDietro, lasciaCarta } from './carta.js';
/** La compagnia salvata (null se non ce n'e'). */
export let camp = null;
export const salvaCamp = () => { C.trucca(camp); ricordo.scrivi('compagnia', C.salva(camp)); };
/** All'avvio: la compagnia salvata nel browser. Restituisce un avviso se il salvataggio non si legge. */
export function caricaSalvato() {
  const salvato = ricordo.leggi('compagnia', '');
  if (!salvato) return '';
  try { camp = C.carica(salvato); return ''; } catch (e) { return `Il salvataggio nel browser non si legge (${e.message}). Se ne hai una copia su file, caricala.`; }
}
/** Il campo per scrivere il nome della compagnia, col suo tasto accanto. */
const campoNome = (v, tasto) => `<div class="nome-comp"><input data-nome maxlength="${C.NOME_MAX}" value="${html(v)}" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="Il nome della compagnia"><button data-nome-va>${tasto}</button></div>`;
/** Il tasto Indietro in testata. Se si e' scesi piu' di un passo, accanto una ✕ che torna subito alla mappa o alla citta'. */
const indietroHtml = '<span class="tasti-indietro"><button data-ok data-indietro>Indietro</button></span>';
function legaIndietro(f) {
  const b = f.querySelector('[data-ok][data-indietro]'); b.onclick = () => indietro(accampamento);
  if (profondita() < 2) return;
  b.insertAdjacentHTML('beforebegin', `<button data-radice aria-label="${camp.citta ? 'Torna in città' : 'Torna alla mappa'}" title="${camp.citta ? 'Torna in città' : 'Torna alla mappa'}">✕</button>`);
  f.querySelector('[data-radice]').onclick = () => { daCapo(); accampamento(); };
}
/** Il menu principale, all'avvio e dal tasto Menu: il titolo, la compagnia col ritratto dell'eroe, e cosa si fa.
 *  Senza compagnia si fonda o se ne carica una da file; sciolta, se ne fonda un'altra. */
export function compagnia(avviso = '') {
  if (!camp || camp.finita) { lasciaCarta(); daCapo(() => false); }
  segnaQui(() => compagnia(), () => false);
  const viva = camp && !camp.finita, df = camp && RG.DATI.difficolta[camp.difficolta];
  const f = foglio(`<div class="frontespizio"><h2>Compagnia di ventura</h2><p>Umbria, al tempo delle compagnie</p></div>${avviso ? `<p class="male">${html(avviso)}</p>` : ''}
    ${viva ? `<div class="stemma"><i></i><div><div class="nome-riga"><h3>${html(camp.nome)}</h3><button data-rinomina>Cambia nome</button></div>
      <p class="spento">Giorno ${camp.giorno}, ${html(C.dove(camp)).replace(/^./, (c) => c.toLowerCase())}. ${camp.uomini.length === 1 ? 'Un uomo' : camp.uomini.length + ' uomini'}, ${camp.fiorini} fiorini, fama ${camp.fama} (${html(C.fama(camp).titolo.toLowerCase())}). Difficoltà ${html(df.nome).toLowerCase()}.${Object.keys(camp.trucchi || {}).length ? ' Con i trucchi.' : ''}</p></div></div>`
    : camp ? `<h3>${html(camp.nome)}</h3><p>${camp.trionfo ? `Ha vinto la guerra al giorno ${camp.giorno}.` : `La compagnia si è sciolta al giorno ${camp.giorno}.`} ${html(camp.finita)}</p>`
    : '<p>Un eroe, quattro uomini e pochi fiorini: fonda la tua compagnia di ventura e fatti un nome tra le città dell’Umbria.</p>'}
    <button class="oro grande" data-via ${viva && !camp.inBattaglia ? 'data-indietro' : ''}>${!camp ? 'Fonda una compagnia' : camp.finita ? 'Fonda una compagnia nuova' : camp.inBattaglia ? 'Torna in battaglia' : 'Continua'}</button>
    <div class="scelte oggi voci"><button data-imp><b>Impostazioni</b><span class="spento">Chi comandi, animazioni, trucchi</span></button><button data-regole><b>Come si gioca</b><span class="spento">Battaglie, città e strade in breve</span></button>${viva ? '<button data-salva><b>Salva su file</b><span class="spento">Una copia da tenere al sicuro</span></button>' : ''}<button data-carica><b>Carica da file</b><span class="spento">Riprendi una compagnia salvata</span></button></div>
    ${viva ? '<button class="lieve" data-sciogli>Sciogli la compagnia</button><p class="spento">Il gioco salva da solo nel browser, che però può cancellare i dati: ogni tanto salva su file.</p>' : ''}`);
  const e = viva && C.eroe(camp); if (e) f.querySelector('.stemma i').append(ritrattoDi(e, 120));
  f.classList.add('titolo'); f.querySelector('.frontespizio').append(corteo(viva ? [e, ...camp.uomini.filter((u) => u !== e && !u.letto)] : esempio()));
  const rn = f.querySelector('[data-rinomina]');
  if (rn) rn.onclick = () => {
    rn.parentNode.outerHTML = campoNome(camp.nome, 'Fatto'); const nome = f.querySelector('[data-nome]'); nome.focus(); nome.select();
    f.querySelector('[data-nome-va]').onclick = () => { if (C.rinomina(camp, nome.value)) { salvaCamp(); compagnia('Nome cambiato.'); } else nome.focus(); };
  };
  f.querySelector('[data-via]').onclick = () => {
    if (!camp || camp.finita) { camp = null; ricordo.togli('compagnia'); avanti(() => fondazione()); } else if (camp.inBattaglia) allaBattaglia(); else indietro(accampamento);
  };
  f.querySelector('[data-imp]').onclick = () => avanti(() => impostazioni(() => indietro(compagnia)));
  f.querySelector('[data-regole]').onclick = () => avanti(() => regole(() => indietro(compagnia)));
  f.querySelector('[data-salva]')?.addEventListener('click', esporta); f.querySelector('[data-carica]').onclick = carica;
  const sc = f.querySelector('[data-sciogli]');
  if (sc) sc.onclick = () => { if (sc.dataset.ok) { camp = null; ricordo.togli('compagnia'); compagnia(); return; } sc.dataset.ok = 1; sc.className = 'scelta'; sc.textContent = 'Tocca ancora: si perde tutto'; };
}
/** Dove si e', per la scena delle testate: la citta' (con il colore della sua parte e se e' una capitale) e il momento della giornata. */
const luogo = () => { const fz = camp.citta && RG.DATI.mondo.fazioni?.[C.fazioneDi(camp.citta)]; return { nome: camp.citta || '', colore: fz?.colore, capitale: !!fz && fz.capitale === camp.citta, ora: camp.turno }; };
/** Una compagnia d'esempio per il titolo, quando non ce n'e' una: si disegna e basta, non si salva. */
let esempioFatto = null;
const esempio = () => { if (!esempioFatto) { const s = C.nuova('normale', { volto: RG.DATI.compagnia.eroe.volti[0], tipo: Object.keys(RG.DATI.compagnia.eroe.tipi)[0], nome: 'Gentile' }, 7, 'Compagnia'), e = C.eroe(s); esempioFatto = [e, ...s.uomini.filter((u) => u !== e)]; } return esempioFatto; };
/** La fondazione, a passi: il volto (a capo scoperto), il mestiere (con la sua roba), il nome dell'eroe, poi la compagnia.
 *  Volti e mestieri si sfogliano col dito o con le frecce; Indietro (anche il gesto del telefono) torna al passo prima. */
function fondazione() {
  const E = RG.DATI.compagnia.eroe, tipi = Object.keys(E.tipi), TAPPE = ['Volto', 'Mestiere', 'Nome', 'Compagnia'];
  const aCaso = (v, ora) => { let n; do n = v[Math.floor(Math.random() * v.length)]; while (n === ora && v.length > 1); return n; };
  const s = { passo: 0, volto: E.volti[0], capelli: null, carnagione: null, tipo: tipi[0], nome: aCaso(E.nomi), comp: C.nomeACaso(), df: 'normale' };
  const SEGNI_NOMI = { vita: 'Vita', mischia: 'Mischia', tiro: 'Tiro', difesa: 'Difesa', iniziativa: 'Iniziativa', coraggio: 'Coraggio', fatica: 'Fatica' };
  const f = foglio(`<h2>Fonda la compagnia</h2><div class="tappe">${TAPPE.map((t, i) => `<button data-tappa="${i}">${t}</button>`).join('')}</div><div class="fondazione"></div>`);
  f.classList.add('titolo', 'fonda');
  const corpo = f.querySelector('.fondazione');
  // a capo scoperto e senza roba per il volto; per il resto con quella del mestiere
  const uomoDi = (nudo) => { const d = C.nuovoEroe(s); if (nudo) Object.assign(d, { corpo: 'tunica_bruna', elmo: '', scudo: '' }); return new RG.Uomo('eroe', 0, [0, 0], d); };
  const ritr = (el, nudo, lato = 200) => { const u = uomoDi(nudo); el.replaceChildren(D.ritratto(u, u, lato)); };
  /** Il mezzo busto nell'ancona: la pedina intera, tagliata sotto la cintola. */
  const busto = (el, nudo) => { const u = uomoDi(nudo), p = D.pedina(u, u), c = document.createElement('canvas'); c.width = 500; c.height = 600; c.getContext('2d').drawImage(p, 74, 50, 400, 480, 0, 0, 500, 600); el.replaceChildren(c); };
  const STAT = ['vita', 'mischia', 'tiro', 'difesa', 'iniziativa', 'coraggio', 'fatica'];
  const scala = Object.fromEntries(STAT.map((k) => { const v = tipi.map((t) => E.tipi[t][k]); return [k, [Math.min(...v), Math.max(...v)]]; }));
  const barra = (k, v) => { const [a, z] = scala[k]; return `<div class="riga">${segno(k)}<span>${html(SEGNI_NOMI[k] || k)}</span><i style="--v:${z > a ? 22 + (78 * (v - a)) / (z - a) : 60}%;--c:var(--oro)"></i><b>${v}</b></div>`; };
  const fregio = '<div class="fregio" aria-hidden="true"></div>';
  const ritrDi = (el, volto, tipo, nudo, lato, altro = {}) => { const d = C.nuovoEroe({ ...s, volto, tipo, ...altro }); if (nudo) Object.assign(d, { corpo: 'tunica_bruna', elmo: '', scudo: '' }); const u = new RG.Uomo('eroe', 0, [0, 0], d); el.replaceChildren(D.ritratto(u, u, lato)); };
  const giostra = (testo) => `<div class="giostra"><button data-prima aria-label="Precedente">‹</button><div class="vetrina"><i></i>${testo}</div><button data-dopo aria-label="Seguente">›</button></div>`;
  // lo scorrimento: verso +1 entra da destra, -1 da sinistra
  const scorri = (el, verso) => { el.classList.remove('da-destra', 'da-sinistra'); void el.offsetWidth; if (verso) el.classList.add(verso > 0 ? 'da-destra' : 'da-sinistra'); };
  const sfoglia = (el, gira) => {
    el.querySelector('[data-prima]').onclick = () => gira(-1); el.querySelector('[data-dopo]').onclick = () => gira(1);
    const v = el.querySelector('.vetrina'); let x0 = null, y0 = 0;
    v.onpointerdown = (e) => { x0 = e.clientX; y0 = e.clientY; };
    v.onpointerup = (e) => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) gira(dx < 0 ? 1 : -1); };
    v.onpointercancel = () => { x0 = null; };
  };
  const passi = [
    () => { // il volto
      // un selettore a rotazione per ogni cosa: ‹ e › passano alla voce prima o dopo, e in mezzo si vede quella scelta
      const PELLI = E.carnagioni, NOMI_PELLE = ['Chiara', 'Dorata', 'Olivastra', 'Bruna'];
      const SEL = {
        volto: { titolo: 'Volto', voci: E.volti, ora: () => s.volto, metti: (v) => { s.volto = v; }, nome: (v, i) => `Volto ${i + 1}` },
        capelli: { titolo: 'Capelli', voci: E.capelli, ora: () => s.capelli ?? s.volto, metti: (v) => { s.capelli = v; }, nome: (v, i) => (v === 'rasato' ? 'Rasato' : `Capelli ${i + 1}`) },
        carnagione: { titolo: 'Carnagione', voci: PELLI, ora: () => s.carnagione ?? (PELLI.includes(C.nuovoEroe(s).pelle) ? C.nuovoEroe(s).pelle : PELLI[0]), metti: (v) => { s.carnagione = v; }, nome: (v, i) => NOMI_PELLE[i] || `Carnagione ${i + 1}` },
      };
      corpo.innerHTML = `<div class="passo"><div class="aspetto"><div class="intesta"><p class="spento">L’eroe lo guidi tu, e la compagnia lo segue. Come si presenta?</p><button data-caso>A caso</button></div>${fregio}
        ${Object.entries(SEL).map(([k, x]) => `<div class="selettore" data-sel="${k}"><span>${x.titolo}</span><button data-giu aria-label="${x.titolo}: precedente">‹</button><div class="valore"><i></i><b></b><small></small></div><button data-su aria-label="${x.titolo}: seguente">›</button></div>`).join('')}</div>
        <div class="vetrina"><i></i><b>Il tuo eroe</b></div></div>`;
      const mostra = (verso = 0) => { const v = corpo.querySelector('.vetrina'); busto(v.querySelector('i'), true);
        for (const r of corpo.querySelectorAll('[data-sel]')) { const k = r.dataset.sel, x = SEL[k], i = Math.max(0, x.voci.indexOf(x.ora())), val = r.querySelector('.valore');
          ritrDi(val.querySelector('i'), k === 'volto' ? x.voci[i] : s.volto, s.tipo, true, 96, k === 'volto' ? {} : { [k]: x.voci[i] });
          val.querySelector('b').textContent = x.nome(x.voci[i], i); val.querySelector('small').textContent = `${i + 1} di ${x.voci.length}`; }
        scorri(v, verso); };
      const gira = (k, d) => { const x = SEL[k], i = Math.max(0, x.voci.indexOf(x.ora())); x.metti(x.voci[(i + d + x.voci.length) % x.voci.length]); mostra(d); };
      corpo.querySelectorAll('[data-sel]').forEach((r) => { r.querySelector('[data-giu]').onclick = () => gira(r.dataset.sel, -1); r.querySelector('[data-su]').onclick = () => gira(r.dataset.sel, 1); });
      corpo.querySelector('[data-caso]').onclick = () => { s.volto = aCaso(E.volti, s.volto); s.capelli = aCaso(E.capelli); s.carnagione = aCaso(PELLI); mostra(1); };
      // col dito sul ritratto si cambia volto, come prima
      { const v = corpo.querySelector('.vetrina'); let x0 = null, y0 = 0; v.onpointerdown = (e) => { x0 = e.clientX; y0 = e.clientY; };
        v.onpointerup = (e) => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) gira('volto', dx < 0 ? 1 : -1); }; v.onpointercancel = () => { x0 = null; }; }
      mostra();
    },
    () => { // il mestiere
      corpo.innerHTML = `<div class="passo">${giostra('<b data-tnome></b><small data-conto></small>')}<div><p data-tdescr></p>${fregio}<div class="barre" data-barre></div><div class="roba" data-roba></div></div></div>`;
      const mostra = (verso = 0) => {
        const t = E.tipi[s.tipo], v = corpo.querySelector('.vetrina'); busto(v.querySelector('i'), false);
        v.querySelector('[data-tnome]').textContent = t.nome; v.querySelector('[data-conto]').textContent = `${tipi.indexOf(s.tipo) + 1} di ${tipi.length}`;
        corpo.querySelector('[data-tdescr]').textContent = t.descr; corpo.querySelector('[data-barre]').innerHTML = STAT.map((k) => barra(k, t[k])).join('');
        const roba = [['arma', t.arma], ['scudo', t.scudo], ['corpo', t.corpo], ['elmo', t.elmo]].filter(([k, id]) => id && C.pezzo(k, id)), r = corpo.querySelector('[data-roba]');
        r.innerHTML = roba.map(([k, id]) => `<span><i></i><small>${html(C.pezzo(k, id).nome)}</small></span>`).join(''); roba.forEach(([k, id], i) => r.children[i].querySelector('i').append(D.pezzo(k, id, 72)));
        scorri(v, verso); scorri(corpo.querySelector('.passo > div:last-child'), verso);
      };
      sfoglia(corpo, (k) => { s.tipo = tipi[(tipi.indexOf(s.tipo) + k + tipi.length) % tipi.length]; mostra(k); }); mostra();
    },
    () => { // il nome
      corpo.innerHTML = `<div class="passo"><div class="vetrina sola"><i></i><b data-chi></b></div><div><h3>Come si chiama?</h3>
        <div class="nome-comp"><input data-eroe-nome maxlength="${C.NOME_EROE}" value="${html(s.nome)}" autocomplete="off" spellcheck="false" enterkeyhint="next" aria-label="Il nome dell’eroe"><button data-eroe-altro>Un altro</button></div></div></div>`;
      ritr(corpo.querySelector('.vetrina i'), false, 160);
      const n = corpo.querySelector('[data-eroe-nome]'), chi = () => { corpo.querySelector('[data-chi]').textContent = `${C.pulisciNome(n.value) || '…'}, ${E.tipi[s.tipo].nome.toLowerCase()}`; };
      n.oninput = () => { s.nome = n.value; chi(); }; n.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); vai(3); } };
      corpo.querySelector('[data-eroe-altro]').onclick = () => { n.value = s.nome = aCaso(E.nomi, n.value); chi(); }; chi();
    },
    () => { // la compagnia
      corpo.innerHTML = `<div class="passo pari"><div><h3>Il nome della compagnia</h3>${campoNome(s.comp, 'Un altro')}</div>
        <div><h3>Difficoltà</h3><div class="scelte difficolta">${Object.entries(RG.DATI.difficolta).map(([k, d]) => `<button data-d="${k}"><b>${html(d.nome)}</b><small>${html(d.descr)}</small></button>`).join('')}</div></div></div>
        <div class="schierata"></div>`;
      { const x = C.nuova(s.df, { volto: s.volto, capelli: s.capelli, carnagione: s.carnagione, tipo: s.tipo, nome: s.nome || 'Eroe' }, 7, s.comp || 'Compagnia'), e = C.eroe(x); corpo.querySelector('.schierata').append(corteo([e, ...x.uomini.filter((u) => u !== e)])); }
      const n = corpo.querySelector('[data-nome]'); n.oninput = () => { s.comp = n.value; };
      corpo.querySelector('[data-nome-va]').onclick = () => { n.value = s.comp = aCaso(RG.DATI.compagnia.nomi, n.value); };
      const segna = () => { corpo.querySelectorAll('[data-d]').forEach((x) => { x.className = x.dataset.d === s.df ? 'scelta' : ''; x.setAttribute('aria-pressed', x.dataset.d === s.df); }); };
      corpo.querySelectorAll('[data-d]').forEach((x) => { x.onclick = () => { s.df = x.dataset.d; segna(); }; }); segna();
    },
  ];
  const fonda = () => {
    if (!C.pulisciNome(s.nome)) { vai(2); corpo.querySelector('[data-eroe-nome]').focus(); return; }
    if (!C.pulisciNome(s.comp)) { corpo.querySelector('[data-nome]').focus(); return; }
    camp = C.nuova(s.df, { volto: s.volto, capelli: s.capelli, carnagione: s.carnagione, tipo: s.tipo, nome: s.nome }, undefined, s.comp); salvaCamp(); accampamento();
  };
  function vai(p) {
    const verso = Math.sign(p - s.passo); s.passo = p; passi[p]();
    corpo.insertAdjacentHTML('beforeend', `<div class="scelte due naviga"><button data-indietro>‹ ${p ? 'Indietro' : 'Menu'}</button>${p < 3 ? '<button class="oro" data-avanti>Avanti ›</button>' : '<button class="oro grande" data-fonda>Fonda la compagnia</button>'}</div>`);
    corpo.querySelector('[data-indietro]').onclick = () => (p ? vai(p - 1) : indietro(compagnia));
    corpo.querySelector('[data-avanti]')?.addEventListener('click', () => vai(p + 1)); corpo.querySelector('[data-fonda]')?.addEventListener('click', fonda);
    f.querySelectorAll('[data-tappa]').forEach((x) => { const i = +x.dataset.tappa; x.className = i === p ? 'ora' : i < p ? 'fatta' : ''; x.setAttribute('aria-current', i === p ? 'step' : 'false'); });
    scorri(corpo.querySelector('.passo'), verso);
  }
  f.querySelectorAll('[data-tappa]').forEach((x) => { x.onclick = () => vai(+x.dataset.tappa); });
  vai(0);
}
function esporta() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(camp, null, 1)], { type: 'application/json' }));
  a.download = `${camp.nome.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'compagnia'}-giorno-${camp.giorno}.json`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function carica() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    const file = i.files[0]; if (!file) return; let s; try { s = C.carica(await file.text()); } catch (e) { compagnia(e.message); return; }
    const usa = () => { camp = s; salvaCamp(); compagnia(); };
    if (!camp || camp.finita) { usa(); return; }
    const f = foglio(`<h2>Sostituire la compagnia?</h2><p>Quella di adesso, al giorno ${camp.giorno}, va persa se non l’hai salvata su file. Quella del file è al giorno ${s.giorno}, con ${s.uomini.length === 1 ? 'un uomo' : s.uomini.length + ' uomini'}.</p><button class="oro grande" data-ok>Sostituisci</button><button data-no data-indietro>Lascia stare</button>`, true);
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
export function resoconto(r) {
  daCapo();
  const colore = { morto: '#ff9c7c', segnato: '#ff9c7c', caduto: 'var(--oro)', scappato: 'var(--oro)' };
  const f = foglio(`<h2>${r.vinta ? 'Vittoria' : 'Sconfitta'}</h2><p>${r.banda ? `${html(r.banda)}, ${html(r.campo).toLowerCase()}` : html(r.campo)}, giorno ${r.giorno}. ${r.fiorini > 0 ? `Bottino: ${r.fiorini} fiorini${r.viveri ? ` e ${r.viveri} razioni` : ''}.` : r.fiorini < 0 ? `Nella fuga si perdono ${-r.fiorini} fiorini.` : 'Non c’era niente da perdere.'}${r.fama ? ` Fama ${r.fama > 0 ? '+' : '−'}${Math.abs(r.fama)}.` : ''}</p>${r.righe.length ? `<p><b>${html(r.righe.join(' '))}</b></p>` : ''}${r.bottino?.length ? `<p class="spento">Tra i caduti: ${html(r.bottino.map((p) => C.pezzo(p.tipo, p.id).nome.toLowerCase()).join(', '))}. Si danno agli uomini dall’Inventario.</p>` : ''}
    <div class="bollettino">${r.uomini.map((v) => `<div><span>${html(v.nome)}${guadagni(v)}</span><b style="color:${colore[v.esito] || 'var(--testo)'}">${html(C.esito(v))}</b></div>`).join('')}</div>
    ${r.uomini.some((v) => v.livelli || v.talenti) ? '<p class="spento">Le scelte di livelli e talenti si fanno dal foglio della compagnia, toccando l’uomo.</p>' : ''}
    ${r.fine ? `<p class="${camp.trionfo ? 'bene' : 'male'}">${html(r.fine)}</p>` : ''}
    <button class="oro grande" data-ok>${r.fine ? (camp.trionfo ? 'La vittoria' : 'Fine della compagnia') : C.bottinoOra(camp) ? 'Al bottino' : 'Avanti'}</button>`, true);
  intesta(f, r.vinta ? 'vittoria' : 'sconfitta', luogo());
  f.querySelector('[data-ok]').onclick = () => (r.fine ? sciolta() : accampamento());
}
function sciolta() {
  daCapo();
  const f = foglio(`<h2>${html(camp.nome)} ${camp.trionfo ? 'vince la guerra' : 'si scioglie'}</h2><p>${html(camp.finita)}</p><div class="bollettino"><div><span>Giorni</span><b>${camp.giorno}</b></div><div><span>Battaglie</span><b>${camp.battaglie}, vinte ${camp.vinte}</b></div><div><span>Fama</span><b>${camp.fama}, ${html(C.fama(camp).titolo.toLowerCase())}</b></div><div><span>Fiorini</span><b>${camp.fiorini}</b></div></div>${camp.caduti.length ? `<p class="spento">Caduti: ${html(camp.caduti.map((c) => `${primo(c.nome)} (giorno ${c.giorno})`).join(', '))}.</p>` : ''}<button class="oro grande" data-ok>Torna all’inizio</button>`, true);
  intesta(f, camp.trionfo ? 'vittoria' : 'sconfitta');
  f.querySelector('[data-ok]').onclick = () => compagnia();
}
/** Il bottino dopo una vittoria: fiorini e razioni sono gia' presi; i pezzi si prendono uno alla volta (due tocchi) o tutti insieme,
 *  finche' c'e' posto nei bagagli. Il resto resta sul campo. */
function bottino(avviso = '') {
  const b = C.bottinoOra(camp); if (!b) { accampamento(avviso); return; } cartaDietro(); daCapo();
  const EQ = RG.DATI.compagnia.equipaggiamento, gradi = ['', '', 'II', 'III', 'leggendario'];
  const voce = (p, i) => { const x = C.pezzo(p.tipo, p.id), g = C.gradoPezzo(p.tipo, p.id), chi = C.aChiServe(camp, p.tipo, p.id);
    return `<button data-k="${i}" class="${g >= 4 ? 'leggendario' : ''}"><i data-pz="${p.tipo}:${p.id}"></i><b>${html(x.nome)}</b><small>${C.NOMI_TIPI[p.tipo]}${g >= 4 ? ` leggendari${p.tipo === 'arma' ? 'a' : 'o'}` : gradi[g] ? ` ${gradi[g]}` : ''} · ${p.tipo === 'pozione' ? html(x.breve || '') : cifre(p.tipo, p.id)}</small><span class="spento">si vende a ${segno('fiorini')}${C.prezzoVendita(p)}${chi.length && p.tipo !== 'pozione' ? ` · meglio per ${chi.length === camp.uomini.length ? 'tutti' : html(chi.map(primo).join(', '))}` : ''}</span></button>`; };
  const oro = (b.fiorini || 0) + (b.premio || 0), preso = [oro > 0 ? `${segno('fiorini')}${oro} fiorini${b.premio ? ` (${b.premio} dal contratto)` : ''}` : '', b.viveri ? `${segno('viveri')}${b.viveri === 1 ? '1 razione' : `${b.viveri} razioni`}` : '', b.fama ? `${segno('fama')}fama ${b.fama > 0 ? '+' : '−'}${Math.abs(b.fama)}` : ''].filter(Boolean);
  const f = foglio(`<h2>Bottino</h2>${preso.length ? `<p class="conti"><span class="spento">Guadagnato:</span>${preso.map((x) => `<span>${x}</span>`).join('')}</p>` : ''}<p class="spento">Ci sono anche questi pezzi. ${segno('bagagli')}${camp.bagagli.length}/${EQ.bagagli_max} nei bagagli</p>
    ${avviso ? `<p>${html(avviso)}</p>` : ''}<div class="scelte pezzi">${b.pezzi.map(voce).join('')}</div>
    <div class="scelte due"><button class="oro" data-tutto ${b.posto ? '' : 'disabled'}>${b.posto >= b.pezzi.length ? 'Prendi tutto' : `Prendi i primi ${b.posto}`}</button><button data-via>Lascia il resto</button></div>`, true);
  intesta(f, 'bottino');
  disegniIn(f);
  f.querySelectorAll('[data-k]').forEach((x) => { const i = +x.dataset.k, p = b.pezzi[i]; x.onclick = () => {
    if (x.classList.contains('scelta')) { if (b.posto && C.prendi(camp, i)) { salvaCamp(); bottino(`Preso: ${C.pezzo(p.tipo, p.id).nome.toLowerCase()}.`); } return; }
    f.querySelectorAll('[data-k], [data-via]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); });
    x.classList.add('scelta'); x.insertAdjacentHTML('beforeend', b.posto ? '<em>Tocca ancora per prenderlo</em>' : '<em class="male">I bagagli sono pieni</em>');
  }; });
  f.querySelector('[data-tutto]').onclick = () => { const n = C.prendiTutto(camp); if (!n) return; salvaCamp(); if (!C.bottinoOra(camp)) accampamento(n === 1 ? 'Un pezzo in più nei bagagli.' : `${n} pezzi in più nei bagagli.`); else bottino('I bagagli sono pieni: il resto si può solo lasciare.'); };
  const via = f.querySelector('[data-via]'); via.onclick = () => {
    if (!via.classList.contains('scelta')) { via.classList.add('scelta'); via.insertAdjacentHTML('beforeend', `<em>Tocca ancora: ${b.pezzi.length === 1 ? 'resta' : 'restano'} sul campo</em>`); return; }
    C.lascia(camp); salvaCamp(); accampamento();
  };
}
/** Fuori dalle battaglie: quel che c'e' in sospeso (un evento, un incontro, una battaglia), se no la citta' o la mappa. */
export function accampamento(avviso = '') {
  $('#alto').hidden = $('#basso').hidden = true; nota();
  if (camp.finita) { lasciaCarta(); sciolta(); return; } if (C.bottinoOra(camp)) { bottino(); return; } if (camp.evento) { evento(avviso ? [avviso] : []); return; } if (camp.inBattaglia) { allarme(avviso ? [avviso] : []); return; } if (camp.incontro) { incontro(avviso ? [avviso] : []); return; }
  if (!camp.citta) { carta(avviso); return; }
  bivacco(avviso);
}
/** Il foglio della compagnia, con la mappa dietro: in citta' mercato, lavoro, reclute, locanda e l'uscita; fuori caccia, riposo, addestramento. */
export function bivacco(avviso = '') {
  $('#alto').hidden = $('#basso').hidden = true; nota(); cartaDietro();
  if (camp.citta) daCapo(); segnaQui(() => bivacco(), camp.citta ? () => false : null);
  const n = camp.uomini.length, k = camp.contratto, of = C.offerte(camp), rc = C.reclute(camp), campo = C.schierati(camp, C.postiIn(camp));
  const lavoro = k ? `<p class="contratto"><b>${html(C.testoContratto(k).titolo)}</b> · ${segno('fiorini')}${k.premio} · ${k.scadenza - camp.giorno >= 0 ? `scade tra ${k.scadenza - camp.giorno === 0 ? 'oggi' : k.scadenza - camp.giorno === 1 ? '1 giorno' : `${k.scadenza - camp.giorno} giorni`}` : 'scaduto'}<button data-lascia>Lascia</button></p>` : '';
  // nel foglio della compagnia: prima l'eroe, poi chi va in campo, poi la riserva, per ultimi quelli a letto
  const posto = (sc) => (sc.id === camp.eroe ? 0 : sc.letto ? 3 : campo.has(sc.id) ? 1 : 2), gente = C.inFila(camp).map((sc, i) => [sc, i]).sort((a, b) => posto(a[0]) - posto(b[0]) || a[1] - b[1]).map(([sc]) => sc);
  const az = C.azioni(camp), citta = camp.citta ? [{ id: 'lavoro', nome: 'Lavoro', descr: k ? 'Avete già un contratto' : of.length ? `${of.length === 1 ? 'Un’offerta' : `${of.length} offerte`} in città` : 'Nessuno cerca soldati, per ora', no: k ? 'x' : '' }, { id: 'mercato', nome: 'Mercato', descr: C.carico(camp) ? `Merci sui carri: ${C.carico(camp)} su ${C.caricoMax(camp)}` : `Viveri a ${RG.DATI.mondo.prezzo_viveri} fiorini la razione, merci e pozioni` }, { id: 'fabbro', nome: 'Fabbro', descr: C.bottega(camp).length ? `${C.bottega(camp).length === 1 ? 'Un pezzo' : `${C.bottega(camp).length} pezzi`} tra armi e protezioni` : 'Venduto tutto, per ora' }, { id: 'reclute', nome: 'Reclute', descr: n >= C.massimo() ? `Siete al completo: ${C.massimo()} uomini` : rc.length ? `${rc.length === 1 ? 'Un uomo cerca' : `${rc.length} uomini cercano`} ingaggio` : 'Nessuno cerca ingaggio, per ora' }, { id: 'inventario', nome: 'Inventario', descr: `Armi e protezioni degli uomini, bagagli ${camp.bagagli.length} su ${RG.DATI.compagnia.equipaggiamento.bagagli_max}` }, { id: 'migliorie', nome: 'Migliorie', descr: 'Si pagano coi fiorini; i gradi più alti chiedono fama' }] : [];
  const f = foglio(`${testataCompagnia('oggi')}
    ${avviso ? `<p>${html(avviso)}</p>` : camp.registro[0] ? `<p class="spento">${html(camp.registro[0])}</p>` : ''}${lavoro}
    ${camp.citta ? '' : `<div class="scelte eroi gente" style="--n:${Math.max(5, n)}">${gente.map((sc) => { const st = sc.letto ? 'a-letto' : campo.has(sc.id) ? 'in-campo' : 'riserva'; return `<button data-u="${sc.id}" class="${sc.id === camp.eroe ? 'eroe ' : ''}${st}"><i></i><span>${html(primo(sc.nome))}</span><small class="${sc.letto ? 'male' : ''}">${html(st === 'riserva' ? 'In riserva' : sc.riserva && !sc.letto ? 'Riserva, ma serve' : C.salute(sc))}</small>${sc.scelte.length ? `<em class="segno" aria-label="${sc.scelte.length} da scegliere">${sc.scelte.length}</em>` : ''}</button>`; }).join('')}</div>
    <p class="spento leggenda"><span><i class="in-campo"></i>in campo</span><span><i class="riserva"></i>in riserva</span>${camp.uomini.some((u) => u.letto) ? '<span><i class="a-letto"></i>a letto</span>' : ''}</p>`}
    ${[['In città', citta], ['Il resto della giornata', az.filter((a) => a.id !== 'esci')]].filter(([, v]) => v.length).map(([t, v]) => `<h3>${t}</h3>
    <div class="scelte oggi">${v.map((a) => `<button data-a="${a.id}" ${a.no ? 'disabled' : ''}><b>${html(a.nome)}</b><span class="spento">${html(a.no && a.no !== 'x' ? a.no : a.descr)}</span></button>`).join('')}</div>`).join('')}`);
  intesta(f, camp.citta ? 'citta' : 'campo', luogo());
  if (!camp.citta) camp.uomini.forEach((sc) => { const x = f.querySelector(`[data-u="${sc.id}"]`); x.firstChild.append(ritrattoDi(sc, 120)); x.onclick = () => avanti(() => uomo(sc)); });
  // le azioni che prendono la giornata chiedono un secondo tocco, come tutto il resto
  f.querySelectorAll('[data-a]').forEach((x) => { const a = x.dataset.a, va = { lavoro: lavori, mercato, fabbro, reclute, inventario: () => inventario(), migliorie: () => migliorie() }[a]; x.onclick = () => {
    if (va) return avanti(va); if (x.classList.contains('scelta')) return giornata(a);
    f.querySelectorAll('[data-a]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); });
    x.classList.add('scelta'); x.insertAdjacentHTML('beforeend', `<em>${html(az.find((y) => y.id === a)?.conferma || 'Tocca ancora: ci va il resto della giornata')}</em>`);
  }; });
  // lasciare il contratto: il primo tocco avvisa, il secondo lo lascia
  const ls = f.querySelector('[data-lascia]'); if (ls) ls.onclick = () => { if (!ls.classList.contains('scelta')) { ls.classList.add('scelta'); ls.textContent = 'Tocca ancora: niente paga, e la voce gira'; return; } const x = C.lasciaContratto(camp); if (x) { salvaCamp(); bivacco(x.testo); } };
  legaTestata(f);
}
/** La testata del foglio Compagnia (in citta' col nome della citta'), con le sue due schede: oggi e migliorie. */
function testataCompagnia(scheda) {
  const basta = Math.floor(camp.viveri / C.consumo(camp));
  const fm = C.fama(camp), conto = `${segno('giorno')}${camp.giorno} · ${segno('fiorini')}${camp.fiorini} · ${segno('viveri')}${camp.viveri} <small class="${basta < 3 ? 'male' : ''}">(${basta === 1 ? '1 giorno' : basta + ' giorni'})</small> · ${segno('paga')}${C.pagaTotale(camp)} · ${segno('fama')}${fm.punti} <small>(${html(fm.titolo.toLowerCase())})</small>`;
  return `<div class="testata"><div><p class="insegna">${html(camp.nome)}</p><h2>${html(camp.citta ? C.dove(camp) : 'Compagnia')}</h2><p class="spento">${camp.citta && C.fazioneDi(camp.citta) ? `<i class="parte" style="background:${RG.DATI.mondo.fazioni[C.fazioneDi(camp.citta)].colore}"></i>${RG.DATI.mondo.fazioni[C.fazioneDi(camp.citta)].capitale === camp.citta ? 'A capo della sua parte' : `Sta con ${html(RG.DATI.mondo.fazioni[C.fazioneDi(camp.citta)].nome)}`}<br>` : ''}${C.statoGuerra(camp) ? `${html(C.statoGuerra(camp))}<br>` : ''}${camp.citta ? '' : `${html(C.dove(camp))} · ${html(C.momento(camp).toLowerCase())}<br>`}${conto}</p></div><div class="tasti-testata">${camp.citta ? '<button data-esci>Esci</button>' : '<button data-mappa data-indietro>Mappa</button>'}<button data-menu>Menu</button></div></div>
    ${camp.citta ? '' : `<div class="schede" role="tablist">${[['oggi', 'Oggi'], ['inventario', 'Inventario'], ['migliorie', 'Migliorie']].map(([k, t]) => `<button role="tab" data-scheda="${k}" aria-selected="${k === scheda}">${t}</button>`).join('')}</div>`}`;
}
/** In citta' l'inventario e le migliorie si aprono dal foglio della citta', e ci si torna con Indietro. */
const testataInCitta = (titolo) => `<div class="testata"><div><p class="insegna">${html(camp.nome)}</p><h2>${titolo}</h2><p class="spento">${segno('fiorini')}${camp.fiorini} · ${segno('bagagli')}${camp.bagagli.length}/${RG.DATI.compagnia.equipaggiamento.bagagli_max}</p></div>${indietroHtml}</div>`;
function legaTestata(f) {
  if (f.querySelector('[data-ok][data-indietro]')) { legaIndietro(f); return; }
  f.querySelector('[data-menu]').onclick = () => avanti(() => compagnia()); f.querySelector('[data-mappa]')?.addEventListener('click', () => carta()); f.querySelector('[data-esci]')?.addEventListener('click', () => esci());
  const sk = (k) => f.querySelector(`[data-scheda=${k}]`); if (!sk('oggi')) return;
  sk('oggi').onclick = () => bivacco(); sk('inventario').onclick = () => inventario(); sk('migliorie').onclick = () => migliorie();
}
/** Le migliorie della compagnia: una riga ciascuna, coi gradi presi e il prossimo da comprare (in citta', con due tocchi). */
function migliorie(avviso = '') {
  $('#alto').hidden = $('#basso').hidden = true; nota(); cartaDietro();
  segnaQui(() => migliorie(), camp.citta ? () => false : null);
  const v = C.migliorie(camp);
  const f = foglio(`${camp.citta ? testataInCitta('Migliorie') : testataCompagnia('migliorie')}${avviso ? `<p>${html(avviso)}</p>` : `<p class="spento">${camp.citta ? 'Si pagano coi fiorini; i gradi più alti chiedono anche fama.' : 'Si comprano in città. I gradi più alti chiedono anche fama.'}</p>`}
    <div class="migliorie">${v.map((x) => `<div class="miglioria"><div><b>${html(x.nome)}</b> <span class="gradi" aria-label="Grado ${x.grado} di ${x.max}">${'<i class="preso"></i>'.repeat(x.grado)}${'<i></i>'.repeat(x.max - x.grado)}</span><p class="spento">${html(x.ora ? `${x.romano}: ${x.ora}` : x.descr)}</p></div>${x.prossimo
      ? `<button data-m="${x.id}" class="${x.no ? 'no' : ''}"><b>${x.prossimo.romano} · ${segno('fiorini')}${x.prossimo.prezzo}</b><small>${html(x.prossimo.effetto)}</small></button>`
      : '<span class="spento al-massimo">Al massimo</span>'}</div>`).join('')}</div>`);
  intesta(f, 'campo', luogo());
  legaTestata(f);
  f.querySelectorAll('[data-m]').forEach((b) => { const x = v.find((y) => y.id === b.dataset.m); b.onclick = () => {
    if (b.classList.contains('scelta')) { if (!x.no && C.migliora(camp, x.id)) { salvaCamp(); migliorie(`${x.nome} ${x.prossimo.romano}: ${x.prossimo.effetto}.`); } return; }
    f.querySelectorAll('[data-m]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); });
    b.classList.add('scelta'); b.insertAdjacentHTML('beforeend', x.no ? `<em class="male">${html(x.no)}</em>` : '<em>Tocca ancora per comprare</em>');
  }; });
}
/** Il resto della giornata a fare una cosa, poi quello che capita (un evento, un incontro, una battaglia o solo il resoconto). */
function giornata(azione) { esitoGiornata(C.giornata(camp, azione)); }
/** Com'e' andata una giornata (di riposo, di caccia, di lavoro): un evento, una battaglia, un incontro, o si torna alla compagnia. */
function esitoGiornata(r) {
  if (!r) return;
  salvaCamp();
  if (camp.evento) evento(r.righe);
  else if (camp.inBattaglia) allarme(r.righe);
  else if (camp.incontro) incontro(r.righe);
  else accampamento(r.righe.join(' '));
}
/** Fuori dalle mura: la mappa. */
function esci() { const r = C.esci(camp); if (!r) return; salvaCamp(); carta(r.righe.join(' ')); }
/** Qualcuno sulla mappa: chi e', e cosa si fa. Assaltare dei viaggiatori chiede un secondo tocco. */
function incontro(righe = [], esito = '') {
  const o = C.incontroOra(camp); if (!o) { accampamento(); return; } cartaDietro(); daCapo();
  const titolo = o.assedio ? 'Sotto le mura' : o.ostile ? (RG.DATI.mondo.gruppi[o.gruppo.tipo].per_fazione ? 'Soldati nemici' : C.fisso(o.gruppo) ? 'Un accampamento' : o.loro ? 'Alt!' : 'Briganti in vista') : o.gruppo.tipo === 'mercanti' ? 'Una carovana' : RG.DATI.mondo.gruppi[o.gruppo.tipo].per_fazione ? 'Soldati' : 'Gente in cammino';
  const f = foglio(`<h2>${titolo}</h2>${righe.length ? `<p class="spento">${html(righe.join(' '))}</p>` : ''}<div class="chi-incontro"><i></i><div><b>${html(o.nome)}</b><p>${html(o.testo)}</p>${o.ostile && o.banda?.tattica ? `<p class="spento">${html(o.banda.tattica)}</p>` : ''}</div></div>
    ${esito ? `<p>${html(esito)}</p>` : ''}<div class="risposte">${o.scelte.map((c) => `<button data-s="${c.id}" ${c.no ? 'disabled' : ''}>${html(c.testo)}${c.no ? ` <small>${html(c.no)}</small>` : ''}</button>`).join('')}</div>`, true);
  intesta(f, 'strada', luogo());
  const u = new RG.Uomo(o.banda.uomini[0], 1, [0, 0]); f.querySelector('.chi-incontro i').append(D.ritratto(u, u, 120));
  f.querySelectorAll('[data-s]').forEach((x) => { x.onclick = () => {
    const id = x.dataset.s;
    if (id === 'attacca' && !x.classList.contains('scelta')) { x.classList.add('scelta'); x.insertAdjacentHTML('beforeend', `<small>Tocca ancora. Meno fama, e ${html(C.voceOffese(o.gruppo))} non vi vorranno vedere per un po’</small>`); return; }
    const r = C.rispondi(camp, id); if (!r) return; salvaCamp();
    if (camp.inBattaglia) allarme([r.testo.trim()]); else if (camp.incontro) incontro([], r.testo); else accampamento(r.testo.trim());
  }; });
}
/** Si combatte: chi sono i nemici, poi in campo. */
function allarme(righe = []) {
  daCapo(); const p = camp.inBattaglia, bd = RG.DATI.bande[p.banda], pronti = C.pronti(camp).length;
  const f = foglio(`<h2>Alle armi!</h2>${righe.length ? `<p class="spento">${html(righe.join(' '))}</p>` : ''}<p><b>${html(bd.nome)}</b>: ${html(bd.pericolo.toLowerCase())}, ${C.nemici(camp).length} uomini${p.forza > bd.forza ? ', più temprati del solito: la vostra fama attira gente dura' : ''}.${bd.tattica ? ` ${html(bd.tattica)}` : ''} Scendono in campo i vostri ${pronti === 1 ? 'unico uomo in piedi' : `${Math.min(pronti, C.postiIn(camp, p.mappa))} uomini in piedi`}.</p><button class="oro grande" data-ok>In campo</button>`, true);
  intesta(f, 'strada', luogo());
  f.querySelector('[data-ok]').onclick = () => { allaBattaglia(); };
}
/** L'evento in sospeso, se c'e': si sceglie una risposta, poi si vede com'e' andata. */
/** Il ritratto di chi si incontra: l'incappucciato (Phil col cappuccio sugli occhi) o Phil. */
function figuraEvento(f, nome) { const i = f.querySelector('.figura-evento'); if (!i) return; const u = new RG.Uomo('phil', 0, [0, 0]); i.append(D.busto(u, 240, nome === 'losco')); }
function evento(righe = [], prima = '') {
  if (!camp.citta) cartaDietro(); daCapo(); const e = C.eventoOra(camp); if (!e) { if (camp.inBattaglia) allarme(righe); return; }
  const f = foglio(`<h2>${html(e.titolo)}</h2>${righe.length ? `<p class="spento">${html(righe.join(' '))}</p>` : ''}${e.figura ? '<div class="incontro"><i class="figura-evento"></i><div>' : ''}${prima ? `<p>${html(prima)}</p>` : ''}<p>${html(e.testo)}</p>${e.figura ? '</div></div>' : ''}<div class="risposte">${e.scelte.map((c, i) => `<button data-s="${i}" ${c.no ? 'disabled' : ''}>${html(c.testo)}${c.no ? ` <small>(${html(c.no.toLowerCase())})</small>` : ''}</button>`).join('')}</div>`, true);
  intesta(f, camp.citta ? 'citta' : 'strada', luogo());
  figuraEvento(f, e.figura);
  f.querySelectorAll('[data-s]').forEach((x) => { x.onclick = () => {
    const r = C.scegliEvento(camp, +x.dataset.s); if (!r) return; salvaCamp();
    if (camp.inBattaglia) { allarme([r.testo, ...r.righe]); return; }
    // l'evento continua: il seguito subito, con quello che e' appena successo in testa
    if (r.evento) { evento(r.righe, r.testo); return; }
    const g = foglio(`<h2>${html(e.titolo)}</h2><p>${html(r.testo)}</p>${r.conti?.length ? `<p class="conti">${r.conti.map((c) => `<span class="${c[0] === '+' ? 'buono' : 'male'}">${html(c)}</span>`).join('')}</p>` : ''}${r.righe.length ? `<p class="spento">${html(r.righe.join(' '))}</p>` : ''}<button class="oro grande" data-ok>Avanti</button>`, true);
    intesta(g, camp.citta ? 'citta' : 'strada', luogo());
    g.querySelector('[data-ok]').onclick = () => accampamento();
  }; });
}
/** Un pezzo in vendita (al mercato o dal fabbro): nome, cosa fa, prezzo, e a chi andrebbe meglio. */
function voceBottega(p, k, i) { const x = C.pezzo(p.tipo, p.id), chi = C.aChiServe(camp, p.tipo, p.id);   return `<button data-${k}="${i}"><i data-pz="${p.tipo}:${p.id}"></i><b>${html(x.nome)}</b><small>${p.tipo === 'pozione' ? html(x.descr) : `${C.NOMI_TIPI[p.tipo]} · ${cifre(p.tipo, p.id)}`}</small><span class="spento">${segno('fiorini')}${p.prezzo}${!chi.length ? '' : chi.length === camp.uomini.length ? (p.tipo === 'pozione' ? ' · nessuno ne porta una' : ' · meglio per tutti') : ` · ${p.tipo === 'pozione' ? 'senza pozione' : 'meglio per'} ${html(chi.map(primo).join(', '))}`}</span></button>`;
}
/** Primo tocco: si vede perche' non si puo', o si chiede conferma; secondo tocco: si compra. */
function dueTocchi(f, x, no, fa) {
  if (x.classList.contains('scelta')) { if (!no) fa(); return; }
  f.querySelectorAll('[data-p], [data-v]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); });
  x.classList.add('scelta');
  x.insertAdjacentHTML('beforeend', no ? `<em class="male">${html(no)}</em>` : '<em>Tocca ancora per comprare</em>');
}
/** Il mercato della citta': viveri, merci da portare altrove, pozioni. */
function mercato(avviso = '') {
  segnaQui(() => mercato());
  const P = RG.DATI.mondo.prezzo_viveri, n = C.consumo(camp), pacchi = [n * 3, n * 7, n * 14], pz = C.pozioni(camp), EQ = RG.DATI.compagnia.equipaggiamento;
  const f = foglio(`<div class="testata"><div><h2>Mercato di ${html(C.citta(camp.citta).nome)}</h2><p class="spento">${segno('fiorini')}${camp.fiorini} · ${segno('viveri')}${camp.viveri}, ogni giorno se ne mangiano ${n} · ${segno('bagagli')}${camp.bagagli.length}/${EQ.bagagli_max}</p></div>${indietroHtml}</div>
    ${avviso ? `<p>${html(avviso)}</p>` : ''}
    <h3>Viveri</h3><div class="scelte oggi">${pacchi.map((q) => `<button data-q="${q}" ${camp.fiorini < q * P ? 'disabled' : ''}><b>${q} razioni</b><span class="spento">${segno('fiorini')}${q * P} · ${Math.round(q / n)} giorni</span></button>`).join('')}</div>
    <h3>Merci</h3><p class="spento">Carri: ${C.carico(camp)}/${C.caricoMax(camp)}. Si compra dove una merce si fa, si vende dove la cercano; i prezzi cambiano ogni pochi giorni.</p>
    <div class="merci">${Object.keys(RG.DATI.mondo.merci).map((m) => { const x = RG.DATI.mondo.merci[m], n = camp.merci[m] || 0, qui = C.citta(camp.citta), dove = C.doveSiVende(camp, m).filter((c) => c !== camp.citta).map((c) => C.citta(c).nome);
      return `<div class="merce"><div><b>${html(x.nome)}</b>${qui.produce?.includes(m) ? ' <small class="buono">si fa qui</small>' : qui.chiede?.includes(m) ? ' <small class="buono">qui la cercano</small>' : ''}<small>${n ? `ne avete ${n}, pagati in media ${segno('fiorini')}${Math.round(camp.pagato[m] / n)}` : 'non ne avete'}${dove.length ? ` · si vende bene a ${html(dove.join(', '))}` : ''}</small></div>
        <button data-cm="${m}" ${C.noMerce(camp, m) ? 'disabled' : ''}>Compra<span class="spento">${segno('fiorini')}${C.prezzoMerce(camp, camp.citta, m)}</span></button><button data-vm="${m}" ${C.noMerce(camp, m, true) ? 'disabled' : ''}>Vendi<span class="${n && C.prezzoVendo(camp, camp.citta, m) > camp.pagato[m] / n ? 'buono' : 'spento'}">${segno('fiorini')}${C.prezzoVendo(camp, camp.citta, m)}</span></button></div>`; }).join('')}</div>
    <h3>Pozioni</h3><div class="scelte pezzi">${pz.map((p) => voceBottega(p, 'p', p.id)).join('')}</div>
    <p class="spento">Le pozioni vanno nei bagagli: dall’Inventario le si dà a chi le deve portare. Armi e protezioni le vende il fabbro.</p>`);
  intesta(f, 'mercato', luogo());
  legaIndietro(f); disegniIn(f);
  f.querySelectorAll('[data-q]').forEach((x) => { x.onclick = () => { if (C.compra(camp, +x.dataset.q)) { salvaCamp(); mercato(`Comprate ${x.dataset.q} razioni.`); } }; });
  // le merci come i viveri: un tocco, un carico (e la pagina resta dov'era)
  // la riga stessa dice quanti carichi si hanno: niente avviso in cima, che sposterebbe la pagina sotto il dito
  const resta = () => { const v = f.parentElement, y = v.scrollTop; salvaCamp(); mercato(); v.scrollTop = y; };
  f.querySelectorAll('[data-cm]').forEach((x) => { const m = x.dataset.cm; x.onclick = () => { if (C.compraMerce(camp, m)) resta(); }; });
  f.querySelectorAll('[data-vm]').forEach((x) => { const m = x.dataset.vm; x.onclick = () => { if (C.vendiMerce(camp, m)) resta(); }; });
  f.querySelectorAll('[data-p]').forEach((x) => { const id = x.dataset.p; x.onclick = () => dueTocchi(f, x, C.noPozione(camp, id), () => { if (C.compraPozione(camp, id)) { salvaCamp(); mercato(`Comprata: ${C.pezzo('pozione', id).nome.toLowerCase()}, nei bagagli.`); } }); });
}
/** Il fabbro della citta': armi, scudi, corazze ed elmi. */
function fabbro(avviso = '') {
  segnaQui(() => fabbro());
  const bt = C.bottega(camp), EQ = RG.DATI.compagnia.equipaggiamento, TITOLI = { arma: 'Armi', scudo: 'Scudi', corpo: 'Corazze', elmo: 'Elmi' }, tipi = Object.keys(TITOLI).filter((t) => bt.some((p) => p.tipo === t));
  const f = foglio(`<div class="testata"><div><h2>Fabbro di ${html(C.citta(camp.citta).nome)}</h2><p class="spento">${segno('fiorini')}${camp.fiorini} · ${segno('bagagli')}${camp.bagagli.length}/${EQ.bagagli_max}</p></div>${indietroHtml}</div>
    ${avviso ? `<p>${html(avviso)}</p>` : ''}
    ${bt.length ? tipi.map((t) => `<h3>${TITOLI[t]}</h3><div class="scelte pezzi">${bt.map((p, i) => p.tipo === t ? voceBottega(p, 'v', i) : '').join('')}</div>`).join('') : '<p class="spento">Venduto tutto. Ripassate tra qualche giorno.</p>'}
    <p class="spento">Quello che si compra va nei bagagli: dall’Inventario lo si dà a chi lo deve portare, e lì si vende quello che non serve.</p>`);
  intesta(f, 'fabbro', luogo());
  legaIndietro(f); disegniIn(f);
  f.querySelectorAll('[data-v]').forEach((x) => { const i = +x.dataset.v, p = bt[i]; x.onclick = () => dueTocchi(f, x, C.noCompra(camp, i), () => { if (C.compraPezzo(camp, i)) { salvaCamp(); fabbro(`Comprato: ${C.pezzo(p.tipo, p.id).nome.toLowerCase()}, nei bagagli.`); } }); });
}
/** Le offerte di lavoro della citta': primo tocco per leggere, secondo per firmare. */
function lavori() {
  segnaQui(lavori);
  const of = C.offerte(camp);
  const f = foglio(`<div class="testata"><div><h2>Lavoro a ${html(C.citta(camp.citta).nome)}</h2><p class="spento">Si firma un contratto alla volta. Le offerte cambiano ogni pochi giorni.</p></div>${indietroHtml}</div>
    ${of.length ? `<div class="scelte offerte">${of.map((o, i) => { const t = C.testoContratto(o); return `<button data-o="${i}"><b>${html(t.titolo)}</b><small>${html(t.descr)}</small><span class="spento">${segno('fiorini')}${o.premio} · ${t.banda ? `entro ${o.scadenza - camp.giorno} giorni · ${html(t.banda.pericolo.toLowerCase())}, ${C.quantiDetto(camp, o.banda)}` : 'oggi, in città · non si combatte'}</span></button>`; }).join('')}</div>` : '<p>Nessuno, oggi, cerca soldati.</p>'}`);
  intesta(f, 'lavoro', luogo());
  legaIndietro(f);
  f.querySelectorAll('[data-o]').forEach((x) => { x.onclick = () => {
    const no = C.noAccetta(camp, +x.dataset.o);
    if (x.classList.contains('scelta') && !no && RG.DATI.mondo.contratti[of[+x.dataset.o].tipo].in_citta) { esitoGiornata(C.lavora(camp, +x.dataset.o)); return; }
    if (x.classList.contains('scelta')) { if (!no && C.accetta(camp, +x.dataset.o)) { salvaCamp(); accampamento(`Contratto firmato. ${C.testoContratto(camp.contratto).titolo}.`); } return; }
    f.querySelectorAll('[data-o]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); });
    x.classList.add('scelta');
    x.insertAdjacentHTML('beforeend', no ? `<em class="male">${html(no)}</em>` : RG.DATI.mondo.contratti[of[+x.dataset.o].tipo].in_citta ? '<em>Tocca ancora: una giornata di lavoro</em>' : '<em>Tocca ancora per firmare</em>');
  }; });
}
/** Un pezzo in poche parole: cosa fa e quanto pesa. */
function cifre(tipo, id) {
  const p = C.pezzo(tipo, id); if (!p) return '';
  return tipo === 'pozione' ? p.descr.replace(/\.$/, '').toLowerCase() : tipo === 'arma' ? `danni ${p.danno[0]}-${p.danno[1]}${p.due_mani ? ', due mani' : ''}` : tipo === 'scudo' ? `difesa ${p.difesa}, tenuta ${p.tenuta}, peso ${p.peso}` : `armatura ${p.armatura}, peso ${p.peso}`;
}
/** Il numero che conta di un pezzo; le pozioni non ne hanno. */
function valore(t, id) {
  const p = C.pezzo(t, id);
  return !p || t === 'pozione' ? '' : t === 'arma' ? `${segno('danni')}${p.danno[0]}-${p.danno[1]}` : t === 'scudo' ? `${segno('difesa')}${p.difesa}` : `${segno(t === 'elmo' ? 'testa' : 'corpo', 'Armatura')}${p.armatura}`;
}
/** I cinque posti di un uomo come cartellini attorno al suo ritratto: elmo, arma e pozione a sinistra, corpo e scudo a destra. */
function figura(sc) {
  const c = (t) => { const id = sc[t], p = C.pezzo(t, id); return `<button class="cartellino${p ? '' : ' vuoto'}" data-posto="${t}"><i data-pz="${t}:${p ? id : ''}"></i><span><b>${p ? html(p.breve || p.nome) : C.NOMI_TIPI[t]}</b><small>${p ? valore(t, id) : t === 'scudo' && C.pezzo('arma', sc.arma).due_mani ? 'due mani' : t === 'elmo' && sc.senza_elmo ? 'non ne porta' : 'niente'}</small></span></button>`; };
  return `<div class="figura"><div class="cartellini">${['elmo', 'arma', 'pozione'].map(c).join('')}</div><div class="ritr" data-ritr></div><div class="cartellini dx">${['corpo', 'scudo'].map(c).join('')}</div></div>`;
}
/** Mette i disegni nei segnaposto: i pezzi (data-pz="tipo:id") e il ritratto dell'uomo. */
function disegniIn(f, sc = null) {
  // il bordo dell'icona dice la rarita': grigio, verde, blu, oro
  f.querySelectorAll('[data-pz]').forEach((x) => { const [t, id] = x.dataset.pz.split(':'); if (id) { x.replaceChildren(D.pezzo(t, id, 120)); if (t !== 'pozione') x.dataset.grado = C.gradoPezzo(t, id); } });
  const r = f.querySelector('[data-ritr]'); if (r && sc) r.replaceChildren(ritrattoDi(sc, 240));
}
/** Il pezzo ingrandito, con la descrizione; si chiude con la X o toccando fuori. extra: tasti in fondo, che dopo(l) collega. */
function lente(t, id, extra = '', dopo = null) {
  const p = C.pezzo(t, id); if (!p) return; $('#velo .lente')?.remove();
  const l = document.createElement('div'); l.className = 'lente';
  l.innerHTML = `<div class="riquadro"><button class="chiudi" aria-label="Chiudi" data-indietro="2">✕</button><i></i><div><h3>${html(p.nome)}</h3><p class="spento">${C.NOMI_TIPI[t]}${t === 'pozione' ? '' : ` · <b class="rarita-${C.gradoPezzo(t, id)}">${C.rarita(t, id).toLowerCase()}</b> · ${cifre(t, id)}`}${p.prezzo ? ` · vale ${p.prezzo} fiorini` : ''}</p><p>${html(p.descr || '')}</p>${t === 'arma' ? `<p class="spento">Colpi: ${p.abilita.map((a) => RG.DATI.abilita[a].nome).join(', ')}.</p>` : ''}${t === 'pozione' ? '<p class="spento">Si beve in battaglia, una volta sola: costa 3 punti azione.</p>' : ''}${extra}</div></div>`;
  l.querySelector('i').append(D.pezzo(t, id, 240)); if (t !== 'pozione') l.querySelector('i').dataset.grado = C.gradoPezzo(t, id); const chiudi = () => l.remove();
  l.querySelector('.chiudi').onclick = chiudi; l.onclick = (e) => { if (e.target === l) chiudi(); };
  $('#velo').append(l); dopo?.(l); return l;
}
/** L'inventario: si sceglie un uomo e gli si cambia l'equipaggiamento coi pezzi dei bagagli; in citta' si compra e si vende alla bottega.
 *  Primo tocco su un pezzo: cosa cambierebbe. Secondo tocco: fatto. */
function inventario(chi = camp.eroe, avviso = '') {
  const sc = camp.uomini.find((u) => u.id === chi) || camp.uomini[0], bg = camp.bagagli, EQ = RG.DATI.compagnia.equipaggiamento, n = camp.uomini.length;
  $('#alto').hidden = $('#basso').hidden = true; nota(); cartaDietro();
  segnaQui(() => inventario(sc.id), camp.citta ? () => false : null);
  const pz = (p, extra) => `<i data-pz="${p.tipo}:${p.id}"></i><b>${html(C.pezzo(p.tipo, p.id).nome)}</b><small>${C.NOMI_TIPI[p.tipo]}${p.tipo === 'pozione' ? '' : ` · ${cifre(p.tipo, p.id)}`}</small>${extra ? `<span class="spento">${extra}</span>` : ''}`;
  const f = foglio(`${camp.citta ? testataInCitta('Inventario') : testataCompagnia('inventario')}
    ${avviso ? `<p>${html(avviso)}</p>` : `<p class="spento">${segno('bagagli')}${bg.length}/${EQ.bagagli_max} nei bagagli${camp.citta ? ` · a ${html(C.citta(camp.citta).nome)} si vende, e dal fabbro si compra` : ' · si compra e si vende in città'}</p>`}
    <div class="scelte eroi gente" style="--n:${Math.max(5, n)}">${C.inFila(camp).map((u) => `<button data-u="${u.id}" class="${u.id === sc.id ? 'scelta' : ''}" aria-pressed="${u.id === sc.id}"><i></i><span>${html(primo(u.nome))}</span><small>${html(C.pezzo('arma', u.arma).nome.split(' ')[0])}</small></button>`).join('')}</div>
    <div class="inv">
      <div><h3>${html(sc.nome)}</h3>${figura(sc)}</div>
      <div><h3>Bagagli</h3>${bg.length ? `<div class="scelte pezzi">${bg.map((p, i) => `<button data-b="${i}">${pz(p, camp.citta ? `si vende a ${C.prezzoVendita(p)}` : '')}</button>`).join('')}</div>` : '<p class="spento">Vuoti. Ci finiscono quello che si toglie, il bottino delle vittorie e quello che si compra.</p>'}</div>
    </div>
    <div data-anteprima></div>`);
  intesta(f, 'carro', luogo());
  legaTestata(f);
  camp.uomini.forEach((u) => { const x = f.querySelector(`[data-u="${u.id}"]`); x.firstChild.append(ritrattoDi(u, 120)); x.onclick = () => inventario(u.id); });
  disegniIn(f, sc);
  const box = f.querySelector('[data-anteprima]'), tutti = () => f.querySelectorAll('[data-posto], [data-b]');
  const segna = (x, em) => { tutti().forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); }); x.classList.add('scelta'); if (em) x.insertAdjacentHTML('beforeend', em); };
  const cambia = (tipo, id) => {
    if (tipo === 'pozione') return `<p>${html(C.pezzo(tipo, id).descr)} Si beve in battaglia, una volta sola.</p>${sc.pozione ? `<p class="spento">Quella che porta ora torna nei bagagli.</p>` : ''}`;
    const c = C.confronto(sc, tipo, id), righe = c.righe.map((r) => `<div><span>${conSegno(r.nome)}</span><b class="${r.meglio ? 'bene' : 'male'}">${r.prima} → ${r.dopo}</b></div>`).join('');
    return `${righe ? `<div class="bollettino due">${righe}</div>` : '<p class="spento">Non cambia niente.</p>'}${c.perse.length ? `<p class="male">Con quest’arma non valgono più: ${html(c.perse.join(', '))}. I punti restano, tornano a valere riprendendo l’arma giusta.</p>` : ''}${c.riprese.length ? `<p class="bene">Tornano a valere: ${html(c.riprese.join(', '))}.</p>` : ''}${c.posaScudo ? '<p class="spento">Con un’arma a due mani lo scudo va nei bagagli.</p>' : ''}`;
  };
  // l'anteprima resta attaccata in fondo allo schermo; se copre il pezzo appena toccato, si scorre quel tanto che basta
  const mostra = (titolo, corpo) => {
    box.innerHTML = `<div class="proposta anteprima"><button class="chiudi" aria-label="Chiudi" data-indietro="2">✕</button><h3>${titolo}</h3>${corpo}</div>`;
    disegniIn(box);
    box.querySelector('.chiudi').onclick = () => { box.replaceChildren(); tutti().forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); }); };
    const x = f.querySelector('.scelta[data-posto], .scelta[data-b]');
    if (x) { const giu = x.getBoundingClientRect().bottom + 8 - box.getBoundingClientRect().top; if (giu > 0) $('#velo').scrollBy(0, giu); }
  };
  f.querySelectorAll('[data-posto]').forEach((x) => { x.onclick = () => {
    const t = x.dataset.posto;
    if (!sc[t]) { segna(x); mostra(`${C.NOMI_TIPI[t]}: niente`, `<p class="spento">${t === 'scudo' && C.pezzo('arma', sc.arma).due_mani ? 'Con un’arma a due mani non si regge uno scudo.' : 'Scegli un pezzo dai bagagli per darglielo.'}</p>`); return; }
    lente(t, sc[t], C.siToglie(t) ? '<button data-togli>Togli e metti nei bagagli</button>' : '<p class="spento">Si cambia soltanto: scegli un pezzo dai bagagli.</p>', (l) => {
      const tg = l.querySelector('[data-togli]');
      if (tg) tg.onclick = () => { if (C.togli(camp, sc.id, t)) { salvaCamp(); inventario(sc.id, `${C.NOMI_TIPI[t]} nei bagagli.`); } };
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
  segnaQui(() => reclute());
  const v = C.reclute(camp), P = RG.DATI.protezioni, M = RG.DATI.reclute.mestieri, n = camp.uomini.length;
  const f = foglio(`<div class="testata"><div><h2>Reclute a ${html(C.citta(camp.citta).nome)}</h2><p class="spento">${segno('fiorini')}${camp.fiorini} · ${n} uomini su ${C.massimo()} · ${segno('paga')}${C.pagaTotale(camp)}</p></div>${indietroHtml}</div>
    ${avviso ? `<p>${html(avviso)}</p>` : ''}
    ${v.length ? `<div class="scelte reclute">${v.map((d, i) => `<button data-r="${i}"><i></i><span><b>${html(d.nome)}</b><small>${html(M[d.mestiere]?.nome || '')}, livello ${d.livello}</small><span class="spento">${segno('fiorini')}${d.costo} · ${segno('paga')}${C.paga(d)}</span></span></button>`).join('')}</div><div data-scheda></div>` : '<p>Nessuno, oggi, cerca ingaggio. Gli uomini cambiano ogni pochi giorni.</p>'}
    ${n >= C.massimo() ? `<p class="spento">In campo scendono ${C.postiIn(camp)} uomini; più di ${C.massimo()} non si riesce a sfamarli e a tenerli in riga.</p>` : ''}`);
  intesta(f, 'locanda', luogo());
  legaIndietro(f);
  const scheda = (i) => {
    const d = v[i], no = C.noIngaggio(camp, i), x = f.querySelector(`[data-r="${i}"]`), u = new RG.Uomo(`offerta_${i}`, 0, [0, 0], d);
    f.querySelectorAll('[data-r]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); });
    x.classList.add('scelta');
    x.querySelector('span').insertAdjacentHTML('beforeend', no ? `<em class="male">${html(no)}</em>` : '<em>Tocca ancora per ingaggiarlo</em>');
    const roba = [RG.DATI.armi[d.arma].nome, d.corpo && P.corpi[d.corpo].nome, d.elmo && P.elmi[d.elmo].nome, d.scudo && P.scudi[d.scudo].nome].filter(Boolean).join(' · ');
    const righe = [['Vita', d.vita], ['Mischia', d.mischia], ['Tiro', d.tiro], ['Difesa', d.difesa], ['Iniziativa', d.iniziativa], ['Coraggio', d.coraggio], ['Fatica', d.fatica], ['Corazza', `${u.corpoMax + u.testaMax}`]];
    f.querySelector('[data-scheda]').innerHTML = `<div class="proposta recluta"><div class="testata uomo"><i></i><div><h3>${html(d.nome)}, ${html((M[d.mestiere]?.nome || '').toLowerCase())}</h3><p class="spento">Livello ${d.livello} · ingaggio ${segno('fiorini')}${d.costo} · ${segno('paga')}${C.paga(d)}</p><p class="spento">${html(roba)}</p></div></div><div class="bollettino due">${righe.map(([k, w]) => `<div><span>${conSegno(k)}</span><b>${w}</b></div>`).join('')}</div></div>`;
    f.querySelector('.recluta i').append(D.ritratto(u, u, 160));
  };
  f.querySelectorAll('[data-r]').forEach((x) => {
    const i = +x.dataset.r, u = new RG.Uomo(`offerta_${i}`, 0, [0, 0], v[i]); x.firstChild.append(D.ritratto(u, u, 120));
    x.onclick = () => {
      if (!x.classList.contains('scelta')) { scheda(i); return; }
      const sc = C.ingaggia(camp, i);
      if (!sc) return;
      salvaCamp();
      reclute(`${sc.nome} si unisce alla compagnia.${camp.uomini.length > C.postiIn(camp) ? ` In battaglia scendono ${C.postiIn(camp)} uomini: chi resta indietro si sceglie nella scheda di ciascuno.` : ''}`);
    };
  });
}
/** Scheda di un uomo della compagnia. */
function uomo(sc) {
  segnaQui(() => uomo(sc));
  const A = RG.DATI.arti, d = C.perBattaglia(sc), e = C.effetto(sc), P = RG.DATI.protezioni, pr = C.proposta(sc);
  const val = (k) => `${k === 'vita' ? `${d.vita - sc.ferita}/${d.vita}` : d[k]}${e[k] ? ` <small class="${e[k] > 0 ? 'bene' : 'male'}">(${e[k] > 0 ? '+' : '−'}${Math.abs(e[k])})</small>` : ''}`;
  const righe = [['Vita', val('vita')], ['Mischia', val('mischia')], ['Tiro', val('tiro')], ['Difesa', val('difesa')], ['Iniziativa', val('iniziativa')], ['Coraggio', val('coraggio')], ['Fatica', val('fatica')]];
  // le arti che puo' esercitare: punti e prossima soglia di talento
  const arti = Object.keys(A).filter((k) => C.arteVale(sc, k)).map((k) => { const n = sc.arti[k] || 0, so = Object.keys(A[k].talenti).map(Number).sort((x, y) => x - y).find((x) => x > n); return [A[k].nome, `${n}${so ? `<small>/${so}</small>` : ''}`]; });
  const talenti = sc.talenti.map(C.talento).filter(Boolean);
  const f = foglio(`<div class="testata uomo"><div><h2>${html(sc.nome)}</h2><p class="spento">${C.mestiere(sc) ? `${html(C.mestiere(sc))} · ` : ''}Livello ${sc.livello} · esperienza ${sc.esperienza}/${C.serve(sc)} · ${segno('paga')}${C.paga(sc)} · ${html(C.salute(sc).replace(/^./, (c) => c.toLowerCase()))}${sc.id === camp.eroe ? ' · il tuo eroe' : ''}</p></div>${indietroHtml}</div>
    ${sc.dote ? `<p class="bene">${html(sc.dote)}</p>` : ''}
    ${pr ? `<div class="proposta"><h3>${html(pr.titolo)}: scegli${sc.scelte.length > 1 ? ` <small>(poi altre ${sc.scelte.length - 1})</small>` : ''}</h3><div class="scelte due">${pr.voci.map((v, i) => `<button data-p="${i}"><b>${html(v.nome)}</b>${v.descr ? `<small>${html(v.descr)}</small>` : ''}</button>`).join('')}</div></div>` : ''}
    ${sc.id !== camp.eroe && (sc.riserva || camp.uomini.length > C.postiIn(camp)) ? (() => { const dentro = C.schierati(camp, C.postiIn(camp)).has(sc.id), fuori = !sc.riserva && !dentro; return `<div class="riserva"><p class="spento">${sc.riserva ? 'In riserva: scende in campo solo se mancano gli altri.' : fuori ? `Resta fuori: in campo scendono ${C.postiIn(camp)} uomini, l’eroe sempre, e gli altri sono arrivati prima.` : `In campo scendono ${C.postiIn(camp)} uomini, l’eroe sempre.`}</p><button data-ris${fuori ? ' data-davanti' : ''}>${sc.riserva ? 'Rimettere in campo' : fuori ? 'Far scendere in campo' : 'Mettere in riserva'}</button></div>`; })() : ''}
    <div class="colonne">${figura(sc)}<div class="bollettino due">${righe.map(([k, v]) => `<div><span>${conSegno(k)}</span><b>${v}</b></div>`).join('')}</div></div>
    <div class="colonne"><div><h3>Arti</h3><div class="bollettino due">${arti.map(([k, v]) => `<div><span>${html(k)}</span><b>${v}</b></div>`).join('')}</div>
    ${talenti.length ? `<p class="spento">Talenti: ${talenti.map((t) => `<b>${html(t.nome)}</b> (${html(C.descrivi(t.effetto))})`).join(', ')}.</p>` : ''}
    ${sc.ferite.length ? `<p class="male">Ferite che non guariscono: ${html(sc.ferite.map((x) => RG.DATI.compagnia.ferite_permanenti[x].nome.toLowerCase()).join(', '))}.</p>` : ''}</div>
    ${C.noCongedo(camp, sc.id) ? '' : `<div class="congedo"><button data-congeda>Congeda ${html(primo(sc.nome))}</button></div>`}</div>`);
  disegniIn(f, sc); legaIndietro(f);
  f.querySelectorAll('[data-posto]').forEach((x) => { x.onclick = () => { if (sc[x.dataset.posto]) lente(x.dataset.posto, sc[x.dataset.posto], '<button data-inv>Cambia dall’Inventario</button>', (l) => { l.querySelector('[data-inv]').onclick = () => avanti(() => inventario(sc.id)); }); }; });
  // congedo: il primo tocco avvisa, il secondo lo manda via
  const cg = f.querySelector('[data-congeda]'); if (cg) cg.onclick = () => {
    if (!cg.dataset.ok) { cg.dataset.ok = 1; cg.className = 'scelta'; cg.textContent = `Tocca ancora: ${primo(sc.nome)} se ne va per sempre`; return; }
    const r = C.congeda(camp, sc.id); if (!r) return; salvaCamp();
    accampamento(`${r.nome} lascia la compagnia.${r.tenuti ? ' La sua roba resta nei bagagli.' : ''}${r.lasciati ? ` I bagagli sono pieni: ${r.lasciati === 1 ? 'un pezzo resta' : `${r.lasciati} pezzi restano`} a lui.` : ''}`);
  };
  const ris = f.querySelector('[data-ris]'); if (ris) ris.onclick = () => { if ('davanti' in ris.dataset ? C.davanti(camp, sc.id) : C.riserva(camp, sc.id)) { salvaCamp(); uomo(sc); } };
  // primo tocco: anteprima; secondo tocco sulla stessa proposta: conferma
  f.querySelectorAll('[data-p]').forEach((x) => { x.onclick = () => {
    if (x.classList.contains('scelta')) { C.scegliProposta(camp, sc.id, +x.dataset.p); salvaCamp(); uomo(sc); return; }
    f.querySelectorAll('[data-p]').forEach((y) => { y.classList.remove('scelta'); y.querySelector('em')?.remove(); });
    x.classList.add('scelta');
    x.insertAdjacentHTML('beforeend', '<em>Tocca ancora per scegliere</em>');
  }; });
}
