// Ponte tra il nuovo calcolo (cuore.js) e l'app: da pl.cuore (lo stato «st» del cuore) si scrivono muri, nodi e aperture del piano
// con le posizioni già calcolate; geometry(pl) e tutto ciò che viene dopo lavorano come sempre.
// Lo stato del cuore sta DENTRO il piano: annulla, ripeti, salvataggio e pacchetto dell'app lo portano con sé senza altro codice.
// Identità: per ogni muro e ogni oggetto dell'app c'è in st.ap un «segnaposto» (seg = chi è, w = 0) sul suo muro. Il cuore lo sposta
// come una finestra (dente, tramezzo nuovo, misure): dopo ogni modifica si sa da solo su quale pezzo di muro è finito.
const Ponte = (() => {
  const C = Cuore;
  let S = null, persi = [], mossi = new Map(), LATI = new Map(), nuovi = new Set(), fermi = new Set();
  const A = (pl, p) => [p[0] - pl.cuo[0], -p[1] - pl.cuo[1]];   // cuore: y verso il basso · app: y verso l'alto
  const veri = st => st.ap.filter(o => !o.seg), lung = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // incassate: una parziale scritta dalla faccia larga arriva al bordo della nicchia, il cuore invece conta fino alla luce. p.m = numero scritto, r.s = faccia
  // da cui è preso (verso della normale del muro dell'app, come lw), p.v = distanza per il cuore, rifatta a ogni sync
  const assi = (pl, w) => { let x = 1, y = 0; if (w.obl) { const a = nd(pl, w.a), b = nd(pl, w.b), L = Math.hypot(b.x - a.x, b.y - a.y) || 1; x = (b.x - a.x) / L; y = (b.y - a.y) / L; return {u: [x, -y], n: [-y, -x]}; } return isH(nd(pl, w.a), nd(pl, w.b)) ? {u: [1, 0], n: [0, -1]} : {u: [0, -1], n: [1, 0]}; };
  const sporge = (pl, a, w, s, v) => { if (!a || !a.inc || !s) return 0; const F = apFace(a, thick(w), s); return !F.wide ? 0 : C.dot(v, assi(pl, w).u) > 0 ? F.w + F.d0 - num(a.l) : -F.d0; };
  const diAp = cu => { for (const w of piano().walls) { const a = (w.ap || []).find(a => a.cu === cu); if (a) return {w, a}; } return null; };
  // quanto la nicchia sporge oltre la luce verso v, vista dal riferimento r = {ap, s}
  const nicchia = (r, v) => { const f = r.ap && diAp(r.ap); return f ? sporge(piano(), f.a, f.w, r.s, v) : 0; }, latoAp = (w, n) => Math.sign(C.dot(n, assi(piano(), w).n)), letta = p => p.m ?? p.v;
  function scritte(pl, vecchieAp) { const st = pl.cuore, ap = r => st.ap.find(o => o.id === r.ap), q = r => r.ap ? ap(r).q : r.P; let ch = false;
    veri(st).forEach(o => { const a = vecchieAp.get(o.id); if (a && a.inc) { a.l = fN(o.w); a.lp = !!o.lp; } });
    const oltre = (r, v) => { const o = r.ap && ap(r); return o ? sporge(pl, vecchieAp.get(o.id), pl.walls[o.k], r.s, v) : 0; };
    st.par.forEach(p => { if (p.persa || p.m === undefined) return; const v = C.sub(q(p.b), q(p.a)), n = r4(p.m + oltre(p.a, v) + oltre(p.b, [-v[0], -v[1]])); if (n !== p.v) { p.v = n; ch = true; } });
    if (ch) st.par.forEach(p => { if (p.persa) return; const d = C.distanza(S.M, S.u, S.fis, p.a, p.b); p.ris = d.v; p.nt = d.det && Math.abs(d.v - p.v) > C.TOL; }); }   // i muri non cambiano: basta rifare il controllo

  // punto di un nodo: dove si incontrano le sue linee; se ne arrivano tre comandano gli obliqui (i dritti hanno la loro posizione in w.ca)
  function nodo(i) { const {M, u} = S, L = [], ob = M.N[i].w.some(k => M.W[k].o);
    M.N[i].w.forEach(k => { const l = u[M.run[k]], w = M.W[k]; if (!L.some(x => x.r === M.run[k])) L.push({r: M.run[k], o: w.o, H: w.H, n: [Math.cos(l.g), Math.sin(l.g)], d: l.d + (w.o ? w.off + w.dis : ob ? w.dis : 0)}); });
    L.sort((a, b) => b.o - a.o); const p = M.N[i].p;
    if (M.N[i].t) { const q = C.inc(L[0], C.asse(M, u, M.N[i].t, i)); if (q) return q; }   // testa di un setto
    for (let b = 1; b < L.length; b++) { const q = C.inc(L[0], L[b]); if (!q) continue; if (!L[0].o) [L[0], L[b]].forEach(l => { q[l.H ? 1 : 0] = l.d; }); return q; }
    const d = L[0].d - C.dot(p, L[0].n); return [p[0] + d * L[0].n[0], p[1] + d * L[0].n[1]]; }

  // «Superficie» che ha uno spazio esterno da una parte sola: la striscia si disegna tutta da quella parte, così il suo bordo esterno sta sulla misura e sullo spigolo della casa. bordo[k] = +1 o -1, la parte dello spazio
  // shortcut: le superfici in linea con lo spazio una volta da una parte e una dall'altra restano a cavallo del filo; se servono, va deciso pezzo per pezzo
  function bordi(M) { const da = M.W.map(() => new Set()), out = M.W.map(() => 0), e = k => M.W[k].t === 'S' && M.fuori[k]; S.rooms.flatMap(Scrivi.giri).forEach(g => g.rm.sides.forEach(s => s.segs.forEach(k => { if (da[k]) da[k].add(s.s); })));
    M.R.forEach(r => { for (let i = 0, j; i < r.segs.length; i = j + 1) { for (j = i; e(r.segs[i]) && j + 1 < r.segs.length && e(r.segs[j + 1]);) j++; const L = r.segs.slice(i, j + 1), v = new Set(L.flatMap(k => [...da[k]])); if (e(L[0]) && v.size === 1) L.forEach(k => { out[k] = [...v][0]; }); } }); M.W.forEach((w, k) => { w.dis = out[k] * w.th; }); return out; }

  function sync(pl) {
    const st = pl.cuore; st.ap = st.ap || []; st.par = st.par || []; pl.cuo = pl.cuo || [0, 0]; persi = []; Scrivi.spessori(pl);
    (pl.rooms || []).forEach(r => { if (!r.cn || r.nome === r.cn) return; const s = String(r.nome || '').trim(), al = pl.rooms.flatMap(x => x === r ? [] : [x.nome, x.cn]).filter(Boolean); r.nome = !s ? r.cn : al.includes(s) ? Tastierino.numera(s.replace(/ \d+$/, ''), al) : s;   // il cuore ritrova le stanze per nome: due uguali si confonderebbero
      const n = (st.nomi || []).find(n => n.n === r.cn); if (n) n.n = r.nome; st.mis.forEach(m => { if (m.st === r.cn) m.st = r.nome; }); r.cn = r.nome; });   // stanza rinominata nell'app
    const gr = gruppi(pl); S = C.calcola(st);
    // il cuore sceglie la direzione di una misura dallo schizzo: una quota libera che girerebbe dall'altra parte non deve spostare muri, torna da decidere
    const girate = st.mis.filter(m => m.q && !m.persa && !m.att && (S.M.W[m.k].H !== !!m.fili) !== m.q.H); if (girate.length) { girate.forEach(m => { m.att = true; }); S = C.calcola(st); }
    // rilievo della versione 20, che col marciapiede spostava la casa: ora la casa è al suo posto e le misure del marciapiede si rileggono
    if (S.storto && S.buone.some(m => C.marc(S.M, m)) || S.buone.some(m => m.nt && C.marc(S.M, m))) S = Scrivi.riprova(st);
    pl.dims = (pl.dims || []).filter(d => !d.nota || [d.a, d.b].every(e => !e.ap || pl.walls.some(w => (w.ap || []).some(a => a.id === e.ap && (!a.cu || st.ap.some(o => o.id === a.cu))))));   // la nota se ne va con la sua apertura
    // il cuore conta nella stanza anche la misura «da rimisurare» dopo un dente: finché è lì i lati di quella stanza vengono dal calcolo generale
    S.rooms.forEach(r => { if (!st.mis.some(m => m.rim && !m.persa && m.st === r.nome)) return; [r, ...r.setti].flatMap(g => g.lati).forEach(l => { l.det = S.fis(() => C.val(S.M, S.u, l.m)); l.L = C.dist(l.P, l.Q); }); r.area = C.area(r.PP) - r.buchi.reduce((s, b) => s + b.area, 0); });
    const {M, u} = S, seg = new Map(st.ap.filter(o => o.seg).map(o => [o.seg, o]));
    // muri: il segnaposto dice quale pezzo eredita il muro dell'app; i pezzi nuovi prendono tipo e altezza dal muro da cui vengono
    const N0 = new Map(pl.nodes.map(n => [n.id, n])), diK = M.W.map(() => null), nuovo = nuovi = new Set();
    pl.walls.forEach(w => { const o = seg.get('w:' + w.id); if (o && o.k >= 0 && !diK[o.k]) diK[o.k] = w; });
    M.W.forEach((w, k) => { if (diK[k]) return; const f = !w.j && pl.walls.find(x => x.cid === w.id); nuovo.add(k);
      diK[k] = {id: uid(), a: '', b: '', tipo: f ? f.tipo : w.t, sp: f ? f.sp : '', h: f ? f.h : '', ...(f && f.h && {hg: 1}), mis: '', rif: 'int', ap: []}; });
    const bordo = bordi(M), P = M.N.map((n, i) => A(pl, nodo(i)));
    // verso: i dritti da sinistra a destra e dal basso in alto (così vuole l'app), gli obliqui come prima
    const giro = M.W.map((w, k) => { const x = diK[k], p = P[w.a], q = P[w.b], d = [q[0] - p[0], q[1] - p[1]], a = N0.get(x.a), b = N0.get(x.b);
      return (w.o ? (a && b ? (b.x - a.x) * d[0] + (b.y - a.y) * d[1] : d[0]) : w.H ? d[0] : d[1]) < 0 ? [w.b, w.a] : [w.a, w.b]; });
    // i nodi tengono il loro codice: decide la maggioranza dei muri che ci arrivano, a parità il più vicino
    const voti = new Map(); M.W.forEach((w, k) => { if (!nuovo.has(k)) giro[k].forEach((i, e) => { const v = i + '|' + (e ? diK[k].b : diK[k].a); voti.set(v, (voti.get(v) || 0) + 1); }); });
    const ids = P.map(() => null), presi = new Set();
    [...voti].map(([v, n]) => { const [i, id] = v.split('|'), o = N0.get(id); return {i: +i, id, n, d: o ? lung(P[i], [o.x, o.y]) : 1e9}; }).sort((a, b) => b.n - a.n || a.d - b.d).forEach(v => { if (!ids[v.i] && !presi.has(v.id)) { ids[v.i] = v.id; presi.add(v.id); } });
    const vecchieAp = new Map(pl.walls.flatMap(w => w.ap || []).filter(a => a.cu).map(a => [a.cu, a]));
    const versi = new Map(pl.walls.flatMap(w => (w.ap || []).filter(a => a.cu).map(a => [a.cu, {w, ...assi(pl, w)}])));
    pl.nodes = P.map((p, i) => ({id: ids[i] = ids[i] || uid(), x: r4(p[0]), y: r4(p[1])}));
    pl.walls = M.W.map((w, k) => { const x = diK[k], d = u[M.run[k]].d + w.off + w.dis; Object.assign(x, {a: ids[giro[k][0]], b: ids[giro[k][1]], cid: w.id, filo: '', mis: '', rif: 'int', cs: w.th, ap: []});
      delete x.obl; delete x.ca; delete x.bo; if (w.o) x.obl = true; else x.ca = r4(w.H ? -d - pl.cuo[1] : d - pl.cuo[0]); if (bordo[k]) x.bo = bordo[k] * Math.sign(C.dot(M.R[M.run[k]].n, assi(pl, x).n)); return x; });
    // un muro reso obliquo o dritto può essere letto nell'altro verso: nicchia, risega, anta, cerniera e faccia delle parziali si girano con lui (portata su un altro muro no: l'ha già deciso posa)
    veri(st).forEach(o => { const v = versi.get(o.id), w = pl.walls[o.k], a = vecchieAp.get(o.id); if (!v || !w || (w !== v.w && !nuovo.has(o.k))) return; const q = assi(pl, w);
      const g = G && (G.ops || []).find(z => z.ap === a), f = g && g.sides.filter(c => c === -1).length;   // con l'esterno da una parte sola il verso dell'anta lo decide quello, non il muro
      if (C.dot(q.n, v.n) < 0) { if (a.lw) a.lw = -a.lw; if (g && f !== 1) { if (a.tipo === 'porta') a.vx = !a.vx; else if (a.tipo === 'uscita' || a.tipo === 'ingresso') a.inv = !a.inv; } st.par.forEach(p => [p.a, p.b].forEach(r => { if (r.ap === o.id && r.s) r.s = -r.s; })); }
      if (C.dot(q.u, v.u) < 0 && a.tipo === 'porta') a.cx = !a.cx;
      if (C.dot(q.u, v.u) < 0 && a.inc && risMis(a)) a.ris = fN(r4(num(a.l2) - num(a.l) - num(a.ris))); });
    base(pl); scritte(pl, vecchieAp);
    // porte e finestre: la posizione è quella del cuore, tutto il resto (tipo, verso, altezze) resta dell'app
    const T = topo(pl); veri(st).forEach(o => { const z = C.apertura(M, u, o); if (!z) { persi.push('apertura ' + o.id); return; }
      const w = pl.walls[z.k], c = A(pl, z.c), I = T.info.get(w.id), J = T.oinfo.get(w.id), a = vecchieAp.get(o.id) || {id: uid(), cu: o.id, tipo: o.tipo === 'F' ? 'finestra' : 'porta', h: '', dav: '', inv: false};
      a.l = fN(o.w); a.d = fN(r4((I ? (I.H ? c[0] - I.a.x : c[1] - I.a.y) - I.da : (c[0] - J.a.x) * J.u[0] + (c[1] - J.a.y) * J.u[1] - oAI(T, J).da) - o.w / 2)); a.lp = !!o.lp; delete a.pos;
      a.dp = !st.par.some(p => !p.persa && (p.a.ap === o.id || p.b.ap === o.id)); w.ap.push(a); });
    (pl.rooms || []).forEach(r => { const z = r.cn && S.rooms.find(z => z.nome === r.cn); if (z) [r.px, r.py] = A(pl, z.c); });
    oggetti(pl, seg); segui(pl, seg, gr); misure(pl); fissi(pl);
    G = geometry(pl); if (parziali(pl)) G = geometry(pl);
    agganci(pl);
  }

  // punto base in basso a sinistra, come in solve(): si spostano anche note, tratti, nord, sfondo e vista
  function base(pl) { let mx = Infinity, my = Infinity; topo(pl).info.forEach(I => { const h = I.t / 2; mx = Math.min(mx, I.H ? I.a.x - I.da : I.a.x + I.o - h); my = Math.min(my, I.H ? I.a.y + I.o - h : I.a.y - I.da); });
    if (!isFinite(mx) || (Math.abs(mx) <= 1e-4 && Math.abs(my) <= 1e-4)) return; mx = r4(mx); my = r4(my); const g = o => { o.x = r4(num(o.x) - mx); o.y = r4(num(o.y) - my); };
    const T = topo(pl); pl.walls.forEach(w => { if (!w.obl) w.ca = r4(w.ca - (T.info.get(w.id).H ? my : mx)); }); pl.nodes.forEach(g); pl.cuo = [pl.cuo[0] + mx, pl.cuo[1] + my];
    const o = orgOf(pl); pl.org = {x: r4(o[0] + mx), y: r4(o[1] + my)};
    (pl.rooms || []).forEach(r => { r.px -= mx; r.py -= my; }); [...(pl.notes || []), ...(pl.stairs || []), ...(pl.pil || []), ...(pl.dims || []).flatMap(d => [d.a, d.b])].forEach(g);
    (pl.ink || []).forEach(k => { k.pts = k.pts.map(q => [r4(q[0] - mx), r4(q[1] - my), ...q.slice(2)]); }); if (pl.nord) g(pl.nord); if (pl.bg) { pl.bg.ox = r4(pl.bg.ox - mx); pl.bg.oy = r4(pl.bg.oy - my); }
    pl.cuore.ap.forEach(o => { if (o.v) { o.v = [r4(o.v[0] - mx), r4(o.v[1] - my)]; } if (o.o) o.o = [r4(o.o[0] - mx), r4(o.o[1] - my)]; }); if (pl === piano()) { ui.view.x -= mx; ui.view.y -= my; } }

  /* ---- note e disegni a mano seguono la stanza in cui sono: la nota rispetto alle pareti più vicine di quella stanza,
     i tratti della stessa stanza tutti insieme, così un disegno non si deforma ---- */
  function gruppi(pl) { const dove = (x, y) => { const i = G && G.T ? G.compAt(x, y) : -1, c = i >= 0 && G.comps[i].rec; return 'k:' + (c ? c.id : ''); }, m = new Map();   // G è ancora il disegno di prima della modifica
    (pl.ink || []).forEach(k => { const b = largo([k]), s = dove((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); if (!m.has(s)) m.set(s, []); m.get(s).push(k); });
    return [...(pl.notes || []).map(n => ({s: ['n:' + n.id, dove(num(n.x), num(n.y))], n})), ...[...m].map(([s, ink]) => ({s: [s], ink}))]; }
  const largo = ink => { const x = ink.flatMap(k => k.pts.map(q => q[0])), y = ink.flatMap(k => k.pts.map(q => q[1])); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
  function segui(pl, seg, gr) { const T = topo(pl); fermi = new Set(); gr.forEach(g => { const s = g.s.find(s => seg.has(s + ':1') || seg.has(s + ':2')), z = ['1', '2'].map(e => seg.get(s + ':' + e)).filter(c => c && c.k >= 0); if (!z.length) return;
    const p = g.n ? [num(g.n.x), num(g.n.y)] : largo(g.ink); if (z[0].o && lung(z[0].o, p) < .0015) fermi.add(s);   // non l'ha spostata la mano
    const f = z.map(c => sua(T, pl.walls[c.k], c)); let d = [0, 0];
    if (z[0].sp) { const q = f[1] && C.inc(f[0], f[1]); if (q) d = [q[0] - z[0].v[0], q[1] - z[0].v[1]]; } else { const o = z[0].o || [p[0], p[1]], q = posto(z.map((c, j) => ({f: f[j], d: c.d ?? (i => o[i] - c.v[i])(c.ax === 'x' ? 0 : 1)})), o); d = [q[0] - o[0], q[1] - o[1]]; }   // senza d: salvato da una versione di prima, solo muri dritti
    if (g.n) { g.n.x = r4(num(g.n.x) + d[0]); g.n.y = r4(num(g.n.y) + d[1]); } else g.ink.forEach(k => { k.pts = k.pts.map(q => [r4(q[0] + d[0]), r4(q[1] + d[1]), ...q.slice(2)]); }); }); }

  /* ---- oggetti agganciati: scale, pilastri, estremi delle quote libere ---- */
  const lista = pl => [...(pl.stairs || []).map(o => ['s:' + o.id, o]), ...(pl.pil || []).map(o => ['p:' + o.id, o]), ...(pl.dims || []).filter(d => !d.cu).flatMap(d => [['qa:' + d.id, d.a], ['qb:' + d.id, d.b]]).filter(x => x[1].n)];
  const ingombro = (s, o) => s[0] === 's' || s[0] === 'p' ? objBox(o) : [o.x, o.y, o.x, o.y];
  // faccia di un muro (lato s) come retta: n·p = d
  const faccia = (T, w, s) => { const I = T.info.get(w.id), J = T.oinfo.get(w.id); return I ? {n: I.H ? [0, 1] : [1, 0], d: w.ca + s * I.t / 2} : {n: J.n, d: J.a.x * J.n[0] + J.a.y * J.n[1] + s * J.t / 2}; };
  // la faccia ricordata in un aggancio: se il muro ora è letto nel verso opposto (da dritto a obliquo può succedere) è l'altra, girata
  const opposta = (n, c) => c.n && n[0] * c.n[0] + n[1] * c.n[1] < 0, sua = (T, w, c) => { let f = faccia(T, w, c.s); if (opposta(f.n, c)) { f = faccia(T, w, -c.s); f = {n: [-f.n[0], -f.n[1]], d: -f.d}; } return f; };
  // dove va il punto p perché resti alle distanze L = [{f, d}] dalle sue facce; con una sola si sposta lungo l'asse più di traverso alla faccia com'è adesso
  const posto = (L, p) => { const [A, B] = L.map(({f, d}) => ({n: f.n, d: f.d + d})), q = B && C.inc(A, B); if (q) return q; const i = Math.abs(A.n[0]) > Math.abs(A.n[1]) ? 0 : 1, o = p.slice(); o[i] = (A.d - A.n[1 - i] * p[1 - i]) / A.n[i]; return o; };
  const suNodo = (pl, o) => { const n = pl.nodes.reduce((b, n) => !b || lung([n.x, n.y], [o.x, o.y]) < lung([b.x, b.y], [o.x, o.y]) ? n : b, null); o.n = n.id; o.dx = r4(o.x - n.x); o.dy = r4(o.y - n.y); };
  function oggetti(pl, seg) { const T = topo(pl); mossi = new Map();
    lista(pl).forEach(([s, o]) => { const z = ['1', '2'].map(e => seg.get(s + ':' + e)), v = (z[0] || z[1] || {}).v;
      if (v && lung(v, [num(o.x), num(o.y)]) < 0.0015) {   // altrimenti l'ha appena messo o spostato l'app: resta dov'è e si riaggancia dopo
        const f = z.map(c => c && c.k >= 0 ? {c, d: c.d, f: sua(T, pl.walls[c.k], c)} : null);
        if (z[0] && z[0].sp) { const q = f[0] && f[1] && C.inc(f[0].f, f[1].f); if (q) { o.x = r4(q[0]); o.y = r4(q[1]); } else persi.push(s); }   // spigolo: incrocio delle due facce
        else { const L = f.filter(Boolean); if (L.length) [o.x, o.y] = posto(L, [num(o.x), num(o.y)]).map(r4); }
        const pd = s[0] === 's' && pdC(o) ? [...seg].filter(([q, c]) => q.startsWith('pd:' + o.id + ':') && c.k >= 0).map(([q, c]) => { const f = sua(T, pl.walls[c.k], c), ax = c.ax === 'x' ? 0 : 1, [i, j] = q.split(':').slice(2).map(Number); return {i, j, ax, d: f.d * f.n[ax], ok: Math.abs(f.n[ax]) > .999}; }).filter(c => c.ok) : []; if (pd.length) pdSegui(o, pd);   // pianerottolo disegnato: ogni lato segue il suo muro
        mossi.set(s, z); }
      if (s[0] === 'q') suNodo(pl, o); }); }
  // l'aggancio dell'app (anc) si riscrive sul nodo del muro giusto; la parziale misurata dalla scala al muro ritrova il suo lato
  function agganci(pl) { lista(pl).forEach(([s, o]) => { const z = mossi.get(s); if (!z || (s[0] !== 's' && s[0] !== 'p')) return; const b = objBox(o), prima = o.anc || {}; o.anc = {};
    z.forEach((c, j) => { if (!c || !(c.k >= 0)) return; const mp = s[0] === 'p' && prima[c.ax]; if (mp && mp.m && nd(pl, mp.n)) { o.anc[c.ax] = mp; return; }   // pilastro misurato: resta agganciato al muro da cui è presa la distanza, che può non essere questo
      const w = pl.walls[c.k], n = nd(pl, w.a), m = prima[c.ax] && prima[c.ax].m, i = c.ax === 'x' ? 0 : 1, a = o.anc[c.ax] = {n: n.id, e: c.e ? 'max' : 'min', d: r4(b[i + 2 * c.e] - n[c.ax])};
      if (!m) return; a.m = m; const y = z[1 - j], r = m.k && y && G.runs.find(r => (r.sg > 0 ? '+' : '-') === m.k[0] && r.walls.includes(pl.walls[y.k])); if (r) m.k = r.key; }); }); }

  // lato dritto a cui è attaccato un setto: per l'app sono due lati, il totale non è di nessuno dei due e nello script va accanto alle parziali
  const spezzato = (g, j) => { const {cor, pieno, sides} = g.rm, n = cor.length; return !!pieno && !S.M.W[sides[j].segs[0]].o && !pieno.cor.some((c, i, L) => c === cor[j] && L[(i + 1) % L.length] === cor[(j + 1) % n]); };
  const totali = pl => S.rooms.flatMap(Scrivi.giri).flatMap(g => g.lati.flatMap((l, j) => { if (!l.mis || l.mis.att || l.mis.rim || Math.abs(l.L - l.mis.v) > C.TOL || !spezzato(g, j)) return []; const a = A(pl, l.P), b = A(pl, l.Q), n = Scrivi.verso(g, l); return [{a, b, H: S.M.W[g.rm.sides[j].segs[0]].H, loc: [(a[0] + b[0]) / 2 + n[0] * .8, (a[1] + b[1]) / 2 - n[1] * .8]}]; }));
  /* ---- misure del cuore viste dall'app (sola lettura: si rifanno ogni volta) ---- */
  function misure(pl) { const {M} = S; pl.fm = {}; pl.fl = {}; pl.mord = []; pl.faci = {}; pl.fx = {}; REJ = new Set(); OBLBAD = new Set(); DMSKIP = new Set(); pl.dims = (pl.dims || []).filter(d => !d.cu);
    S.rooms.flatMap(Scrivi.giriS).forEach(r => r.lati.forEach((l, j) => { if (!l.mis || l.tot && r.b !== undefined || spezzato(r, j)) return; const s = r.rm.sides[j], v = fN(l.mis.v), w = pl.walls[s.segs[0]];
      if (M.W[s.segs[0]].o) { if (s.segs.length === 1) { w.mis = v; if (l.mis.att) REJ.add('o:' + w.id); } return; }
      const H = M.W[s.segs[0]].H, sg = H ? -s.s : s.s, e = [pl.nodes[s.n0], pl.nodes[s.n1]].sort((a, b) => H ? a.x - b.x : a.y - b.y), k = (sg > 0 ? '+' : '-') + ':' + e[0].id + ':' + e[1].id; pl.fm[k] = v; if (l.mis.att) REJ.add('r:' + k); }));
    const tot = new Set(S.rooms.flatMap(Scrivi.giriS).flatMap(r => r.lati.filter((l, j) => l.mis && M.W[r.rm.sides[j].segs[0]].o && r.rm.sides[j].segs.length > 1).map(l => l.mis)));   // lato obliquo di più pezzi: l'app non ha un totale, diventa una quota libera
    pl.cuore.mis.forEach((m, i) => { if (m.persa || !(m.diag || tot.has(m))) return; const e = c => { const p = A(pl, C.pt(M, S.u, c)), o = {x: r4(p[0]), y: r4(p[1])}; suNodo(pl, o); return o; }; pl.dims.push({id: 'cd' + i, cu: 1, dg: true, H: true, o: 0, a: e(m.A), b: e(m.B), v: fN(m.v)}); if (m.att) REJ.add('q:cd' + i); });
    // quote libere: tra due spigoli (misura) o con un'apertura (parziale). Quella che è anche il totale di un lato si legge già lì
    const lati = new Set(S.rooms.flatMap(Scrivi.giriS).flatMap(r => r.lati.map(l => l.mis))), capo = p => { const q = A(pl, p), o = {x: r4(q[0]), y: r4(q[1])}; suNodo(pl, o); return o; }, metti = (id, q, a, b, v) => pl.dims.push({id, cu: 1, H: q.H, o: q.o, a: capo(a), b: capo(b), v: fN(v)});
    pl.cuore.mis.forEach((m, i) => { if (m.q && !m.persa && !lati.has(m)) metti('cd' + i, m.q, ...C.dove(M, S.u, m), m.v); });
    pl.cuore.par.forEach((p, i) => { if (!p.q || p.persa) return; const z = r => { if (!r.ap) return {c: C.pt(M, S.u, r.A), w: 0}; const o = pl.cuore.ap.find(o => o.id === r.ap); return C.apertura(M, S.u, o); }, a = z(p.a), b = z(p.b), bordo = (x, y, r) => { if (!x.w) return x.c; const v = C.sub(y.c, x.c), s = Math.sign(C.dot(v, x.e)) * (x.w / 2 + nicchia(r, v)); return [x.c[0] + x.e[0] * s, x.c[1] + x.e[1] * s]; }; if (a && b) metti('cp' + i, p.q, bordo(a, b, p.a), bordo(b, a, p.b), letta(p)); }); }
  // quali nodi sono fissati tra loro dalle misure: stessa classe = distanza certa (al posto dello schizzo stravolto di solve)
  function fissi(pl) { [0, 1].forEach(x => { const capi = [], D = new Map(); S.M.N.forEach((n, i) => { let c = capi.findIndex(j => S.fis(() => nodo(i)[x] - nodo(j)[x])); if (c < 0) { c = capi.length; capi.push(i); } D.set(pl.nodes[i].id, c); }); if (x) DETY = D; else DETX = D; });
    // e, lato per lato, quello che dice la pianta: certo, o ancora «?» (rim = misura da riprendere). Chiave: quella del lato dell'app; da/a = i suoi spigoli nel verso dell'app
    LATI = new Map(); S.rooms.flatMap(Scrivi.giriS).forEach(r => r.lati.forEach((l, j) => { if (l.testa) return; const s = r.rm.sides[j], ks = s.segs, w = pl.walls[ks[0]], {u, n} = assi(pl, w), R = S.M.R[S.M.run[ks[0]]].n, sg = Math.sign(C.dot(R, n)) * s.s, cap = [{A: r.rm.cor[j], P: l.P}, {A: r.rm.cor[(j + 1) % r.rm.cor.length], P: l.Q}], [da, a] = C.dot(C.sub(l.Q, l.P), u) < 0 ? cap.reverse() : cap, v = {det: !!l.det, mis: !!l.mis, rim: !!(l.mis && l.mis.rim && !l.det), da, a, sg, tutto: !S.M.W[ks[0]].o || ks.length === 1};
      if (S.M.W[ks[0]].o) ks.forEach(k => LATI.set(oKey(pl.walls[k], sg), v)); else { const e = [s.n0, s.n1].map(i => pl.nodes[i]).sort((a, b) => S.M.W[ks[0]].H ? a.x - b.x : a.y - b.y); LATI.set((sg > 0 ? '+' : '-') + ':' + e[0].id + ':' + e[1].id, v); } })); }
  // il tratto di un lato tra due aperture (o tra uno spigolo, senza apertura, e un'apertura) è certo: stessa regola delle parziali in pianta
  function certo(k, pv, nx) { const L = LATI.get(k), rif = (a, c) => a ? S.st.ap.some(o => o.id === a.cu) && {ap: a.cu, s: L.sg} : c; if (!L || !L.tutto) return false; const a = rif(pv, L.da), b = rif(nx, L.a);
    return !!a && !!b && C.distanza(S.M, S.u, S.fis, a, b).det && Scrivi.certa(a) && Scrivi.certa(b); }
  // l'ingombro del disegno (bb) è certo in larghezza e in altezza?
  function certoFuori(pl, bb) { const T = topo(pl); return [0, 1].map(i => { const n = [bb[i], bb[i + 2]].map((v, e) => { const w = pl.walls.find(w => { const I = T.info.get(w.id); return I && I.H === !!i && Math.abs(w.ca + (e ? 1 : -1) * I.t / 2 - v) < .002; }), d = n => Math.abs((i ? n.y : n.x) - v); return w ? pl.nodes.findIndex(n => n.id === w.a) : pl.nodes.reduce((b, n, j) => d(n) < d(pl.nodes[b]) ? j : b, 0); }); return S.fisE(() => nodo(n[0])[i] - nodo(n[1])[i]); }); }
  // parziali del cuore (st.par) sui tratti dei lati dell'app; muri obliqui misurati sulla faccia esterna
  function parziali(pl) { const st = pl.cuore, fatte = new Set(); let ch = false;
    pl.walls.forEach(w => { const F = num(w.mis) > 0 && G.oblFace.get(w.id); if (F && Math.abs(F.est - num(w.mis)) < Math.abs(F.int - num(w.mis)) - 1e-4) { w.rif = 'est'; ch = true; } });
    const T = G.T, lati = [...G.runs.filter(r => r.chain && !r.chain.stair).map(r => { const f = r.o + r.sg * r.t / 2; return {key: r.key, s: r.sg, pcs: r.chain.pcs, at: v => r.H ? [v, r.P.y + f] : [r.P.x + f, v]}; }), ...(G.ochains || []).map(c => ({key: c.key, s: c.sg, pcs: c.pcs, at: v => apPt(c.I, v, c.sg * c.I.t / 2)}))];
    const e = (ref, ap, p) => ref.ap ? !!ap && ap.cu === ref.ap : !ap && lung(A(pl, C.pt(S.M, S.u, ref.A)), p) < 0.02;
    lati.forEach(L => L.pcs.forEach(pc => { const p = st.par.find(p => !p.persa && [p.a, p.b].every(r => !r.s || r.s === L.s) && ((e(p.a, pc.pv, L.at(pc.a)) && e(p.b, pc.nx, L.at(pc.b))) || (e(p.b, pc.pv, L.at(pc.a)) && e(p.a, pc.nx, L.at(pc.b))))); if (!p) return; fatte.add(p); ch = true;
      if (pc.nx) pc.nx.pos = {k: L.key, v: fN(letta(p)), prev: pc.pv ? pc.pv.id : ''}; else pl.fl[L.key] = fN(letta(p)); }));
    st.par.forEach(p => { if (!p.persa && !p.q && !fatte.has(p)) persi.push('parziale ' + fN(p.v)); }); return ch; }

  // il varco di una scala è un'apertura del cuore come le altre, così si misura e dà le parziali; posto e larghezza non misurati li decide syncVarchi, qui passano al cuore
  function varchi(pl) { const st = pl.cuore, {M} = S, T = topo(pl), app = new Map(pl.walls.flatMap(w => w.ap || []).filter(a => a.cu).map(a => [a.cu, a]));
    st.ap.filter(o => o.sc).forEach(o => { const a = app.get(o.id); if (a && a.sc) return; delete o.sc; if (a) return; st.ap = st.ap.filter(x => x !== o); st.par = st.par.filter(p => p.a.ap !== o.id && p.b.ap !== o.id); });
    pl.walls.forEach((w, k) => (w.ap || []).filter(a => a.sc).forEach(a => { let o = st.ap.find(o => o.id === a.cu); if (!o) { a.cu = 1 + Math.max(0, ...st.ap.map(o => o.id || 0)); st.ap.push(o = {id: a.cu, tipo: 'O', w: num(a.l), lp: 1}); }
      o.sc = 1; if (o.lp) o.w = num(a.l); if (!a.dp) return;
      const I = T.info.get(w.id), x0 = axC(I.a, I.H), f = (I.da + num(a.d) + o.w / 2) / (axC(I.b, I.H) - x0), m = M.W[k], dritto = pl.nodes[m.a].id === w.a, A = M.N[m.a].p, B = M.N[m.b].p;
      o.k = k; o.t = dritto ? f : 1 - f; o.q = [A[0] + (B[0] - A[0]) * o.t, A[1] + (B[1] - A[1]) * o.t]; const s = (pl.stairs || []).find(s => s.id === a.sc), b = objBox(s); o.s = Scrivi.davanti(S, k, [(b[0] + b[2]) / 2 + pl.cuo[0], -((b[1] + b[3]) / 2 + pl.cuo[1])]); })); }

  // note e disegni fatti o spostati dopo l'ultimo calcolo: si agganciano adesso, a muri ancora fermi. La chiama pushUndo, che viene prima di ogni modifica
  function aggancia(pl) { const st = pl.cuore; if (!st || !S || S.st !== st || !G || !G.T) return; const o = new Map(st.ap.filter(o => /^[nk]:.*:1$/.test(o.seg || '')).map(o => [o.seg.slice(0, -2), o.o || o.p]));
    const via = new Set(gruppi(pl).filter(g => { const p = g.n ? [num(g.n.x), num(g.n.y)] : largo(g.ink), v = o.get(g.s[0]); return !v || lung(v, p) > .0015; }).map(g => g.s[0])); if (via.size) dopo(pl, via); }

  /* ---- a disegno finito: m² del cuore, nomi, e segnaposto rimessi per la prossima modifica (con «solo» si rifanno quelli di queste note e di questi disegni) ---- */
  function dopo(pl, solo) { const st = pl.cuore, {M} = S, T = G.T, prec = new Map(st.ap.filter(o => o.seg).map(o => [o.seg, o])), casa = []; st.ap = st.ap.filter(o => !o.seg || o.seg.startsWith('fuo:') || solo && !solo.has(o.seg.slice(0, -2))); let id = Math.max(0, ...st.ap.map(o => o.id || 0));
    if (!solo) S.rooms.forEach(r => { const i = G.compAt(...A(pl, r.c)), c = G.comps[i], z = (pl.rooms || []).find(z => z._c === i); if (!c || !z) { persi.push('stanza ' + r.nome); return; } c.area = r.area; if (r.est) c.per = Scrivi.giri(r).reduce((t, g) => t + g.lati.reduce((t, l) => t + C.dist(l.P, l.Q), 0), 0); c.det = r.ok; z.nome = z.cn = r.nome;
      // chiuso da linee «Superficie» nasce marciapiede, non camera; se poi dentro ci finisce la casa torna una stanza
      if (z._new && r.est && ![r.rm, ...r.rm.buchi].some(g => g.sides.some(s => s.segs.some(k => M.W[k].t === 'W')))) { z.dest = 'Marciapiede'; z.mar = 1; } else if (z.mar && !r.est) { if (z.dest === 'Marciapiede') z.dest = 'Camera'; delete z.mar; } });
    if (!solo) Object.keys(pl.fm).forEach(k => { if (!G.runs.some(r => r.key === k)) persi.push('misura ' + pl.fm[k]); });
    // f = punto lungo il muro dell'app (0 = nodo a), mai sugli estremi: lì il segnaposto potrebbe finire sul muro accanto
    const metti = (seg, k, f, x) => { const w = M.W[k], g = M.N.findIndex((n, i) => pl.nodes[i].id === pl.walls[k].a) === w.a ? [w.a, w.b] : [w.b, w.a], a = M.N[g[0]].p, b = M.N[g[1]].p, m = Math.min(0.1 / C.dist(a, b), 1 / 3), t = Math.max(m, Math.min(1 - m, f)); st.ap.push(Object.assign({id: ++id, seg, tipo: '-', w: 0, q: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]}, x)); };
    if (!solo) pl.walls.forEach((w, k) => metti('w:' + w.id, k, 0.37));   // non a metà: lì di solito cade il taglio di un dente
    // facce dei muri dalla più vicina all'ingombro b; con «st» solo quelle che danno su quella stanza
    const facce = (b, st) => { const cand = []; pl.walls.forEach((w, k) => { const I = T.info.get(w.id) || T.oinfo.get(w.id), u = I.obl ? I.u : I.H ? [1, 0] : [0, 1], n = I.obl ? I.n : I.H ? [0, 1] : [1, 0], pr = (p, z) => (p[0] - I.a.x) * z[0] + (p[1] - I.a.y) * z[1];
        const an = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], al = an.map(p => pr(p, u)), lo = Math.min(...al), hi = Math.max(...al), gap = Math.max(0, lo - I.len, -hi), sov = Math.max(0, Math.min(hi, I.len) - Math.max(lo, 0));
        [1, -1].forEach(sd => { const f = faccia(T, w, sd); if (st !== undefined) { const m = [I.a.x + u[0] * I.len / 2, I.a.y + u[1] * I.len / 2], q = f.d + sd * .03 - m[0] * n[0] - m[1] * n[1]; if (G.compAt(m[0] + n[0] * q, m[1] + n[1] * q) !== st) return; }
          [0, 1].forEach(e => { const p = e ? [b[2], b[3]] : [b[0], b[1]], d = p[0] * f.n[0] + p[1] * f.n[1] - f.d; cand.push({k, s: sd, e, gap, dd: Math.abs(d), pt: Math.abs(d) + 2 * gap - 1e-3 * sov, f: (lo + hi) / 2 / I.len, fc: f, ax: Math.abs(f.n[0]) > Math.abs(f.n[1]) ? 'x' : 'y'}); }); }); });
      return cand.sort((a, b) => a.pt - b.pt); };
    // chi non è stato spostato a mano resta riferito ai muri di prima, se non ne è nato uno più vicino; chi ha perso il suo muro (cancellato) va con gli altri che l'hanno perso ed erano lì accanto (1 m)
    const traverse = (a, b) => Math.abs(a.fc.n[0] * b.fc.n[1] - a.fc.n[1] * b.fc.n[0]) > .35, scarto = (f, p) => r4(f.n[0] * p[0] + f.n[1] * p[1] - f.d);
    const assi = (cand, s, fermo, b) => { const pr = fermo ? ['1', '2'].map(e => prec.get(s + ':' + e)).filter(c => c && c.k >= 0) : []; return ['x', 'y'].map(ax => { const c = cand.find(c => c.ax === ax), stesso = q => cand.find(c => c.ax === ax && c.k === q.k && c.s === (opposta(c.fc.n, q) ? -q.s : q.s)); if (!c || !pr.length || nuovi.has(c.k)) return c;
      const p = pr.find(p => p.ax === ax); if (p) return stesso(p) || c; const i = ax === 'x' ? 0 : 1, v = casa.find(z => z.ax === ax && Math.max(z.b[i] - b[i + 2], b[i] - z.b[i + 2]) < 1), q = v && stesso(v.c); if (q) return q; casa.push({ax, b, c}); return c; }).filter(Boolean).filter((c, i, L) => !L[1] || traverse(...L) || c === (L[0].pt <= L[1].pt ? L[0] : L[1])); };
    if (!solo) lista(pl).forEach(([s, o]) => { const v = [num(o.x), num(o.y)], cand = facce(ingombro(s, o)); let due = null;
      if (s[0] === 'q') { const c = cand.filter(c => c.dd < 0.01 && c.gap < 0.6).sort((a, b) => a.gap - b.gap), y = c[0] && c.find(x => C.inc(c[0].fc, x.fc)); if (y) due = [c[0], y]; }
      const sp = !!due; (due || assi(cand, s, mossi.has(s), ingombro(s, o))).forEach((c, i) => metti(s + ':' + (i + 1), c.k, c.f, Object.assign({v, s: c.s, n: c.fc.n.map(r4), e: c.e}, sp ? {sp: 1} : {ax: c.ax, d: scarto(c.fc, v)}))); });
    // lati dei pianerottoli disegnati contro un muro
    if (!solo) (pl.stairs || []).filter(pdC).forEach(o => stairPrims(o).tr.forEach(t => { if (!t.g || !o.el[t.i - 1].pi || o.el[t.i] && !o.el[t.i].at) return; t.poly.forEach((a, j) => { const b = t.poly[(j + 1) % t.poly.length], k = Math.abs(b[0] - a[0]) < 1e-3 ? 'x' : Math.abs(b[1] - a[1]) < 1e-3 ? 'y' : ''; if (!k || !pdMuro(a, b)) return;
      const c = facce([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]).find(c => c.ax === k && c.dd < 0.02 && c.gap === 0); if (c) metti('pd:' + o.id + ':' + (t.i - 1) + ':' + j, c.k, c.f, {ax: k, s: c.s, n: c.fc.n.map(r4)}); }); }));
    // note e stanze: basta ricordare dove stanno ora le due pareti di riferimento (o il loro spigolo, se la stanza è obliqua: mai due pareti quasi parallele, si incrociano lontanissimo)
    const ricorda = (s, b, st) => { if (solo && !solo.has(s)) return; const cand = facce(b, st), due = assi(cand, s, !solo && fermi.has(s), b), o = [r4(b[0]), r4(b[1])]; if (due.length === 2 || !cand[0]) { due.forEach((c, i) => metti(s + ':' + (i + 1), c.k, c.f, {o, ax: c.ax, s: c.s, n: c.fc.n.map(r4), v: [r4(c.fc.d), r4(c.fc.d)], d: scarto(c.fc, o)})); return; }
      const n = cand[0].fc.n, y = cand.find(x => Math.abs(n[0] * x.fc.n[1] - n[1] * x.fc.n[0]) > .35), q = y && C.inc(cand[0].fc, y.fc); if (q) [cand[0], y].forEach((c, i) => metti(s + ':' + (i + 1), c.k, c.f, {sp: 1, p: o, s: c.s, n: c.fc.n.map(r4), v: q.map(r4)})); };
    const inch = new Map(gruppi(pl).filter(g => g.ink).map(g => [g.s[0], largo(g.ink)])), stz = (x, y) => { const i = G.compAt(x, y); return i < 0 ? undefined : i; };
    (pl.notes || []).forEach(n => { const x = num(n.x), y = num(n.y); ricorda('n:' + n.id, [x, y, x, y], stz(x, y)); });
    G.comps.forEach(c => { if (c.rec) ricorda('k:' + c.rec.id, inch.get('k:' + c.rec.id) || c.bbox, c.id); }); ricorda('k:', inch.get('k:') || [0, 0, 0, 0]); }
  const vani = (pl, nome) => S.rooms.filter(r => r.nome === nome).flatMap(r => r.buchi.map(b => [b.P.map(p => A(pl, p))]));   // già tolti dai m²: un pilastro posato sopra non si toglie due volte
  return {sync, dopo, aggancia, varchi, totali, lato: k => LATI.get(k), certo, certoFuori, A, veri, vani, assi, nicchia, diAp, latoAp, letta, get S() { return S; }, get persi() { return persi; }};
})();
