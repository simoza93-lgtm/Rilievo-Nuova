// Le tre case di prova (misure e denti veri copiati da ../prove.js; la obliqua è la stessa pianta della parte 12)
// Nel browser: Case.gotter(), Case.obliqua(), Case.catena(). In Node: require('./case.js')(Cuore).
const faiCase = C => {
  const w = (t, a, b, o) => ({a, b, t, o: !!o}), ha = (...n) => t => n.every(x => t.includes(x));
  const lato = (S, c, l) => { const r = S.rooms.find(r => r.nome === c); if (!r) return null; const f = x => { const m = [(x.P[0] + x.Q[0]) / 2, (x.P[1] + x.Q[1]) / 2], H = Math.abs(x.Q[0] - x.P[0]) > Math.abs(x.Q[1] - x.P[1]); return (l === 'N' || l === 'S') !== H ? 1e9 : l === 'N' ? m[1] : l === 'S' ? -m[1] : l === 'W' ? m[0] : -m[0]; }; return r.lati.slice().sort((a, b) => f(a) - f(b))[0]; };
  const Q = {cam1: [2.4, 2.3], bagno1: [5.3, 2.3], cam2: [7.8, 3], cucina: [10.7, 3], rip: [1.8, 5], dis: [4.4, 5], cam3: [2.4, 8], bagno2: [5.3, 8.4], sogg: [9.2, 8]};
  const vere = {cam1: 14.02, bagno1: 7.33, cam2: 14.09, cucina: 14.86, rip: 3.64, dis: 6.44, cam3: 9.21, bagno2: 5.15, sogg: 29.96};
  const sa = [ha('sinistra, tra', 'rip', 'cam3'), ha('Tramezzo, tra', 'cam2', 'sogg'), ha('basso, tra', 'bagno2', 'sogg'), ha('basso, a metà', 'sogg')];
  const gotter = () => ({th: {P: .48, T: .11}, mis: [], ap: [], par: [], nomi: Object.entries(Q).map(([n, p]) => ({n, p})), walls: [['P', [.24, .24], [12.4, .24]], ['P', [12.4, .24], [12.4, 10]], ['P', [12.4, 10], [.24, 10]], ['P', [.24, 10], [.24, .24]], ['T', [4.32, .24], [4.32, 4.23]], ['T', [.24, 4.23], [6.41, 4.23]], ['T', [6.41, .24], [6.41, 10]], ['T', [9.25, .24], [9.25, 5.7]], ['T', [6.41, 5.7], [12.4, 5.7]], ['T', [.24, 5.75], [4.36, 5.75]], ['T', [3.13, 4.23], [3.13, 5.75]], ['T', [4.36, 5.75], [4.36, 10]], ['T', [4.36, 6.85], [6.41, 6.85]]].map(x => w(...x))});
  const MIS = [['cam1', 'N', 3.79], ['cam1', 'W', 3.70], ['bagno1', 'N', 1.98], ['bagno1', 'W', 3.70], ['cam2', 'N', 2.73], ['cam2', 'E', 5.16], ['cucina', 'N', 2.88], ['cucina', 'E', 5.16], ['rip', 'N', 2.60], ['rip', 'W', 1.40], ['dis', 'N', 3.17], ['dis', 'E', 2.51], ['dis', 'S', 1.80], ['dis', 'W', 1.40], ['cam3', 'N', 2.32], ['cam3', 'W', 3.97], ['bagno2', 'S', 1.80], ['bagno2', 'W', 2.86], ['sogg', 'N', 5.87], ['sogg', 'W', 5.52], ['sogg', 'E', 4.02], ['sogg', 'S', 4.24]];
  // una misura come la scrive la pagina: se non torna si sceglie il muro col dente (sa); passo() è chiamato dopo ogni modifica di st
  function scrivi(st, m, sa, passo) { let S = C.calcola(st); st.mis.push(m); const coda = [m]; let denti = 0;
    for (let g = 0; g < 8 && coda.length; g++) { const x = coda.shift(), e = C.valuta(S, x); if (e.ok) { delete x.att; S = C.calcola(st); passo(); continue; }
      const k = e.cand.find(k => sa.some(f => f(k.testo))); let nuovo = false;
      if (k) { C.applica(S, k); denti++; delete x.att; nuovo = true; } else if (aMano(S, x)) { denti++; x.att = true; nuovo = true; } else if (e.tipo === 'conflitto') x.att = true;
      if (nuovo) passo('dente'); S = C.riprova(st); passo(); if (nuovo) coda.push(...st.mis.filter(m => m.att && !m.persa)); }
    return denti; }
  // rilievo completo della Gotter, con i lati in più del disimpegno (tramezzo sfalsato) chiesti alla fine
  function rilievoGotter(st, passo, err = () => 0) { let denti = 0; const via = (S, x, v) => { denti += scrivi(st, C.misura(S, x.m, +(v + err()).toFixed(3)), sa, passo); };
    for (const [c, l, v0] of MIS) { let S = C.calcola(st), x = lato(S, c, l), v = v0; if (c === 'dis' && l === 'E' && S.rooms.find(r => r.nome === 'dis').lati.length === 8) v = 1.35;
      if (c === 'sogg' && l === 'S') { if (S.rooms.find(r => r.nome === 'sogg').lati.length === 4 && aMano(S, x.m)) { denti++; passo('dente'); S = C.calcola(st); passo(); }
        x = S.rooms.find(r => r.nome === 'sogg').lati.filter(x => Math.abs(x.P[1] - x.Q[1]) < .01).sort((a, b) => a.P[1] - b.P[1]).slice(1).sort((a, b) => Math.min(a.P[0], a.Q[0]) - Math.min(b.P[0], b.Q[0]))[0]; }
      via(S, x, v); }
    const V = [3.17, 1.35, .15, 1.16, 1.80, 1.11, 1.22, 1.40]; for (let g = 0; g < 8; g++) { const S = C.calcola(st), d = S.rooms.find(r => r.nome === 'dis'), n = 8; if (d.ok || d.lati.length !== 8) break;
      const i0 = d.lati.map((x, i) => [i, x.P[1] + x.Q[1] + (Math.abs(x.P[1] - x.Q[1]) < .01 ? 0 : 99)]).sort((a, b) => a[1] - b[1])[0][0], av = d.lati[i0].Q[0] > d.lati[i0].P[0], a = i => d.lati[(i0 + (av ? i : n - i)) % n], i = [1, 6, 2, 3, 5, 0, 4, 7].find(i => !a(i).det); if (i === undefined) break; via(S, a(i), V[i]); }
    return denti; }
  function aMano(S, x) { const r = S.rooms.find(r => r.nome === 'sogg'); if (!r || x.st && x.st !== 'sogg' || r.lati.length !== 4 || !r.lati.some(l => l.m.A === x.A || l.m.B === x.A || l.m.A === x.B)) return false;
    const k = lato(S, 'sogg', 'S').m.k, w = S.M.W[k], a = S.M.N[w.a].p[0] < S.M.N[w.b].p[0]; C.dente(S, k, a ? .7 : .3, a ? w.a : w.b, Math.sign(S.M.R[S.M.run[k]].n[1])); return true; }
  // casa obliqua: pianta vera e schizzo storto di ±20 cm, poi tutti i lati e le diagonali finché serve
  function obliqua(sem = 1) { const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
    const V = {A: [367.7, 84.45], B1: [837.55, 84.45], C: [837.55, 591.55], D: [558.2, 591.55], E: [398, 767], F: [153, 551]};
    const k = v => [v[0] / 55, v[1] / 55], su = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], {A, B1, C: CC, D, E, F} = V, x = (p, q, y) => su(p, q, (y - p[1]) / (q[1] - p[1]));
    const t1 = [583, 84.45], t1b = [583, 312], W = x(A, F, 312), p5 = x(A, F, 385), p6 = x(A, F, 455), h = [461, 312], g = [461, 372], kk = su(F, E, .72), i5 = su(g, kk, .28), i6 = su(g, kk, .5), c1 = [558.2, 312], c2 = [558.2, 373], e3 = [837.55, 373];
    const seg = [['P', A, B1], ['P', B1, CC], ['P', CC, D], ['P', D, E, 1], ['P', E, F, 1], ['P', F, A, 1], ['T', t1, t1b], ['T', W, t1b], ['T', c1, D], ['T', c2, e3], ['T', p5, i5, 1], ['T', p6, i6, 1], ['T', h, g], ['T', g, kk, 1]];
    const vero = {th: {P: .42, T: .1}, mis: [], nomi: [], ap: [], par: [], walls: seg.map(([t, a, b, o]) => w(t, k(a), k(b), o))};
    const jit = new Map(), mv = p => { const q = p.join(); if (!jit.has(q)) jit.set(q, [(rnd() - .5) * .4, (rnd() - .5) * .4]); return jit.get(q); };
    const pos = new Map([A, B1, CC, D, E, F].map(p => [p.join(), k(p).map((c, i) => c + mv(p)[i])])), G = p => pos.get(p.join()); G(B1)[1] = G(A)[1]; G(CC)[0] = G(B1)[0]; G(D)[1] = G(CC)[1];
    const Sx = (a, b, p) => su(G(a), G(b), C.dist(a, p) / C.dist(a, b)), M = (p, q) => pos.set(p.join(), q); M(t1, [k(t1)[0] + .1, G(A)[1]]); M(W, Sx(A, F, W)); M(t1b, [G(t1)[0], G(W)[1]]); M(p5, Sx(A, F, p5)); M(p6, Sx(A, F, p6)); M(h, [k(h)[0] - .1, G(W)[1]]); M(g, [G(h)[0], k(g)[1] + .1]); M(kk, Sx(F, E, kk)); M(i6, su(G(g), G(kk), .5)); M(i5, su(G(g), G(kk), .28)); M(c1, [G(D)[0], G(W)[1]]); M(c2, [G(D)[0], k(c2)[1] - .12]); M(e3, [G(B1)[0], G(c2)[1]]);
    return {vero, st: {th: {P: .42, T: .1}, mis: [], nomi: [], ap: [], par: [], walls: seg.map(([t, a, b, o]) => w(t, G(a), G(b), o))}}; }
  // tutte le misure della casa obliqua nell'ordine della prova 12
  function misuraObliqua({vero, st}, passo, err = () => 0) { const SV = C.calcola(vero); let S = C.calcola(st); const coppia = S.rooms.map(r => SV.rooms.slice().sort((a, b) => C.dist(a.c, r.c) - C.dist(b.c, r.c))[0]);
    const sc = m => { scrivi(st, m, [], passo); S = C.calcola(st); };
    for (let z = 0; z < S.rooms.length; z++) { const v = coppia[z], n = v.lati.length; let off = 0, b = 1e9; for (let o = 0; o < n; o++) { let s = 0; for (let j = 0; j < n; j++) s += C.dist(S.rooms[z].P[j], v.P[(j + o) % n]); if (s < b) { b = s; off = o; } }
      for (let j = 0; j < n && !S.rooms[z].ok; j++) { const a = S.rooms[z].lati[j]; if (!a.det) sc(C.misura(S, a.m, v.lati[(j + off) % n].L + err())); }
      for (const i of [0, 1]) for (let d = i + 2; d < n && !S.rooms[z].ok; d++) { if (!i && d === n - 1) continue; const P = S.rooms[z]; sc(C.misura(S, {diag: true, A: P.rm.cor[i], B: P.rm.cor[d]}, C.dist(v.P[(i + off) % n], v.P[(d + off) % n]) + err())); } }
    return coppia.map(c => c.area); }
  // stanza grande a sinistra e due a destra (prova-porte.js)
  const catena = () => ({th: {P: .3, T: .1}, mis: [], ap: [], par: [], nomi: [{n: 'A', p: [2, 3]}, {n: 'B', p: [7, 1]}, {n: 'C', p: [7, 5]}], walls: [['P', [0, 0], [9, 0]], ['P', [9, 0], [9, 7.3]], ['P', [9, 7.3], [0, 7.3]], ['P', [0, 7.3], [0, 0]], ['T', [5, 0], [5, 7.3]], ['T', [5, 2.5], [9, 2.5]]].map(x => w(...x))});
  return {w, lato, rilievoGotter, vere, sa, gotter, MIS, scrivi, obliqua, misuraObliqua, catena};
};
if (typeof module !== 'undefined') module.exports = faiCase; else window.Case = faiCase(Cuore);
