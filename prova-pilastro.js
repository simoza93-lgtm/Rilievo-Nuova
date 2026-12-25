// Distanza del pilastro da qualunque muro della stanza: resta nella sua stanza, alla distanza scritta, anche quando le stanze cambiano misura.   node prova-pilastro.js
const apri = require('./aiuti-cdp.js');
(async () => { const x = await apri(); await x.nuovo('0,30', '0,10');
  const prova = (stanza, ax, s) => x.ev(([nome, ax, s]) => { const w = Case.w, pl = piano(); Object.assign(pl, {walls: [], nodes: [], rooms: [], pil: []}).cuore = Object.assign(Scrivi.nuovo(), {th: {P: .3, T: .1}, nomi: [{n: 'A', p: [2, 2]}, {n: 'B', p: [7, 2]}], walls: [['P', [0, 0], [9, 0]], ['P', [9, 0], [9, 5]], ['P', [9, 5], [0, 5]], ['P', [0, 5], [0, 0]], ['T', [4.5, 0], [4.5, 5]]].map(a => w(...a))}); recompute(); update(true);
    for (const [r, l, v] of [['A', 'N', '4,00'], ['A', 'W', '4,70'], ['B', 'N', '4,20'], ['B', 'W', '4,70']]) { const g = Ponte.S.rooms.find(q => q.nome === r); const j = g.lati.findIndex(q => { const m = [(q.P[0] + q.Q[0]) / 2 - g.c[0], (q.P[1] + q.Q[1]) / 2 - g.c[1]]; return l === 'N' ? m[1] < -1 : m[0] < -1; }); Scrivi.scrivi({kind: 'c', t: 'l', r, f: 0, i: j}, v); } update(true);
    const cc = () => G.comps.find(c => c.rec && c.rec.cn === nome).bbox, b = cc(), q = {id: uid(), f: 'r', a: '0,30', b: '0,30', x: b[0] + 1, y: b[1] + 1}; pl.pil = [q]; anchorStair(pl, q, false); update(true);
    const i = ax === 'x' ? 0 : 1, dist = () => { const k = pilBox(piano().pil[0]), c = cc(); return +(s > 0 ? k[i] - c[i] : c[i + 2] - k[i + 2]).toFixed(3); };
    setPilDist(piano().pil[0], ax, s, '1,40'); update(true); const uno = dist(); update(true); recompute(); const due = dist();
    // la stanza A si allarga di 0,50: tutto si sposta, la distanza presa no
    const g = Ponte.S.rooms.find(q => q.nome === 'A'), j = g.lati.findIndex(q => (q.P[1] + q.Q[1]) / 2 - g.c[1] < -1); Scrivi.scrivi({kind: 'c', t: 'l', r: 'A', f: 0, i: j}, '4,50'); update(true); const tre = dist(); return [uno, due, tre]; }, [stanza, ax, s]);
  for (const st of ['A', 'B']) for (const [ax, s, dove] of [['x', 1, 'sinistra'], ['x', -1, 'destra'], ['y', 1, 'sotto'], ['y', -1, 'sopra']]) { const r = await prova(st, ax, s).catch(e => [e.message.slice(0, 200)]); x.esito(r.length === 3 && r.every(d => Math.abs(d - 1.4) < .005), `stanza ${st}, 1,40 da ${dove}: ${r.join(' · ')}`); }
  await x.fine(); })().catch(e => { console.log('CRASH', e.stack.slice(0, 500)); process.exit(1); });
