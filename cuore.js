// Nuovo cuore del rilievo (prototipo). Ogni tratto di muri in linea è una sola linea incognita; le misure legano le facce interne.
// Nessun muro viene unito, tolto o spezzato qui dentro: quando una misura non torna si elencano i muri che possono avere un dente.
const Cuore = (() => {
  const TH = {P: 0.30, T: 0.10, W: 0.05, S: 0.02}, TOL = 0.03, EPS = 0.02;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], dot = (a, b) => a[0] * b[0] + a[1] * b[1], len = a => Math.hypot(a[0], a[1]), dist = (a, b) => len(sub(a, b));
  const norm = (a, b) => { const e = sub(b, a), L = len(e) || 1; return [e[0] / L, e[1] / L]; };
  const suSeg = (p, a, b) => { const e = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), e) / (dot(e, e) || 1))), q = [a[0] + t * e[0], a[1] + t * e[1]]; return {t, q, d: dist(p, q)}; };

  /* ---- dallo schizzo ai muri semplici, agli ambienti e alle linee ---- */
  function build(st) {
    const th = t => +(st.th && st.th[t]) || TH[t] || TH.T;
    // ogni muro si divide dove ne tocca o incrocia un altro; quelli già passati da «riporta» (l) sono già divisi: tra loro i collegamenti restano quelli, anche se le misure li avvicinano o li accavallano
    const pcs = [];
    st.walls.forEach(w => { if (w.l && Math.abs(dist(w.a, w.b) - w.l[2]) > 1e-9) delete w.l; });   // allungato o accorciato a mano dopo «riporta»: i suoi collegamenti si ricercano da capo
    st.walls.forEach((w, i) => { if (w.id === undefined) w.id = 1 + Math.max(0, ...st.walls.map(x => x.id || 0)); const cut = [0, 1];
      st.walls.forEach((v, j) => { if (i === j || (w.l && v.l)) return;
        [v.a, v.b].forEach(p => { const s = suSeg(p, w.a, w.b); if (s.d < EPS) cut.push(s.t); });
        const r = sub(w.b, w.a), s = sub(v.b, v.a), D = r[0] * s[1] - r[1] * s[0]; if (Math.abs(D) < 1e-9) return;
        const q = sub(v.a, w.a), t = (q[0] * s[1] - q[1] * s[0]) / D, u = (q[0] * r[1] - q[1] * r[0]) / D; if (t > 0 && t < 1 && u > 0 && u < 1) cut.push(t); });
      const L = dist(w.a, w.b); if (w.l) cut.splice(0, cut.length, 0, 1, ...cut.filter(t => t * L >= EPS && (1 - t) * L >= EPS)); cut.sort((a, b) => a - b); let p = 0;
      for (let k = 1; k < cut.length; k++) { if ((cut[k] - p) * L < EPS && !(w.l && cut.length === 2)) continue; const at = t => t === 1 ? w.b : [w.a[0] + t * (w.b[0] - w.a[0]), w.a[1] + t * (w.b[1] - w.a[1])]; pcs.push({a: at(p), b: at(cut[k]), t: w.t, o: w.o, f: w.f, j: w.j, id: w.id, pa: w.pa, sp: w.sp, l: w.l}); p = cut[k]; } });
    const N = [], nodo = (p, l) => { let k = N.findIndex(n => l && n.l ? n.p[0] === p[0] && n.p[1] === p[1] : dist(n.p, p) < EPS); if (k < 0) { k = N.length; N.push({p, w: [], l}); } return k; };
    const W = []; pcs.forEach(s => { const a = nodo(s.a, s.l), b = nodo(s.b, s.l); if (a === b || W.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) return; const k = W.length; W.push({pa: s.pa || s.id, a, b, t: s.t, th: s.sp > 0 ? +s.sp : th(s.t), sp: s.sp, o: !!s.o, f: s.f, j: s.j, id: s.id, l: s.l}); N[a].w.push(k); N[b].w.push(k); });
    const altro = (w, n) => W[w].a === n ? W[w].b : W[w].a;
    W.forEach(w => { const e = norm(N[w.a].p, N[w.b].p); w.H = w.l && !w.o ? w.l[1] > 1 : Math.abs(e[0]) > Math.abs(e[1]); });
    const dir = (w, n) => { const e = norm(N[n].p, N[altro(w, n)].p); if (W[w].o) return e; return W[w].H ? [Math.sign(e[0]), 0] : [0, Math.sign(e[1])]; };   // verso di uscita dal nodo
    // estremi liberi: restano nel disegno ma non formano ambienti
    const vivo = W.map(() => true); for (let c = true; c;) { c = false; N.forEach((n, i) => { const v = n.w.filter(k => vivo[k]); if (v.length === 1) { vivo[v[0]] = false; c = true; } }); }
    const liberi = N.map((n, i) => i).filter(i => N[i].w.length === 1);
    // giro degli ambienti: a ogni nodo si gira sempre dalla stessa parte
    const cammina = si => { const next = new Map(); N.forEach((n, i) => { const out = n.w.filter(k => si[k]).map(k => { const e = norm(n.p, N[altro(k, i)].p); return {k, g: Math.atan2(e[1], e[0])}; }).sort((a, b) => a.g - b.g);
      out.forEach((o, j) => next.set(o.k + '@' + i, out[(j - 1 + out.length) % out.length].k)); });
    const visto = new Set(), facce = [];
    W.forEach((w, k) => { if (!si[k]) return; [w.a, w.b].forEach(n0 => { let h = {k, n: n0}; if (visto.has(h.k + '@' + h.n)) return; const f = [];
      while (!visto.has(h.k + '@' + h.n)) { visto.add(h.k + '@' + h.n); f.push(h); const m = altro(h.k, h.n); h = {k: next.get(h.k + '@' + m), n: m}; }
      let A = 0; f.forEach((x, i) => { const p = N[x.n].p, q = N[f[(i + 1) % f.length].n].p; A += p[0] * q[1] - p[1] * q[0]; }); facce.push({h: f, A: A / 2}); }); }); return facce; }, facce = cammina(vivo);
    // muri in linea: una sola incognita
    const run = W.map(() => -1), R = [];
    const cont = (k, n) => N[n].w.find(j => { if (j === k || W[j].o !== W[k].o) return false; const x = W[k].l, y = W[j].l; if (x && y) return x[0] === y[0] && x[1] === y[1]; const c = dot(dir(k, n), dir(j, n)); return W[k].o ? W[j].id === W[k].id && c < -0.9 : c < -0.9; });
    W.forEach((w, k) => { if (run[k] >= 0) return; let n = w.a, s = k; const seen = new Set([k]); for (;;) { const j = cont(s, n); if (j === undefined || seen.has(j)) break; seen.add(j); n = altro(j, n); s = j; }
      const segs = [], nodi = [n]; let r = R.length; for (;;) { segs.push(s); run[s] = r; n = altro(s, n); nodi.push(n); const j = cont(s, n); if (j === undefined || run[j] >= 0) break; s = j; } R.push({segs, nodi, o: W[segs[0]].o}); });
    R.forEach(r => { const f = r.segs.map((k, i) => ({k, n: r.nodi[i]})), a = N[r.nodi[0]].p, b = N[r.nodi[r.nodi.length - 1]].p, L = r.segs.map(k => W[k].l).filter(Boolean);
      if (r.o) { const e = norm(a, b); r.g = Math.atan2(e[0], -e[1]); while (r.g <= -Math.PI / 6) r.g += Math.PI; while (r.g > Math.PI * 5 / 6) r.g -= Math.PI; if (L.length) r.g = L[0][1]; } else r.g = W[r.segs[0]].H ? Math.PI / 2 : 0;
      const n = [Math.cos(r.g), Math.sin(r.g)]; r.n = n; r.v = Math.sign(dot([-n[1], n[0]], sub(b, a))) || 1; });
    // da che parte della linea sta un ambiente che percorre il muro k partendo dal nodo n
    const lato = (k, n) => { const e = sub(N[altro(k, n)].p, N[n].p), nn = R[run[k]].n; return Math.sign(dot([-e[1], e[0]], nn)) || 1; };
    // spessori diversi sulla stessa linea: a filo sulla faccia che un ambiente vede continua
    const filo = () => { W.forEach(w => { w.off = 0; });
      R.forEach(r => { const i0 = Math.max(0, r.segs.findIndex(k => W[k].t === 'P')); const passo = (da, a, n) => { const S = W[da].t !== W[a].t && ![W[da].t, W[a].t].includes('W') && (W[a].t === 'S' ? 1 : W[da].t === 'S' ? -1 : 0), vede = f => [-1, 1].filter(s => f.h.some((x, i) => { const y = f.h[(i + 1) % f.h.length]; return y.n === n && ((x.k === da && y.k === a) || (x.k === a && y.k === da)) && lato(x.k, x.n) === s; })), uno = L => [-1, 1].filter(s => L.some(f => vede(f).includes(s))), s = uno(facce.filter(f => f.A > 0));
        // testata di una superficie in linea con la facciata: arriva giusto al filo esterno del muro, così è lunga quanto la casa
        const e = S && !s.length ? uno(facce.filter(f => f.A <= 0)) : [];
        W[a].off = W[da].off + (s.length === 1 ? s[0] * (W[da].th - W[a].th) / 2 : e.length === 1 ? S * e[0] * (W[da].th + W[a].th) / 2 : 0); };
      for (let i = i0; i + 1 < r.segs.length; i++) passo(r.segs[i], r.segs[i + 1], r.nodi[i + 1]); for (let i = i0; i > 0; i--) passo(r.segs[i], r.segs[i - 1], r.nodi[i]);
      const f = r.segs.filter(k => W[k].f !== undefined).sort((a, b) => (W[a].t === 'S') - (W[b].t === 'S') || dist(N[W[b].a].p, N[W[b].b].p) - dist(N[W[a].a].p, N[W[a].b].p))[0];   // lo scarto già deciso resta: aggiungere un muro in linea non sposta gli altri; comanda un muro vero, non la superficie che lo prosegue
      if (f !== undefined) { const c = W[f].f - W[f].off; r.segs.forEach(k => W[k].off += c); } }); }; filo();
    R.forEach(r => {   // la linea già calcolata (l) vale più dei suoi estremi: dove si incontrano tre muri il nodo è uno solo e non sta su tutte e tre le linee
      const L = r.segs.map(k => W[k].l).filter(Boolean), v = L.length ? L.map(([d, g]) => d * dot([Math.cos(g), Math.sin(g)], r.n)) : r.segs.flatMap((k, i) => [r.nodi[i], r.nodi[i + 1]].map(n => dot(N[n].p, r.n))); r.d = v.reduce((s, x) => s + x, 0) / v.length; });
    // ambienti: lati (faccia continua) e spigoli
    const giro = f => { const h = f.h, m = h.length; let i0 = 0; for (let i = 0; i < m; i++) if (run[h[i].k] !== run[h[(i - 1 + m) % m].k]) { i0 = i; break; }
      const sides = []; for (let q = 0; q < m; q++) { const x = h[(i0 + q) % m], u = sides[sides.length - 1]; if (u && u.r === run[x.k]) { u.segs.push(x.k); u.n1 = altro(x.k, x.n); } else sides.push({r: run[x.k], s: x.s || lato(x.k, x.n), segs: [x.k], n0: x.n, n1: altro(x.k, x.n)}); }
      const cor = sides.map((s, i) => { const p = sides[(i - 1 + sides.length) % sides.length]; return {a: p.segs[p.segs.length - 1], sa: p.s, b: s.segs[0], sb: s.s, n: s.n0}; });
      return {sides, cor, buchi: [], h, A: f.A}; };
    const M = {st, N, W, R, run, filo, liberi, altro, facce, vivo, lato, segni: new Map(), fuori: []}, u0 = iniziali(M);
    // un pilastro pieno (muri che si toccano dentro) non è una stanza
    M.rooms = facce.filter(f => f.A > 0.05).map(giro).filter(r => lati(M, u0, r).filter(l => l.L < 0.05).length * 2 < r.sides.length);
    // muri staccati: il loro contorno esterno è un buco nella stanza più piccola che li contiene (pilastro nella stanza, casa nel marciapiede)
    facce.filter(f => f.A < 0).forEach(f => { const n = f.h[0].n, mio = isola(M, n), q = M.rooms.filter(r => !mio.has(r.h[0].n) && dentro(N[n].p, r.h.map(x => N[x.n].p))).sort((a, b) => a.A - b.A)[0]; if (q) q.buchi.push(giro(f)); });
    /* SETTI: muri che finiscono in mezzo a una stanza. Come sono rappresentati:
       1. la stanza resta quella di sempre (rm.sides): il lato a cui il setto è attaccato è UN totale;
       2. in più, solo se c'è un setto, rm.pieno è lo stesso giro che gli passa attorno: le due parziali del lato, i fianchi, la testa. Da lì vengono i m²;
       3. la testa è una linea in più (W['t' + nodo], senza spessore, di traverso al setto): u.d = quanto è scivolata dallo schizzo lungo il muro;
       4. lunghezza (faccia interna → testa) e posizione (spigolo → fianco) sono quindi misure come le altre, tra due spigoli di rm.pieno: niente di nuovo da salvare;
       5. un muro staccato da tutto è un buco della stanza, col suo contorno. Ringhiere e superfici aperte non sono setti e restano fuori da tutto questo. */
    const piega = k => [W[k].a, W[k].b].some(n => N[n].w.some(j => vivo[j] && dot(dir(k, n), dir(j, n)) > 0.999));   // pezzetto ripiegato sopra un muro della stanza (rilievi della versione 21 col marciapiede ribaltato): non occupa niente, non è un setto
    const muro = W.map((w, k) => vivo[k] || !sott(w) && !piega(k)), piene = vivo.some((v, k) => !v && muro[k]) ? cammina(muro) : [];
    const testa = (k, n) => { const t = 't' + n; if (!W[t]) { const g = R[run[k]].g - Math.PI / 2; W[t] = {a: n, b: n, di: k, t: W[k].t, pa: W[k].pa, th: 0, off: 0, o: W[k].o, H: !W[k].H}; N[n].t = t; run[t] = R.length; R.push({segs: [], nodi: [n], di: k, o: false, g, d: 0, n: [Math.cos(g), Math.sin(g)], v: 1}); } return t; };
    const pieno = (f, base) => { const h = f.h.flatMap((x, i) => { const p = f.h[(i - 1 + f.h.length) % f.h.length]; if (p.k !== x.k) return [x]; const t = testa(x.k, x.n); return [{k: t, n: x.n, s: Math.sign(dot(norm(N[p.n].p, N[x.n].p), R[run[t]].n))}, x]; }), g = giro({h, A: f.A});
      if (base) g.cor = g.cor.map(c => base.cor.find(b => nome(M, b) === nome(M, c)) || c); return g; };
    if (piene.length) { M.rooms.flatMap(r => [r, ...r.buchi]).forEach(r => { const f = piene.find(f => f.h.some(x => x.k === r.h[0].k && x.n === r.h[0].n)); if (f && f.h.length > r.h.length) r.pieno = pieno(f, r); });
      piene.filter(f => f.h.every(x => !vivo[x.k])).forEach(f => { const n = f.h[0].n, q = M.rooms.filter(r => dentro(N[n].p, r.h.map(x => N[x.n].p))).sort((a, b) => a.A - b.A)[0]; if (q) q.buchi.push(Object.assign(pieno(f), {solo: true})); }); }
    // stanza esterna (balcone, marciapiede): da fuori ci si arriva passando solo ringhiere e superfici
    for (let c = true; c;) { c = false; M.rooms.forEach(r => { if (!r.est && [r, ...r.buchi].flatMap(x => x.sides).filter(s => s.segs.every(k => sott(W[k]))).flatMap(s => s.segs).some(k => { const chi = M.rooms.flatMap(x => tratti(x).filter(j => j === k).map(() => x)); return chi.length === 1 || chi.some(x => x !== r && x.est); })) r.est = c = true; }); }
    // linee del marciapiede: solo «Superficie» e nessuna stanza di casa ci appoggia. Tutte le altre sono la casa
    const inCasa = new Set(M.rooms.filter(r => !r.est).flatMap(tratti)); M.fuori = W.map((w, k) => w.t === 'S' && !inCasa.has(k)); M.rooms.filter(r => marciapiede(M, r)).flatMap(contorni).flatMap(x => x.sides.flatMap(s => s.segs)).forEach(k => { if (W[k].di === undefined && !vivo[k]) M.fuori[k] = true; }); M.mar = R.map(r => (r.di === undefined ? r.segs : [r.di]).every(k => M.fuori[k]));
    // spigoli visti da un marciapiede: anche un lato lungo la casa preso da lì è una misura del marciapiede
    const di = f => new Set(M.rooms.filter(f).flatMap(spigoli).map(c => nome(M, c))), int = di(r => !r.est || tratti(r).some(k => W[k].t === 'W')); M.sue = new Set([...di(r => marciapiede(M, r))].filter(n => !int.has(n)));
    return M;
  }

  const marciapiede = (M, r) => r.est && !tratti(r).some(k => M.W[k].t === 'W');
  // misura del marciapiede: non sposta mai la casa e non ne ricava niente
  const marc = (M, m) => M.fuori.includes(true) && ((m.fili ? m.fili.map(f => f.k) : [m.A.a, m.A.b, m.B.a, m.B.b]).some(k => M.fuori[k]) || !m.fili && !m.diag && M.sue.has(nome(M, m.A)) && M.sue.has(nome(M, m.B)));
  const sott = w => w.t === 'W' || w.t === 'S';   // ringhiera, superficie
  const tratti = r => [r, ...r.buchi].flatMap(x => x.sides.flatMap(s => s.segs)), contorni = r => [r, ...r.buchi].flatMap(x => x.pieno ? [x, x.pieno] : [x]), spigoli = r => [...new Set(contorni(r).flatMap(x => x.cor))];

  /* ---- posizioni ---- */
  // tg = taglio di prova: {r, i, mid}: dopo il tratto i (o a metà del tratto i) la linea r diventa una linea nuova
  const linea = (M, k, n, tg) => { const r = M.run[k]; if (!tg || tg.r !== r) return r; const i = M.R[r].segs.indexOf(k); if (i > tg.i) return M.R.length; if (i === tg.i && tg.mid && M.R[r].nodi[i + 1] === n) return M.R.length; return r; };
  const iniziali = (M, tg) => { const u = M.R.map(r => ({d: r.d, g: r.g, o: r.o})); if (tg) u.push(Object.assign({}, u[tg.r])); return u; };
  const asse = (M, u, k, n, tg) => { const t = M.W[k]; if (t.di !== undefined) { const g = u[linea(M, t.di, n, tg)].g - Math.PI / 2, v = [Math.cos(g), Math.sin(g)]; return {n: v, d: dot(v, M.N[n].p) + u[M.run[k]].d}; } const l = u[linea(M, k, n, tg)]; return {n: [Math.cos(l.g), Math.sin(l.g)], d: l.d}; };
  const inc = (A, B) => { const D = A.n[0] * B.n[1] - A.n[1] * B.n[0]; return Math.abs(D) < 1e-3 ? null : [(A.d * B.n[1] - A.n[1] * B.d) / D, (A.n[0] * B.d - A.d * B.n[0]) / D]; };
  // punto che nessuna linea fissa: resta com'è nello schizzo e si sposta solo con tutta la pianta (u.s)
  const schizzo = (M, u, n) => { const p = M.N[n].p, s = u.s || [0, 0]; return [p[0] + s[0], p[1] + s[1]]; };
  const pt = (M, u, c, tg) => { const A = asse(M, u, c.a, c.n, tg), B = asse(M, u, c.b, c.n, tg); A.d += M.W[c.a].off + c.sa * M.W[c.a].th / 2; B.d += M.W[c.b].off + c.sb * M.W[c.b].th / 2; return inc(A, B) || schizzo(M, u, c.n); };
  // distanza in squadra tra due fili dritti e paralleli (m.fili = [{k, s, t}]): muro, faccia e punto toccato (t = da 0 a 1 lungo il muro)
  const nodoF = (M, f, tg) => { const w = M.W[f.k]; if (!tg || !tg.mid || M.run[f.k] !== tg.r || M.R[tg.r].segs[tg.i] !== f.k) return w.a; const [n0, n1] = M.R[tg.r].nodi.slice(tg.i, tg.i + 2); return (w.a === n0 ? f.t : 1 - f.t) > tg.mid ? n1 : n0; };
  const suLinea = (M, u, f, tg) => { const w = M.W[f.k], A = asse(M, u, f.k, nodoF(M, f, tg), tg); A.d += w.off + f.s * w.th / 2; return A; };
  function dove(M, u, m, tg) { if (!m.fili) return [pt(M, u, m.A, tg), pt(M, u, m.B, tg)];
    const i = M.W[m.fili[0].k].H ? 0 : 1, z = m.fili.map(f => { const w = M.W[f.k], a = capo(M, u, f.k, w.a, tg)[i], b = capo(M, u, f.k, w.b, tg)[i]; return {x: a + (b - a) * f.t, lo: Math.min(a, b), hi: Math.max(a, b)}; }), lo = Math.max(z[0].lo, z[1].lo), hi = Math.min(z[0].hi, z[1].hi), x = lo < hi ? Math.max(lo, Math.min(hi, z[0].x)) : z[0].x;
    return m.fili.map(f => { const L = suLinea(M, u, f, tg), y = L.d * L.n[1 - i]; return i ? [y, x] : [x, y]; }); }
  // da che parte sta il secondo capo: tra due fili lo dicono le facce (verso), su un lato del marciapiede lo schizzo. Se il calcolo lo porta dall'altra parte la misura viene negativa: così una superficie non finisce mai dentro la casa. 0 = non si sa
  const versoFili = m => m.verso ? m.verso[0] * m.fili[0].s : 0;
  // larghezza presa mentre la superficie è disegnata dentro la casa già misurata (schizzo piccolo): vale il lato dello schizzo
  const dritta = (M, z) => { const [a, b] = z.fili.map(f => suLinea(M, iniziali(M), f)); return (b.d - a.d) * versoFili(z) < -EPS ? {...z, verso: z.verso.map(v => -v)} : z; };
  const versoMar = (M, m) => { if (!M.segni.has(m)) { const u = iniziali(M), x = [m.A.a, m.A.b, m.B.a, m.B.b].some(k => M.fuori[k]) ? lungo(M, u, m) : 0; M.segni.set(m, Math.abs(x) > EPS ? Math.sign(x) : 0); } return M.segni.get(m); };
  const lungo = (M, u, m, tg) => { const l = u[linea(M, m.k, m.kn, tg)]; return dot(sub(pt(M, u, m.B, tg), pt(M, u, m.A, tg)), [-Math.sin(l.g), Math.cos(l.g)]); };
  const val = (M, u, m, tg) => { if (m.diag) return dist(pt(M, u, m.A, tg), pt(M, u, m.B, tg)); let s, x; if (m.fili) { const [a, b] = m.fili.map(f => suLinea(M, u, f, tg)); s = versoFili(m); x = b.d - a.d; } else { s = versoMar(M, m); x = lungo(M, u, m, tg); } return s ? s * x : Math.abs(x); };
  // verso di un lato: un muro obliquo si misura nella sua direzione di adesso, non in quella dello schizzo
  const versoLato = (M, u, s, tg) => { if (M.W[s.segs[0]].di !== undefined) { const {n} = asse(M, u, s.segs[0], s.n0, tg); return [n[1] * s.s, -n[0] * s.s]; } const e = norm(M.N[s.n0].p, M.N[s.n1].p), l = u[linea(M, s.segs[0], s.n0, tg)], v = [-Math.sin(l.g), Math.cos(l.g)], k = Math.sign(dot(v, e)); return l.o ? [v[0] * k, v[1] * k] : e; };
  const lati = (M, u, room, tg) => room.sides.map((s, i) => { const P = pt(M, u, room.cor[i], tg), Q = pt(M, u, room.cor[(i + 1) % room.cor.length], tg); return {P, Q, L: dot(sub(Q, P), versoLato(M, u, s, tg))}; });
  const area = P => { let A = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; A += p[0] * q[1] - p[1] * q[0]; }); return Math.abs(A) / 2; };
  const poli = (M, u, room, tg) => room.cor.map(c => pt(M, u, c, tg));

  /* ---- calcolo: minimi quadrati; lo schizzo pesa quasi nulla, le misure comandano ---- */
  const pars = u => { const P = []; u.forEach((l, i) => { P.push([i, 'd']); if (l.o) P.push([i, 'g']); }); return P; };
  function chol(A, b) { const n = b.length; for (let j = 0; j < n; j++) { for (let k = 0; k < j; k++) { const f = A[j][k]; if (f) for (let i = j; i < n; i++) A[i][j] -= A[i][k] * f; } const d = Math.sqrt(Math.max(A[j][j], 1e-18)); for (let i = j; i < n; i++) A[i][j] /= d; }
    for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) b[i] -= A[i][k] * b[k]; b[i] /= A[i][i]; } for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) b[i] -= A[k][i] * b[k]; b[i] /= A[i][i]; } return b; }
  const lin = (M, tg, ...cs) => [...new Set(cs.flatMap(c => [linea(M, c.a, c.n, tg), linea(M, c.b, c.n, tg)]))];
  function grad(u, P, ls, f) { const g = []; P.forEach(([i, q], c) => { if (!ls.includes(i)) return; const o = u[i][q], h = 1e-5; u[i][q] = o + h; const a = f(); u[i][q] = o - h; const b = f(); u[i][q] = o; const v = (a - b) / (2 * h); if (v) g.push([c, v]); }); return g; }
  // linee libere col taglio di prova: anche il tratto di marciapiede sulla stessa linea di un muro, una volta staccato, è solo marciapiede
  const liberaMar = (M, tg) => { if (!tg) return i => M.mar[i]; const L = M.R[tg.r].segs, a = L.slice(0, tg.i + 1).every(k => M.fuori[k]), b = L.slice(tg.mid ? tg.i : tg.i + 1).every(k => M.fuori[k]); return i => i === tg.r ? a : i === M.R.length ? b : M.mar[i]; };
  // tra la testa di un setto e il muro dritto che le sta di fronte: come un lato non misurato, non si ribalta
  function passaggio(M, u0, u, g, s, tg) { const t = s.segs[0], w = M.W[t]; if (w.o) return null; const A = asse(M, u0, t, w.a), P = poli(M, u0, g), i = g.sides.indexOf(s), a = P[i], b = P[(i + 1) % P.length], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], fuori = [A.n[0] * s.s, A.n[1] * s.s]; let v = null;
    g.sides.forEach((q, j) => { const k = q.segs[0]; if (j === i || M.W[k].o || M.W[k].H !== w.H) return; const x = P[j], y = P[(j + 1) % P.length], z = w.H ? 0 : 1, d = dot(sub(x, c), fuori); if (d > EPS && Math.min(x[z], y[z]) < c[z] && c[z] < Math.max(x[z], y[z]) && (!v || d < v.d)) v = {d, q, k}; });
    if (!v) return null; const n = v.q.n0, f = () => { const B = asse(M, u, v.k, n, tg), H = asse(M, u, t, w.a, tg), e = Math.sign(dot(B.n, H.n)); return s.s * (e * (B.d + M.W[v.k].off + v.q.s * M.W[v.k].th / 2) - H.d); }; return {ls: [linea(M, v.k, n, tg), M.run[t]], f, v: v.d}; }
  // prima la casa con le sue misure, poi il marciapiede con la casa ferma
  function solve(M, mis, tg, da) { if (!M.fuori.includes(true)) return risolvi(M, mis, tg, da);
    if (!tg && mis.length === M.st.fatte) { const u = da ? da.map(l => Object.assign({}, l)) : iniziali(M); if (mis.every(m => Math.abs(val(M, u, m) - m.v - m.res) < 1e-6)) return u; }
    const fuori = mis.filter(m => marc(M, m)), mar = liberaMar(M, tg);
    return risolvi(M, fuori, tg, risolvi(M, mis.filter(m => !fuori.includes(m)), tg, da, null, r => !marciapiede(M, r)), mar, r => r.est); }
  function risolvi(M, mis, tg, da, libera, quali = () => true) { const rooms = M.rooms.filter(quali);
    const par = []; M.R.forEach((a, i) => M.R.forEach((b, j) => { if (i < j && a.o && b.o && M.W[a.segs[0]].pa === M.W[b.segs[0]].pa) par.push([i, j]); })); if (tg && M.R[tg.r].o) par.push([tg.r, M.R.length]);   // pezzi dello stesso muro obliquo: paralleli
    const u = da ? da.map(l => Object.assign({}, l)) : iniziali(M, tg), P = pars(u).filter(([i]) => !libera || libera(i)), u0 = libera ? iniziali(M, tg) : u.map(l => Object.assign({}, l)), obl = u.some(l => l.o), pre = []; if (!P.length) return u;
    // schizzo già portato su questo stesso calcolo (riporta): resta tutto fermo. Rifarlo da capo farebbe scivolare ogni volta ciò che le misure non fissano
    if (!libera && rooms.length === M.rooms.length && !tg && mis.length === M.st.fatte && mis.every(m => Math.abs(val(M, u, m) - m.v - m.res) < 1e-6)) return u;
    rooms.flatMap(contorni).forEach(rm => { const L0 = lati(M, u0, rm, null); rm.sides.forEach((s, i) => { if (M.W[s.segs[0]].di !== undefined) { const p = passaggio(M, u0, u, rm, s, tg); if (p) pre.push(p); return; } if (s.segs.every(k => M.W[k].j)) return; const A = rm.cor[i], B = rm.cor[(i + 1) % rm.cor.length], e = versoLato(M, u0, s, tg); pre.push({ls: lin(M, tg, A, B), f: () => dot(sub(pt(M, u, B, tg), pt(M, u, A, tg)), e), v: L0[i].L}); }); });
    // i muri staccati seguono lo spigolo più vicino della stanza che li contiene
    const lega = rooms.flatMap(r => r.buchi.flatMap(b => { let m = null; r.cor.forEach(A => b.cor.forEach(B => { const v = sub(pt(M, u0, B), pt(M, u0, A)); if (!m || len(v) < len(m.v)) m = {A, B, v}; })); return [0, 1].map(i => ({ls: lin(M, tg, m.A, m.B), f: () => sub(pt(M, u, m.B, tg), pt(M, u, m.A, tg))[i], v: m.v[i]})); }));
    // e non escono dalla stanza quando uno dei due cambia misura
    const guardia = rooms.flatMap(r => r.buchi.flatMap(b => r.cor.flatMap(A => { const da = B => dist(pt(M, u0, A), pt(M, u0, B)), B = b.cor.slice().sort((x, y) => da(x) - da(y))[0], v = sub(pt(M, u0, B), pt(M, u0, A)); return [0, 1].filter(i => Math.abs(v[i]) > 0.02).map(i => ({ls: lin(M, tg, A, B), f: () => sub(pt(M, u, B, tg), pt(M, u, A, tg))[i], v: v[i]})); })));
    // con i muri obliqui il passo pieno può girare in tondo senza fermarsi mai: vale solo se avvicina davvero, se no si accorcia
    const costo = () => { let s = 0; const q = (x, w) => { s += w * x * x; }; mis.forEach(m => q(m.v - val(M, u, m, tg), 1)); pre.forEach(p => q((p.min ? 0.3 * p.v : p.v) - p.f(), p.min ? 1e-4 : 1e-6)); lega.forEach(p => q(p.v - p.f(), 1e-6)); guardia.forEach(p => { if (p.min) q(0.3 * p.v - p.f(), 1e-4); }); par.forEach(([i, j]) => q(u[j].g - u[i].g, 1e-2)); P.forEach(([i, k]) => q(u0[i][k] - u[i][k], k === 'g' ? 1e-6 : 1e-9)); return s; };
    // chi è sceso sotto il minimo ci torna; sul marciapiede poi si libera, se no tira dentro la casa le linee che le misure non fissano
    const stretto = (q, x) => x < 0 || !!q.min && !(libera && x > 1e-4);
    let freno = 0;
    for (let it = 0; it < (obl ? 60 : 8); it++) { const n = P.length, A = Array.from({length: n}, () => new Float64Array(n)), b = new Float64Array(n);
      const riga = (g, r, w) => g.forEach(([i, x]) => { b[i] += w * x * r; g.forEach(([j, y]) => { A[i][j] += w * x * y; }); });
      lega.forEach(q => riga(grad(u, P, q.ls, q.f), q.v - q.f(), 1e-6)); guardia.forEach(q => { const x = q.f(); if (it) q.min = stretto(q, (x - 0.3 * q.v) * Math.sign(q.v)); if (q.min) riga(grad(u, P, q.ls, q.f), 0.3 * q.v - x, 1e-4); });
      // un lato non misurato non può ribaltarsi
      pre.forEach(q => { const x = q.f(); if (it) q.min = stretto(q, x - 0.3 * q.v); riga(grad(u, P, q.ls, q.f), (q.min ? 0.3 * q.v : q.v) - x, q.min ? 1e-4 : 1e-6); }); mis.forEach(m => { const ls = m.fili ? m.fili.map(f => linea(M, f.k, nodoF(M, f, tg), tg)) : [...lin(M, tg, m.A, m.B), ...(m.diag ? [] : [linea(M, m.k, m.kn, tg)])]; riga(grad(u, P, ls, () => val(M, u, m, tg)), m.v - val(M, u, m, tg), 1); });
      par.forEach(([i, j]) => { const ci = P.findIndex(p => p[0] === i && p[1] === 'g'), cj = P.findIndex(p => p[0] === j && p[1] === 'g'); if (ci >= 0 && cj >= 0) riga([[ci, 1], [cj, -1]], u[j].g - u[i].g, 1e-2); });
      P.forEach(([i, q], c) => { const w = q === 'g' ? 1e-6 : 1e-9; A[c][c] += w; b[c] += w * (u0[i][q] - u[i][q]); });
      const prima = obl && costo(), da = u.map(l => Object.assign({}, l)); let mx, ok = false;
      for (let k = 0; k < 12 && !ok; k++) { const s = chol(A.map((r, i) => { const x = r.slice(); x[i] += freno; return x; }), b.slice()); mx = 0; P.forEach(([i, q], c) => { const v = q === 'g' ? Math.max(-0.3, Math.min(0.3, s[c])) : s[c]; u[i][q] = da[i][q] + v; mx = Math.max(mx, Math.abs(v)); }); ok = !obl || mx < 1e-7 || costo() <= prima; if (!ok) freno = Math.max(freno * 10, 1e-7); }
      if (!ok) { da.forEach((l, i) => Object.assign(u[i], l)); break; }
      freno = freno > 1e-8 ? freno / 10 : 0; if (mx < 1e-7 || obl && prima - costo() < 1e-9 * prima) break; }
    return u; }
  // una grandezza è fissata dalle misure se il suo gradiente sta nello spazio delle misure
  // sul marciapiede contano solo le misure che, a casa ferma, dicono qualcosa di nuovo: quelle di troppo sono un controllo e della casa non fissano niente
  const soloMar = (M, u, m) => { const P = pars(u).filter(([i]) => M.mar[i]), v = new Float64Array(P.length); grad(u, P, u.map((_, i) => i), () => val(M, u, m)).forEach(([i, x]) => v[i] = x); return v; };
  const nuovo = (Q, v) => { v = v.slice(); const n0 = Math.hypot(...v); for (let z = 0; z < 2; z++) Q.forEach(q => { let s = 0; q.forEach((x, i) => s += x * v[i]); q.forEach((x, i) => v[i] -= s * x); }); const n = Math.hypot(...v); return n > 1e-9 && n > 1e-3 * n0 ? v.map(x => x / n) : null; };
  const utili = (M, u, mis) => { const Q = []; return mis.filter(m => { if (!marc(M, m)) return true; const q = nuovo(Q, soloMar(M, u, m)); if (q) Q.push(q); return !!q; }); };
  function spazio(M, u, mis) { const P = pars(u), Q = [], vet = f => { const v = new Float64Array(P.length); grad(u, P, u.map((_, i) => i), f).forEach(([i, x]) => v[i] = x); return v; }; utili(M, u, mis).forEach(m => { const q = nuovo(Q, vet(() => val(M, u, m))); if (q) Q.push(q); }); return {Q, vet}; }
  function base(M, u, mis) { const s = spazio(M, u, mis); return f => !nuovo(s.Q, s.vet(f)); }

  /* ---- misure: si ritrovano per posizione degli spigoli dopo ogni cambio del disegno ---- */
  const nome = (M, c) => c.a + '/' + c.sa + '/' + c.b + '/' + c.sb + '/' + c.n;
  // una superficie che va a filo della casa (rilievi già salvati, o casa disegnata dopo) si sposta: le sue misure si ritrovano dov'era prima
  function aggancia(M, u, st) { const L = M.W.filter(w => w.t === 'S' && w.f !== undefined && Math.abs(w.f - w.off) > 1e-3), ora = L.map(w => w.off); L.forEach(w => { w.off = w.f; }); aggancia_(M, u, st); L.forEach((w, i) => { w.off = ora[i]; }); if (!L.length) return;
    // un suo lato scritto quando la linea era altrove e che adesso contraddice la casa: resta in attesa, non deve deformarla
    const sue = st.mis.filter(m => !m.persa && !m.att && !m.fili && [m.A, m.B].some(c => L.includes(M.W[c.a]) || L.includes(M.W[c.b]))), altre = st.mis.filter(m => !m.persa && !m.att && !sue.includes(m)), v = solve(M, altre), fis = base(M, v, altre);
    sue.forEach(m => { if (fis(() => val(M, v, m)) && Math.abs(val(M, v, m) - m.v) > TOL) m.att = true; }); }
  function aggancia_(M, u, st) { const tutti = M.rooms.flatMap(r => spigoli(r).map(c => ({c, p: pt(M, u, c)})));
    const vicino = p => { let b = null; tutti.forEach(t => { const d = dist(t.p, p); if (!b || d < b.d) b = {c: t.c, d}; }); return b && b.d < 0.03 ? b.c : null; };
    // punto fermo: uno spigolo scelto una volta sola (in basso a sinistra). P = dov'è nello schizzo, Q = dove deve restare
    // Sta in casa, se c'è: allargando un marciapiede la casa non si muove
    const casa = M.rooms.filter(r => !r.est).flatMap(r => r.cor), base = M.rooms.flatMap(r => [r, ...r.buchi].flatMap(x => x.cor)), fissi = tutti.filter(t => (casa.length && M.W.some(w => w.t === 'S') ? casa : base).includes(t.c)), f = st.fermo, A0 = f && vicino(f.P), A = A0 && fissi.some(t => t.c === A0) ? A0 : null; if (A) f.A = A; else if (fissi.length) { const x = fissi.map(t => t.p[0]), y = fissi.map(t => t.p[1]), da = f ? f.P : [Math.min(...x), Math.max(...y)], t = fissi.slice().sort((a, b) => dist(a.p, da) - dist(b.p, da))[0]; st.fermo = {P: t.p, Q: f ? [t.p[0] + f.Q[0] - f.P[0], t.p[1] + f.Q[1] - f.P[1]] : t.p, A: t.c}; } else if (f) f.A = null;
    // da che parte del lato A-B sta la stanza (m.f): le due facce di un tramezzo sono vicine e lunghe uguali
    const stanze = M.rooms.map(r => ({n: new Set(spigoli(r).map(c => nome(M, c))), P: poli(M, u, r), buchi: r.buchi.map(b => poli(M, u, b))}));
    const faccia = (A, B) => { const a = pt(M, u, A), c = pt(M, u, B), e = norm(a, c), p = [(a[0] + c[0]) / 2 - e[1] * 0.01, (a[1] + c[1]) / 2 + e[0] * 0.01], r = stanze.find(r => r.n.has(nome(M, A)) && r.n.has(nome(M, B))); return r && dentro(p, r.P) && !r.buchi.some(b => dentro(p, b)) ? 1 : -1; };
    st.mis.filter(m => m.fili).forEach(m => { let z = fili(M, u, m.P, m.Q, m.verso, 0.03); if (!z && M.W.some(w => w.l)) { const x = fili(M, u, m.P, m.Q, m.verso, 0.3); if (x && x.fili.some(f => !M.W[f.k].l)) z = x; }   // linea ritracciata poco più in là: come le altre misure, la segue
      // superficie già finita dentro la casa anche nello schizzo (versione 21): le facce sono le stesse, viste al contrario. La misura vale dal lato giusto e la riporta fuori
      if (!z && m.verso) { z = fili(M, u, m.P, m.Q, m.verso.map(v => -v), 0.03); if (z && z.fili.some(f => M.W[f.k].t === 'S')) z.verso = m.verso; else z = null; }
      m.persa = !z; if (z) Object.assign(m, z); });
    st.mis.filter(m => !m.fili).forEach(m => { m.A = vicino(m.P); m.B = vicino(m.Q); m.persa = !m.A || !m.B || m.A === m.B || !!m.f && dist(m.P, pt(M, u, m.A)) + dist(m.Q, pt(M, u, m.B)) > 1e-3 && faccia(m.A, m.B) !== m.f; });
    // muro ritracciato poco più in là: la misura passa allo stesso lato della stanza, se non ne ha già una. Solo dove c'è un muro nuovo (senza l) ed entro 30 cm: con un muro solo tolto il lato è un altro, più lungo
    const coppia = (a, b) => [nome(M, a), nome(M, b)].sort().join(), prese = new Set(st.mis.filter(m => !m.persa && !m.fili).map(m => coppia(m.A, m.B)));
    st.mis.filter(m => m.persa && !m.fili).forEach(m => { const e = norm(m.P, m.Q), max = Math.min(0.3, 0.3 * dist(m.P, m.Q)), va = (c, d) => d < 0.03 || d < max && M.W.some(w => w.l) && [c.a, c.b].some(k => !M.W[k].l); let b = null; M.rooms.flatMap(contorni).forEach(({cor}) => cor.forEach(A => { const a = pt(M, u, A), da = dist(a, m.P); if (va(A, da)) cor.forEach(B => { const c = pt(M, u, B), d = da + dist(c, m.Q); if (A !== B && va(B, d - da) && (!b || d < b.d) && (m.diag || dot(norm(a, c), e) > 0.99) && (!m.f || faccia(A, B) === m.f) && !prese.has(coppia(A, B))) b = {A, B, d, a, c}; }); }));
      if (b) { Object.assign(m, {A: b.A, B: b.B, P: b.a, Q: b.c, persa: false}); prese.add(coppia(b.A, b.B)); } });
    st.mis.forEach(m => { if (m.persa || m.diag || m.fili) return; verso(M, m); m.f = faccia(m.A, m.B); });
    (st.ap || []).forEach(o => { let b = null; M.W.forEach((w, k) => { const s = suSeg(o.q, M.N[w.a].p, M.N[w.b].p); if (!b || s.d < b.d) b = {d: s.d, k, t: s.t}; }); o.k = b && b.d < 0.4 ? b.k : -1; o.t = b ? b.t : 0;
      if (!o.id) o.id = 1 + Math.max(0, ...st.ap.map(x => x.id || 0)); if (o.P && !o.s) { const c = vicino(o.P), r = c && M.rooms.find(r => r.cor.includes(c)), l = r && r.sides.find(l => l.segs.includes(o.k)); if (l) o.s = l.s; } if (o.P && o.dist !== undefined && o.dist !== null) (st.par = st.par || []).push({a: {P: o.P}, b: {ap: o.id}, v: o.dist}); delete o.P; delete o.dist; delete o.A; });   // rilievi della versione 2: una sola distanza, dallo spigolo
    (st.par || []).forEach(p => { p.persa = false; [p.a, p.b].forEach(r => { if (r.P) { r.A = vicino(r.P); if (!r.A) p.persa = true; } else if (!st.ap.some(o => o.id === r.ap && o.k >= 0)) p.persa = true; }); }); }
  // i due fili su cui stanno P e Q: dritti, in squadra con P-Q. verso = le facce guardano (1) o danno le spalle (-1) all'altro punto; se manca si prende la più vicina
  function fili(M, u, P, Q, verso, max) { const v = sub(Q, P), i = Math.abs(v[0]) > Math.abs(v[1]) ? 0 : 1; if (Math.abs(v[i]) < 0.02) return null;
    const cerca = (p, j) => { let b = null; const vedi = (s, c, [x, y], solo) => { const w = M.W[s.segs[0]]; if (w.o || w.H === !i) return; const z = suSeg(p, x, y), vs = Math.sign(s.s * M.R[s.r].n[i] * v[i] * (j ? -1 : 1)); if (Math.abs(p[i] - x[i]) > max || z.d > 0.31 || verso && verso[j] !== vs || b && z.d >= b.d || !verso && (w.t !== 'S' ? (x[i] - p[i]) * s.s * M.R[s.r].n[i] > w.th / 2 + 1e-6 : solo && vs < 0)) return;
        const k = s.segs.map(k => ({k, z: suSeg(p, capo(M, u, k, M.W[k].a), capo(M, u, k, M.W[k].b))})).sort((a, b) => a.z.d - b.z.d)[0]; b = {d: z.d, vs, solo, e: [x[1 - i], y[1 - i]].sort((a, b) => a - b), A: dist(x, p) < dist(y, p) ? c[0] : c[1], f: {k: k.k, s: s.s, t: k.z.t}}; };
      M.rooms.forEach(rm => contorni(rm).forEach(g => g.sides.forEach((s, q) => { const c = [g.cor[q], g.cor[(q + 1) % g.cor.length]]; vedi(s, c, c.map(c => pt(M, u, c))); })));
      // facce che non danno su nessuna stanza: una linea «Superficie» non chiusa e la facciata che le sta davanti
      if (!b) M.W.forEach((w, k) => [-1, 1].forEach(s => { const n = [w.a, w.b], N = asse(M, u, k, w.a).n, o = w.off + s * w.th / 2; vedi({segs: [k], r: M.run[k], s}, n.map(n => ({a: k, sa: s, b: k, sb: s, n})), n.map(n => { const q = capo(M, u, k, n); return [q[0] + o * N[0], q[1] + o * N[1]]; }), true); })); return b; };
    const a = cerca(P, 0), b = cerca(Q, 1); if (!a || !b || (a.solo || b.solo) && ![a, b].some(x => M.W[x.f.k].t === 'S') || M.run[a.f.k] === M.run[b.f.k] && a.f.s === b.f.s || Math.max(a.e[0], b.e[0]) >= Math.min(a.e[1], b.e[1])) return null;
    return {fili: [a.f, b.f], verso: [a.vs, b.vs], A: a.A, B: b.A, k: a.f.k, kn: M.W[a.f.k].a}; }
  // larghezza di una superficie: si sposta la sua linea nello schizzo, la casa resta dov'è
  function accosta(S, m, v) { const {M} = S, j = m.fili.findIndex(f => M.W[f.k].t === 'S' && !M.W[m.fili[m.fili.indexOf(f) ? 0 : 1].k].j); if (j < 0) return; const linee = x => x.fili && x.fili.map(f => M.run[f.k]).sort().join(); for (const i of [j, 1 - j]) { if (!M.mar[M.run[m.fili[i].k]]) continue; const u = S.u.map(l => Object.assign({}, l)), a = suLinea(M, u, m.fili[1 - i]).d, b = suLinea(M, u, m.fili[i]).d; u[M.run[m.fili[i].k]].d += a + ((i ? 1 : -1) * versoFili(m) || Math.sign(b - a)) * v - b; if (S.buone.every(x => linee(x) === linee(m) || Math.abs(val(M, u, x) - val(M, S.u, x)) < 1e-6)) return riporta(S, u); } }
  // misura presa tra due spigoli: si salva nel riferimento dello schizzo
  const misura = (S, m, v) => { const u0 = iniziali(S.M); return Object.assign({}, m, {v}, (([P, Q]) => ({P, Q}))(dove(S.M, u0, m))); };
  // parziali (st.par): distanza tra due riferimenti, spigolo {P} o apertura {ap}, da bordo a bordo.
  // Le prime che bastano danno la posizione, le altre restano come controllo.
  function centri(M, u, tg) { const pos = new Map(), par = (M.st.par || []).filter(p => !p.persa); (M.st.ap || []).forEach(o => { if (!(o.k >= 0)) return; const w = M.W[o.k], a = capo(M, u, o.k, w.a, tg), b = capo(M, u, o.k, w.b, tg); pos.set(o.id, {o, e: norm(a, b), c: [a[0] + (b[0] - a[0]) * o.t, a[1] + (b[1] - a[1]) * o.t]}); });
    const noto = r => { if (r.P) return {c: pt(M, u, r.A, tg), m: 0, q: r.P, da: r.A}; const z = pos.get(r.ap); return z && z.da !== undefined ? {c: z.c, m: z.o.w / 2, q: z.o.q, da: z.da} : null; };
    for (;;) { let fatto = false; par.forEach(p => { const x = noto(p.a), y = noto(p.b); if (!x === !y) return; const n = x || y, z = pos.get((x ? p.b : p.a).ap), d = (p.v + n.m + z.o.w / 2) * (dot(sub(z.o.q, n.q), z.e) < 0 ? -1 : 1); z.c = [n.c[0] + z.e[0] * d, n.c[1] + z.e[1] * d]; z.da = n.da; fatto = true; });
      if (fatto) continue; const z = [...pos.values()].find(z => z.da === undefined && par.some(p => p.a.ap === z.o.id || p.b.ap === z.o.id)); if (!z) return pos; z.da = null; } }   // catena senza spigolo: resta dove è disegnata
  // distanza tra due riferimenti; det = fissata davvero dalle misure
  function distanza(M, u, fis, a, b) { const pos = centri(M, u), f = r => r.P ? {c: pt(M, u, r.A), m: 0, da: r.A} : {c: pos.get(r.ap).c, m: pos.get(r.ap).o.w / 2, da: pos.get(r.ap).da}, x = f(a), y = f(b), e = pos.get(a.ap || b.ap).e;
    return {v: Math.abs(dot(sub(y.c, x.c), e)) - x.m - y.m, det: !!x.da && !!y.da && (nome(M, x.da) === nome(M, y.da) || fis(() => dot(sub(pt(M, u, y.da), pt(M, u, x.da)), e)))}; }
  // finestre e porte: seguono il loro muro
  function apertura(M, u, o, tg) { if (!(o.k >= 0)) return null; const avanti = tg && tg.mid && tg.r === M.run[o.k] && M.R[tg.r].segs[tg.i] === o.k ? (M.R[tg.r].nodi[tg.i] === M.W[o.k].a ? o.t > tg.mid : 1 - o.t > tg.mid) : null, {c, e} = centri(M, u, tg).get(o.id), capi = k => [M.W[k].a, M.W[k].b].map(n => capo(M, u, k, n, tg));
    let k = o.k; if (!tg) k = M.R[M.run[k]].segs.find(j => { const [a, b] = capi(j); return dot(sub(c, a), sub(c, b)) < 0 && Math.abs(dot(sub(c, a), e)) < dist(a, b) && Math.abs(dot(sub(c, b), e)) < dist(a, b); }) ?? k;   // misurando può finire nel tratto accanto dello stesso muro
    const w = M.W[k], [a, b] = capi(k), X = asse(M, u, k, avanti === null ? w.a : M.R[tg.r].nodi[avanti ? tg.i + 1 : tg.i], tg), d = X.d + w.off - dot(c, X.n), la = Math.abs(dot(sub(c, a), e)), lb = Math.abs(dot(sub(c, b), e)), L = dist(a, b);
    return {k, c: [c[0] + d * X.n[0], c[1] + d * X.n[1]], e, n: X.n, th: w.th, w: o.w, fuori: la + lb > L + 0.02 || Math.min(la, lb) < o.w / 2 - 0.02}; }
  function verso(M, m) { const e = norm(m.P, m.Q); let b = null; [[m.A.a, m.A.n], [m.A.b, m.A.n], [m.B.a, m.B.n], [m.B.b, m.B.n]].forEach(([k, n]) => { const r = M.R[M.run[k]].n, c = Math.abs(dot([-r[1], r[0]], e)); if (!b || c > b.c + 1e-6) b = {c, k, n}; }); m.k = b.k; m.kn = b.n; }

  /* ---- stato completo ---- */
  // lati finiti a zero o ribaltati (i denti appena nati non contano), marciapiedi che non stanno più attorno. casa = senza marciapiedi: non la fermano mai
  const corti = (M, u, casa) => M.rooms.filter(r => !casa || !marciapiede(M, r)).reduce((n, r) => n + lati(M, u, r).filter((l, i) => l.L < .02 && !r.sides[i].segs.every(k => M.W[k].j)).length + (marciapiede(M, r) && !attorno(poli(M, u, r), r.buchi.map(b => poli(M, u, b))) ? 1 : 0), 0);
  // il contorno del marciapiede non si incrocia e la casa ci sta tutta dentro
  const attorno = (P, B) => { const L = [P, ...B].flatMap(P => P.map((p, i) => [p, P[(i + 1) % P.length]])), g = (a, b, c) => { const e = sub(b, a), f = sub(c, a), x = e[0] * f[1] - e[1] * f[0]; return Math.abs(x) < 1e-6 ? 0 : Math.sign(x); };
    return B.every(b => dentro(b[0], P)) && !L.some(([a, b], i) => L.slice(i + 1).some(([c, d]) => g(a, b, c) * g(a, b, d) < 0 && g(c, d, a) * g(c, d, b) < 0)); };
  // setti che non ci stanno: una parziale finita sotto zero, o il giro della stanza che si incrocia (la testa oltre il muro di fronte, due setti uno sull'altro)
  const stretti = (M, u, tg, rooms = M.rooms) => rooms.reduce((n, r) => { const G = contorni(r).filter(g => g.solo || g.pieno || g.sides.some(s => M.W[s.segs[0]].di !== undefined)); if (!G.some(g => g.solo || !g.pieno)) return n;
    // la testa si guarda 2 cm più avanti: appoggiata al muro di fronte sarebbe un muro che chiude, non un setto
    const v = u.map(l => Object.assign({}, l)), T = G.filter(g => g.solo || !g.pieno); v.s = u.s; T.forEach(g => g.sides.forEach(s => { if (M.W[s.segs[0]].di !== undefined) v[s.r].d = u[s.r].d + s.s * EPS; else if (!s.segs.every(k => M.W[k].j)) { const i = g.sides.indexOf(s), P = pt(M, u, g.cor[i], tg), Q = pt(M, u, g.cor[(i + 1) % g.cor.length], tg); if (dot(sub(Q, P), versoLato(M, u, s, tg)) < .02) n++; } }));
    const E = [...T, ...[r, ...r.buchi].filter(g => !T.includes(g) && !g.pieno)].flatMap(g => { const P = poli(M, v, g, tg); return P.map((a, i) => ({a, b: P[(i + 1) % P.length], g, i, m: P.length, t: T.includes(g)})); }), z = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    E.forEach((x, i) => E.slice(i + 1).forEach(y => { if (!x.t && !y.t || x.g === y.g && (y.i - x.i === 1 || y.i - x.i === x.m - 1)) return; if (z(x.a, x.b, y.a) * z(x.a, x.b, y.b) < -1e-9 && z(y.a, y.b, x.a) * z(y.a, y.b, x.b) < -1e-9) n++; })); return n; }, 0);
  // misure prese fuori (st.fuo): danno la sagoma alla casa solo dove le interne non dicono niente, nell'ordine in cui sono scritte; le altre restano una verifica
  // shortcut: contano solo se ai due capi c'è un muro dritto; con i capi su muri obliqui restano una verifica, da estendere se serve
  function esterne(M, u, buone) { const L = (M.st.fuo || []).flatMap(m => { const f = ['a', 'b'].map(e => { const o = (M.st.ap || []).filter(o => (o.seg || '').startsWith(`fuo:${m.id}:${e}`)); return o.length === 1 && m[e] && m[e].s && o[0].k >= 0 && !M.W[o[0].k].o ? {k: o[0].k, s: m[e].s, t: o[0].t} : null; }); return f[0] && f[1] && M.run[f[0].k] !== M.run[f[1].k] && M.W[f[0].k].H === M.W[f[1].k].H ? [{fili: f, v: m.v, res: m.res, da: m}] : []; });
    const s = L.length && spazio(M, u, buone); return L.filter(m => { const q = nuovo(s.Q, s.vet(() => val(M, u, m))); if (q) s.Q.push(q); return !!q; }); }
  function calcola(st) { const M = build(st), u0 = iniziali(M); aggancia(M, u0, st); const buone = st.mis.filter(m => !m.persa && !m.att), peggio = u => Math.max(0, ...buone.map(m => Math.abs(val(M, u, m) - m.v))); let est = esterne(M, u0, buone), u = solve(M, buone.concat(est));
    // una misura presa fuori che ribalterebbe un muro non entra: si rimettono una alla volta
    if (est.length && corti(M, u, 1)) { const n = corti(M, solve(M, buone), 1), L = est; est = []; L.forEach(m => { if (corti(M, solve(M, buone.concat(est, m)), 1) <= n) est.push(m); }); u = solve(M, buone.concat(est)); }
    // con i muri obliqui, partendo da lontano, un lato può finire ribaltato: si rifà mettendo le misure una alla volta e si tiene la soluzione che torna meglio
    if (peggio(u) > 0.05 && u.some(l => l.o)) { let v; buone.concat(est).forEach((m, i, L) => { v = solve(M, L.slice(0, i + 1), null, v); }); if (peggio(v) < peggio(u)) u = v; }
    if (st.fermo && st.fermo.A) { const s = u.s = sub(st.fermo.Q, pt(M, u, st.fermo.A)); u.forEach((l, i) => { const g = M.R[i].di === undefined ? l.g : u[M.run[M.R[i].di]].g - Math.PI / 2; l.d += s[0] * Math.cos(g) + s[1] * Math.sin(g); }); }   // tutta la pianta insieme: le misure non cambiano
    st.fatte = buone.length + est.length; buone.concat(est).forEach(m => m.res = val(M, u, m) - m.v); est.forEach(m => m.da.res = m.res); const fis = base(M, u, buone), fisE = est.length ? base(M, u, buone.concat(est)) : fis;   // fisE: anche con le misure prese fuori, vale per il marciapiede e per la sagoma
    // ogni ambiente si calcola da solo con le SUE misure; il calcolo generale serve solo ad accostarli
    const rooms = M.rooms.map(rm => { const P = poli(M, u, rm), tutto = rm.pieno || rm, mie = new Set(spigoli(rm).map(c => nome(M, c))), own = st.mis.filter(m => !m.persa && mie.has(nome(M, m.A)) && mie.has(nome(M, m.B))), fuori = rm.est && !tratti(rm).some(k => M.W[k].t === 'W'),   // marciapiede: ha di suo solo le larghezze, il resto glielo dà la casa
        uo = own.length && !fuori ? solve(M, own, null, u) : u, fo = fuori ? fisE : base(M, uo, own), torna = own.every(m => Math.abs(val(M, uo, m) - m.v) <= TOL), chiusa = fo(() => area(poli(M, uo, rm))) && (!rm.sides.some(s => M.W[s.segs[0]].o) || rm.cor.every(c => fo(() => dist(pt(M, uo, rm.cor[0]), pt(M, uo, c)))));   // muri obliqui: storcendo appena un rettangolo l'area non cambia, quindi devono essere fissate anche le diagonali
      const v = torna && chiusa ? uo : u, L = lati(M, v, rm), pos = lati(M, u, rm);
      const elenca = (rm, pos, L, u, f) => rm.sides.map((s, j) => { const m = {A: rm.cor[j], B: rm.cor[(j + 1) % rm.cor.length], k: s.segs[0], kn: s.n0}, a = nome(M, m.A), b = nome(M, m.B); return {P: pos[j].P, Q: pos[j].Q, L: L[j].L, m, det: f(() => val(M, u, m)), mis: own.find(x => !x.diag && !x.fili && ((nome(M, x.A) === a && nome(M, x.B) === b) || (nome(M, x.B) === a && nome(M, x.A) === b)))}; });
      // setti: gli stessi lati, più ciò che serve a chiederli. tot = è già un lato della stanza, dup = lo dice già un altro lato dello stesso setto, via = in più è uguale: non si scrive due volte
      const setti = [rm, ...rm.buchi].flatMap((b, f) => { if (!b.pieno && !b.solo) return []; const g = b.pieno || b, buco = f || fuori, Z = lati(M, u, g), D = elenca(g, Z, buco ? Z : lati(M, v, g), buco ? u : uo, fuori ? fisE : f ? fis : fo), {vet} = spazio(M, u, []), Q = [];
        D.forEach((l, j) => { const s = g.sides[j], i = b.solo ? -1 : b.cor.indexOf(g.cor[j]); l.testa = M.W[s.segs[0]].di !== undefined; l.tot = i >= 0 && b.cor[(i + 1) % b.cor.length] === g.cor[(j + 1) % g.cor.length] && b.sides[i].r === s.r; l.fianco = !l.testa && s.segs.every(k => !M.vivo[k]); if (l.tot || l.testa) return; const q = nuovo(Q, vet(() => val(M, u, l.m))); if (q) Q.push(q); else l.dup = true;
          const x = l.fianco && D.slice(0, j).find((x, i) => x.fianco && g.sides[i].r === s.r && !x.via && Math.abs(x.L - l.L) < 1e-6); if (l.dup && x) { if (!l.mis) l.via = true; else if (!x.mis) x.via = true; } });
        return [{rm: g, b: f, solo: !!b.solo, P: poli(M, u, g), lati: D}]; });
      // i buchi si tolgono; finché il loro contorno non è fissato da misure che tornano i m² non sono definitivi
      const buchi = rm.buchi.map(b => { const Z = lati(M, u, b), P = poli(M, u, b), suoi = isola(M, b.h[0].n); return {P, P0: poli(M, u0, b), lati: elenca(b, Z, Z, u, fuori ? fisE : fis), solo: !!b.solo, area: area(poli(M, u, b.pieno || b)), ok: (fuori ? fisE : fis)(() => area(poli(M, u, b))) && !st.mis.some(m => !m.persa && (suoi.has(m.A.n) || suoi.has(m.B.n)) && (m.att || Math.abs(val(M, u, m) - m.v) > TOL))}; });
      const r = {rm, P, PP: poli(M, u, tutto), setti, est: !!rm.est, buchi, lati: elenca(rm, pos, L, uo, fo), torna, area: area(poli(M, v, tutto)) - buchi.reduce((s, b) => s + b.area, 0), ok: torna && chiusa && buchi.every(b => b.ok) && (!fuori || attorno(poli(M, v, rm), buchi.map(b => b.P))) && !(fuori && (suoi => st.mis.some(m => !m.persa && (suoi.has(m.A.n) || suoi.has(m.B.n)) && (m.att || Math.abs(val(M, u, m) - m.v) > TOL)))(isola(M, rm.h[0].n))) && L.every(l => l.L > 0.02) && !own.some(m => m.att), P0: poli(M, u0, rm), PP0: poli(M, u0, tutto)}; r.c = centro(r.PP, buchi.map(b => b.P));
      r.nudo = r.ok; r.stretto = setti.length > 0 && stretti(M, u, null, [rm]) > 0; r.ok = r.ok && !r.stretto && setti.every(z => z.solo || z.lati.every(l => l.testa || l.det && (l.L > .02 || l.tot))); return r; });
    rooms.forEach((r, i) => { const auto = n => +(/^Ambiente (\d+)$/.exec(n.n) || [0, 0])[1], n = (st.nomi || []).filter(n => dentro(n.p, r.P0) && !r.buchi.some(b => dentro(n.p, b.P0))).sort((a, b) => auto(a) - auto(b))[0]; r.nome = n ? n.n : null; });
    // un muro nuovo tracciato proprio sopra il nome: il nome va a una delle due metà
    (st.nomi || []).forEach(n => { if (rooms.some(r => dentro(n.p, r.P0))) return; const r = rooms.find(r => !r.nome && r.P0.some((a, i) => suSeg(n.p, a, r.P0[(i + 1) % r.P0.length]).d < 0.3)); if (r) r.nome = n.n; }); let k = 1; rooms.forEach(r => { if (!r.nome) { while (rooms.some(z => z.nome === 'Ambiente ' + k)) k++; r.nome = 'Ambiente ' + k; } });
    st.nomi = rooms.map(r => ({p: centro(r.PP0, r.buchi.map(b => b.P0)), n: r.nome}));
    st.mis.forEach(m => { if (!m.persa) m.st = (rooms.find(r => spigoli(r.rm).some(c => nome(M, c) === nome(M, m.A)) && spigoli(r.rm).some(c => nome(M, c) === nome(M, m.B))) || {}).nome; });   // una misura senza più il suo muro (persa) resta da verificare, ma non toglie i m² a una stanza che torna con le altre
    (st.par || []).forEach(p => { p.nt = false; if (p.persa) return; const d = distanza(M, u, fis, p.a, p.b); p.ris = d.v; p.nt = d.det && Math.abs(d.v - p.v) > TOL; }); st.mis.forEach(m => delete m.nt); buone.forEach(m => { if (Math.abs(m.res) > 0.05) { m.nt = true; rooms.forEach(r => { if (r.nome === m.st) r.ok = false; }); } });
    return {st, M, u, fis, fisE, est, rooms, buone, storto: corti(M, u) > corti(M, u, 1), muri: disegno(M, u)}; }   // storto = un marciapiede che non sta più attorno alla casa
  // tutti i nodi collegati a un gruppo di muri staccato
  const isola = (M, n) => { const s = new Set([n]); s.forEach(n => M.N[n].w.forEach(k => s.add(M.altro(k, n)))); return s; };
  const dentro = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  function centro(P, B = []) { let b = null; const x = P.map(p => p[0]), y = P.map(p => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y); const prova = p => { if (!dentro(p, P) || B.some(b => dentro(p, b))) return; let d = 1e9; [P, ...B].forEach(P => P.forEach((a, k) => d = Math.min(d, suSeg(p, a, P[(k + 1) % P.length]).d))); if (!b || d > b.d + 1e-6) b = {p, d}; }; for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) prova([x0 + (x1 - x0) * i / 16, y0 + (y1 - y0) * j / 16]);
    // anello stretto attorno a una casa grande: la griglia lo salta. A metà di ogni lato si va verso l'interno, fino a mezza strada dalla casa
    if (!b) P.forEach((a, k) => { const c = P[(k + 1) % P.length], L = dist(a, c); if (L < 1e-6) return; const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], v = Math.min(...B.flatMap(H => H.map((q, z) => suSeg(m, q, H[(z + 1) % H.length]).d))); [v < 1e9 ? v / 2 : 0.02, 0.02, 0.1, 0.3].forEach(d => [-1, 1].forEach(s => prova([m[0] - s * d * (c[1] - a[1]) / L, m[1] + s * d * (c[0] - a[0]) / L]))); });
    return b ? b.p : P[0]; }
  // estremo di un muro sull'asse, all'incrocio con il muro che lo attraversa
  function capo(M, u, k, n, tg) { const A = asse(M, u, k, n, tg), t = M.N[n].t; let best = null; if (t && t !== k && M.run[k] === M.run[M.W[t].di]) return inc(A, asse(M, u, t, n, tg)); M.N[n].w.forEach(j => { if (j === k || M.run[j] === M.run[k]) return; const q = inc(A, asse(M, u, j, n, tg)); if (q && !best) best = q; });
    if (best) return best; const p = schizzo(M, u, n), d = A.d - dot(p, A.n); return [p[0] + d * A.n[0], p[1] + d * A.n[1]]; }
  const disegno = (M, u) => M.W.map((w, k) => { const A = asse(M, u, k, w.a); const o = q => [q[0] + w.off * A.n[0], q[1] + w.off * A.n[1]]; return {a: o(capo(M, u, k, w.a)), b: o(capo(M, u, k, w.b)), th: w.th, t: w.t, k}; });

  // laser ±1 cm per misura: più misure in catena, più scarto normale
  function tolleranza(M, u, mis, m) { const P = pars(u), J = x => { const v = new Float64Array(P.length); grad(u, P, u.map((_, i) => i), () => val(M, u, x)).forEach(([i, y]) => v[i] = y); return v; }, R = mis.map(J), g = J(m), pr = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), A = R.map((a, i) => Float64Array.from(R, (b, j) => pr(a, b) + (i === j ? 1e-6 : 0))), c = chol(A, Float64Array.from(R, a => pr(a, g)));
    return Math.max(TOL, 0.017 * Math.sqrt(1 + pr(c, c))); }
  // muri obliqui: la tolleranza vale solo per piccoli spostamenti. Si rifà il calcolo con la misura dentro: se tutte tornano entro lo scarto del laser non c'è niente da chiedere
  function compatibile(M, u, mis, m) { if (!u.some(l => l.o)) return false; const s = (v, L) => L.reduce((t, x) => t + (val(M, v, x) - x.v) ** 2, 0), L = mis.concat([m]); return s(solve(M, L), L) - s(u, mis) <= 0.017 ** 2; }
  // sposta una linea dello schizzo senza chiudere né ribaltare i denti già creati
  function sposta(M, tg, riga, verso, passo) { const v0 = iniziali(M, tg), u = iniziali(M, tg), denti = M.W.map((w, k) => k).filter(k => M.W[k].j && M.run[k] !== tg.r), corsa = (v, k) => sub(capo(M, v, k, M.W[k].b, tg), capo(M, v, k, M.W[k].a, tg));
    for (let p = passo; p > 0.03; p /= 2) { u[riga].d = v0[riga].d + verso * p; if (denti.every(k => { const a = corsa(v0, k), b = corsa(u, k); return dot(a, b) > 0 && len(b) >= Math.min(0.04, len(a)); })) break; }
    return u; }
  // dente messo a mano sul tratto k: t = punto (0..1 da a verso b); si sposta la parte dalla parte del nodo «n» di verso*0,20 lungo la normale (provvisorio, poi si misura)
  function dente(S, k, t, n, verso) { const {M} = S, r = M.run[k], i = M.R[r].segs.indexOf(k), dritto = M.R[r].nodi[i] === M.W[k].a, tg = {r, i, mid: Math.max(0.1, Math.min(0.9, dritto ? t : 1 - t))}; return riporta(S, sposta(M, tg, n === M.R[r].nodi[i] ? r : M.R.length, verso, 0.2), tg); }
  // dente scelto tra le proposte: entra nello SCHIZZO, piccolo, così nessun altro muro si scavalca; la misura vera la dà il calcolo
  const applica = (S, c) => { if (c.sp) { const segs = S.M.R[c.r].segs; segs.forEach(k => S.M.W[k].th = c.sp); riporta(S, iniziali(S.M)); segs.forEach(k => S.st.walls[k].sp = c.sp); return S.st; } const u = sposta(S.M, c.tg, S.M.R.length, c.segno, Math.min(c.d, 0.2)); return riporta(S, u, c.tg); };

  /* ---- una misura nuova ---- */
  // risposta: {ok} accettata · {tipo:'conflitto'|'dubbio', prev, cand} da decidere
  // misura del marciapiede: se a casa ferma è di troppo si confronta con la casa, che non si sposta. La casa la dicono le interne e, dove mancano, le misure prese fuori (S.est); se è ancora solo abbozzata la misura aspetta
  function valutaMarc(S, m, soloEsito) { const {M} = S, altre = S.st.mis.filter(x => x !== m && !x.persa && !x.att).concat(S.est), fuori = altre.filter(x => marc(M, x)), u = solve(M, altre), p = val(M, u, m), Q = []; fuori.forEach(x => { const q = nuovo(Q, soloMar(M, u, x)); if (q) Q.push(q); });
    const fis = base(M, u, altre);
    // non ci sta attorno alla casa: si chiede solo se la casa lì è misurata. Contro una casa ancora abbozzata la misura aspetta
    if (nuovo(Q, soloMar(M, u, m))) { if (stretti(M, solve(M, altre.concat([m]))) > stretti(M, u)) return {tipo: 'conflitto', marc: true, accavalla: true, setto: true, prev: p, cand: []}; return corti(M, solve(M, altre.concat([m]))) <= corti(M, u) ? {ok: true, prev: p} : M.rooms.every(r => !marciapiede(M, r) || (L => L.every((i, a) => L.every((j, b) => a >= b || M.R[i].n[0] !== M.R[j].n[0] || fis(() => u[i].d - u[j].d))))([...new Set(tratti(r).map(k => M.run[k]).filter(i => !M.mar[i]))])) ? {tipo: 'conflitto', marc: true, accavalla: true, prev: p, cand: []} : {casa: true, prev: p}; }
    if (!fis(() => val(M, u, m))) return {casa: true, prev: p};
    return Math.abs(p - m.v) <= tolleranza(M, u, altre, m) ? {ok: true, prev: p} : {tipo: 'conflitto', marc: true, prev: p, cand: soloEsito ? [] : candidati(S, altre, m, u, null)}; }
  function valuta(S, m, soloEsito) { if (marc(S.M, m)) return valutaMarc(S, m, soloEsito); const {M} = S, st = S.st, altre = st.mis.filter(x => x !== m && !x.persa && !x.att && !marc(M, x)), u = solve(M, altre), p = val(M, u, m), fis = base(M, u, altre)(() => val(M, u, m));
    if (fis) { if (Math.abs(p - m.v) <= tolleranza(M, u, altre, m) || compatibile(M, u, altre, m)) return {ok: true, prev: p}; return {tipo: 'conflitto', prev: p, cand: candidati(S, altre, m, u, null)}; }
    // torna, ma solo ribaltando un lato (due stanze si accavallano): c'è un dente
    if (corti(M, solve(M, altre.concat([m])), 1) > corti(M, u, 1)) return {tipo: 'conflitto', accavalla: true, prev: p, cand: candidati(S, altre, m, u, null)};
    if (stretti(M, solve(M, altre.concat([m]))) > stretti(M, u)) return {tipo: 'conflitto', accavalla: true, setto: true, prev: p, cand: []};
    const f = m.v / p, nuovo = [m.A.a, m.A.b, m.B.a, m.B.b].some(k => M.W[k].j || !M.vivo[k]);   // la posizione di un dente appena creato è ancora da misurare, e un setto nello schizzo è messo a occhio: niente domande
    if (!nuovo && !(m.fili || []).some(f => M.W[f.k].t === 'S') && altre.filter(x => x.fili || [x.A.a, x.A.b, x.B.a, x.B.b].every(k => M.vivo[k])).length >= 3 && Math.abs(m.v - p) > 0.6 && (f < 0.77 || f > 1.3)) { const c = candidati(S, altre, m, u, Math.abs(m.v - p)); return {tipo: 'dubbio', prev: p, cand: c}; }
    return {ok: true, prev: p}; }
  // misura che non torna: quanto verrebbe dalle altre, solo se senza di lei la stanza chiude davvero (con due errori non si può dire)
  function verrebbe(S, m) { const {M} = S, altre = S.st.mis.filter(x => x !== m && !x.persa && !x.att).concat(marc(M, m) ? S.est : []), u = solve(M, altre); if (altre.some(x => x.st === m.st && Math.abs(val(M, u, x) - x.v) > 0.05)) return null;
    return val(M, u, m) > 0 && base(M, u, altre)(() => val(M, u, m)) ? val(M, u, m) : null; }
  function candidati(S, altre, m, u0, salto) { const {M} = S, tutte = altre.concat([m]), out = [], mr = new Set([M.run[m.A.a], M.run[m.A.b], M.run[m.B.a], M.run[m.B.b]]), stanza = S.rooms.find(r => [...r.rm.cor, ...spigoli(r.rm)].some(c => nome(M, c) === nome(M, m.A)));
    // dove arriva solo una ringhiera, senza cambiare stanza dentro casa, il dente è meno probabile che tra due stanze
    const dentroCasa = k => M.rooms.filter(r => !r.est && tratti(r).includes(k)).map(r => M.rooms.indexOf(r)).join(), attacco = tg => { const r = M.R[tg.r]; return M.N[r.nodi[tg.i + 1]].w.some(k => sott(M.W[k])) && dentroCasa(r.segs[tg.i]) === dentroCasa(r.segs[tg.i + 1]); };
    const mio = marc(M, m), prova = tg => { if (mio && !(M.fuori[M.R[tg.r].segs[tg.i]] && [tg.r, M.R.length].some(liberaMar(M, tg)))) return; const v = solve(M, tutte, tg); if (tutte.some(x => Math.abs(val(M, v, x, tg) - x.v) > TOL)) return; if (M.rooms.some(r => lati(M, v, r, tg).some(l => l.L < 0.05)) || stretti(M, v, tg)) return;
      const a = v[tg.r], b = v[M.R.length], n = M.R[tg.r].nodi[tg.i + 1], p = tg.mid ? mezzo(M, tg) : M.N[n].p, d = a.o ? (dot(p, [Math.cos(b.g), Math.sin(b.g)]) - b.d) - (dot(p, [Math.cos(a.g), Math.sin(a.g)]) - a.d) : a.d - b.d; if (Math.abs(d) < EPS + 0.005) return; if (a.o && Math.abs(a.g - b.g) > 0.06) return;
      if (salto && Math.abs(Math.abs(d) - salto) > 0.25 * salto) return;
      out.push({tg, u: v, d: Math.abs(d), segno: -Math.sign(d), p, est: esterno(M, tg), testo: descrivi(S, tg), vicino: mr.has(tg.r) ? 0 : 1, grado: tg.mid ? 2 : attacco(tg) ? 1 : 0}); };
    M.R.forEach((r, i) => { for (let k = 0; k + 1 < r.segs.length; k++) prova({r: i, i: k}); });
    if (stanza) mr.forEach(i => M.R[i].segs.forEach((k, j) => { if (stanza.rm.sides.some(s => s.segs.includes(k))) prova({r: i, i: j, mid: 0.5}); }));
    // muro di spessore diverso: solo se la differenza è da muro (fino a 40 cm)
    const p0 = val(M, u0, m); if (!mio && !salto && Math.abs(m.v - p0) <= 0.4) M.R.forEach((r, i) => { if (r.di !== undefined) return; const th0 = r.segs.map(k => M.W[k].th); for (const s of [1, -1]) { const d = s * Math.abs(m.v - p0); if (th0.some(t => t + d < 0.06 || t + d > 1)) continue; r.segs.forEach((k, j) => M.W[k].th = th0[j] + d); const v = solve(M, tutte), si = tutte.every(x => Math.abs(val(M, v, x) - x.v) <= TOL) && !M.rooms.some(q => lati(M, v, q).some(l => l.L < 0.05)); r.segs.forEach((k, j) => M.W[k].th = th0[j]);
      if (si) { const k = r.segs[0], chi = [...new Set(r.segs.flatMap(k => stanzeDi(S, k).map(x => x.nome)))]; out.push({sp: Math.round((th0[0] + d) * 100) / 100, r: i, u: v, d: Math.abs(d), p: mezzo(M, {r: i, i: r.segs.length >> 1}), testo: 'Spessore ' + (th0[0] + d).toFixed(2).replace('.', ',') + ' invece di ' + th0[0].toFixed(2).replace('.', ',') + ': muro di ' + chi.slice(0, 4).join(' / '), vicino: 2, grado: 0, tg: {}}); } } });
    return out.sort((a, b) => a.vicino - b.vicino || a.grado - b.grado || (b.est ? 1 : 0) - (a.est ? 1 : 0) || a.d - b.d); }
  const mezzo = (M, tg) => { const w = M.W[M.R[tg.r].segs[tg.i]], a = M.N[w.a].p, b = M.N[w.b].p; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const stanzeDi = (S, k) => S.rooms.filter(r => tratti(r.rm).includes(k));
  const esterno = (M, tg) => { const k = M.R[tg.r].segs[tg.i]; return !sott(M.W[k]) && M.rooms.filter(r => !r.est && tratti(r).includes(k)).length < 2; };
  function descrivi(S, tg) { const {M} = S, r = M.R[tg.r], k = r.segs[tg.i], A = stanzeDi(S, k), I = A.filter(r => !r.est), est = I.length < 2; let q = 'Muro';   // un balcone o un marciapiede dietro non fa della facciata un tramezzo
    if (sott(M.W[k])) q = M.W[k].t === 'W' ? 'Ringhiera' : 'Superficie'; else if (est && A[0]) { const c = centro((I[0] || A[0]).P0), d = dot(sub(M.N[M.W[k].a].p, c), r.n); q = r.o ? 'Facciata obliqua' : M.W[k].H ? (d > 0 ? 'Facciata in basso' : 'Facciata in alto') : (d > 0 ? 'Facciata a destra' : 'Facciata a sinistra'); } else q = r.o ? 'Tramezzo obliquo' : 'Tramezzo';
    if (tg.mid) return q + ', a metà ' + A.map(r => r.nome).join(' / '); const B = stanzeDi(S, r.segs[tg.i + 1]), a = A.filter(x => !B.includes(x)), b = B.filter(x => !A.includes(x)); return q + ', tra ' + (a.length ? a : A).map(x => x.nome).join(' / ') + ' e ' + (b.length ? b : B).map(x => x.nome).join(' / '); }

  // porta lo schizzo sulle posizioni calcolate; con un taglio crea il dente come muro vero
  function riporta(S, u, tg) { const {M} = S, st = S.st, walls = []; M.filo();   // chi chiama può aver cambiato gli spessori: gli spigoli da scrivere sono quelli nuovi
    const n0 = tg && !tg.mid ? M.R[tg.r].nodi[tg.i + 1] : -1; let pa, pb;
    const tipi = tg ? M.R[tg.r].segs.slice(tg.i, tg.i + 2).map(k => M.W[k].t) : [], largo = tipi.includes('P') ? 'P' : tipi.includes('T') ? 'T' : tipi[0];
    if (n0 >= 0) { pa = capo(M, u, M.R[tg.r].segs[tg.i], n0, tg); pb = capo(M, u, M.R[tg.r].segs[tg.i + 1], n0, tg); }
    // tutti i muri di un nodo finiscono nello stesso punto (sul muro che ci passa, se c'è): così restano collegati anche se le loro linee non si incontrano in un punto solo
    const nodo = n => { const w = M.N[n].w; return capo(M, u, w.find(k => w.some(j => j !== k && M.run[j] === M.run[k])) ?? w[0], n, tg); }, linea_ = (k, n) => { const l = u[linea(M, k, n, tg)]; return [l.d, l.g]; };
    M.W.forEach((w, k) => { const e = [w.a, w.b].map(n => { if (n === n0 && M.run[k] !== tg.r) { const f = capo(M, u, k, M.altro(k, n), tg); return dist(f, pa) < dist(f, pb) ? pa : pb; } return n === n0 ? capo(M, u, k, n, tg) : nodo(n); });
      if (tg && tg.mid && k === M.R[tg.r].segs[tg.i]) { const na = M.R[tg.r].nodi[tg.i], nb = M.altro(k, na), a = nodo(na), b = nodo(nb), A = asse(M, u, k, na, tg), B = asse(M, u, k, nb, tg), c = [a[0] + (b[0] - a[0]) * tg.mid, a[1] + (b[1] - a[1]) * tg.mid], pr = X => { const d = X.d - dot(c, X.n); return [c[0] + d * X.n[0], c[1] + d * X.n[1]]; }; const x = pr(A), y = pr(B); walls.push({a, b: x, t: w.t, o: w.o, f: w.off, id: w.id, pa: w.pa, sp: w.sp, l: linea_(k, na)}, {a: x, b: y, t: w.t, o: w.o, j: 1}, {a: y, b, t: w.t, o: w.o, f: w.off, id: w.o ? undefined : w.id, pa: w.pa, sp: w.sp, l: linea_(k, nb)}); return; }
      walls.push({a: e[0], b: e[1], t: w.t, o: w.o, f: w.off, j: w.j, id: tg && w.o && M.run[k] === tg.r && M.R[tg.r].segs.indexOf(k) > tg.i ? -1 : w.id, pa: w.pa, sp: w.sp, l: linea_(k, w.a)}); });
    const nid = 1 + Math.max(0, ...walls.map(w => w.id || 0)); walls.forEach(w => { if (w.id === -1) w.id = nid; });
    if (n0 >= 0) walls.push({a: pa, b: pb, t: largo, o: M.R[tg.r].o && Math.min(Math.abs(pa[0] - pb[0]), Math.abs(pa[1] - pb[1])) > 1e-6, j: 1});
    const lungo = () => walls.forEach(w => { if (w.l) w.l[2] = dist(w.a, w.b); }); lungo();
    // un calcolo sballato (misure che non stanno insieme, lati ribaltati) non deve rovinare lo schizzo: se le stanze non restano le stesse i muri tengono la posizione che avevano
    const stanze = M => JSON.stringify(M.rooms.map(r => contorni(r).map(x => x.sides.map(s => [s.s, s.segs])))); if (!tg && stanze(build(Object.assign({}, st, {walls}))) !== stanze(M)) { st.walls = M.W.map((w, k) => Object.assign(walls[k], {a: M.N[w.a].p, b: M.N[w.b].p, l: [M.R[M.run[k]].d, M.R[M.run[k]].g]})); lungo(); return st; }
    st.mis.forEach(m => { if (m.persa) return; [m.P, m.Q] = dove(M, u, m, tg); });
    const zz = (st.ap || []).map(o => apertura(M, u, o, tg)); (st.par || []).forEach(p => { if (!p.persa) [p.a, p.b].forEach(r => { if (r.P) r.P = pt(M, u, r.A, tg); }); });
    // se il dente sposta proprio il punto fermo, il compito passa allo spigolo più vicino che non si muove: si sposta solo la parte scelta
    const f = st.fermo; if (f && f.A) { const v0 = iniziali(M), va = c => dist(pt(M, u, c, tg), pt(M, v0, c)); if (tg && va(f.A) > 1e-6) { const c = M.rooms.flatMap(r => r.cor).filter(c => va(c) < 1e-6).sort((a, b) => dist(pt(M, v0, a), f.P) - dist(pt(M, v0, b), f.P))[0]; if (c) { f.A = c; f.Q = pt(M, S.u, c); } } f.P = pt(M, u, f.A, tg); }
    zz.forEach((z, i) => { if (z) st.ap[i].q = z.c; });
    st.walls = walls;
    (st.nomi || []).forEach((n, i) => { if (M.rooms[i]) n.p = centro(poli(M, u, M.rooms[i].pieno || M.rooms[i], tg), M.rooms[i].buchi.map(b => poli(M, u, b, tg))); }); return st; }
  // cancella il pezzo di muro k con le sue porte e finestre e le loro parziali; quelle degli altri pezzi non si spostano
  function togliMuro(S, k) { const {st} = S, via = new Set((st.ap || []).filter(o => (apertura(S.M, S.u, o) || {}).k === k).map(o => o.id)); riporta(S, S.u); st.walls.splice(k, 1); if (!via.size) return st;
    st.ap = st.ap.filter(o => !via.has(o.id)); st.par = (st.par || []).filter(p => !via.has(p.a.ap) && !via.has(p.b.ap)).sort((a, b) => !!a.nt - !!b.nt); return st; }
  const riprova = st => { for (let g = 0; g < 9; g++) { const S = calcola(st), m = st.mis.find(m => m.att && !m.persa && valuta(S, m).ok); if (!m) return S; delete m.att; } return calcola(st); };   // una misura in attesa entra appena torna
  return {marc, contorni, fili, dove, accosta, dritta, togliMuro, distanza, centro, misura, apertura, dente, applica, asse, build, calcola, solve, valuta, verrebbe, riporta, riprova, val, pt, dist, sub, dot, len, norm, suSeg, inc, dentro, area, nome, verso, TOL};
})();
if (typeof module !== 'undefined') module.exports = Cuore;
