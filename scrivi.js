// I comandi dell'app che scrivono, sul nuovo calcolo (cuore.js). Comportamento e testi vengono dal prototipo.
// Regola di ogni comando: pushUndo → S = calcola(pl.cuore) → modifica dello stato → update(true). Mai usare Ponte.S per modificare:
// dopo il disegno i segnaposto sono appena rifatti e non hanno ancora il loro muro. Ponte.S serve solo a disegnare e a leggere.
const Scrivi = (() => {
  const C = Cuore, st_ = () => piano().cuore, S_ = () => Ponte.S && Ponte.S.st === st_() ? Ponte.S : null;
  const giu = p => { const c = piano().cuo || [0, 0]; return [p[0] + c[0], -(p[1] + c[1])]; };   // app → cuore
  const scr = p => { const a = Ponte.A(piano(), p); return [SX(a[0]), SY(a[1])]; }, daScr = p => giu([WX(p[0]), WY(p[1])]);
  const piu = (p, e, k) => [p[0] + e[0] * k, p[1] + e[1] * k], medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const NO = 'Non ancora disponibile nella versione nuova.';
  const nuovo = () => ({th: {P: P_() || .30, T: T_() || .10}, mis: [], nomi: [], walls: [], ap: [], par: []});
  const inizio = () => { pushUndo(); undemo(); return C.calcola(st_()); };
  let q = null, dente = null, risega = null, tutto = false, spiego = null;   // q = domanda aperta {m, e, i, coda, cambiato}
  // contorni di una stanza: il suo e quelli dei vani in mezzo; gli spigoli si contano di seguito (c)
  const giri = r => { let c0 = 0; return [{rm: r.rm, P: r.P, lati: r.lati, ok: true}, ...r.buchi.map((b, j) => ({rm: r.rm.buchi[j], P: b.P, lati: b.lati, ok: b.ok, solo: b.solo}))].map((g, f) => { const x = {...g, f, c0}; c0 += g.P.length; return x; }); };
  // con un setto anche il giro che gli passa attorno (b = contorno da cui viene). Il muro staccato da tutto è già lì: tra i vani non si ripete
  const giriT = r => { const L = giri(r); let c0 = L.reduce((n, g) => n + g.P.length, 0); return [...L, ...r.setti.map((z, j) => { const g = {...z, f: L.length + j, c0}; c0 += g.P.length; return g; })]; }, giriS = r => giriT(r).filter(g => !g.solo || g.b !== undefined), libero_ = (g, l) => g.b !== undefined && (l.tot || l.testa || l.via);   // libero_ = lato che è già scritto altrove
  const punti = r => giriT(r).flatMap(g => g.rm.cor.map((A, i) => ({A, P: g.P[i]}))), usa = (r, k) => giriS(r).some(g => g.rm.sides.some(s => s.segs.includes(k)));
  const verso = (g, l) => { const e = C.norm(l.P, l.Q), n = [-e[1], e[0]]; return C.dentro(piu(medio(l.P, l.Q), n, .04), g.P) === !(g.b ?? g.f) ? n : [-n[0], -n[1]]; };   // dal lato verso la stanza

  /* ---- comandi non ancora collegati (elenco spiegato in DA COLLEGARE.md) ---- */
  const BLOCCHI = {'[data-pdxf]': 'Piano da DXF', '#bAddAp,#bClrMis,[data-run],[data-faci],[data-fac],[data-q],[data-w="filo"],[data-w="dm"],[data-w="rient"],[data-w="rif"],[data-w="mis"]': 'Campi del vecchio pannello del muro'};
  const libero = '#qpan,#bUndo,#bFit,#bZoom,#zpan,#bGrafica,#bRotL,#bRotR,#bRot0,#bFull,#bBack,.mpop,dialog';
  const ferma = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  ['click', 'input', 'change'].forEach(t => document.addEventListener(t, e => { if (typeof R === 'undefined' || !R || !e.target.closest) return;
    if (!piano().cuore) { if (t === 'click' && e.target.closest('[data-dente]')) { ferma(e); toast('Questo rilievo è col calcolo vecchio: qui il dente non si può fare. Dal menu premi «Nuovo rilievo».'); } return; }
    if (e.target.closest(Object.keys(BLOCCHI).join(','))) { ferma(e); closeFly(); toast(NO); if (t !== 'click') renderSide(); return; }
    if (t === 'change' && e.target.dataset.w === 'sp') { const w = ui.sel && piano().walls.find(x => x.id === ui.sel.id); if (w) { pushUndo(); muro([w], w.tipo, e.target.value); update(true); } return; }
    if (t !== 'click') return;
    if (q && e.target.closest('button') && !e.target.closest(libero)) { ferma(e); toast('Prima rispondi alla domanda: anche «Decido dopo» va bene.'); return; }
    if (e.target.closest('[data-dente]')) { ferma(e); closeInline(true); if (q) return; const on = !ui.dente; posaTutto(); ui.dente = on; if (on) { ui.mode = 'select'; ui.sel = null; toast('Dente: tocca il punto del muro dove comincia.'); } updTools(); draw(); renderSide(); pannello(); return; }
    if (ui.dente && e.target.closest('.tmain button')) { ui.dente = false; dente = null; pannello(); updTools(); }
    const c = e.target.closest('[data-cu]'); if (c) { ferma(e); azione(c.dataset.cu); } }, true));
  const posaTutto = () => { panClose(); closeFly(); if (ui.guide) stopGuide(); ui.placeDim = false; ui.dimA = ui.dimHover = null; ui.place = null; ui.placeSc = false; ui.placeFoto = ui.placeNord = ui.winArm = false; ui.ghost = ui.scGhost = null; dente = null; };
  // cambiando piano, pagina o annullando: la misura della domanda è già salvata «in attesa», quindi vale come «Decido dopo»
  const via = () => { q = dente = risega = spiego = null; ui.dente = false; pannello(); };

  // una misura in attesa entra appena torna; una «da rimisurare» (rim: la tolse un dente) solo se le altre dicono già lo stesso numero
  const riprova = st => { const S0 = C.calcola(st), mar = m => !m.persa && !m.rim && C.marc(S0.M, m);
    // la casa è cambiata e il marciapiede non torna più: le sue misure si rileggono in ordine, così resta fuori quella di troppo e non si sporcano le altre
    const prima = st.mis.filter(m => mar(m) && !(m.att && !m.casa)); if (S0.storto || S0.buone.some(m => mar(m) && Math.abs(m.res) > .012)) st.mis.filter(mar).forEach(m => { m.att = true; });
    for (let g = 0; g <= st.mis.length; g++) { const S = C.calcola(st), v = m => C.val(S.M, S.u, m), m = st.mis.find(m => { if (!m.att || m.persa) return false; if (m.rim) return Math.abs(v(m) - m.v) <= C.TOL && S.fis(() => v(m)); const e = C.valuta(S, m, true); if (e.casa) m.casa = true; else delete m.casa; return e.ok; }); if (!m) break; delete m.att; delete m.rim; } const via = prima.filter(m => m.att && !m.casa).length; if (via) toast(via === 1 ? 'Con la casa così una misura del marciapiede non torna più: è in rosso, da ricontrollare.' : `Con la casa così ${via} misure del marciapiede non tornano più: sono in rosso, da ricontrollare.`); return raddrizza(st); };
  // misura del marciapiede in più finché la casa non è misurata: resta scritta, non sposta niente e si controlla dopo
  const rossa = m => m.att && !m.casa || m.nt;
  // un dente non ancora misurato resta come sta nello schizzo: le misure scritte dopo non lo rovesciano e non lo fanno enorme. Si sposta la parte che nessuna misura tiene ferma
  function raddrizza(st) { let S = C.calcola(st);
    for (const id of S.M.W.filter(w => w.j).map(w => w.id)) { const leggi = S => { const k = S.M.W.findIndex(w => w.id === id), w = S.M.W[k]; return {k, w, v: C.sub(S.muri[k].b, S.muri[k].a)}; }, {k, w, v} = leggi(S), s = C.sub(S.M.N[w.b].p, S.M.N[w.a].p), L0 = C.len(s), e = [s[0] / L0, s[1] / L0], x = C.dot(v, e), lato = S.rooms.flatMap(giriS).flatMap(g => g.lati.filter((l, i) => g.rm.sides[i].segs.length === 1 && g.rm.sides[i].segs[0] === k))[0];
      if (!lato || L0 < .02 || Math.abs(x - L0) < .02 || S.fis(() => C.val(S.M, S.u, lato.m))) continue;
      const prova = (st, n, segno) => { const Z = C.calcola(st), r = Z.M.run[Z.M.N[n].w.find(j => j !== k)], u = Z.u.map(q => ({...q})); if (u[r].o) return null; u[r].d += segno * (L0 - x) * C.dot(Z.M.R[r].n, e); C.riporta(Z, u); return C.calcola(st); };
      const buona = [[w.a, -1], [w.b, 1]].find(([n, g]) => { const Z = prova(JSON.parse(JSON.stringify(st)), n, g); return Z && Math.abs(C.dot(leggi(Z).v, e) - L0) < .03; }); if (buona) S = prova(st, ...buona); }
    return S; }

  /* ---- spessori: gli spigoli si spostano con la faccia, le misure li seguono ---- */
  function spessore(st, f) { const S = C.calcola(st); S.M.W.forEach(f); C.riporta(S, S.u); return S; }
  function spessori(pl) { const st = pl.cuore, buono = v => v >= .04 && v <= 1.5, n = {P: P_(), T: T_()}, th = {...st.th}; ['P', 'T'].forEach(t => { if (buono(n[t])) th[t] = n[t]; }); if (th.P === st.th.P && th.T === st.th.T) return;
    if (st.walls.length) spessore(st, w => { if (!w.sp && th[w.t]) w.th = th[w.t]; }); st.th = th; }
  function muro(ws, tipo, sp) { const pl = piano(), st = pl.cuore, v = num(sp), ks = ws.map(w => pl.walls.indexOf(w)), base = {W: .05, S: .02}; if ((tipo === 'X' || (tipo === 'W' && String(sp || '').trim())) && !(v >= .02 && v <= 1.5)) return;
    undemo(); const con = tipo === 'X' || (tipo === 'W' && v > 0); spessore(st, (w, k) => { if (!ks.includes(k)) return; if (tipo !== 'X') w.t = tipo; w.sp = con ? v : undefined; w.th = con ? v : st.th[tipo] || base[tipo]; });
    ws.forEach(w => { w.tipo = tipo; w.sp = con ? fN(v) : ''; }); riprova(st); }

  /* ---- muri ---- */
  const incrocio = (A, e, w) => { const f = C.sub(w.b, w.a), D = e[0] * f[1] - e[1] * f[0]; if (Math.abs(D) < 1e-6) return null; const k = C.sub(w.a, A), t = (k[0] * f[1] - k[1] * f[0]) / D; return piu(A, e, t); };
  function traccia(chain, tipo, tol) { const st = st_(), S = inizio(); C.riporta(S, S.u); const W = st.walls, th = w => w.sp || st.th[w.t] || .05, tira = w => lOff(layerOf({tipo: w.t, sp: w.sp})) ? 0 : tol, P = chain.map(p => giu([p.x, p.y])), n = P.length - 1;
    // un capo che finisce vicino a un muro (anche solo alla sua faccia) arriva fino a lui, senza storcere il tratto
    [[0, 1], [n, n - 1]].forEach(([i, j]) => { const p = P[i]; if (W.some(w => C.suSeg(p, w.a, w.b).d < .02)) return; let b = null; W.forEach(w => { if (C.suSeg(P[j], w.a, w.b).d < .02) return; const s = C.suSeg(p, w.a, w.b), x = incrocio(p, C.norm(P[j], p), w); if (s.d < Math.max(tira(w), th(w) / 2 + .08) && x && C.dist(x, p) < .6 && C.suSeg(x, w.a, w.b).d < .02 && (!b || s.d < b.d)) b = {d: s.d, x}; }); if (b) P[i] = b.x; });
    const nuovi = P.slice(1).map((p, i) => ({a: P[i], b: p, t: tipo, o: !!chain[i + 1].obl && Math.min(Math.abs(p[0] - P[i][0]), Math.abs(p[1] - P[i][1])) > .01})).filter(w => C.dist(w.a, w.b) >= .05);
    // capi rimasti liberi vicino al muro nuovo: arrivano fino a lui
    W.forEach(w => ['a', 'b'].forEach(k => { if (W.some(z => z !== w && C.suSeg(w[k], z.a, z.b).d < .02) || nuovi.some(t => C.suSeg(w[k], t.a, t.b).d < .02)) return; const e = C.norm(w.a, w.b), t = nuovi.find(t => { const x = incrocio(w[k], e, t); return x && C.suSeg(w[k], t.a, t.b).d < (tira(w) || th(t) / 2 + .08) && C.dist(x, w[k]) < .6 && C.suSeg(x, t.a, t.b).d < .02; }); if (t) w[k] = incrocio(w[k], e, t); }));
    st.walls.push(...nuovi); const Z = C.calcola(st); C.riporta(Z, Z.u);
    // un vano disegnato proprio sopra il nome: il nome resta alla stanza, non passa al vano (la casa dentro un marciapiede nuovo invece tiene il suo)
    const vecchi = S.rooms.map(r => r.nome); Z.rooms.forEach((r, i) => { if (vecchi.includes(r.nome)) return; const j = Z.rooms.findIndex(x => x !== r && vecchi.includes(x.nome) && r.buchi.some(b => C.dentro(x.c, b.P))); if (j >= 0 && S.rooms.find(z => z.nome === Z.rooms[j].nome).est === r.est) [st.nomi[i].n, st.nomi[j].n] = [st.nomi[j].n, st.nomi[i].n]; });
    riprova(st); update(true); }
  // muri del DXF, già disposti dall'app: diventano lo schizzo del cuore, senza misure. I segnaposto tengono codici di muri e nodi (scale agganciate)
  function daMuri(pl) { const T = topo(pl), st = pl.cuore = nuovo(), p = id => { const n = nd(pl, id); return [n.x, -n.y]; }; pl.cuo = [0, 0];
    pl.walls.forEach((w, i) => { const a = p(w.a), b = p(w.b), I = T.info.get(w.id), su = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; w.cid = i + 1; st.walls.push({id: i + 1, a, b, t: w.tipo, o: isObl(w), ...(num(w.sp) > 0 ? {sp: num(w.sp)} : {})});
      (w.ap || []).forEach(x => { x.cu = st.ap.length + 1; st.ap.push({id: x.cu, tipo: x.tipo === 'finestra' ? 'F' : 'O', w: num(x.l), lp: 1, s: 1, q: su((I.da + num(x.d) + num(x.l) / 2) / I.len)}); });
      st.ap.push({id: st.ap.length + 1, seg: 'w:' + w.id, tipo: '-', w: 0, q: su(.37)}); });
    // due muri di fila sfalsati (facciata a gradino, spessori diversi) nel DXF si toccano solo con il corpo: un pezzetto di muro li unisce, se no la stanza resta aperta
    const W = st.walls.slice(), th = w => w.sp || st.th[w.t] || .05; W.forEach(w => ['a', 'b'].forEach(i => { if (W.some(v => v !== w && C.suSeg(w[i], v.a, v.b).d < .02)) return; const e = C.norm(w.a, w.b);
      const x = W.filter(v => v !== w).flatMap(v => [v.a, v.b].map(p => { const d = C.sub(p, w[i]), av = C.dot(d, e); return {p, av, lat: Math.abs(d[0] * e[1] - d[1] * e[0]), s: (th(v) + th(w)) / 2}; })).filter(x => Math.abs(x.av) < .1 && x.lat < x.s).sort((x, y) => x.lat - y.lat)[0]; if (!x) return;
      w[i] = piu(w[i], e, x.av); if (x.lat < .02) return; const c = W.find(v => [v.a, v.b].some(p => C.dist(p, x.p) < .02) && Math.abs(C.dot(C.norm(v.a, v.b), e)) < .1) || w;   // il tramezzo che arriva sul gradino lo prolunga
      st.walls.push({id: st.walls.length + 1, a: w[i], b: x.p, t: c.t, o: w.o, j: 1, ...(c.sp ? {sp: c.sp} : {})}); }));
    const S = C.calcola(st); C.riporta(S, S.u); }
  // muri di un altro piano, stesso posto nell'edificio (dx, dy = differenza tra le due origini), senza misure né aperture. dst può non essere il piano aperto. Torna quanti ne ha messi
  function copia(src, dst, ws, dx, dy) { const S = C.calcola(JSON.parse(JSON.stringify(src.cuore))), W = C.riporta(S, S.u).walls, st = dst.cuore, Z = C.calcola(st), c = dst.cuo = dst.cuo || [0, 0]; C.riporta(Z, Z.u);
    const qui = st.walls.slice(), n0 = Math.max(0, ...qui.map(w => w.id || 0)), p = q => { const z = Ponte.A(src, q); return [z[0] + dx + c[0], -(z[1] + dy + c[1])]; };
    // una linea che lì c'è già, spostata di poco (i due corpi si toccano), tiene il posto che ha lì, e gli spigoli vanno con lei. h = coordinata della linea (1 = y)
    const K = ws.map(w => src.walls.indexOf(w)).filter(k => W[k]), via = new Map(), th = (s, w) => w.sp || s.th[w.t] || .05, tr = (a, b, i) => [a[i], b[i]].sort((x, y) => x - y);
    K.forEach(k => { const w = W[k], a = p(w.a), b = p(w.b), e = C.norm(a, b), h = Math.abs(e[0]) > .5 ? 1 : 0, r = S.M.run[k], [m, n] = tr(a, b, 1 - h); if (!w.o) qui.forEach(v => { if (v.o || Math.abs(C.dot(C.norm(v.a, v.b), e)) < .99) return; const d = v.a[h] - a[h], [f, g] = tr(v.a, v.b, 1 - h);
      if (Math.abs(d + (v.f || 0) - (w.f || 0)) < (th(st, v) + th(src.cuore, w)) / 2 && Math.min(n, g) - Math.max(m, f) > .05 && !(via.has(r) && Math.abs(via.get(r).d) <= Math.abs(d))) via.set(r, {h, d}); }); });
    const capo = (q, n) => { const z = p(q), o = z.slice(); K.forEach(k => { const x = via.get(S.M.run[k]); if (x && [S.M.W[k].a, S.M.W[k].b].includes(n)) z[x.h] = o[x.h] + x.d; }); return z; };
    const nuovi = K.flatMap(k => { const {l, ...w} = W[k], a = capo(w.a, S.M.W[k].a), b = capo(w.b, S.M.W[k].b), e = C.norm(a, b), L = C.dist(a, b); if (via.has(S.M.run[k])) delete w.f;
      // i tratti dove lì c'è già un muro (entro 10 cm) non si ripetono
      const gia = qui.filter(v => { const d = C.sub(v.a, a); return Math.abs(d[0] * e[1] - d[1] * e[0]) < .1; }).map(v => ({v, t: [v.a, v.b].map(q => C.dot(C.sub(q, a), e)).sort((x, y) => x - y)})).filter(({v}) => Math.abs(C.dot(C.norm(v.a, v.b), e)) > .99), coperto = t => gia.some(({v}) => C.suSeg(piu(a, e, t), v.a, v.b).d < .1);
      const tagli = [0, L, ...gia.flatMap(g => g.t).filter(t => t > .1 && t < L - .1)].sort((x, y) => x - y), out = []; for (let i = 1; i < tagli.length; i++) { const [f, t] = [tagli[i - 1], tagli[i]]; if (t - f >= .05 && !coperto((f + t) / 2)) out.push({...w, a: piu(a, e, f), b: piu(a, e, t), id: n0 + w.id, pa: n0 + (w.pa || w.id)}); } return out; });
    // un capo libero raggiunge il muro di questo piano, che può stare qualche centimetro più in là
    nuovi.forEach(w => [['a', 'b'], ['b', 'a']].forEach(([i, j]) => { if (nuovi.some(z => z !== w && C.suSeg(w[i], z.a, z.b).d < .02) || qui.some(v => C.suSeg(w[i], v.a, v.b).d < .02)) return;
      const x = qui.map(v => incrocio(w[i], C.norm(w[j], w[i]), v)).filter((x, k) => x && C.suSeg(x, qui[k].a, qui[k].b).d < .02).sort((x, y) => C.dist(x, w[i]) - C.dist(y, w[i]))[0]; if (x && C.dist(x, w[i]) < .3) w[i] = x; }));
    if (nuovi.length) { st.walls.push(...nuovi); const X = C.calcola(st); C.riporta(X, X.u); riprova(st); } return nuovi.length; }
  // chi chiama ha già fatto pushUndo. rec = la stanza eliminata: il suo nome non passa alla vicina. Torna quante porte e finestre se ne sono andate
  function togliMuri(ws, rec) { const pl = piano(), st = pl.cuore, n = Ponte.veri(st).length; ws.map(w => pl.walls.indexOf(w)).filter(k => k >= 0).sort((a, b) => b - a).forEach(k => { C.togliMuro(C.calcola(st), k); if (rec) st.nomi = st.nomi.filter(z => z.n !== rec.cn); });
    riprova(st); return n - Ponte.veri(st).length; }
  // «Elimina ambiente»: via i muri che chiudono solo lui; verso balconi e marciapiedi resta una linea «Superficie»
  function togliStanza(rec) { const pl = piano(), st = pl.cuore, L = muriSoli(pl, rec._c), F = L.filter(w => L.fuori.has(w.id)); if (!L.length) return;
    if (F.length) { const cu = F.flatMap(w => (w.ap || []).map(a => a.cu)), S = C.calcola(st); C.riporta(S, S.u); st.ap = st.ap.filter(o => !cu.includes(o.id)); tieni(p => !cu.includes(p.a.ap) && !cu.includes(p.b.ap)); muro(F, 'S'); Object.assign(rec, {vuoto: true, nome: 'Vuoto', dest: 'Altro'}); }
    else pl.rooms = pl.rooms.filter(r => r !== rec); togliMuri(L.filter(w => !L.fuori.has(w.id)), F.length ? null : rec); }

  /* ---- muri obliqui: si cambia la linea già calcolata, poi «riporta» sposta spigoli, misure e aperture ---- */
  // muro intero (tutti i pezzi in linea, con l'altra metà se c'è un dente): un pezzo solo farebbe due linee quasi parallele, che si incontrano lontanissimo
  const muretto = (M, r) => M.R[r].segs.every(k => M.W[k].j);
  const interi = (M, k0) => { const L = new Set([M.run[k0]]), pa = r => M.R[r].segs.map(k => M.W[k].pa); L.forEach(r => M.R.forEach((q, i) => { if (!muretto(M, i) && q.o === M.R[r].o && pa(i).some(p => pa(r).includes(p))) L.add(i); })); return [...L]; };
  function obliqui(S, rs) { const {M} = S; let id = Math.max(...M.W.map(w => w.id || 0)); rs.forEach(r => { id++; M.R[r].segs.forEach(k => { M.W[k].o = true; M.W[k].id = id; }); }); C.riporta(S, S.u); delete S.st.fatte; }   // id nuovo e uguale: i pezzi restano una linea sola
  function dritto(st, k0) { const S = C.calcola(st), {M} = S, u = S.u.map(l => ({...l})), rs = interi(M, k0), nodi = new Set(rs.flatMap(r => M.R[r].nodi)), p = n => { const k = M.N[n].w.find(k => rs.includes(M.run[k])); const q = S.muri[k][M.W[k].a === n ? 'a' : 'b'], l = S.u[M.run[k]], N = [Math.cos(l.g), Math.sin(l.g)]; return piu(q, N, l.d - C.dot(q, N)); };   // sulla linea, senza lo scarto dei muri a filo
    const L = M.R[M.run[k0]].nodi, e = C.norm(p(L[0]), p(L[L.length - 1])), ai = [L[0], L[L.length - 1]].flatMap(n => M.N[n].w).filter(k => !M.W[k].o).map(k => M.W[k].H), H = new Set(ai).size === 1 ? !ai[0] : Math.abs(e[0]) >= Math.abs(e[1]);   // tra due muri paralleli può stare solo di traverso
    const metti = (r, H) => { const R = M.R[r], g = H ? Math.PI / 2 : 0, n = [Math.cos(g), Math.sin(g)], c = R.nodi.flatMap(n => M.N[n].w).find(k => M.run[k] !== r && !M.W[k].o && M.W[k].H === H && !M.W[k].j), a = p(R.nodi[0]), b = p(R.nodi[R.nodi.length - 1]);
      // oltre i 45° la perpendicolare cambia verso: si scambiano anche le due facce
      if (C.dot(n, [Math.cos(u[r].g), Math.sin(u[r].g)]) < 0) { const X = M.rooms.flatMap(C.contorni), teste = R.nodi.map(n => M.run[M.N[n].t]).filter(t => t !== undefined); X.forEach(x => x.sides.forEach(s => { if (s.r === r || teste.includes(s.r)) s.s *= -1; })); new Set(X.flatMap(x => x.cor)).forEach(c => { if (M.run[c.a] === r) c.sa *= -1; if (M.run[c.b] === r) c.sb *= -1; }); teste.forEach(t => { u[t].d *= -1; }); R.segs.forEach(k => { if (M.W[k].f !== undefined) M.W[k].f *= -1; }); }
      R.g = g; R.n = n; R.o = false; u[r] = {g, o: false, d: c !== undefined ? u[M.run[c]].d : C.dot([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n)}; R.segs.forEach(k => { M.W[k].o = false; M.W[k].H = H; }); };
    M.W.forEach((w, k) => { if (w.o && !rs.includes(M.run[k]) && muretto(M, M.run[k]) && nodi.has(w.a) && nodi.has(w.b)) metti(M.run[k], !H); }); rs.forEach(r => metti(r, H)); C.riporta(S, u);
    // le misure che con il muro dritto non tornano aspettano una decisione: prima le diagonali, poi le più recenti
    for (;;) { const Z = C.calcola(st), no = Z.buone.filter(m => Math.abs(m.res) > C.TOL); if (!no.length) return Z; (no.filter(m => m.diag).pop() || no.pop()).att = true; } }
  const dritti = (M, r) => [...new Set(r.rm.sides.map(s => M.run[s.segs[0]]))].filter(q => !M.W[M.R[q].segs[0]].o && !muretto(M, q));
  // tutti obliqui tranne il più lungo; a nessuna stanza vicina si toglie l'ultimo muro dritto, che è il suo riferimento
  function fuoriSquadra(S, r) { const {M} = S, L = dritti(M, r).map(q => ({q, l: Math.max(...r.lati.filter((l, i) => r.rm.sides[i].r === q).map(l => l.L))})).sort((a, b) => a.l - b.l), via = new Set();
    L.forEach(({q}) => { const g = interi(M, M.R[q].segs[0]), t = new Set([...via, ...g]); if (S.rooms.every(x => { const d = dritti(M, x); return !d.some(q => g.includes(q)) || d.some(q => !t.has(q)); })) g.forEach(q => via.add(q)); }); obliqui(S, [...via]); return via.size; }
  function gira(w) { const st = st_(), k = piano().walls.indexOf(w), S = inizio(), prima = attese().length;
    if (isObl(w)) { dritto(st, k); riprova(st); update(true); const n = attese().length - prima; return toast('Il muro è tornato dritto.' + (n > 0 ? ` ${n === 1 ? 'Una misura non torna più: la trovi' : n + ' misure non tornano più: le trovi'} nei Controlli.` : '')); }
    obliqui(S, interi(S.M, k)); riprova(st); update(true); toast('Ora il muro è obliquo: diagonali e lunghezze ne decidono l\'inclinazione.'); }
  function storta(m) { const S = inizio(), r = S.rooms.find(r => r.nome === m.st), n = r ? fuoriSquadra(S, r) : 0; if (!n) { ui.undo.pop(); return toast('Nessun muro da rendere obliquo in questa stanza.'); }
    riprova(S.st); update(true); toast(`Stanza fuori squadra: ${n === 1 ? '1 muro ora è obliquo' : n + ' muri ora sono obliqui'}, ${dritti(S.M, r).length > 1 ? 'gli altri restano dritti' : 'il più lungo resta dritto'} come riferimento.` + (m.att ? ` La diagonale ${f2(m.v)} non torna ancora con le altre misure: guarda i Controlli.` : '')); }
  // «Sistema inclinando un muro»: i due capi del muro intero
  function capi(w) { const pl = piano(), {M} = C.calcola(gemello()), k0 = pl.walls.indexOf(w), rs = interi(M, k0), altri = n => M.N[n].w.filter(k => !rs.includes(M.run[k])), L = [...new Set(rs.flatMap(r => [M.R[r].nodi[0], M.R[r].nodi[M.R[r].nodi.length - 1]]))].filter(n => !altri(n).some(k => muretto(M, M.run[k])));
    return L.slice(0, 2).map((n, i) => { const p = L[1 - i], at = altri(n); return {n, p, eid: pl.nodes[n].id, pid: pl.nodes[p].id, sH: !M.W[k0].H, why: !at.length ? 'l\'estremo è libero, non incontra un muro su cui scorrere' : at.some(k => M.W[k].o) ? 'in quello spigolo arriva un muro obliquo' : ''}; }); }
  const gemello = () => JSON.parse(JSON.stringify(st_()));
  // il capo e scorre lungo il muro che incontra: le misure che arrivano al muro inclinato, tranne quelle al capo fermo, se ne vanno: decide la diagonale (st.mis[i]). La lunghezza del muro inclinato rientra dopo, se torna
  function inclina(st, w, e, i) { const S = C.calcola(st), {M} = S, dg = st.mis[i], rs = interi(M, piano().walls.indexOf(w)), mio = c => c.n !== e.p && [c.a, c.b].some(k => rs.includes(M.run[k])), vive = st.mis.filter(m => !m.persa && !m.diag && !m.fili), sua = m => rs.includes(M.run[m.k]);
    const via = vive.filter(m => !sua(m) && (mio(m.A) || mio(m.B))), sue = vive.filter(m => !m.att && sua(m)), ok = S.rooms.map(r => r.ok), persa = st.mis.filter(m => m.persa && !m.fili).length, squadra = st.mis.filter(m => m.fili && !m.persa);
    const capo = (X, n) => { const k = M.N[n].w.find(k => rs.includes(M.run[k])); return X.muri[k][M.W[k].a === n ? 'a' : 'b']; }, lungo = X => C.sub(capo(X, e.n), capo(X, e.p)), d0 = lungo(S);
    obliqui(S, rs); st.mis = st.mis.filter(m => !via.includes(m)); sue.forEach(m => { m.att = true; }); dg.att = true; if (C.valuta(C.calcola(st), dg).ok) delete dg.att; const Z = riprova(st), lato = m => { const n = [m.A, m.B].map(c => C.nome(Z.M, c)); return Z.rooms.flatMap(giri).flatMap(g => g.lati).find(l => [l.m.A, l.m.B].every(c => n.includes(C.nome(Z.M, c)))); };
    return {did: 'cd' + st.mis.indexOf(dg), mv: C.dist(lungo(Z), d0), ok: !dg.att && Z.buone.every(m => Math.abs(m.res) <= C.TOL) && Z.rooms.length === ok.length && st.mis.filter(m => m.persa && !m.fili).length === persa, dup: [],
      ch: via.map(m => { const l = lato(m); return {k: 'r', nm: m.st || 'Quota', v: f2(m.v), nv: l && l.det ? C.val(Z.M, Z.u, l.m) : null}; }), nw: [...squadra.filter(m => m.persa).map(m => `${m.q && m.q.larg ? 'la larghezza' : 'la quota'} ${f2(m.v)} non è più in squadra: resta da rimisurare`), ...sue.filter(m => m.att).map(m => `la lunghezza ${f2(m.v)} del muro non torna più: resta da decidere`), ...Z.rooms.filter((r, j) => ok[j] && !r.ok).map(r => `${r.nome}: ${(n => n ? quanti(n) : 'manca una diagonale')(r.lati.filter(l => !l.det).length)}`)]}; }
  const prove = (w, did) => capi(w).map(e => e.why ? e : Object.assign(e, inclina(gemello(), w, e, +did.slice(2))));

  /* ---- porte e finestre ---- */
  const nomeAp = id => { const a = piano().walls.flatMap(w => w.ap || []).find(a => a.cu === id); return a ? apLab(a.tipo, a) : 'Apertura'; };
  const stesso = (S, r, z) => r.ap || z.ap ? r.ap === z.ap : !!r.A && !!z.A && C.nome(S.M, r.A) === C.nome(S.M, z.A);
  // proposta = l'ultima misura presa di una finestra (o porta) dello stesso tipo; lp, hp e dvp segnano larghezza, altezza e davanzale ancora da misurare
  const PROV = {w: 'lp', h: 'hp', dav: 'dvp'}, tipoAp = a => a.tipo + (a.pt || '') + (a.inc || ''), ultima = (a, k, se) => ((piano().ult || {})[tipoAp(a)] || {})[k] || se;
  const ricorda = (a, k, v) => { const u = piano().ult = piano().ult || {}; (u[tipoAp(a)] = u[tipoAp(a)] || {})[k] = v; if (k !== 'w') a[PROV[k]] = 0; };   // 0 = misurata, anche se la larghezza è ancora proposta
  const parziale = (S, a, b) => S.st.par.find(p => !p.persa && ((stesso(S, p.a, a) && stesso(S, p.b, b)) || (stesso(S, p.a, b) && stesso(S, p.b, a))));
  // da questa faccia le nicchie sporgono di tanto; una parziale presa dall'altra faccia (pa) qui è solo ricavata, non scritta (par)
  const oltre = (a, b, e) => Ponte.nicchia(a, e) + Ponte.nicchia(b, meno(e)), vista = (a, b, e, p) => ({pa: p, par: p && Math.abs(Ponte.letta(p) - p.v + oltre(a, b, e)) < .005 ? p : null});
  const tieni = f => { const st = st_(); st.par = st.par.filter(f).sort((a, b) => !!a.nt - !!b.nt); };   // comandano per prime le distanze che tornavano già
  const angoli = (g, i) => [i, (i + 1) % g.P.length].map(j => ({A: g.rm.cor[j], P: g.P[j], c: g.c0 + j}));
  const sulLato = (S, g, i) => { const l = g.lati[i], s = g.rm.sides[i], e = C.norm(l.P, l.Q), n = verso(g, l); return Ponte.veri(S.st).map(o => ({o, z: C.apertura(S.M, S.u, o)})).filter(x => x.z && s.segs.includes(x.z.k)).map(x => { const t = C.dot(C.sub(x.z.c, l.P), e); const r = {ap: x.o.id, s: Ponte.latoAp(piano().walls[x.z.k], n)}; return {...x, t, r, da: piu(l.P, e, t - x.o.w / 2 - Ponte.nicchia(r, meno(e))), a: piu(l.P, e, t + x.o.w / 2 + Ponte.nicchia(r, e))}; }).sort((a, b) => a.t - b.t); };
  const meno = v => [-v[0], -v[1]], certa = r => { const f = r.ap && Ponte.diAp(r.ap); return !f || !apFace(f.a, thick(f.w), r.s).wide || !f.a.l2p && risOk(f.a); };
  // le altre misure di un'incassata: sull'altra faccia del muro la sua larghezza, sulla faccia stretta anche la risega
  function incassata(S, x, r, n, e) { const {w, a} = Ponte.diAp(x.o.id); if (!incOk(a, thick(w))) return []; const largo = a.lw === x.r.s, g = p => piu(p, n, -x.z.th), c = piu(x.da, e, C.dot(C.sub(x.z.c, x.da), e)), L = [piu(c, e, -x.o.w / 2), piu(c, e, x.o.w / 2)], R = {ap: x.o.id, s: a.lw}, W = [piu(L[0], e, -Ponte.nicchia(R, meno(e))), piu(L[1], e, Ponte.nicchia(R, e))];
    const f = largo ? g : p => p, m = largo ? meno(n) : n, k = C.dot(e, Ponte.assi(piano(), w).u) > 0 ? 0 : 1, base = {r, e, o: x.o};
    return [{...base, n: m, p: f(L[0]), q: f(L[1])}, {...base, n: largo ? n : meno(n), p: largo ? W[0] : g(W[0]), q: largo ? W[1] : g(W[1]), hb: {kind: 'w2', ap: a.id}, v: num(a.l2), no: !!a.l2p}, {...base, n: m, p: f(W[k]), q: f(L[k]), hb: {kind: 'ris', ap: a.id}, v: risOf(a), no: !risMis(a), lunga: !largo}]; }   // lunga: dalla faccia stretta sta su un'altra riga, le parziali arrivano alla luce e la coprirebbero
  // tratti di ogni lato con aperture, dalla parte della stanza da cui l'apertura è stata messa
  function catene(S) { if (S.cat) return S.cat; const out = S.cat = [], soli = k => S.rooms.filter(r => usa(r, k)).length < 2; S.rooms.forEach(r => giriS(r).forEach(g => g.lati.forEach((l, i) => { if (g.b !== undefined && !l.fianco) return; const s = g.rm.sides[i], A = sulLato(S, g, i); if (!A.some(x => g.b !== undefined ? x.o.s ? x.o.s === s.s : !l.via : !x.o.s || x.o.s === s.s || soli(x.z.k))) return;
      const [P, Q] = angoli(g, i), nodi = [{ref: P, a: l.P}, ...A.map(x => ({ref: x.r, da: x.da, a: x.a, o: x.o, x})), {ref: Q, da: l.Q}], e = C.norm(l.P, l.Q), n = verso(g, l);
      for (let j = 0; j + 1 < nodi.length; j++) { const x = nodi[j], y = nodi[j + 1], d = C.distanza(S.M, S.u, S.fis, x.ref, y.ref); out.push({r, n, e, a: x.ref, b: y.ref, p: x.a, q: y.da, ...vista(x.ref, y.ref, e, parziale(S, x.ref, y.ref)), v: d.v - oltre(x.ref, y.ref, e), det: d.det && certa(x.ref) && certa(y.ref)}); if (y.o) { const L = incassata(S, y.x, r, n, e); out.push(...(L.length ? L : [{r, n, e, p: y.da, q: y.a, o: y.o}])); } }
      S.st.par.filter(p => !p.persa && !out.some(z => z.pa === p)).forEach(p => { const f = nodi.findIndex(x => stesso(S, x.ref, p.a)), h = nodi.findIndex(x => stesso(S, x.ref, p.b)); if (f < 0 || h < 0) return; const [x, y] = f < h ? [nodi[f], nodi[h]] : [nodi[h], nodi[f]]; out.push({r, n, e, a: x.ref, b: y.ref, p: x.a, q: y.da, ...vista(x.ref, y.ref, e, p), v: p.v - oltre(x.ref, y.ref, e), det: true, lunga: true}); }); }))); return out; }
  const orfane = S => { const cat = catene(S); return S.st.par.filter(p => !p.persa && !p.q && !cat.some(z => z.pa === p)); };   // tra due porte divise da un tramezzo: nessuna stanza le vede più
  // posa o sposta; l'apertura dell'app (tipo, altezze, verso) resta la stessa e si lega con cu. Torna quante distanze scritte sono cadute
  // da che parte del muro k si guarda stando in pt
  const faccia = (S, k, pt) => S.rooms.flatMap(giriS).flatMap(g => g.lati.map((l, i) => ({s: g.rm.sides[i], n: verso(g, l), d: C.suSeg(pt, l.P, l.Q).d}))).filter(x => x.s.segs.includes(k)).sort((a, b) => a.d - b.d)[0], davanti = (S, k, pt) => { const v = faccia(S, k, pt); return v ? v.s.s : 0; };
  function posa(gh) { const pl = piano(), S = inizio(), st = pl.cuore, k = pl.walls.indexOf(gh.w), I = gh.I, df = AP_KIND[gh.tipo] || DEF_AP[gh.tipo] || {}, inc = gh.ap ? gh.ap.inc && gh.ap : df.inc && {l: df.l, l2: fN(num(df.l) + .4)}, rs = inc ? risOf(inc) : 0, prima = gh.ap && Ponte.diAp(gh.ap.cu),
    m = (inc ? Math.min(Math.max(gh.s0, I.da + rs), Math.max(I.da + rs, I.len - I.db - num(inc.l2) + rs)) : gh.s0) + gh.l / 2, c = giu(I.obl ? apPt(I, m, 0) : I.H ? [I.a.x + m, I.a.y + (I.o || 0)] : [I.a.x + (I.o || 0), I.a.y + m]);
    C.riporta(S, S.u); const w = st.walls[k], qui = C.suSeg(c, w.a, w.b).q, pt = giu([gh.wx, gh.wy]); let o = gh.ap && st.ap.find(o => o.id === gh.ap.cu), tolte = 0;
    if (o) { const n = st.par.length; tieni(p => p.a.ap !== o.id && p.b.ap !== o.id); tolte = n - st.par.length; o.q = qui; }
    else { const a = {id: uid(), tipo: df.tipo || gh.tipo, d: '', l: df.l, h: df.h || '', dav: df.dav || '', inv: false}; if (/finestra|uscita|ingresso/.test(a.tipo)) a.hp = 1; if (a.tipo === 'finestra') a.dvp = 1; if (df.pt) a.pt = df.pt; if (df.inc) { a.inc = df.inc; a.l2 = inc.l2; a.l2p = true; }
      o = {id: 1 + Math.max(0, ...st.ap.map(o => o.id || 0)), tipo: a.tipo === 'finestra' ? 'F' : 'O', w: num(df.l), lp: 1, q: qui}; a.cu = o.id; (gh.w.ap = gh.w.ap || []).push(a); st.ap.push(o); gh.ap = a; }
    const v = faccia(S, k, pt); o.s = v ? v.s.s : 0;
    if (inc && (!prima || prima.w !== gh.w)) gh.ap.lw = v ? Ponte.latoAp(gh.w, v.n) : undefined;   // posata, o portata su un altro muro: la parte larga va verso la stanza
    update(true); return tolte; }
  function togliAp(id) { const a = piano().walls.flatMap(w => w.ap || []).find(a => a.id === id); if (!a || !a.cu) return toast(NO); const S = inizio(), st = st_(); C.riporta(S, S.u); st.ap = st.ap.filter(o => o.id !== a.cu); tieni(p => p.a.ap !== a.cu && p.b.ap !== a.cu); update(true); }

  /* ---- la casella che si sta scrivendo (hb): si ritrova per nome della stanza e posto, mai per riferimento a un calcolo vecchio ---- */
  const rif = x => x && (x.ap ? 'a' + x.ap + (x.e || '') : x.x ? x.x.join('_') : (x.r || '') + x.c), chiave = hb => ['c', hb.t, hb.r, hb.f, hb.i, hb.m, hb.ap || hb.id, rif(hb.a), rif(hb.b)].join(':');
  function trova(S, hb) { const st = S.st, r = S.rooms.find(r => r.nome === hb.r), pt = c => C.pt(S.M, S.u, c);
    if (hb.t === 'w') { const o = st.ap.find(o => o.id === hb.ap), z = o && C.apertura(S.M, S.u, o); const a = z && Ponte.diAp(o.id)?.a; return z && {o, v: o.lp ? null : o.w, acc: o.lp && a ? ultima(a, 'w', fN(o.w)) : '', seg: [piu(z.c, z.e, -o.w / 2), piu(z.c, z.e, o.w / 2)], testo: (Ponte.diAp(o.id)?.a.inc ? 'Luce, la parte stretta · ' : 'Larghezza · ') + nomeAp(o.id)}; }
    if (hb.t === 'h' || hb.t === 'dav') { const w = trova(S, {...hb, t: 'w'}), a = w && Ponte.diAp(hb.ap)?.a, no = a && a[PROV[hb.t]]; return a && {a, v: no ? null : num(a[hb.t]), acc: no ? ultima(a, hb.t, a[hb.t]) : '', seg: w.seg, testo: (hb.t === 'h' ? 'Altezza · ' : 'Davanzale · ') + nomeAp(hb.ap)}; }
    if (hb.t === 'm') { const m = st.mis[hb.m]; return m && !m.persa && {vecchia: m, base: m, v: m.v, seg: C.dove(S.M, S.u, m), testo: m.q ? m.q.larg ? LARG : 'Quota libera' : (m.diag ? 'Diagonale · ' : 'Misura su più lati · ') + (m.st || '')}; }
    if (hb.t === 'n') { const d = (piano().dims || []).find(d => d.id === hb.id); return d && {d, v: num(d.v), seg: [d.a, d.b].map(e => giu([e.x, e.y])), testo: 'Quota libera · vale solo come nota'}; }
    if (hb.t === 'q' && hb.fl) { const z = C.fili(S.M, S.u, hb.a.x, hb.b.x, hb.fl, .05); return z && {base: {...(hb.larg ? C.dritta(S.M, z) : z), q: {H: hb.H, o: 0, ...(hb.larg && {larg: 1})}}, v: null, seg: C.dove(S.M, S.u, z), testo: hb.larg ? LARG : 'Quota libera'}; }
    if (hb.t === 'q') { const L = ganci(S), f = x => L.find(y => x.ap ? y.ap === x.ap && y.e === x.e && (!x.s || y.s === x.s) : x.x ? C.dist(y.P, x.x) < .01 : y.r === x.r && y.c === x.c), a = f(hb.a) || hb.nota && hb.a.x && {P: hb.a.x}, b = f(hb.b) || hb.nota && hb.b.x && {P: hb.b.x}, q = {H: hb.H, o: hb.o, ...(hb.lib && {lib: hb.lib})}; return a && b && {a, b, q, nota: hb.nota, base: a.A && b.A && {A: a.A, B: b.A, q}, v: null, seg: [a.P, b.P], testo: 'Quota libera' + (hb.nota ? ' · vale solo come nota: ' + hb.nota : '')}; }
    if (hb.t === 'f') { const k = chiave(hb), z = fuori(S).find(z => chiave(z.hb) === k); if (!z) return null; const [i, g] = FUORI[z.l], j = 1 - i, y = g * Math.max(g * z.a.q[j], g * z.b.q[j]);
      return {z, v: z.m ? z.m.v : null, prop: z.det ? z.v : null, seg: [z.a, z.b].map(v => i ? [y, v.q[1]] : [v.q[0], y]), testo: latoFuori(z) + (z.tot ? ', totale' : '') + (z.int ? ' · solo di verifica' : '')}; }
    if (!r) return null;
    if (hb.t === 'l') { const g = giriT(r)[hb.f], l = g && g.lati[hb.i]; return l && {vecchia: l.mis, base: l.m, v: l.mis ? l.mis.v : null, prop: l.det ? C.dist(l.P, l.Q) : null, seg: [l.P, l.Q], testo: (hb.ris ? 'Risega del dente (quanto è profondo) · ' : g.b !== undefined ? l.fianco ? (g.solo ? 'Lunghezza del muro isolato · ' : 'Lunghezza del setto · ') : 'Distanza del setto · ' : g.f ? 'Lato del vano · ' : 'Lato · ') + r.nome}; }
    const cor = punti(r), f = x => x.ap ? {ap: x.ap, s: x.s} : cor[x.c] && {A: cor[x.c].A, P: C.misura(S, {A: cor[x.c].A, B: cor[x.c].A}, 0).P}, a = f(hb.a), b = f(hb.b); if (!a || !b) return null;
    if (hb.t === 'g') { const n = [a, b].map(x => C.nome(S.M, x.A)), u = st.mis.find(m => m.diag && !m.persa && [m.A, m.B].every(c => n.includes(C.nome(S.M, c)))); return {vecchia: u, base: {diag: true, A: a.A, B: b.A}, v: u ? u.v : null, seg: [pt(a.A), pt(b.A)], testo: 'Diagonale · ' + r.nome}; }
    const p = parziale(S, a, b), es = x => x.ap ? C.apertura(S.M, S.u, st.ap.find(o => o.id === x.ap)).c : pt(x.A);
    const d = p && C.sub(es(b), es(a)), qui = p && r4(p.v - oltre(a, b, d)), mio = p && Math.abs(Ponte.letta(p) - qui) < .005;
    return {par: p, a, b, ora: qui, v: mio ? Ponte.letta(p) : null, prop: mio ? null : qui, seg: hb.seg || [es(a), es(b)], testo: 'Distanza ' + (a.ap && b.ap ? 'tra ' + nomeAp(a.ap).toLowerCase() + ' e ' + nomeAp(b.ap).toLowerCase() : 'dallo spigolo a ' + nomeAp(a.ap || b.ap).toLowerCase()) + ' · ' + r.nome}; }
  const info = hb => { const S = S_(), z = S && trova(S, hb); return z && {old: z.v === null || z.v === undefined ? '' : fN(z.v), acc: z.acc || '', ph: z.prop ? 'prop. ' + f2(z.prop) : z.acc ? 'prop. ' + f2(num(z.acc)) : 'm', sub: z.testo, seg: z.seg.map(p => Ponte.A(piano(), p))}; };
  // errore di battitura (virgola o cifra di troppo): domanda solo se la misura è oltre 5 volte il disegno, o sotto un quinto. Lo schizzo a mano può essere fuori scala: di meno darebbe fastidio. Le larghezze hanno già «non ci sta»
  function dubbio(hb, t) { const S = S_(), z = !hb.ris && !['n', 'w', 'h', 'dav'].includes(hb.t) && !hb.nota && S && trova(S, hb), v = num(t); if (!z) return ''; const L = z.ora ?? C.dist(...z.seg);
    return Math.abs(v - L) > 1 && (v > 5 * L || v < L / 5) ? `${f2(v)} m? Nel disegno è circa ${f2(L)}.` : ''; }
  // porte e finestre fuori dal lato o una sull'altra: si prova la misura su una copia e si guarda se un tratto certo del lato viene sotto zero (e prima no). Le larghezze ancora proposte non contano.
  // Su un lato ricavato si avvisa soltanto: può nascondere un dente. shortcut: delle incassate conta la luce, non la parte larga
  function nonCiSta(st, hb, z, v) { if (hb.t !== 'w' && hb.t !== 'p') return null; const mia = hb.t === 'w' ? hb.ap : z.b.ap || z.a.ap;
    const tratti = c => { const S = C.calcola(c), L = new Map(); S.rooms.forEach(r => giriS(r).forEach(g => g.lati.forEach((l, i) => { if (g.b !== undefined && !l.fianco) return; const A = sulLato(S, g, i), [P, Q] = angoli(g, i), N = [{ref: P, b: 0}, ...A.map(x => ({ref: x.r, a: x.t - x.o.w / 2, b: x.t + x.o.w / 2})), {ref: Q, a: C.dist(l.P, l.Q)}];
      if (A.length) N.slice(1).forEach((y, j) => { const x = N[j], d = y.a - x.b; if (d < -.0101 && C.distanza(S.M, S.u, S.fis, x.ref, y.ref).det) L.set([r.nome, g.f, i, rif(x.ref), rif(y.ref)].join(), {d, l, due: x.ref.ap && y.ref.ap && nomeAp((x.ref.ap === mia ? y : x).ref.ap).toLowerCase()}); }); }))); return L; };
    const copia = () => { const c = gemello(); Ponte.veri(c).forEach(o => { if (o.lp) o.w = 0; }); return c; }, c = copia(), e = x => x.ap ? x : {P: x.P};
    if (hb.t === 'w') { const o = c.ap.find(o => o.id === hb.ap); o.w = v; delete o.lp; } else { const i = st.par.indexOf(z.par), n = {a: e(z.a), b: e(z.b), v: v + oltre(z.a, z.b, C.sub(z.seg[1], z.seg[0]))}; if (i < 0) c.par.push(n); else c.par[i] = n; }
    const dopo = tratti(c); if (!dopo.size) return null; const prima = tratti(copia()), male = [...dopo].filter(([k, x]) => !(prima.has(k) && prima.get(k).d <= x.d + .001)).map(x => x[1]).sort((a, b) => a.d - b.d)[0]; if (!male) return null;
    const {d, l, due} = male, m = l.mis && !l.mis.att && !l.mis.rim, L = f2(C.dist(l.P, l.Q)), k = v + d;
    return {ferma: due || m, t: due ? hb.t === 'w' && k > 0 ? `${f2(v)} non ci sta: fino all’apertura accanto (${due}) lo spazio è ${f2(k)}.` : `${f2(v)} non ci sta: si accavalla di ${f2(-d)} con l’apertura accanto (${due}).` : `Il lato ${m ? 'è' : 'risulta'} lungo ${L}: ${f2(v)} non ci sta` + (k > 0 ? hb.t === 'w' ? `, qui lo spazio è ${f2(k)}.` : `, al massimo ${f2(k)}.` : '.') + (m ? '' : ' Ricontrolla: il lato non è ancora misurato.')}; }
  function scrivi(hb, t) { const v = t ? num(t) : null, st = st_(); if (hb.t === 'f') { const S = S_(), z = S && trova(S, hb); return z ? scriviFuori(S, z.z, v) : draw(); } let S = C.calcola(st), z = trova(S, hb); if (!z) return draw();
    if (hb.t === 'q' && v === null) return draw();
    const a = hb.t === 'w' && Ponte.diAp(hb.ap)?.a, larga = a && a.inc && v !== null && num(a.l2) <= v + .005;
    if (larga && !a.l2p) { toast(`La luce deve essere più stretta della parte larga (${f2(num(a.l2))}).`); return false; }
    if (hb.t === 'w' && v !== null) { const l = S.rooms.flatMap(giriS).flatMap(g => g.lati.filter((l, i) => g.rm.sides[i].segs.includes(z.o.k)))[0]; if (l && l.det && v > C.dist(l.P, l.Q) + .01) { toast(`Il lato è lungo ${f2(C.dist(l.P, l.Q))}: non ci sta.`); return false; } }
    // solo contro un lato misurato: un lato ricavato può nascondere un dente. Le larghezze ancora proposte non contano
    if (hb.t === 'p' && v !== null) { const A = [z.a, z.b].filter(x => x.ap).map(x => st.ap.find(o => o.id === x.ap)), k = A[0] && C.apertura(S.M, S.u, A[0])?.k, r = S.rooms.find(r => r.nome === hb.r), m = giriS(r).flatMap(g => g.lati.filter((l, i) => g.rm.sides[i].segs.includes(k)))[0]?.mis; let max;
      if (m && !m.att && !m.rim && v > (max = m.v - A.reduce((s, o) => s + (o.lp ? 0 : o.w), 0)) + .01) { toast(`Il lato è lungo ${f2(m.v)}: questa distanza non ci sta` + (max > 0 ? `, al massimo ${f2(max)}.` : '.')); return false; } }
    const no = v !== null && nonCiSta(st, hb, z, v); if (no && no.ferma) { toast(no.t); return false; }
    S = inizio(); z = trova(S, hb); tutto = visibile(); if (no) setTimeout(() => toast(no.t));
    if (hb.t === 'h' || hb.t === 'dav') { if (v === null) z.a[PROV[hb.t]] = 1; else { z.a[hb.t] = t; ricorda(z.a, hb.t, t); } return fine(); }
    if (hb.t === 'w') { if (v === null) z.o.lp = 1; else { z.o.w = v; delete z.o.lp; if (a) ricorda(a, 'w', t); if (larga) a.l2 = fN(v + .4); } return fine(); }
    if (hb.t === 'p') { if (z.par && v === null) { C.riporta(S, S.u); tieni(p => p !== z.par); } else if (v !== null) { const n = {a: z.a.ap ? z.a : {P: z.a.P}, b: z.b.ap ? z.b : {P: z.b.P}, v, m: v}; if (z.par) Object.assign(z.par, n); else st.par.push(n); } return fine(); }
    if (hb.t === 'n') { if (v === null) piano().dims = piano().dims.filter(d => d !== z.d); else z.d.v = fN(v); return fine(); }
    if (hb.nota) { if (hb.lib && hb.lib !== 'ab') { const [m, f] = hb.lib === 'b' ? [z.b, z.a] : [z.a, z.b]; m.P = piu(f.P, C.norm(f.P, m.P), v); }   // il capo libero va alla distanza scritta
      const pl = piano(), e = x => { const p = Ponte.A(pl, x.P); return dimEndFor(pl, {x: p[0], y: p[1]}); }; (pl.dims = pl.dims || []).push({id: uid(), nota: 1, ...z.q, a: e(z.a), b: e(z.b), v: fN(v)}); return fine(); }
    if (hb.t === 'q' && !z.base) { const e = x => x.ap ? {ap: x.ap, s: x.s} : {P: C.misura(S, {A: x.A, B: x.A}, 0).P}; st.par.push({a: e(z.a), b: e(z.b), v, m: v, q: z.q}); return fine(); }
    if (z.vecchia) st.mis = st.mis.filter(m => m !== z.vecchia); if (v === null) { riprova(st); return fine(); }
    // larghezza di una superficie: si sposta la sua linea, la casa resta dov'è. Solo se la misura torna: una rifiutata non tocca lo schizzo
    if (z.base.fili) { const com = JSON.stringify(st), b = {...z.base}; S = C.calcola(st); C.accosta(S, z.base, v); S = C.calcola(st); Object.assign(z.base, C.fili(S.M, S.u, ...C.dove(S.M, S.u, z.base), z.base.verso, .05)); if (!C.valuta(S, {...z.base, v}).ok) { Object.assign(st, JSON.parse(com)); S = C.calcola(st); z.base = b; } }
    const {A, B, k, kn, diag, q: lib, fili, verso} = z.base, m = Object.assign(C.misura(S, diag ? {A, B, diag} : fili ? {A, B, k, kn, fili, verso} : {A, B, k, kn}, v), {att: true}, lib && {q: lib}); st.mis.push(m);
    if (hb.ris) { riprova(st); fine(); if (m.att) toast('Risega segnata, in attesa: rimisura la parte del muro che si è spostata e va a posto.'); return; }
    q = {coda: [m], cambiato: false}; avanti(); }

  /* ---- la misura non torna: domanda con le proposte ---- */
  const attese = () => st_().mis.filter(m => m.att && !m.casa && !m.rim && !m.persa), sullo = p => p[0] >= 0 && p[0] <= ui.W && p[1] >= 0 && p[1] <= ui.H, visibile = () => piano().nodes.every(n => sullo([SX(n.x), SY(n.y)]));
  // misure del marciapiede che, corrette una alla volta, fanno tornare quella appena scritta, e a quanto. La casa non si tocca mai
  function correzioni(st, m) { const S = C.calcola(st), {W} = S.M; if (m.diag || !C.marc(S.M, m)) return [];
    const prima = Math.max(.011, ...S.buone.map(x => Math.abs(x.res))), i = st.mis.indexOf(m);
    return st.mis.flatMap((w, j) => { if (w === m || w.att || w.persa || w.diag || !C.marc(S.M, w)) return []; const s = JSON.parse(JSON.stringify(st)), x = s.mis[j]; delete s.mis[i].att; s.mis.splice(j, 1); const Z = C.calcola(s), v = Math.round(C.val(Z.M, Z.u, x) * 100) / 100;
      if (v < .05 || v === w.v || Z.buone.some(x => Math.abs(x.res) > prima + .001) || !Z.fisE(() => C.val(Z.M, Z.u, x))) return []; const [a, b] = C.dove(S.M, S.u, w), d = w.fili && C.sub(...(W[w.fili[0].k].t === 'S' ? [a, b] : [b, a])), l = d && (Math.abs(d[0]) > Math.abs(d[1]) ? d[0] > 0 ? 1 : 3 : d[1] > 0 ? 2 : 0);
      return [{corr: w, v, p: medio(a, b), testo: `${d ? 'Larghezza, lato ' + NOMI[(l + giroFoglio()) % 4] : 'Lato'}: ${f2(v)} invece di ${f2(w.v)}`}]; }); }
  function avanti() { const st = st_();
    while (q.coda.length) { const m = q.coda.shift(); if (!st.mis.includes(m) || !m.att) continue; const S = raddrizza(st); if (m.persa) continue; const e = C.valuta(S, m); delete m.casa; if (e.ok) { delete m.att; continue; } if (e.casa) { m.casa = true; toast('Segnata. La casa non si sposta: questa si controlla quando la casa è misurata, da dentro o da fuori.'); continue; } const corr = correzioni(st, m); e.corr = corr.length; e.cand.forEach((c, k) => { c.k = k; });   // il posto nell'elenco intero: «Sì» rifà il conto e ritrova la stessa voce
      if (corr.length) e.cand = corr;
      q.m = m; q.e = e; q.i = null; ui.sel = null; update(true); pannello(); inVista(C.dove(Ponte.S.M, Ponte.S.u, m)); return; }
    q = null; riprova(st); fine(); }
  function fine() { q = dente = null; ui.dente = false; update(true); if (tutto && !visibile()) { fit(); draw(); } tutto = false; pannello(); updTools();
    const nuovi = risega; risega = null; if (nuovi) { const z = muretti_(Ponte.S).find(x => nuovi.has(x.id) && (!x.det || x.L <= .02)); if (z || rim().length) toast(daRim() || 'Dente segnato: scrivi la risega, per ora è disegnata a occhio.'); if (z) { openInline({kind: 'c', t: 'l', r: z.r, f: z.f, i: z.i, ris: 1}); return; } }
    if (ui.guide) setTimeout(guideNext, 30); }
  // denti rimasti a zero: i lati fatti solo dal muretto del dente, lunghi niente
  const muretti_ = S => S.M.W.flatMap((w, k) => { if (!w.j) return []; for (const r of S.rooms) for (const g of giriS(r)) { const i = g.rm.sides.findIndex(s => s.segs.length === 1 && s.segs[0] === k); if (i >= 0) return [{id: w.id, r: r.nome, f: g.f, i, det: g.lati[i].det, L: C.dist(g.lati[i].P, g.lati[i].Q)}]; } return []; }), aZero = S => muretti_(S).filter(z => z.L <= .02);
  const rim = () => st_().mis.filter(m => m.rim && !m.persa), daRim = () => { const L = rim(); return L.length ? `Dente segnato. Da rimisurare, in rosso: ${L.map(m => f2(m.v) + (m.st ? ' (' + m.st + ')' : '')).join(', ')}.` : ''; };
  // un dente fatto a mano si vede sempre: se le misure scritte lo tengono a zero (o lo aprono al contrario) quelle della parte spostata diventano «da rimisurare».
  // su = capo del muretto dalla parte spostata, dir = verso scelto; con «certa» (misura confermata) si guardano tutte e due le parti
  function apriDente(st, id, su, dir, certa) {
    const leggi = () => { const S = C.calcola(st), {M, u} = S, k = M.W.findIndex(w => w.id === id); if (k < 0) return null; const w = M.W[k], capo = e => { const n = w[e], j = M.N[n].w.find(j => j !== k); return {n, j, r: M.run[j]}; }, A = capo('a'), B = capo('b'), d = x => C.asse(M, u, x.j, x.n).d, v = C.sub(S.muri[k].b, S.muri[k].a), x = dir ? C.dot(v, dir) * (su === 'b' ? 1 : -1) : C.len(v);
      const tocca = (m, x) => { const o = u[x.r].d, a = C.val(M, u, m); u[x.r].d = o + .01; const b = C.val(M, u, m); u[x.r].d = o; return Math.abs(a - b) > 1e-4; }; return {x, L: st.mis.filter(m => m !== certa && !m.persa && !m.att && (certa ? [A, B] : [su === 'a' ? A : B]).some(x => tocca(m, x)))}; };
    const ferma = (m, si) => { if (si) m.att = m.rim = true; else { delete m.att; delete m.rim; } }, z = leggi(); if (!z || z.x >= (dir ? .19 : .03)) return;
    // senza le misure della parte spostata il dente prende la sua misura provvisoria: si rimettono tutte quelle che non lo schiacciano
    z.L.forEach(m => ferma(m, true)); const min = dir ? leggi().x * .7 : .03; z.L.forEach(m => { ferma(m, false); if (leggi().x < min) ferma(m, true); }); }
  const muretti = () => C.calcola(st_()).M.W.filter(w => w.j).map(w => w.id);
  function dopoDente(prima) { risega = new Set([...(risega || []), ...muretti().filter(id => !prima.includes(id))]); riprova(st_()); q = {coda: attese(), cambiato: true}; dente = null; ui.dente = false; avanti(); }
  // la parte che interessa non deve finire sotto il pannello
  function inVista(P, sotto = '#qpan') { const cv = $('#cv'), d = $(sotto); if (!cv || !d) return; const a = cv.getBoundingClientRect(), b = d.getBoundingClientRect(), giro = (R.vrot || 0), sopra = b.top > a.top + 200 || giro ? 0 : Math.max(0, a.right - b.left + 10); if (P.map(scr).every(p => sullo(p) && p[0] < ui.W - sopra)) return; fit(sopra); draw(); }
  function rispondi(k) { const st = st_(), m = q && q.m;
    if (k === 'torna') { dente = null; if (!q) { ui.dente = false; updTools(); } pannello(); return draw(); } if (!q) return;
    if (k === 'si' && q.i < q.e.corr) { const c = q.e.cand[q.i]; c.corr.v = c.v; delete m.att; q.cambiato = true; return avanti(); }
    if (k === 'si') { const S = C.calcola(st), e = C.valuta(S, m), c = e.cand && q.i !== null && e.cand[q.e.cand[q.i].k], prima = S.M.W.filter(w => w.j).map(w => w.id); if (!c) return; C.applica(S, c); delete m.att; return dopoDente(prima); }
    if (k === 'giusta') { delete m.att; q.cambiato = true; return avanti(); }
    if (k === 'altrove') { dente = {}; q.i = null; pannello(); return draw(); }
    if (k === 'rifai') { if (q.cambiato) { st.mis = st.mis.filter(x => x !== m); return avanti(); } const s = ui.undo.pop(); q = null; if (s) daUndo(s); if (ui.guide) ui.guide.skip.add(ui.guide.cur); return fine(); }
    if (k === 'storta') { via(); return storta(m); }   // la diagonale resta in attesa: Annulla torna qui
    if (k === 'incl') { const did = 'cd' + st.mis.indexOf(m); via(); stopGuide(); ui.mode = 'select'; ui.sel = {k: 'q', id: did}; ui.incl = {did}; updTools(); draw(); renderSide(); const r = Ponte.S.rooms.find(r => r.nome === m.st); if (r) inVista(r.P, '#side'); return toast('Tocca in pianta il muro da inclinare.'); }
    if (k === 'dopo') { q.cambiato = true; if (ui.guide) ui.guide.skip.add(ui.guide.cur); return avanti(); }
    q.i = +k; pannello(); draw(); inVista([q.e.cand[q.i].p]); }
  // perché mancano i m² di una stanza ('' = tutto il piano: i Controlli, che a schermo intero sono chiusi). null chiude
  function spiega(n) { spiego = n; pannello(); }
  function testoSpiega() { const r = spiego && S_().rooms.find(r => r.nome === spiego), x = r && voci().find(v => v.hb.r === r.nome && 'lg'.includes(v.hb.t));
    return r ? `<h2>${esc(r.nome)}: m² non ancora sicuri</h2><p>Motivo: ${motivo(r)}.</p>${avvisi(r.nome)}${x ? `<button class="pri" data-cu="hb:${encodeURIComponent(JSON.stringify(x.hb))}">${x.hb.t === 'g' ? 'Misura la diagonale' : x.ord > 1 ? 'Misura il setto' : 'Misura il lato'}</button>` : ''}<button data-cu="stanza:">Nome e dati della stanza</button>` : '<h2>Controlli</h2>' + avvisi(); }
  function pannello() { let d = $('#qpan'); if (spiego && !aperte().some(r => r.nome === spiego)) spiego = null; const su = q || dente || ui.dente || spiego !== null; if (!su) { if (d) d.remove(); return; } if (!d) { d = document.createElement('div'); d.id = 'qpan'; document.body.appendChild(d); }
    const b = (k, t, c = '') => `<button data-cu="q:${k}" class="${c}">${t}</button>`, giu = b('torna', q ? 'Torna alla domanda' : 'Lascia stare');
    if (dente && dente.frecce) d.innerHTML = '<h2>Quale parte si sposta?</h2><p>Tocca la freccia dalla parte del muro che si sposta, nel verso giusto. Poi scrivi quanto è profondo.</p>' + giu;
    else if (spiego !== null && !q && !dente && !ui.dente) d.innerHTML = testoSpiega() + '<button data-cu="chiudi:">Chiudi</button>';
    else if (dente || !q) d.innerHTML = '<h2>Dove comincia il dente?</h2><p>Tocca il punto sul muro.</p>' + giu;
    else { const {m, e} = q, x = q.i === null ? null : e.cand[q.i], perche = e.tipo === 'dubbio' ? `Nel disegno era circa <b>${f2(e.prev)}</b>: è molto diverso.` : e.setto ? 'Con questa misura il setto non sta nella stanza.' : e.accavalla ? 'Con questa misura due stanze si accavallerebbero.' : `Dalle altre misure risultava <b>${f2(e.prev)}</b>: ${f2(Math.abs(m.v - e.prev))} di differenza.`;
      d.innerHTML = `<h2>${esc(m.q && m.q.larg ? LARG : m.st || (m.q ? 'Quota' : 'Misura'))}: hai scritto ${f2(m.v)}</h2><p>${perche}</p>${e.tipo === 'dubbio' ? b('giusta', 'È giusta, il disegno era impreciso', 'pri') : ''}
      ${e.corr ? `<p><b>${e.cand.length > e.corr ? 'È sbagliata una misura del marciapiede o c’è un dente?' : 'Quale misura va corretta?'}</b> Tocca una voce per vederla sulla pianta.</p>` : e.cand.length ? `<p><b>${e.marc ? 'C’è un dente nel marciapiede?' : 'C’è un dente o un muro diverso?'}</b> Tocca una voce per vederla sulla pianta.</p>` : e.setto ? '<p><b>Ricontrolla questa misura e quelle della stanza.</b></p>' : e.marc ? '<p><b>Così il marciapiede non può stare attorno alla casa, che resta ferma.</b> Ricontrolla questa misura.</p>' : '<p>Non trovo un muro che spieghi la differenza.</p>'}
      ${e.cand.map((c, i) => b(i, (c.sp || c.corr ? '' : 'Dente di ' + f2(c.d) + ' – ') + esc(c.testo), 'voce' + (c === x ? ' su' : '')) + (c === x ? b('si', 'Sì, è questo', 'pri') : '')).join('')}
      ${m.diag ? '<p><b>Oppure la stanza è fuori squadra?</b></p>' + b('incl', 'Sistema inclinando un muro') + b('storta', 'Rendi la stanza fuori squadra') : ''}${e.marc || e.setto ? '' : b('altrove', 'Il dente è altrove: tocco il muro')}${b('rifai', 'Misura da ricontrollare: non metterla')}${b('dopo', 'Decido dopo')}`; } }

  /* ---- dente a mano: primo tocco = dove comincia, poi una delle quattro frecce ---- */
  const occupato = () => !!q, presa = () => !!(q || ui.dente);
  // non dentro lo spigolo o l'incrocio col tramezzo: la risega verrebbe nascosta dal muro
  const lontano = (m, t) => { const x = Math.min(.5, .3 / C.dist(m.a, m.b)); return Math.max(x, Math.min(1 - x, t)); };
  function tocca(p) { if (!ui.dente && !dente) return; const S = Ponte.S, s = ui.view.s, c = daScr(p);
    if (dente && dente.frecce) { const f = dente.frecce.find(f => { const z = scr(f.p); return Math.hypot(z[0] - p[0], z[1] - p[1]) < 34; }); if (f) { if (!q) { pushUndo(); undemo(); tutto = visibile(); } // lo schizzo prende le posizioni calcolate: un lato non misurato, disegnato in un'altra scala, farebbe un dente enorme
        const st = st_(), S0 = C.calcola(st); C.riporta(S0, S0.u); const Z = C.calcola(st), k = {k: dente.k, t: lontano(Z.muri[dente.k], dente.t)}, w = Z.M.W[k.k], r = Z.M.R[Z.M.run[k.k]], n = w[f.capo], prima = Z.M.W.filter(w => w.j).map(w => w.id), su = n === r.nodi[r.segs.indexOf(k.k)] ? 'a' : 'b', dir = [r.n[0] * f.verso, r.n[1] * f.verso];
        C.dente(Z, k.k, k.t, n, f.verso); riprova(st); muretti().filter(id => !prima.includes(id)).forEach(id => apriDente(st, id, su, q ? null : dir)); return dopoDente(prima); } }
    let w = null; S.muri.forEach((m, k) => { const z = C.suSeg(c, m.a, m.b), d = (z.d - m.th / 2) * s; if (d < 26 && (!w || d < w.d)) w = {k, d, t: z.t, q: z.q}; }); if (!w) return;
    const m = S.muri[w.k], W = S.M.W[w.k], n = S.M.R[S.M.run[w.k]].n, e = C.norm(m.a, m.b);
    dente = {k: w.k, t: w.t, p: w.q, frecce: [[-1, 'a'], [1, 'b']].flatMap(([d, capo]) => [-1, 1].map(v => ({capo, verso: v, p: piu(piu(w.q, e, d * 62 / s), n, v * 34 / s), g: Math.round(Math.atan2(n[1] * v, n[0] * v) * 180 / Math.PI)})))}; pannello(); draw(); }

  /* ---- diagonale: due spigoli della stessa stanza (anche di un vano in mezzo) ---- */
  function diagonale(p) { if (ui.placeDim === true) return quota(p); const S = Ponte.S, c = daScr(p), A = ui.dimA, inv = inVista(), x = S.rooms.filter(r => !A || r.nome === A.r).flatMap(r => punti(r).map((v, i) => { const z = scr(v.P); return {r: r.nome, c: i, d: Math.hypot(z[0] - p[0], z[1] - p[1]) + (C.dentro(c, r.P) ? 0 : 12), P: v.P}; })).filter(inv.spigolo).sort((a, b) => a.d - b.d)[0]; ui.dimHover = null;
    if (!x || x.d > 45) { draw(); toast(A ? 'La diagonale resta nella stessa stanza: tocca un suo spigolo.' : 'La diagonale va da spigolo a spigolo: tocca l’angolo della stanza.'); return; }
    if (!A) { const a = Ponte.A(piano(), x.P); ui.dimA = {r: x.r, c: x.c, x: a[0], y: a[1]}; draw(); toast('Ora tocca lo spigolo opposto, nella stessa stanza.'); return; }
    if (x.c === A.c) { toast('È lo stesso spigolo: tocca quello opposto.'); return; } ui.dimA = null; ui.placeDim = false; updTools(); draw(); openInline({kind: 'c', t: 'g', r: x.r, a: {c: A.c}, b: {c: x.c}}); }

  /* ---- quota libera: tra due spigoli è una misura del cuore (m.q = dove sta la linea), con un'apertura è una parziale (p.q);
     dove il cuore non può usarla resta una nota (pl.dims, nota: 1), e la casella lo dice ---- */
  function ganci(S) { if (S.ganci) return S.ganci; const L = S.ganci = S.rooms.flatMap(r => punti(r).map((v, c) => ({r: r.nome, c, A: v.A, P: v.P})));
    Ponte.veri(S.st).forEach(o => { const z = C.apertura(S.M, S.u, o); if (z) [-1, 1].forEach(e => [-1, 1].forEach(f => { const s = Ponte.latoAp(piano().walls[z.k], z.n.map(v => v * f)), v = z.e.map(v => v * e); L.push({ap: o.id, e, s, z, P: piu(piu(z.c, v, o.w / 2 + Ponte.nicchia({ap: o.id, s}, v)), z.n, f * z.th / 2)}); })); });
    G.walls.forEach(w => w.pts.forEach(p => { const P = giu(p); if (!L.some(x => C.dist(x.P, P) < .02)) L.push({x: 1, P}); })); return L; }
  // fili a cui si aggancia la quota: facce delle stanze, facce di fuori, pilastri. n = in squadra dal filo; c = gli spigoli ai suoi capi, se è di una stanza
  function fili(S) { if (S.fili) return S.fili; const L = S.fili = S.rooms.flatMap(r => giriS(r).flatMap(g => g.lati.map((l, i) => ({P: l.P, Q: l.Q, c: angoli(g, i).map(x => ({r: r.nome, ...x}))}))));
    S.muri.forEach(m => { const e = C.norm(m.a, m.b); [-1, 1].forEach(v => { const n = [-e[1] * v * m.th / 2, e[0] * v * m.th / 2]; L.push({P: piu(m.a, n, 1), Q: piu(m.b, n, 1)}); }); });
    (piano().pil || []).forEach(p => { const R = pilRing(p).map(giu); if (p.f !== 't') R.forEach((a, i) => L.push({P: a, Q: R[(i + 1) % R.length]})); });
    L.forEach(f => { const e = C.norm(f.P, f.Q); f.n = [-e[1], e[0]]; }); return L; }
  // coi layer spenti ci si aggancia solo a quello che si vede: gli spigoli e i contorni dei muri accesi, le aperture, i pilastri
  function inVista() { if (!['P', 'I', 'E', 'R'].some(lOff)) return {spigolo: () => true, filo: () => true}; const lati = (P, chiuso) => P.slice(chiuso ? 0 : 1).map((p, i) => [P[chiuso ? (i + P.length - 1) % P.length : i], p]);
    const M = G.walls.filter(w => !lOff(w.l)).map(w => ({P: w.pts.map(giu), c: w.closed})), V = M.flatMap(m => m.P), L = [...M.flatMap(m => lati(m.P, m.c)), ...(lOff('P') ? [] : (piano().pil || []).flatMap(p => lati(pilRing(p).map(giu), true)))];
    return {spigolo: x => !!x.ap && !lOff('R') || V.some(v => C.dist(v, x.P) < .02), filo: P => L.some(([a, b]) => C.suSeg(P, a, b).d < .02)}; }
  // prima lo spigolo, se è proprio lì; poi il filo; se no il punto toccato. Il secondo punto va in squadra col primo
  function gancio(p) { const S = S_(); if (!S || ui.placeDim !== true) return null; const A = ui.dimA, px = P => { const z = scr(P); return Math.hypot(z[0] - p[0], z[1] - p[1]); }, esci = (x, snap) => { const a = Ponte.A(piano(), x.P); return {...x, x: a[0], y: a[1], snap}; };
    const v = inVista(), b = ganci(S).filter(v.spigolo).map(x => ({...x, d: px(x.P)})).sort((a, b) => a.d - b.d)[0], c = daScr(p); if (b && b.d <= 22) return esci(b, 'c');
    const f = fili(S).map(f => ({f, ...C.suSeg(c, f.P, f.Q)})).filter(x => v.filo(x.q)).sort((a, b) => a.d - b.d)[0]; if (f && f.d * ui.view.s <= 22) { const q = {f: f.f, P: f.q}; if (A && Math.abs(C.dot(f.f.n, C.norm(A.P, q.P))) > .7) { const v = piu(A.P, f.f.n, C.dot(C.sub(q.P, A.P), f.f.n)); if (C.suSeg(v, f.f.P, f.f.Q).d < .01) q.P = v; } return esci(q, 'f'); }
    const n = A && (A.f ? A.f.n : Math.abs(c[0] - A.P[0]) >= Math.abs(c[1] - A.P[1]) ? [1, 0] : [0, 1]); return esci({l: 1, P: n ? piu(A.P, n, C.dot(C.sub(c, A.P), n)) : c}, 'l'); }
  // quota con un capo su un filo: tra due facce parallele è una misura vera, presa in squadra. {fl, p, q} oppure niente
  function traFili(S, A, B) { const a = A.f || B.f, dritto = Math.max(...a.n.map(Math.abs)) > .9999; if (!dritto) return null; const n = a.n, giusto = (x, y) => [x.P, piu(x.P, n, C.dot(C.sub(y.P, x.P), n))];
    for (const [P, Q] of [giusto(A, B), giusto(B, A).reverse()]) { const z = C.fili(S.M, S.u, P, Q, null, .03); if (z) return {z, P, Q}; } return null; }
  const hbFili = (S, z, P, Q, x) => ({kind: 'c', t: 'q', r: '', H: !S.M.W[z.fili[0].k].H, o: 0, a: {x: P}, b: {x: Q}, fl: z.verso, ...x});
  // che cosa diventa la quota tra i due punti toccati: la casella da aprire
  function qualeQuota(S, A, B) { if (A.f || B.f || A.l || B.l) return quotaFilo(S, A, B); const {M} = S, d = C.sub(B.P, A.P), H = Math.abs(d[0]) >= Math.abs(d[1]), i = H ? 0 : 1, lungo = z => Math.abs(z.e[i]) > .9999;
    if (A.ap && A.ap === B.ap) { const {w, a} = Ponte.diAp(A.ap); return A.e === B.e ? null : A.s === B.s && apFace(a, thick(w), A.s).wide ? {kind: 'w2', ap: a.id} : {t: 'w', ap: A.ap}; }
    const vicino = (x, y) => !x.ap || C.dot(C.sub(y.P, x.z.c), x.z.e) * x.e > 0, rif = x => x.ap ? {ap: x.ap, e: x.e, s: x.s} : x.A ? {r: x.r, c: x.c} : {x: x.P};
    const lato = (a, b) => { for (const r of S.rooms) for (const g of giriS(r)) for (let j = 0; j < g.lati.length; j++) { const E = angoli(g, j), Z = sulLato(S, g, j), su = x => x.ap ? Z.some(z => z.o.id === x.ap) : x.r === r.nome && E.some(e => e.c === x.c); if (su(a) && su(b)) return a.ap || b.ap ? {t: 'p', r: r.nome, a: a.ap ? {ap: a.ap, s: a.s} : {c: a.c}, b: b.ap ? {ap: b.ap, s: b.s} : {c: b.c}} : {t: 'l', r: r.nome, f: g.f, i: j}; } return null; };
    const app = p => Ponte.A(piano(), p), fuori = (a, b, x) => { const p = app(A.P), m = app(medio(A.P, B.P)), dentro = s => (H ? G.compAt(m[0], p[1] + s * .6) : G.compAt(p[0] + s * .6, m[1])) >= 0, s = !dentro(1) && dentro(-1) ? -1 : 1; return {t: 'q', r: '', H, o: r4(p[H ? 1 : 0] + s * .6 - app(a.P)[H ? 1 : 0]), a: rif(a), b: rif(b), ...x}; };
    const nota = t => fuori(A, B, {nota: t});
    if (!vicino(A, B) || !vicino(B, A)) return nota('arriva al bordo lontano dell’apertura');
    const l = lato(A, B); if (l) return l; if (!(A.A || A.ap) || !(B.A || B.ap)) { const z = !A.ap && !B.ap && traFili(S, {...A, f: {n: H ? [1, 0] : [0, 1]}}, B); if (z) return hbFili(S, z.z, z.P, z.Q); return nota('un punto è all’esterno delle stanze'); }
    if (A.ap || B.ap) { if (![A, B].every(x => !x.ap || lungo(x.z))) return nota('non corre lungo il muro dell’apertura'); const p = parziale(S, A.ap ? {ap: A.ap} : A, B.ap ? {ap: B.ap} : B); return p ? hbPar(S, p) : fuori(A, B); }
    // il cuore sceglie la direzione dal verso tra i due spigoli: se sono troppo di traverso si passa allo spigolo gemello, sulla stessa faccia di muro
    const chi = x => [[x.A.a, x.A.sa], [x.A.b, x.A.sb]].filter(([k]) => !M.W[k].o && M.W[k].H !== H).map(([k, s]) => M.run[k] + '/' + s + '/' + (M.W[k].off + s * M.W[k].th / 2).toFixed(3)), gemelli = x => ganci(S).filter(y => y.A && (y.r === x.r && y.c === x.c || chi(y).some(k => chi(x).includes(k))));
    const prova = (a, b) => { const m = C.misura(S, {A: a.A, B: b.A}, 0), v = C.sub(m.Q, m.P); C.verso(M, m); return !M.W[m.k].o && M.W[m.k].H === H && Math.abs(v[i]) >= 2 * Math.abs(v[1 - i]); }, passi = (a, b) => C.dist(a.P, A.P) + C.dist(b.P, B.P);
    const c = gemelli(A).flatMap(a => gemelli(B).map(b => [a, b])).sort((x, y) => passi(...x) - passi(...y)).find(x => prova(...x)); if (!c) return nota('tra questi due punti non c’è un muro dritto da seguire');
    const n = c.map(x => C.nome(M, x.A)), g = S.st.mis.findIndex(m => !m.persa && !m.diag && !m.fili && [m.A, m.B].every(z => n.includes(C.nome(M, z)))); return lato(...c) || (g >= 0 ? {t: 'm', m: g} : fuori(...c)); }
  function quotaFilo(S, A, B) { if (C.dist(A.P, B.P) < .02) return null; const d = C.sub(B.P, A.P), nota = (t, x) => ({t: 'q', r: '', H: Math.abs(d[0]) >= Math.abs(d[1]), o: 0, a: {x: A.P}, b: {x: B.P}, nota: t, ...x});
    if (A.l || B.l) return nota('un punto non è su un muro', {lib: A.l && B.l && bgVis(piano()) ? 'ab' : B.l ? 'b' : 'a'});   // sopra una stampa i due punti toccati restano lì
    // con una porta o una finestra il filo vale come il suo spigolo più vicino
    if (A.ap || B.ap) { const [o, f] = A.ap ? [A, B] : [B, A], c = (f.f.c || []).slice().sort((a, b) => C.dist(a.P, o.P) - C.dist(b.P, o.P))[0], q = c && qualeQuota(S, o, c); return q && q.t === 'p' ? q : nota('non corre lungo il muro dell’apertura'); }
    const z = traFili(S, A, B); if (!z) return nota('i due fili non sono uno di fronte all’altro');
    const g = S.st.mis.findIndex(m => stessi(S, m, z.z)); return g >= 0 ? {t: 'm', m: g} : hbFili(S, z.z, z.P, z.Q); }
  // la stessa distanza già scritta: stesse due linee, stesse facce, stesso pezzo di muro
  const stessi = (S, m, z) => !!m.fili && !m.persa && [z.fili, [...z.fili].reverse()].some(F => F.every((f, i) => f.k === m.fili[i].k && f.s === m.fili[i].s));
  // casella di una parziale messa come quota: la stanza è quella dello spigolo
  function hbPar(S, p) { const s = p.a.ap ? p.b : p.a, k = s.A && C.nome(S.M, s.A); let r = S.rooms[0], c = -1; if (k) for (const z of S.rooms) { c = punti(z).findIndex(x => C.nome(S.M, x.A) === k); if (c >= 0) { r = z; break; } } const f = x => x.ap ? {ap: x.ap, s: x.s} : {c}; return {t: 'p', r: r.nome, a: f(p.a), b: f(p.b)}; }
  function quota(p) { const S = S_(), q = gancio(p), A = ui.dimA && (ui.dimA.f || ui.dimA.l ? ui.dimA : ganci(S).find(x => C.dist(x.P, ui.dimA.P) < .01)); ui.dimHover = null;
    if (!q) return draw();
    if (!A) { ui.dimA = q; draw(); return toast('Ora tocca il punto di arrivo.'); }
    const hb = C.dist(A.P, q.P) < .02 ? null : qualeQuota(S, A, q); if (!hb) { draw(); return toast('È lo stesso punto: tocca quello di arrivo.'); }
    ui.dimA = null; ui.placeDim = false; updTools(); draw(); if (hb.nota) toast('Questa quota vale solo come nota: ' + hb.nota + '. Non sposta i muri.'); openInline({kind: 'c', ...hb}); }
  // dove sta scritta la posizione della linea (si trascina)
  const linea_ = hb => { const z = hb.kind === 'c' && 'mpn'.includes(hb.t) && S_() && trova(S_(), hb), x = z && (z.d || z.vecchia && z.vecchia.q || z.par && z.par.q); return x || null; };

  /* ---- larghezza dall'edificio: per ogni linea «Superficie» che ha la casa di fronte. Dove un lato corto fa già da larghezza è quel lato ---- */
  const LARG = 'Larghezza dall’edificio', soloS = (S, s) => s.segs.every(k => S.M.W[k].t === 'S'), diCasa = (S, s) => !s.segs.some(k => 'SW'.includes(S.M.W[k].t));
  function larghezze(S) { if (S.larg) return S.larg; const L = S.larg = []; S.rooms.filter(r => r.est).forEach(r => { const T = giri(r).flatMap(g => g.lati.map((l, i) => ({g, l, i, s: g.rm.sides[i], n: verso(g, l)}))); if (T.some(t => t.s.segs.some(k => S.M.W[k].t === 'W'))) return;
      T.filter(t => soloS(S, t.s) && !S.M.W[t.s.segs[0]].o).forEach(t => { const e = C.norm(t.l.P, t.l.Q), x = p => C.dot(C.sub(p, t.l.P), e), D = C.dist(t.l.P, t.l.Q);
        const c = T.filter(z => diCasa(S, z.s) && C.dot(z.n, t.n) < -.999).map(z => { const [a, b] = [x(z.l.P), x(z.l.Q)].sort((a, b) => a - b), lo = Math.max(0, a), hi = Math.min(D, b); return {z, m: lo + (hi - lo) / 4, c: hi - lo, d: C.dot(C.sub(z.l.P, t.l.P), t.n)}; }).filter(z => z.c > .05 && z.d > .02).sort((a, b) => a.d - b.d)[0]; if (!c) return;
        const Q = piu(t.l.P, e, c.m), P = piu(Q, t.n, c.d), z = C.fili(S.M, S.u, P, Q, null, .03); if (!z) return; const run = [t.s.r, c.z.s.r], corto = T.find(y => !y.g.f && soloS(S, y.s) && (n => [y.g.rm.sides[(y.i + 1) % n].r, y.g.rm.sides[(y.i + n - 1) % n].r].every(q => run.includes(q)))(y.g.rm.sides.length)), i = S.st.mis.findIndex(m => stessi(S, m, z));
        L.push({r, t, casa: c.z, P, Q, n: t.n, v: c.d, corto, i, det: S.fisE(() => C.val(S.M, S.u, z)), hb: corto ? {kind: 'c', t: 'l', r: r.nome, f: 0, i: corto.i} : i >= 0 ? {kind: 'c', t: 'm', r: r.nome, m: i} : hbFili(S, z, P, Q, {r: r.nome, larg: 1})}); }); }); return L; }
  // linea «Superficie» che non chiude un ambiente: la distanza è dal muro più vicino che le corre di fronte. Non si chiede, si scrive dal pannello
  function sola(S, k) { const m = S.muri[k], e = C.norm(m.a, m.b), n = [-e[1], e[0]], x = p => C.dot(C.sub(p, m.a), e), D = C.dist(m.a, m.b);
    const c = S.muri.filter(o => !'SW'.includes(o.t) && Math.abs(C.dot(C.norm(o.a, o.b), e)) > .999).map(o => { const [a, b] = [x(o.a), x(o.b)].sort((a, b) => a - b), lo = Math.max(0, a), hi = Math.min(D, b), d = C.dot(C.sub(o.a, m.a), n); return {m: (lo + hi) / 2, c: hi - lo, d: d - Math.sign(d) * o.th / 2}; }).filter(z => z.c > .05 && Math.abs(z.d) > .02).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0]; if (!c) return [];
    const Q = piu(m.a, e, c.m), P = piu(Q, n, c.d), z = C.fili(S.M, S.u, P, Q, null, .03), i = z ? S.st.mis.findIndex(m => stessi(S, m, z)) : -1; return z ? [{i, hb: i >= 0 ? {kind: 'c', t: 'm', r: '', m: i} : hbFili(S, z, P, Q, {larg: 1})}] : []; }
  // i lati lunghi di un marciapiede e il contorno della casa non si chiedono: li danno le larghezze e le misure interne. Tornano solo se, fatte quelle, manca ancora qualcosa
  const nonChiesto = (S, r, g, i) => { const L = larghezze(S).filter(z => z.r === r); if (!L.some(z => !z.corto) || L.every(z => z.det) && !r.ok && S.rooms.every(x => x.est || x.ok)) return false; return diCasa(S, g.rm.sides[i]) || L.some(z => z.t.l === g.lati[i] && !L.some(y => y.corto && y.corto.l === g.lati[i])); };
  const larghe = S => larghezze(S).filter(z => !z.corto && z.i < 0 && vale(z.r));

  /* ---- che cosa manca: lo dice il cuore, stanza per stanza (serve a «Prossima» e ai Controlli) ---- */
  const inAttesa = r => S_().st.mis.some(m => (m.att || m.nt) && m.st === r.nome), definitiva = r => r.ok && !inAttesa(r);
  const rec = r => (piano().rooms || []).find(z => z.cn === r.nome), vale = r => { const z = rec(r), c = z && G.comps[z._c]; return !!c && c.room; };   // pieni, vuoti e spazi minuscoli non si misurano
  // diagonale da chiedere quando i lati ci sono tutti ma la forma non è ancora fissata: la più lunga che le misure non danno
  const daFare = (S, r, g) => { const n = g.P.length, L = []; for (let a = 0; a < n; a++) for (let b = a + 2; b < n; b++) if (a || b < n - 1) L.push({a, b, d: C.dist(g.P[a], g.P[b])}); L.sort((x, y) => y.d - x.d);
    // può essere già fissata dalle stanze vicine: la stanza però si chiude solo con misure sue
    const n2 = c => C.nome(S.M, g.rm.cor[c]), presa = x => S.st.mis.some(m => m.diag && !m.persa && [m.A, m.B].map(c => C.nome(S.M, c)).sort().join() === [n2(x.a), n2(x.b)].sort().join());
    return L.find(x => !S.fis(() => C.val(S.M, S.u, {diag: true, A: g.rm.cor[x.a], B: g.rm.cor[x.b]}))) || (!g.f && r.buchi.every(b => b.ok) && r.lati.every(l => C.dist(l.P, l.Q) > .02) ? L.find(x => !presa(x)) : undefined); };
  // casa presa solo da fuori: contorno già fissato, dentro nessuna misura e nessun muro. I suoi lati non si chiedono, ma restano da toccare e scrivere
  const soloFuori = (S, r) => { const F = S.soloF || (S.soloF = new Map()); if (!F.has(r)) { const {W} = S.M, mio = r.rm.sides.flatMap(s => s.segs), casa = S.rooms.filter(x => x !== r && !x.est);
    F.set(r, !r.est && S.est.length > 0 && !r.buchi.length && !S.st.mis.some(m => !m.persa && m.st === r.nome) && !mio.some(k => W[k].o || casa.some(x => usa(x, k))) && !S.muri.some((m, k) => !mio.includes(k) && !'SW'.includes(W[k].t) && C.dentro(medio(m.a, m.b), r.P)) && r.lati.every(l => S.fisE(() => C.val(S.M, S.u, l.m)))); } return F.get(r); };
  function voci() { const S = S_(); if (!S) return []; if (S.voci) return S.voci; const out = S.voci = [];
    const it = (r, seg, hb, ord) => { const m = Ponte.A(piano(), medio(...seg)); hb.kind = 'c'; hb.r = r.nome; out.push({o: true, H: true, face: m[1], a: m[0], b: m[0], sg: 1, comp: rec(r)._c, st: 'x', val: NaN, hb, ord}); };
    S.rooms.filter(r => vale(r) && !soloFuori(S, r)).forEach(r => giriS(r).forEach(g => { let m = 0;
      // setto: prima dove sta, poi quanto è lungo, dopo i totali della stanza
      if (g.b !== undefined) return g.lati.forEach((l, i) => { if (!libero_(g, l) && (!l.det && !l.mis && !l.dup || l.mis && l.mis.rim)) it(r, [l.P, l.Q], {t: 'l', f: g.f, i}, l.fianco ? 1.6 : 1.5); }); g.lati.forEach((l, i) => { if ((!l.det && !l.mis || l.mis && l.mis.rim) && !nonChiesto(S, r, g, i)) { m++; it(r, [l.P, l.Q], {t: 'l', f: g.f, i}, 0); } });
      if (!m && !(g.f ? g.ok : r.nudo) && !g.lati.some((l, i) => !l.det && nonChiesto(S, r, g, i)) && r.torna && !inAttesa(r) && !casaNo(r)) { const d = daFare(S, r, g); if (d) it(r, [g.P[d.a], g.P[d.b]], {t: 'g', a: {c: g.c0 + d.a}, b: {c: g.c0 + d.b}}, 1); } }));
    larghe(S).filter(z => !z.det).forEach(z => it(z.r, [z.P, z.Q], z.hb, 0));
    // di un'apertura: larghezza, poi altezza e davanzale (solo quelle posate con questa versione portano il segno)
    const chiesti = new Set(); catene(S).forEach(z => { if (!vale(z.r) || z.hb) return; if (!z.o) { if (!z.par && !z.det) it(z.r, [z.p, z.q], hbPezzo(z), 2); return; } const id = z.o.id, a = Ponte.diAp(id)?.a, va = t => it(z.r, [z.p, z.q], {t, ap: id}, 2);
      if (z.o.lp) va('w'); if (!a || chiesti.has(id)) return; chiesti.add(id); if (a.hp && /finestra|uscita|ingresso/.test(a.tipo)) va('h'); if (a.dvp && a.tipo === 'finestra') va('dav'); }); return out; }
  const hbPezzo = z => ({kind: 'c', t: 'p', r: z.r.nome, a: z.a.ap ? z.a : {c: z.a.c}, b: z.b.ap ? z.b : {c: z.b.c}, seg: [z.p, z.q]});
  const quanti = n => n === 1 ? 'manca 1 lato' : 'mancano ' + n + ' lati';
  // marciapiede già tutto fissato, ma attaccato (o attorno) a una casa le cui misure non tornano: una diagonale qui non servirebbe
  const casaNo = r => r.est && !r.ok && r.torna && !inAttesa(r) && [r, ...r.buchi].every(g => g.lati.every(l => l.det)) && !r.rm.sides.some(s => S_().M.W[s.segs[0]].o);
  const setto = r => { const L = (r.setti || []).flatMap(g => g.lati.filter(l => !libero_(g, l) && !l.dup && !l.det).map(l => ({l, g}))), p = L.some(x => !x.l.fianco), f = L.some(x => x.l.fianco), chi = L.every(x => x.g.solo) ? 'del muro isolato' : 'del setto'; return p && f ? 'mancano posizione e lunghezza ' + chi : p ? 'manca la posizione ' + chi : f ? 'manca la lunghezza ' + chi : ''; };
  const motivo = r => { const S = S_(); if (soloFuori(S, r)) return 'misurata solo da fuori'; const L = larghezze(S).filter(z => z.r === r && !z.det).length; if (!inAttesa(r) && r.torna && larghezze(S).some(z => z.r === r && !z.corto) && giri(r).some(g => g.lati.some((l, i) => !l.det && nonChiesto(S, r, g, i)))) return L ? L === 1 ? 'manca 1 larghezza' : 'mancano ' + L + ' larghezze' : 'mancano le misure della casa'; const n = r.lati.filter(l => !l.det).length, B = r.buchi.filter(b => !b.ok), k = B.reduce((s, b) => s + b.lati.filter(l => !l.det).length, 0); return S.st.mis.some(m => m.att && !m.casa && m.st === r.nome) ? 'ha una misura in attesa' : S.st.mis.some(m => m.att && m.casa && m.st === r.nome) ? 'mancano le misure della casa' : inAttesa(r) || !r.torna ? 'le sue misure non tornano tra loro' : casaNo(r) ? 'le misure della casa non tornano' : n ? quanti(n) : setto(r) ? setto(r) : r.stretto ? 'il setto non sta nella stanza' : B.length ? 'manca il contorno del vano in mezzo' + (k ? ' (' + quanti(k) + ')' : '') : voci().some(v => v.hb.r === r.nome && v.hb.t === 'g') ? 'manca una diagonale' : 'c’è una misura da rifare'; };
  const aperte = () => { const S = S_(); return S ? S.rooms.filter(r => vale(r) && !definitiva(r)) : []; };
  // misure che dopo un dente o un tramezzo non coincidono più con un lato intero: valgono ancora, quindi restano in vista
  const sparse = S => { const L = new Set(S.rooms.flatMap(giriS).flatMap(g => g.lati.map(l => l.mis))); return S.st.mis.filter(m => !m.persa && !m.diag && !m.q && !L.has(m)); };
  // solo = una stanza: soltanto ciò che le tiene fermi i m²
  // la correzione più piccola in cima: di solito basta rimisurarne una
  const nonTornano = S => S.nonTornano = S.nonTornano || S.st.mis.filter(m => m.nt).map(m => ({m, v: C.verrebbe(S, m)})).sort((a, b) => (a.v == null) - (b.v == null) || Math.abs(a.v - a.m.v) - Math.abs(b.v - b.m.v));
  function avvisi(solo) { const S = S_(); if (!S) return ''; const st = S.st, mia = m => !solo || m.st === solo, cat = catene(S), nm = r => r.ap ? nomeAp(r.ap).toLowerCase() : 'spigolo', w = t => `<div class="msg w">${t}</div>`, i = m => st.mis.indexOf(m), j = p => st.par.indexOf(p);
    const riga = (t, az, c = 'e') => `<div class="msg ${c} curiga"><span>${t}</span>${az.map(([a, n]) => `<button class="sm" data-cu="${esc(a)}">${n}</button>`).join('')}</div>`, el = (t, L) => L.length ? `<h3>${t}</h3>` + L.join('') : '', M = m => `${esc(m.q ? m.q.larg ? LARG : 'Quota' : m.st || 'Misura')}: <b>${f2(m.v)}</b>`, togli = m => ['togliM:' + i(m), 'Togli'];
    const primi = el('Da rimisurare dopo il dente', rim().filter(mia).map(m => riga(M(m) + ', presa quando il muro era dritto', [togli(m)]))) + el('Misure in attesa', st.mis.filter(m => m.att && !m.casa && !m.rim && !m.persa && mia(m)).map(m => riga(M(m), [['decidi:' + i(m), 'Decidi'], togli(m)])))
      + aZero(S).filter(z => !solo || z.r === solo).map(z => riga(`${esc(z.r)}: un dente è rimasto a zero. Scrivi la risega o rimisura la parte spostata.`, [['risega:' + z.f + ':' + z.i + ':' + z.r, 'Risega']])).join('')
      + nonTornano(S).filter(z => mia(z.m)).map(({m, v}) => riga(M(m) + (v == null ? ' non è rispettata nel disegno, da rimisurare' : ` non torna con le altre. Se è questa quella sbagliata, dovrebbe essere <b>${f2(v)}</b>`), [togli(m)], 'w')).join('');
    const F = solo ? null : fuori(S), togliF = m => ['togliF:' + st.fuo.indexOf(m), 'Togli'];
    return primi + (solo ? '' : el('Misure senza più il loro muro', st.mis.filter(m => m.persa).map(m => riga(M(m), [togli(m)]))) + el('Misure prese fuori senza più il loro spigolo', F.perse.map(m => riga(`${latoFuori(m)}: <b>${f2(m.v)}</b>`, [togliF(m)]))) + F.filter(z => z.no).map(z => riga(`${latoFuori(z)}${z.tot ? ', totale' : ''}: misurato <b>${f2(z.m.v)}</b>, dalle ${z.int ? 'misure interne' : 'altre misure'} viene <b>${f2(z.v)}</b> (${z.cm} cm)${(p => p ? `. Torna con ${p.capo} da <b>${f2(p.v)}</b> invece di ${f2(p.da)}` : '')(spessoreFuori(S, z))}`, [...(p => p && !sottile(p) ? [['spF:' + st.fuo.indexOf(z.m), 'Metti ' + f2(p.v)]] : [])(spessoreFuori(S, z)), togliF(z.m)], 'w')).join('') + el('Misure su più lati (sommati)', sparse(S).filter(m => !m.att).map(m => riga(M(m), [togli(m)], 'o')))
      + el('Distanze da riprendere', [...orfane(S).map(p => [p, 'ora in mezzo c’è un muro']), ...st.par.filter(p => p.persa).map(p => [p, 'non trovo più lo spigolo'])].map(([p, t]) => riga(`<b>${f2(Ponte.letta(p))}</b> da ${nm(p.a)} a ${nm(p.b)}: ${t}`, [['togliP:' + j(p), 'Togli']])))
      + st.par.filter(p => p.nt).map(p => { const z = cat.find(z => z.pa === p); return w(`${z ? esc(z.r.nome) + ': ' : ''}da ${nm(p.a)} a ${nm(p.b)} hai scritto ${f2(Ponte.letta(p))}, ma con il totale e le altre parziali risulta ${f2(p.ris - p.v + Ponte.letta(p))} (${f2(Math.abs(p.v - p.ris))} di differenza)`); }).join('')
      + (cat.some(z => !z.o && !z.lunga && z.v < -.02 && z.a.ap && z.b.ap) ? w('Due aperture si accavallano: controlla le distanze') : '') + Ponte.veri(st).filter(o => (C.apertura(S.M, S.u, o) || {fuori: true}).fuori).map(o => w(`${nomeAp(o.id)} da ${f2(o.w)}: esce dal suo muro, da rimettere`)).join('')
      + (G.dims || []).filter(x => x.d.nota && !x.d.lib && x.known && Math.abs(x.diff) > C.TOL).map(x => w(`Quota ${f2(x.meas)} (solo nota): nel disegno risulta ${f2(x.len)}`)).join('')
      + (aperte().length ? '<h3>Da verificare</h3>' + aperte().map(r => `<div class="msg${soloFuori(S, r) ? ' o' : ''}">${esc(r.nome)}: ${motivo(r)}</div>`).join('') : S.rooms.some(vale) ? '<div class="msg o">✓ Tutte le stanze tornano</div>' : '')); }
  const daControllare = html => /class="msg( [ew]\b|")/.test(html);
  const fatto = () => { const S = S_(), t = piano().cuore ? aperte() : [], r = t.filter(r => !soloFuori(S, r)); return t.length && !r.length ? 'Fatto: il contorno è misurato da fuori.' : r.length ? 'Lati finiti, ma resta da sistemare: ' + r.map(r => r.nome + ' (' + motivo(r) + ')').join(', ') + '. Guarda i Controlli.' : ''; };
  function azione(t) { const [k, x, ...y] = t.split(':'), st = st_();
    if (k === 'q') return rispondi(x);
    if (k === 'chiudi') return spiega(null);
    if (k === 'stanza') { const r = piano().rooms.find(r => r.cn === spiego); spiega(null); if (r) ui.sel = {k: 'r', id: r.id}; if (!ui.pamb) setPamb(true); draw(); return renderSide(); }
    if (k === 'hb' || k === 'risega' || k === 'decidi') spiega(null);
    if (k === 'risega') return openInline({kind: 'c', t: 'l', r: y.slice(1).join(':'), f: +x, i: +y[0], ris: 1});
    if (k === 'togliF') return togliFuori(st.fuo[+x]);
    if (k === 'spF') { const S = S_(), z = S && fuori(S).find(z => z.no && z.m === st.fuo[+x]), p = z && spessoreFuori(S, z); if (!p || sottile(p)) return; pushUndo(); muro(p.ks.map(k => piano().walls[k]), 'X', fN(p.v)); update(true); return toast(`Spessore cambiato: ${f2(p.v)}. Le misure interne non si muovono.`); }
    if (k === 'hb') return openInline(JSON.parse(decodeURIComponent(x)));
    const m = st.mis[+x], p = st.par[+x], S = inizio(); tutto = visibile(); if (k === 'decidi') { delete m.rim; q = {coda: [m], cambiato: true}; return avanti(); }
    if (k === 'togliM') { st.mis = st.mis.filter(z => z !== m); riprova(st); } else { C.riporta(S, S.u); tieni(z => z !== p); } fine(); }

  const ripensa = hb => { const z = trova(C.calcola(st_()), hb), m = z && z.vecchia; if (!m || !m.att) return false;
    // stesso numero dopo il dente: vale; se così il dente torna a zero è da rimisurare l'altra parte
    if (m.rim && C.valuta(C.calcola(st_()), m).ok) { inizio(); const st = st_(); delete m.att; delete m.rim; muretti().forEach(id => apriDente(st, id, null, null, m)); riprova(st); fine(); toast(daRim() || 'Misura confermata.'); return true; }
    azione('decidi:' + st_().mis.indexOf(m)); return true; };

  /* ---- pannelli ---- */
  const tasto = (hb, t) => `<button class="sm" data-cu="hb:${encodeURIComponent(JSON.stringify(Object.assign({kind: 'c'}, hb)))}">${t}</button>`;
  // da un'apertura si misura da ogni spigolo del suo lato e da ogni altra apertura, non solo da quelle vicine
  function campiAp(a) { const S = S_(), o = S && S.st.ap.find(o => o.id === a.cu); if (!o) return ''; const z = C.apertura(S.M, S.u, o), L = z ? S.rooms.flatMap(r => giriS(r).flatMap(g => g.rm.sides.map((s, i) => ({r, g, i, s})))).filter(x => x.s.segs.includes(z.k)) : [], x = L.find(x => x.s.s === o.s) || L[0];
    let h = `<div class="cutasti">${tasto({t: 'w', ap: o.id}, `${a.inc ? 'Luce' : 'Larghezza'} <b>${o.lp ? 'da misurare' : f2(o.w)}</b>`)}`;
    if (a.inc) h += tasto({kind: 'w2', ap: a.id}, `Parte larga <b>${a.l2p ? 'da misurare' : f2(num(a.l2))}</b>`) + tasto({kind: 'ris', ap: a.id}, `Risega ${(I => I && !I.H ? 'in basso' : 'a sinistra')(G.T.info.get(Ponte.diAp(a.cu).w.id))} <b>${risMis(a) ? f2(num(a.ris)) : 'centrata'}</b>`);
    if (x) { const l = x.g.lati[x.i], A = angoli(x.g, x.i), e = C.norm(l.P, l.Q), oriz = Math.abs(e[0]) > Math.abs(e[1]), v = (oriz ? e[0] : e[1]) > 0, nomi = oriz ? ['sinistra', 'destra'] : ['sopra', 'sotto'], qui = {ap: o.id, s: Ponte.latoAp(piano().walls[z.k], verso(x.g, l))};
      const L = [[A[0], 'spigolo ' + nomi[v ? 0 : 1]], ...sulLato(S, x.g, x.i).filter(y => y.o !== o).map(y => [y.r, nomeAp(y.o.id).toLowerCase() + ' ' + f2(y.o.w)]), [A[1], 'spigolo ' + nomi[v ? 1 : 0]]];
      h += '<span class="mut">Distanza da:</span>' + L.map(([k, t]) => { const p = parziale(S, k, qui); return tasto({t: 'p', r: x.r.nome, a: k.ap ? k : {c: k.c}, b: qui}, `${esc(t)}${p ? ` <b>${f2(Ponte.letta(p))}</b>` : ''}`); }).join(''); }
    return h + '</div>'; }
  function pannelloMuro(w) { const t = w.tipo, S = S_(), k = piano().walls.indexOf(w), L = t !== 'S' || !S ? [] : S.rooms.some(r => giri(r).some(g => g.rm.sides.some(s => s.segs.includes(k)))) ? larghezze(S).filter(z => z.t.s.segs.includes(k)) : sola(S, k);
    // lunghezza del lato: la stessa del «?» in pianta. Dove il lato corto fa già da larghezza non si ripete
    const U = t !== 'S' || !S ? undefined : S.rooms.filter(r => r.est && vale(r)).flatMap(r => { const g = giri(r)[0]; return g.lati.map((l, i) => ({r, l, i, s: g.rm.sides[i]})); }).find(z => soloS(S, z.s) && z.s.segs.includes(k)), val = (m, z) => m ? f2(m.v) : z.det ? f2(C.dist(z.P, z.Q)) : 'da misurare';
    return `<div class="cardh">Muro${isObl(w) ? ' obliquo' : ''} <span class="sp"></span>${isObl(w) ? '<button class="sm" id="bMkStr">Rendi dritto</button>' : '<button class="sm" id="bMkObl">Rendi obliquo</button>'} <button class="sm bad" id="bDelW">Elimina muro</button></div>
    <div class="grid"><div><label class="l">Tipo</label><select data-w="tipo" data-re>${opt({P: `Perimetrale ${f2(P_())}`, T: `Tramezzo ${f2(T_())}`, X: 'Altro spessore', W: 'Ringhiera', S: 'Superficie esterna'}, t)}</select></div>${t === 'X' ? inp('sp', w.sp, 'Spessore (m)') : t === 'W' ? inp('sp', w.sp || '0,05', 'Spessore ringhiera (m)') + inp('h', w.h || '1,00', 'Altezza ringhiera (m)') : '<div></div>'}</div>${L.length || U ? `<div class="cutasti">${U ? tasto({kind: 'c', t: 'l', r: U.r.nome, f: 0, i: U.i}, `Lunghezza del lato <b>${val(U.l.mis, U.l)}</b>`) : ''}${L.map(z => tasto(z.hb, `${LARG} <b>${(m => m ? f2(m.v) : z.det ? f2(z.v) : 'da misurare')(z.corto ? z.corto.l.mis : S.st.mis[z.i])}</b>`)).join('')}</div>` : ''}
    <p class="hint">Le misure si scrivono toccando i numeri in pianta. Se il muro ha una sporgenza usa «Dente».</p>${(w.ap || []).filter(a => a.cu).map(x => `<div class="ap" data-aprow="${x.id}">${apFields(x)}<button class="sm rm" data-rmap="${x.id}" title="Rimuovi">✕</button></div>`).join('')}`; }

  /* ---- quote fuori dall'edificio: solo di verifica, mai nel calcolo ----
     Prima si fa il contorno esterno dell'edificio, poi per ogni lato si guarda che cosa si vede da lì: i tratti tra uno spigolo e l'altro coprono sempre tutto l'ingombro.
     Una misura scritta (st.fuo) ricorda i muri che fanno i suoi due spigoli con dei segnaposto «fuo:», che il cuore sposta come finestre (dente, muri divisi, annulla, copia). */
  const FUORI = [[0, -1], [1, 1], [0, 1], [1, -1]], NOMI = ['alto', 'destro', 'basso', 'sinistro'], PARI = .02;   // lato = [asse lungo cui si misura, verso l'esterno]; sotto i 2 cm non è uno spigolo
  // muri dell'edificio: lo decide che cosa c'è ai due lati, non il tipo. Balconi, terrazzi e marciapiedi sono fuori, e con loro ringhiere e parapetti
  const chiuse = S => S.rooms.filter(r => !r.est && !(rec(r) || {}).vuoto && DEST[(rec(r) || {}).dest] !== 'E'), edificio = S => new Set(chiuse(S).flatMap(giri).filter(g => !g.solo).flatMap(g => g.rm.sides.flatMap(s => s.segs)).filter(k => !['W', 'S'].includes(S.M.W[k].t)));
  // giro esterno di ogni corpo, come fa il cuore con le stanze ma solo sui muri dell'edificio. Spigolo = {ks: i muri che lo fanno, p: dove sta adesso}
  function contorni(S) { const {M, u} = S, {N, W, R, run} = M, K = edificio(S), poi = new Map(), visti = new Set(), out = [];
    N.forEach((n, i) => { const L = n.w.filter(k => K.has(k)).map(k => { const e = C.norm(n.p, N[M.altro(k, i)].p); return {k, g: Math.atan2(e[1], e[0])}; }).sort((a, b) => a.g - b.g); L.forEach((o, j) => poi.set(o.k + '@' + i, L[(j - 1 + L.length) % L.length].k)); });
    const filo = (k, s) => W[k].off + s * W[k].th / 2, spigolo = (a, sa, b, sb, n) => { const c = {a, sa, b, sb, n}; return {n, ks: [a, b], ss: [sa, sb], p: () => C.pt(M, u, c)}; };
    K.forEach(k0 => [W[k0].a, W[k0].b].forEach(n0 => { const h = []; let k = k0, n = n0, A = 0; while (!visti.has(k + '@' + n)) { visti.add(k + '@' + n); h.push({k, n, s: M.lato(k, n)}); const m = M.altro(k, n), p = N[n].p, q = N[m].p; A += p[0] * q[1] - p[1] * q[0]; k = poi.get(k + '@' + m); n = m; } if (!h.length || A >= 0) return;
      const V = h.flatMap((y, i) => { const x = h[(i - 1 + h.length) % h.length], n = y.n; if (run[x.k] !== run[y.k]) return [spigolo(x.k, x.s, y.k, y.s, n)]; if (Math.abs(filo(x.k, x.s) - filo(y.k, y.s)) < 1e-6) return [];
        // spessori diversi sulla stessa linea: lo scalino sta alla faccia del muro che arriva lì, dove finisce il più grosso. Se non arriva nessuno è solo disegnato: nessuna misura può dire dov'è
        const g = (filo(x.k, x.s) - filo(y.k, y.s)) * x.s > 0 ? x.k : y.k, e = C.norm(N[M.altro(g, n)].p, N[n].p), j = N[n].w.find(j => K.has(j) && run[j] !== run[g] && !W[j].o), sj = j === undefined ? 0 : Math.sign(C.dot(R[run[j]].n, e)) || 1;
        return [x, y].map(z => sj ? spigolo(z.k, z.s, j, sj, n) : {n, ks: [x.k, y.k], nd: 1, p: () => { const c = u.s || [0, 0], q = [N[n].p[0] + c[0], N[n].p[1] + c[1]], l = C.asse(M, u, z.k, n); return piu(q, l.n, l.d + filo(z.k, z.s) - C.dot(q, l.n)); }}); });
      V.forEach(v => { v.q = v.p(); }); if (V.length > 2) out.push(V); })); return out; }
  // spigoli in vista da un lato, in ordine
  function inVistaDa(giri, i, g) { const j = 1 - i, Z = []; giri.flat().sort((a, b) => a.q[i] - b.q[i]).forEach(v => { const l = Z[Z.length - 1]; if (l && v.q[i] - l[0].q[i] <= PARI) l.push(v); else Z.push([v]); }); if (Z.length < 2) return [];
    const x = Z.map((z, k) => z[k === Z.length - 1 ? z.length - 1 : 0].q[i]), lati = giri.flatMap(V => V.map((a, k) => [a, V[(k + 1) % V.length]])), su = ([a, b], t) => a.q[j] + (b.q[j] - a.q[j]) * (t - a.q[i]) / (b.q[i] - a.q[i]), inc = ([a, b]) => (b.q[j] - a.q[j]) / (b.q[i] - a.q[i]);
    const visto = x.slice(1).map((b, k) => { const m = (x[k] + b) / 2; return lati.filter(([p, q]) => (p.q[i] - m) * (q.q[i] - m) < 0).sort((p, q) => g * (su(q, m) - su(p, m)))[0]; });   // nessuno = lo spazio tra due corpi staccati
    const scegli = k => { const c = visto.slice(Math.max(0, k - 1), k + 1).filter(Boolean).flat(), t = k ? k === Z.length - 1 ? Z[k].filter(v => v.q[i] > x[k] - 1e-3) : Z[k] : Z[k].filter(v => v.q[i] < x[k] + 1e-3); return t.slice().sort((a, b) => c.includes(b) - c.includes(a) || !!a.nd - !!b.nd || g * (b.q[j] - a.q[j]))[0]; };
    return Z.map((z, k) => k).filter(k => { const a = visto[k - 1], b = visto[k]; return !k || k === Z.length - 1 || (a && b ? Math.abs(su(a, x[k]) - su(b, x[k])) > PARI || Math.abs(inc(a) - inc(b)) > PARI : a || b); }).map(scegli); }
  // muro dritto che da solo decide lo spigolo lungo l'asse i, con la sua faccia (s); se non c'è (muri obliqui) servono tutti e due
  const guida = (S, v, i) => { const z = v.nd ? -1 : v.ks.findIndex(k => !S.M.W[k].o && S.M.W[k].H === !!i); return z < 0 ? {ks: v.ks} : {ks: [v.ks[z]], s: v.ss[z]}; };
  const suoi = (m, e = '') => o => !!o.seg && o.seg.startsWith(`fuo:${m.id}:${e}`);
  // dov'è adesso lo spigolo e (a o b) di una misura scritta; niente se il suo muro non c'è più
  function doveFuori(S, V, m, e, i) { const L = S.st.ap.filter(suoi(m, e)), {M, u, muri} = S; if (!L.length || L.length < m[e].n || L.some(o => !(o.k >= 0))) return null; const k = L[0].k, w = M.W[k];
    if (m[e].s && !w.o && w.H === !!i) return u[M.run[k]].d + w.off + m[e].s * w.th / 2;
    const p = piu(muri[k].a, C.sub(muri[k].b, muri[k].a), L[0].t), v = V.filter(v => L.every(o => v.ks.includes(o.k))).sort((a, b) => C.dist(a.q, p) - C.dist(b.q, p))[0]; return v ? v.q[i] : null; }
  // tutte le quote di fuori: {l lato, a, b spigoli, r fila, tot, m misura scritta, v dalla geometria, det, no = non coincide}. In .perse quelle rimaste senza spigolo
  // int = la dicono già le misure interne, det = anche le altre prese fuori
  function fuori(S) { const ora = JSON.stringify([S.rooms.map(r => (rec(r) || {}).dest + !!(rec(r) || {}).vuoto)]); if (!S.fuo || S.fuo.ora !== ora) { const giri = contorni(S); S.fuo = {ora, V: giri.flat(), lati: FUORI.map(([i, g]) => inVistaDa(giri, i, g)), det: new Map()}; }
    const {V, lati, det} = S.fuo, out = []; out.perse = []; out.file = 0;
    lati.forEach((B, l) => { const i = FUORI[l][0], n = B.length - 1, qui = []; if (n < 1) return; const voce = (a, b, r, x) => { const z = {l, a: B[a], b: B[b], r, hb: {kind: 'c', t: 'f', f: l, i: a + '-' + b}, ...x}; qui.push(z); return z; };
      for (let k = 0; k < n; k++) voce(k, k + 1, 0, {tot: n === 1}); if (n > 1) voce(0, n, 1, {tot: true});
      const file = []; (S.st.fuo || []).filter(m => m.l === l).forEach(m => { const [a, b] = ['a', 'b'].map(e => { const x = doveFuori(S, V, m, e, i); return x === null ? -1 : B.findIndex(v => Math.abs(v.q[i] - x) <= PARI); }).sort((x, y) => x - y); if (a < 0 || a === b) return out.perse.push(m);
        const z = qui.find(z => !z.m && z.hb.i === a + '-' + b); if (z) { z.m = m; return; }
        // uno spigolo nato dopo la divide in due: resta dov'è stata presa, in una fila sua tra i parziali e il totale
        let r = 0; while (file[r] && file[r].some(([x, y]) => x < b && a < y)) r++; (file[r] = file[r] || []).push([a, b]); voce(a, b, r + 1, {m, hb: {kind: 'c', t: 'f', f: l, i: a + '-' + b, id: m.id}}); });
      const t = n > 1 && qui[n]; if (t) t.r = file.length + 1; out.file = Math.max(out.file, t ? t.r : file.length);
      qui.forEach(z => { const k = l + ':' + z.hb.i; if (!det.has(k)) { const f = () => z.b.p()[i] - z.a.p()[i], x = !z.a.nd && !z.b.nd; det.set(k, {int: x && S.fis(f), det: x && S.fisE(f)}); } Object.assign(z, det.get(k)); z.v = z.b.q[i] - z.a.q[i]; z.cm = z.m && (z.det || z.m.a.s && z.m.b.s) ? Math.abs(Math.round(z.m.v * 100) - Math.round(z.v * 100)) : 0; z.no = z.cm >= 3; out.push(z); }); });
    (S.st.fuo || []).filter(m => lati[m.l].length < 2).forEach(m => out.perse.push(m)); return out; }
  // quota rossa: lo spessore dei muri ai suoi capi che la farebbe tornare. Si prova su una copia; niente proposta se non è da muro, se manda fuori posto altre quote di fuori o se può essere l'uno o l'altro
  function spessoreFuori(S, z) { const c = S.fuo.sp || (S.fuo.sp = new Map()), key = z.m.id + JSON.stringify(S.st.fuo); if (!c.has(key)) c.set(key, cercaSpessore(S, z)); return c.get(key); }
  function cercaSpessore(S, z) { if (!z.int) return null; const {W, R, run} = S.M, i = FUORI[z.l][0], capi = [z.a, z.b].map(v => guida(S, v, i)), d = z.m.v - z.v; if (capi.some(g => !g.s)) return null;
    const n = new Map(); chiuse(S).flatMap(giri).forEach(g => g.rm.sides.forEach(s => s.segs.forEach(k => n.set(k, (n.get(k) || 0) + 1))));
    // tutta la linea di facciata, non solo il pezzo accanto allo spigolo: se no nascerebbe uno scalino
    const [a, b] = capi.map(g => R[run[g.ks[0]]].segs.filter(k => n.get(k) === 1 && W[k].th === W[g.ks[0]].th)), th = capi.map(g => W[g.ks[0]].th), rosse = new Set(fuori(S).filter(q => q.no).map(q => q.m.id)), perse = fuori(S).perse.length;
    const prova = (ks, da, dd, capo) => { const v = Math.round((da + dd) * 100) / 100; if (!ks.length || v < .1 || v > .8 || v === da) return null; const st = gemello(); spessore(st, (w, k) => { if (ks.includes(k)) w.sp = w.th = v; }); const Z = C.calcola(st), F = fuori(Z), q = F.find(q => q.m && q.m.id === z.m.id);
      return q && q.det && !q.no && F.perse.length === perse && F.every(q => !q.no || rosse.has(q.m.id)) && S.rooms.every((r, j) => !r.ok || Z.rooms[j] && Z.rooms[j].ok && Math.abs(Z.rooms[j].area - r.area) < .005) ? {ks, v, da, capo} : null; };
    const uno = (ks, da, capo) => prova(ks, da, d, capo) || prova(ks, da, -d, capo), due = th[0] === th[1] && prova([...a, ...b], th[0], d / 2, 'i muri ai due capi'); if (due) return due;
    const nome = l => `il muro al capo ${NOMI[(l + giroFoglio()) % 4]}`, L = [uno(a, th[0], nome(i ? 0 : 3)), uno(b, th[1], nome(i ? 2 : 1))].filter(Boolean); return L.length === 1 ? L[0] : null; }
  // più sottile dei perimetrali: per il disegno diventerebbe un tramezzo, quindi si dice e basta
  const sottile = p => p.v < P_() - .001;
  // px: la prima fila a 1 m dall'elemento più esterno, le altre 45 cm più in là. Sulla carta mai più di 1 cm (1 m in scala 1:100): se no una casa che ci sta in 1:50 finirebbe in 1:75
  const filaFuori = (r, v = ui.view.s) => { const s = ui.perScheda ? Math.min(v, 10 * PXMM) : v; return Math.max(s, 30) + r * Math.max(.45 * s, 24); };
  const giroFoglio = () => (R && R.vrot) || 0, latoFuori = z => `Fuori, lato ${NOMI[(z.l + giroFoglio()) % 4]}`;
  const fuoriFatto = st => { riprova(st); fine(); };
  function togliFuori(m) { const S = inizio(), {st} = S; C.riporta(S, S.u); st.fuo = st.fuo.filter(x => x.id !== m.id); st.ap = st.ap.filter(o => !suoi(m)(o)); fuoriFatto(st); }
  function scriviFuori(S, z, v) { if (v === null) return z.m ? togliFuori(z.m) : draw(); const st = st_(), {M} = S; pushUndo(); undemo(); if (z.m) { st.fuo.find(m => m.id === z.m.id).v = v; return fuoriFatto(st); }
    const m = {id: uid(), l: z.l, v}; (st.fuo = st.fuo || []).push(m);
    ['a', 'b'].forEach(e => { const x = z[e], g = guida(S, x, FUORI[z.l][0]); m[e] = {n: g.ks.length, ...(g.s && {s: g.s})}; g.ks.forEach((k, j) => { const w = M.W[k], a = M.N[w.a].p, b = M.N[w.b].p, c = Math.min(.1 / C.dist(a, b), 1 / 3), t = w.a === x.n ? c : 1 - c;   // accanto allo spigolo: se il muro si divide, resta sul pezzo giusto
      st.ap.push({id: 1 + Math.max(0, ...st.ap.map(o => o.id || 0)), seg: `fuo:${m.id}:${e}${j}`, tipo: '-', w: 0, k, t, q: piu(a, C.sub(b, a), t)}); }); }); fuoriFatto(st); }

  /* ---- quote in pianta, come nella versione 5: grandi da vicino, piccole da lontano, e allontanandosi spariscono le linee ---- */
  const PIENO = 48, LONTANO = 34, LUC = '<path d="M-3.4 -.6h6.8v5h-6.8zM-2.1 -.6v-1.9a2.1 2.1 0 0 1 4.2 0v1.9" fill="none" stroke="currentColor" stroke-width="1.2"/>';
  const largo = (t, fs) => fs * [...t].reduce((s, c) => s + (/[,. ]/.test(c) ? .3 : .6), 0), giro = e => { let a = Math.atan2(e[1], e[0]) * 180 / Math.PI; if (a > 89) a -= 180; if (a <= -91) a += 180; return a; };
  const n1 = x => x.toFixed(1), linea = (a, b, c, w, x = '') => { const p = scr(a), r = scr(b); return `<line x1="${n1(p[0])}" y1="${n1(p[1])}" x2="${n1(r[0])}" y2="${n1(r[1])}" stroke="${c}" stroke-width="${w}" ${x}/>`; }, punto = (p, c, r) => { const z = scr(p); return `<circle cx="${n1(z[0])}" cy="${n1(z[1])}" r="${r}" fill="${c}"/>`; };
  function quote(occ) { const S = S_(), s = ui.view.s, SK = ui.perScheda, SOLO = SK && ui.solo; if (!S || s < 14 && !SK) return ''; const K = SK ? .72 : Math.max(.55, Math.min(1.15, s / PIENO)), far = s < LONTANO && !SK, FS = 16 * K, T = [], poi = []; let h = '';
    const pieni = occ.map(b => [b[0], b[1], b[0] + b[2], b[1] + b[3]]), riq = (p, w, hh, a) => { const c = Math.abs(Math.cos(a * Math.PI / 180)), z = Math.abs(Math.sin(a * Math.PI / 180)), W = w * c + hh * z, H = w * z + hh * c; return [p[0] - W / 2, p[1] - H / 2, p[0] + W / 2, p[1] + H / 2]; }, lib = b => !pieni.some(o => b[0] < o[2] && o[0] < b[2] && b[1] < o[3] && o[1] < b[3]);
    // ingrandimento di una stanza (SOLO): si scrivono solo le sue misure. ora = stanza della misura che si sta scrivendo; ui.spostate = stanze con misure prese finite lontano dal loro tratto
    let ora = ''; if (SK) ui.spostate = []; const mia = r => !SOLO || r.nome === SOLO, dentro = (a, b) => { const r = S.rooms.slice().sort((a, b) => !!a.est - !!b.est).find(r => vale(r) && [a, b].every(p => [0, 1].every(k => p[k] > Math.min(...r.P.map(q => q[k])) - .05 && p[k] < Math.max(...r.P.map(q => q[k])) + .05))); return r ? r.nome : ''; };
    // un numero in obliquo occupa solo la sua striscia, non tutto il rettangolo che la contiene: se no lungo il muro obliquo non entra mai
    const pezzi = (p, w, hh, a) => { if (!SK || Math.abs(a % 90) < 1) return [riq(p, w, hh, a)]; const n = Math.ceil(w / hh), x = Math.cos(a * Math.PI / 180), y = Math.sin(a * Math.PI / 180), l = w - hh; return Array.from({length: n}, (_, i) => { const d = n > 1 ? l * (i / (n - 1) - .5) : 0; return riq([p[0] + x * d, p[1] + y * d], hh * .7, hh * .7, 0); }); };
    const tocco = (b, hb) => { const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, w = Math.max(26, b[2] - b[0]), z = Math.max(26, b[3] - b[1]); ui.pbb.push({box: [x - w / 2, y - z / 2, w, z], hb}); };
    // in scheda (sulla carta non ci si avvicina) ogni numero si scrive: chi non trova posto va nel punto libero più vicino, legato al suo tratto da una lineetta. Nemmeno i fili dei muri si coprono
    const muri = []; if (SK) S.rooms.flatMap(giriS).flatMap(g => g.lati).forEach(l => { const a = scr(l.P), b = scr(l.Q), n = Math.abs(a[0] - b[0]) < 1 || Math.abs(a[1] - b[1]) < 1 ? 1 : Math.ceil(C.dist(a, b) / 3), m = n > 1 ? .5 : 1; for (let i = 0; i < n; i++) { const p = [0, 1].map(k => a[k] + (b[k] - a[k]) * i / n), q = [0, 1].map(k => a[k] + (b[k] - a[k]) * (i + 1) / n); pieni.push([Math.min(p[0], q[0]) - m, Math.min(p[1], q[1]) - m, Math.max(p[0], q[0]) + m, Math.max(p[1], q[1]) + m]); } });
    muri.push(...pieni.slice(occ.length)); const passa = (a, b) => { const d = C.dist(a, b); for (let t = 5; t < d; t++) { const x = a[0] + (b[0] - a[0]) * t / d, y = a[1] + (b[1] - a[1]) * t / d; if (muri.some(m => x > m[0] && x < m[2] && y > m[1] && y < m[3])) return false; } return true; };
    const acceso = hb => ui.inl && ui.inl.key === hbKey(hb) || ui.guide && ui.guide.cur === hbKey(hb);
    // prova le posizioni in ordine, poi un po' più piccola; senza posto non si scrive e torna avvicinandosi
    const quota_ = (posti, t, c, a, fs, preso, hb, perno, alt) => { for (const k of SK ? [1, .9] : [1, .8, .65]) { const f = fs * k; if (f < 8) break; const w = largo(t, f) + (preso ? f * .75 : 0), hh = f * 1.05, p = posti.map(scr).find(p => pezzi(p, w, hh, a).every(lib)); if (!p) continue; const b = riq(p, w, hh, a); pieni.push(...pezzi(p, w, hh, a)); tocco(b, hb); if (acceso(hb)) c = 'var(--acc)'; scritto(p, t, c, a, f, w, preso); return p; } if (SOLO && alt) return quota_([alt[0]], t, c, alt[1], fs, preso, hb, perno); if (SK) { if (preso) ui.spostate.push(ora); poi.push([scr(perno || posti[0]), t, c, fs * .9, preso]); return true; } return null; };
    const scritto = (p, t, c, a, f, w, preso) => { T.push(`<g class="cuq" color="${c}" transform="translate(${n1(p[0])} ${n1(p[1])}) rotate(${n1(a)})"><text x="${preso ? n1(-f * .36) : 0}" y="0" fill="${c}" font-size="${n1(f)}" font-weight="${preso ? 700 : 500}" text-anchor="middle" dominant-baseline="central" paint-order="stroke" stroke="var(--cv)" stroke-width="3">${t}</text>${preso ? `<g transform="translate(${n1(w / 2 - f * .3)} 0) scale(${(f / 16).toFixed(2)})">${LUC}</g>` : ''}</g>`); };
    const lungo = (a, b, n, k, w) => [.5, .68, .32, .82, .18].filter((t, i) => !i || Math.min(t, 1 - t) * C.dist(a, b) * s > w / 2).map(t => piu([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], n, k / s));
    const manca = (p, hb) => { const z = scr(p); T.push(`<circle cx="${n1(z[0])}" cy="${n1(z[1])}" r="${n1(Math.max(3.5, 5 * K))}" fill="var(--todo)" stroke="var(--cv)" stroke-width="1.5"/>`); tocco([z[0], z[1], z[0], z[1]], hb); };
    const LT = S.rooms.filter(r => vale(r) && mia(r)).flatMap(r => giriS(r).flatMap(g => g.lati.map((l, i) => ({r, g, l, i})))).filter(z => !libero_(z.g, z.l)), /* le parziali di un setto stanno più in dentro del totale */ lato_ = ({r, g, l: l0, i}) => { const sp = g.b !== undefined && !l0.fianco ? piu([0, 0], verso(g, l0), 34 * K / s) : [0, 0], l = {...l0, P: piu(l0.P, sp, 1), Q: piu(l0.Q, sp, 1)}; ora = r.nome; const hb = {kind: 'c', t: 'l', r: r.nome, f: g.f, i}, no = !l.mis && !l.det, att = l.mis && rossa(l.mis); if (no && SK && soloFuori(S, r)) return; if (no && nonChiesto(S, r, g, i) && (SK || g.f || !soloS(S, g.rm.sides[i]))) return; const c = l.mis ? (att ? 'var(--bad)' : 'var(--ink)') : l.det ? 'var(--ok)' : 'var(--todo)', D = C.dist(l.P, l.Q), px = D * s; if (!far || no || att) h += linea(l.P, l.Q, c, far ? 2 : 3, no ? 'stroke-dasharray="7 5"' : '');
      const t = l.mis ? f2(l.mis.v) + (l.mis.rim ? '?' : '') : l.det ? f2(D) : '?', w = largo(t, FS) + (l.mis ? FS * .75 : 0), n = verso(g, l), corto = px < w; if (!SK && !no && (px < 10 || (far && corto))) return;
      const dove = quota_(corto ? [piu(medio(l.P, l.Q), n, (w / 2 + 6) / s)] : lungo(l.P, l.Q, n, 13 * K, w), t, c, corto ? giro(n) : no ? 0 : giro(C.norm(l.P, l.Q)), FS, !!l.mis, hb, piu(medio(l.P, l.Q), n, 3 / s)); if (!dove && (no || att)) manca(piu(medio(l.P, l.Q), n, 8 / s), hb); }, dimQ = (G.dims || []).filter(x => !x.dg), filo = x => x.d.cu && x.d.id[1] === 'd' && !!S.st.mis[+x.d.id.slice(2)].fili;
    const dim_ = x => { ora = dentro(giu(x.a), giu(x.b)); if (!mia({nome: ora})) return; const d = x.d, i = +d.id.slice(2), m = d.cu && (d.id[1] === 'd' ? S.st.mis : S.st.par)[i], L = m ? m.q : d, hb = d.cu ? {kind: 'c', ...(d.id[1] === 'd' ? {t: 'm', m: i} : hbPar(S, m))} : {kind: 'c', t: 'n', id: d.id}, bad = m ? rossa(m) : !d.lib && x.known && Math.abs(x.diff) > C.TOL, c = bad ? 'var(--bad)' : 'var(--ink)';
      const p = x.d.H ? x.a[1] + L.o : x.a[0] + L.o, P = [x.a, x.b].map(giu), [a, b] = [x.a, x.b].map(z => giu(d.H ? [z[0], p] : [p, z[1]])), t = f2(num(d.v)), n = d.H ? [0, -1] : [-1, 0]; if (!SK && (far ? C.dist(a, b) * s < largo(t, FS) : C.dist(a, b) * s < 3)) return;
      if (!far) { h += linea(a, b, c, 1.5, d.nota ? 'stroke-dasharray="4 4"' : ''); [a, b].forEach((z, j) => { h += linea(P[j], z, c, .8, 'stroke-dasharray="3 3" opacity=".6"') + linea(piu(piu(z, [1, 0], -4 / s), [0, 1], 4 / s), piu(piu(z, [1, 0], 4 / s), [0, 1], -4 / s), c, 1.4); }); }
      quota_(lungo(a, b, n, 12 * K, largo(t, FS) + FS * .75).concat(lungo(a, b, n, -12 * K, largo(t, FS) + FS * .75)), t, c, giro(C.norm(a, b)), FS, !d.nota, hb, medio(a, b)); };
    // prima ciò che è stato scritto, poi i numeri ricavati: se il posto non basta restano fuori quelli
    LT.filter(z => z.l.mis).forEach(lato_); dimQ.filter(filo).forEach(dim_);
    larghe(S).filter(z => mia(z.r)).forEach(z => { ora = z.r.nome; const no = !z.det, c = no ? 'var(--todo)' : 'var(--ok)', t = no ? '?' : f2(z.v), e = C.norm(z.P, z.Q), n = [-e[1], e[0]]; if (far && !no) return; h += linea(z.P, z.Q, c, 2, no ? 'stroke-dasharray="7 5"' : '');
      if (!quota_(lungo(z.P, z.Q, n, 13 * K, largo(t, FS)), t, c, no ? 0 : giro(e), FS, false, z.hb, medio(z.P, z.Q)) && no) manca(medio(z.P, z.Q), z.hb); });
    LT.filter(z => !z.l.mis).forEach(lato_);
    catene(S).filter(z => vale(z.r) && mia(z.r)).sort((a, b) => !!b.par - !!a.par).forEach(z => { ora = z.r.nome; const hb = z.hb ? {...z.hb} : z.o ? {kind: 'c', t: 'w', r: z.r.nome, ap: z.o.id} : hbPezzo(z), no = z.hb ? z.no : z.o ? z.o.lp : !z.par && !z.det, preso = !!z.par || SK && !!z.o && !no, c = no ? 'var(--todo)' : z.o ? SK ? 'var(--ink)' : 'var(--mut)' : z.par ? (z.par.nt ? 'var(--bad)' : 'var(--ink)') : 'var(--ok)', k = (z.lunga ? 66 : 32) * K, a = piu(z.p, z.n, k / s), b = piu(z.q, z.n, k / s), px = C.dist(a, b) * s, t = z.hb ? f2(z.v) : z.o ? f2(z.o.w) : z.par ? f2(Ponte.letta(z.par)) : z.det ? f2(z.v) : '?', fs = 15 * K; if (px < 3 && !(SK && preso)) return;
      if (!far) { h += linea(a, b, c, 1.4); [a, b].forEach(p => { h += linea(piu(p, z.n, -4 / s), piu(p, z.n, 4 / s), c, 1.4); }); } else if (px < largo(t, fs) && !no) return;
      const dove = quota_(lungo(a, b, z.n, 11 * K, largo(t, fs) + (preso ? fs * .75 : 0)), t, c, giro(z.e), fs, preso, hb, medio(a, b), [piu(medio(a, b), z.n, ((largo(t, fs) + fs * .75) / 2 + 4) / s), giro(z.n)]); if (!dove && no) manca(medio(a, b), hb); });
    const libera = (a, b, m, i, c) => { ora = dentro(a, b); if (!mia({nome: ora})) return; const e = C.norm(a, b), n = [-e[1], e[0]]; h += linea(a, b, c, 1.5, 'stroke-dasharray="4 5"'); return quota_([.35, .25, .7, .8].map(t => piu(a, C.sub(b, a), t)).concat(lungo(a, b, n, 12 * K, FS * 3)), f2(m.v), c, m.diag ? 0 : giro(e), FS, true, {kind: 'c', t: 'm', m: i}, medio(a, b)); };
    dimQ.filter(x => !filo(x)).forEach(dim_);
    if (!far) { const sp = sparse(S); S.st.mis.forEach((m, i) => { if (m.persa) return; const a = C.pt(S.M, S.u, m.A), b = C.pt(S.M, S.u, m.B); if (m.diag) return libera(a, b, m, i, m.att || m.nt ? 'var(--bad)' : SK ? 'var(--ink)' : '#8e5bd0'); if (!sp.includes(m)) return;
        const r = S.rooms.find(r => r.nome === m.st) || S.rooms.find(r => r.P.some(p => C.dist(p, a) < .01)), e = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? [1, 0] : [0, 1], n = [e[1], e[0]], d = r && C.dot(C.sub(r.c, a), n) < 0 ? -1 : 1, p = piu(a, n, d * 48 * K / s); libera(p, piu(p, e, C.dot(C.sub(b, a), e)), m, i, m.att || m.nt ? 'var(--bad)' : 'var(--ink)'); });
      if (!SOLO) orfane(S).forEach(p => { const f = x => x.ap ? (C.apertura(S.M, S.u, S.st.ap.find(o => o.id === x.ap)) || {}).c : C.pt(S.M, S.u, x.A), a = f(p.a), b = f(p.b); if (!a || !b) return; h += linea(a, b, 'var(--bad)', 2, 'stroke-dasharray="4 4"'); const z = scr(medio(a, b)); T.push(`<text x="${n1(z[0])}" y="${n1(z[1] - 12)}" text-anchor="middle" font-size="${n1(FS)}" fill="var(--bad)" font-weight="700" paint-order="stroke" stroke="var(--cv)" stroke-width="3">${f2(Ponte.letta(p))}?</text>`); }); }
    poi.forEach(([q, t, c, f, preso]) => { const w = largo(t, f) + (preso ? f * .75 : 0), hh = f * 1.05; let p;   // prima dentro la stessa stanza (la lineetta non passa un muro), poi dove capita
      for (const stanza of [1, 0]) for (let d = 14; !p && d < (stanza ? 160 : 3000); d += 5) for (let i = 0; i < 24 && !p; i++) { const a = i * Math.PI / 12, z = [q[0] + d * Math.cos(a), q[1] + d * Math.sin(a)]; if (lib(riq(z, w + 4, hh + 2, 0)) && (!stanza || passa(q, z))) p = z; }
      pieni.push(riq(p, w, hh, 0)); h += `<line class="richiamo" x1="${n1(q[0])}" y1="${n1(q[1])}" x2="${n1(p[0])}" y2="${n1(p[1])}" stroke="${c}" stroke-width=".7"/><circle cx="${n1(q[0])}" cy="${n1(q[1])}" r="1.6" fill="${c}"/>`; scritto(p, t, c, 0, f, w, preso); });
    if (!SOLO) { const F = fuori(S).filter(z => !SK || z.m || z.det), E = F.length && quoteFuori(piano()).E, bordo = E && [giu([0, E[3]])[1], giu([E[2], 0])[0], giu([0, E[1]])[1], giu([E[0], 0])[0]]; ora = '';
      F.sort((a, b) => !!b.m - !!a.m).forEach(z => { const [i, g] = FUORI[z.l], n = i ? [g, 0] : [0, g], y = bordo[z.l] + g * filaFuori(z.r) / s, P = v => i ? [y, v.q[1]] : [v.q[0], y], a = P(z.a), b = P(z.b), px = (z.b.q[i] - z.a.q[i]) * s, no = !z.m && !z.det, c = z.m ? z.no ? 'var(--bad)' : 'var(--ink)' : 'var(--mut)', t = no ? '' : f2(z.m ? z.m.v : z.v), fs = 15 * K, w = largo(t, fs) + (z.m ? fs * .75 : 0), corto = px < w;
        if (!far) { h += linea(a, b, c, 1.2, no ? 'opacity=".5"' : ''); [a, b].forEach(p => { h += linea(piu(p, n, -4 / s), piu(p, n, 4 / s), c, 1.4); }); } else if (corto && !z.no) return;
        if (no) { const p = scr(medio(a, b)); T.push(`<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="4" fill="var(--cv)" stroke="var(--mut)" stroke-width="1.2"/>`); return tocco([p[0], p[1], p[0], p[1]], z.hb); }
        // tratto più corto del numero: di traverso, verso la casa, dove c'è un metro libero
        quota_(corto ? [-1, 1].map(d => piu(medio(a, b), n, d * (w / 2 + 6) / s)) : lungo(a, b, n, 11 * K, w).concat(lungo(a, b, n, -11 * K, w)), t, c, giro(corto ? n : C.norm(a, b)), fs, !!z.m, z.hb, medio(a, b)); }); }
    return h + T.join(''); }
  // sopra a tutto: lato di cui si parla in blu, muro proposto in rosa, frecce del dente
  function sopra() { const S = S_(); if (!S) return ''; let h = ''; const hb = ui.inl && ui.inl.hb, z = hb && hb.kind === 'c' && trova(S, hb); if (z) h += linea(z.seg[0], z.seg[1], '#1e88e5', 7, 'opacity=".7" stroke-linecap="round"');
    if (q && q.m && !q.m.persa) { const {m, e, i} = q; h += linea(...C.dove(S.M, S.u, m), '#1e88e5', 7, 'opacity=".7"'); const x = i === null ? null : e.cand[i];
      if (x && x.corr) h += linea(...C.dove(S.M, S.u, x.corr), '#ff3d8b', 9, 'opacity=".75" class="prop"');
      else if (x) { const r = S.M.R[x.r ?? x.tg.r], ss = x.sp ? r.segs : r.segs.slice(x.tg.i, x.tg.i + (x.tg.mid ? 1 : 2)); ss.forEach(k => { h += linea(S.muri[k].a, S.muri[k].b, '#ff3d8b', Math.max(9, S.muri[k].th * ui.view.s * .6), 'opacity=".75" class="prop"'); }); if (!x.sp) { const m = S.muri[ss[0]]; h += punto(x.tg.mid ? medio(m.a, m.b) : S.M.W[ss[0]].a === r.nodi[x.tg.i + 1] ? m.a : m.b, '#ff3d8b', 13); } } }
    if (dente && dente.frecce) { dente.frecce.forEach(f => { const p = scr(f.p); h += `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="27" fill="#d81b60"/><g transform="translate(${n1(p[0])} ${n1(p[1])}) rotate(${f.g})"><path d="M-12 0H11M3 -8L12 0L3 8" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`; }); h += punto(dente.p, '#d81b60', 7); }
    return h; }
  return {BLOCCHI, riprova, davanti, gancio, linea: linea_, giri, giriS, giriT, verso, nuovo, via, spessori, muro, traccia, daMuri, copia, togliMuri, togliStanza, gira, intero: w => { const pl = piano(), {M} = C.calcola(gemello()); return interi(M, pl.walls.indexOf(w)).flatMap(r => M.R[r].segs.map(k => pl.walls[k].id)); }, capi, inclina, prove, posa, togliAp, ricorda, chiave, info, dubbio, scrivi, ripensa, occupato, presa, tocca, diagonale, voci, avvisi, fatto, campiAp, pannelloMuro, quote, fuori: () => { const S = S_(); return S ? fuori(S) : []; }, filaFuori, sopra, catene, certa, aperte, motivo, spiega, daControllare, get spiego() { return spiego; }, get q() { return q; }, get dente() { return dente; }};
})();
