// Penna, dito e tasti veri (CDP) per le prove dei comandi: node prova-scrivi.js <a|b|c|d|e|f>
const {chromium} = require('C:/Users/Admin/Desktop/Rilievo GitHub/node_modules/playwright'), path = require('path'), fs = require('fs');
module.exports = async (file = 'index.html') => {
  const b = await chromium.launch(), ctx = await b.newContext({viewport: {width: 1280, height: 800}, hasTouch: true}), p = await ctx.newPage(), errs = [], x = {b, p, errs, rosse: 0};
  // la pagina bloccata in un ciclo non deve bloccare la prova
  setTimeout(() => { console.log('ROTTA tempo scaduto, ultimo passo: ' + x.passo); b.close().catch(() => 0); setTimeout(() => process.exit(1), 1500); }, +process.env.MAX || 100000).unref();
  p.on('pageerror', e => errs.push(e.stack.slice(0, 500))); p.on('dialog', d => d.accept());
  const cdp = await ctx.newCDPSession(p), url = 'file:///' + path.resolve(__dirname, file).replace(/\\/g, '/').replace(/ /g, '%20'), ev = (f, a) => p.evaluate(f, a);
  x.ev = ev; x.pausa = ms => p.waitForTimeout(ms); x.esito = (ok, t) => { if (!ok) x.rosse++; console.log((ok ? 'OK   ' : 'ROTTA ') + t); };
  // un dito entro 350 ms dalla penna vale come palmo (mano.js): qui si aspetta, come farebbe la mano; Date.now() lo segna x.penna
  x.dito = async (X, Y) => { const m = 400 - (Date.now() - (x.tp || 0)); if (m > 0) await x.pausa(m); await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: X, y: Y}]}); await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await x.pausa(25); };
  const mano = async (type, X, Y, giu) => cdp.send('Input.dispatchMouseEvent', {type, x: X, y: Y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: giu ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'pen'});
  x.penna = async pts => { await mano('mousePressed', ...pts[0], 1); for (let i = 1; i < pts.length; i++) { const n = Math.max(3, Math.ceil(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / 12)); for (let k = 1; k <= n; k++) await mano('mouseMoved', pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k / n, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k / n, 1), x.lento && await x.pausa(x.lento); if (x.lento) { await x.pausa(230); await mano('mouseMoved', ...pts[i], 1); } } await mano('mouseReleased', ...pts[pts.length - 1], 0); x.tp = Date.now(); await x.pausa(20); };
  // eventi singoli per palmo e pressione: penna(tipo, x, y, forza) e tocchi [id, x, y]
  x.pen = (type, X, Y, force = .5) => cdp.send('Input.dispatchMouseEvent', {type, x: X, y: Y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force});
  x.tocca = (type, ...t) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: t.map(([id, x, y]) => ({id, x, y}))});
  // un punto del cuore (y verso il basso) sullo schermo: l'origine dell'app si sposta mentre si disegna
  x.sch = q => ev(q => { const r = document.querySelector('#svg').getBoundingClientRect(); return q.map(a => { const z = Ponte.A(Object.assign(piano(), {cuo: piano().cuo || [0, 0]}), a); return [r.left + SX(z[0]), r.top + SY(z[1])]; }); }, q);
  // un tratto col dito vero: trema = px di tremolio
  let seme = 7; const rnd = () => (seme = seme * 16807 % 2147483647) / 2147483647 - .5;
  x.tira = async pts => { const t = (type, q) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: q ? [{x: q[0] + rnd() * 2 * (x.trema || 0), y: q[1] + rnd() * 2 * (x.trema || 0)}] : []}); await t('touchStart', pts[0]);
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(4, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12)); for (let k = 1; k <= n; k++) { await t('touchMove', [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); if (x.lento) await x.pausa(x.lento); } }
    // fermo un attimo: alzato in corsa, il browser di prova non dà il clic al tocco dopo (anche su una pagina vuota)
    await x.pausa(50); await t('touchMove', pts[pts.length - 1]); await x.pausa(50); if (x.prima) await x.prima(); await t('touchEnd'); await x.pausa(30); };
  x.muro = async pts => (x.passo = 'muro ' + pts) && (x.col === 'dito' ? x.tira : x.penna)(await x.sch(pts));
  x.premi = async (sel, nth = 0) => { x.passo = 'premi ' + sel; const l = p.locator(sel).nth(nth); await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox(); if (!r) throw Error('non si vede ' + sel); await x.dito(r.x + r.width / 2, r.y + r.height / 2); await x.pausa(60); };
  // sceglie un comando della barra come farebbe la mano: gruppo, poi voce
  x.comando = async sel => { if (await ev(s => document.querySelector(s).classList.contains("on"), sel)) return; if (await p.locator(sel).first().isVisible()) return x.premi(sel); const g = await ev(s => document.querySelector(s).closest('.tg').dataset.g, sel); await x.premi(`.tg[data-g="${g}"] [data-fly]`); if (await p.locator(sel).first().isVisible()) await x.premi(sel); };
  x.scrivi = async v => { for (const c of String(v).replace('.', ',')) await x.premi(`#inl [data-k="${c}"]`); await x.premi('#inl [data-k="ok"]'); };
  // tocca il numero in pianta di una casella (hb); se non c'è spazio per scriverla avvicina la vista su di lei
  x.casella = async (hb, v) => { const k = await ev(hb => hbKey(hb), /pd|lift/.test(hb.kind) ? hb : {...hb, kind: 'c'}); let q = null;
    for (const s of [0, 70, 110, 170]) { q = await ev(([k, s, hb]) => { if (s) { const i = /pd|lift/.test(hb.kind) ? pdVoci().filter(v => hbKey(v.hb) === k).map(v => [v.a, v.face])[0] : Scrivi.posto(hb); ui.view.s = s; ui.view.x = i[0] - ui.W / 2 / s; ui.view.y = i[1] - ui.H / 2 / s; draw(); } const z = ui.pbb.find(b => /^(c|pd|lift)$/.test(b.hb.kind) && hbKey(b.hb) === k); if (!z) return null; const r = document.querySelector('#svg').getBoundingClientRect(), c = [z.box[0] + z.box[2] / 2, z.box[1] + z.box[3] / 2], t = boxAt(c); return t && hbKey(t) === k && c[0] > 5 && c[1] > 5 && c[0] < ui.W - 5 && c[1] < ui.H - 5 ? [r.left + c[0], r.top + c[1]] : null; }, [k, s, hb]); if (q) break; }
    if (!q) { x.esito(false, 'casella non raggiungibile ' + k); return false; } await x.dito(...q); if (!await p.locator('#inl').count()) { x.esito(false, 'non si apre ' + k); return false; } if (v === undefined) return true; await x.scrivi(v); return true; };
  x.foto = async n => { fs.mkdirSync(path.join(__dirname, 'foto'), {recursive: true}); await p.screenshot({path: path.join(__dirname, 'foto', n + '.png')}); };
  x.adatta = async () => x.premi('#bFit');
  const carica = async () => { await p.addScriptTag({path: path.join(__dirname, 'case.js')}); await ev(() => {
    window.C = Cuore;
    Scrivi.posto = hb => { if (hb.t === 'l') { const r = Ponte.S.rooms.find(r => r.nome === hb.r), l = Scrivi.giri(r)[hb.f].lati[hb.i]; return Ponte.A(piano(), [(l.P[0] + l.Q[0]) / 2, (l.P[1] + l.Q[1]) / 2]); } if (hb.t === 'w' || hb.t === 'p') { const id = hb.ap || hb.a.ap || hb.b.ap, o = piano().cuore.ap.find(o => o.id === id); return Ponte.A(piano(), C.apertura(Ponte.S.M, Ponte.S.u, o).c); } const r = Ponte.S.rooms.find(r => r.nome === hb.r) || Ponte.S.rooms[0]; return Ponte.A(piano(), r.c); };
    // guardia: chi scrive di nascosto sui muri che il ponte rifà (lo stato del cuore non cambia ma il disegno sì)?
    window.furti = []; const s0 = Ponte.sync, imp = pl => JSON.stringify([pl.walls.map(w => [w.id, w.a, w.b, w.tipo, w.sp, w.filo, w.dm, w.mis, (w.ap || []).filter(a => a.cu).map(a => [a.cu, a.l, a.d])]), pl.fm, pl.nodes]), cu = pl => JSON.stringify([pl.cuore.walls, pl.cuore.mis.map(m => [m.v, m.att]), pl.cuore.th, pl.cuore.par.map(p => p.v), Ponte.veri(pl.cuore).map(o => [o.id, o.w, o.q, o.lp])]); let u = null;
    Ponte.sync = pl => { if (u && u.pl === pl && u.c === cu(pl) && u.i !== imp(pl)) furti.push(new Error().stack.split('\n').slice(2, 6).join(' < ')); s0(pl); };
    const d0 = Ponte.dopo; Ponte.dopo = pl => { d0(pl); u = {pl, c: cu(pl), i: imp(pl)}; };
    // disegno dell'app contro il cuore
    window.confronta = () => { const pl = piano(), S = Ponte.S, g = geometry(pl), v = g.walls.flatMap(w => w.pts), o = {area: 0, spigoli: 0, aperture: 0, manca: 0};
      S.rooms.forEach(r => { const c = G.comps[g.compAt(...Ponte.A(pl, r.c))]; if (!c) { o.manca++; return; } o.area = Math.max(o.area, Math.abs(c.area - r.area)); r.P.forEach((q, j) => { const a = Ponte.A(pl, q), n = r.P.length, U = r.P[(j + n - 1) % n], Z = r.P[(j + 1) % n], w = Math.max(C.dist(U, Z), .01); if (Math.abs((q[0] - U[0]) * (Z[1] - U[1]) - (q[1] - U[1]) * (Z[0] - U[0])) / w < .005) return; o.spigoli = Math.max(o.spigoli, Math.min(...v.map(p => Math.hypot(p[0] - a[0], p[1] - a[1])))); }); });
      Ponte.veri(pl.cuore).forEach(z => { const a = C.apertura(S.M, S.u, z), q = g.ops.find(q => q.ap.cu === z.id); if (!a || !q) { o.manca++; return; } const A = Ponte.A(pl, a.c), k = q.q ? [0, 1].map(i => q.q.reduce((s, p) => s + p[i], 0) / q.q.length) : [(q.c[0] + q.c[2]) / 2, (q.c[1] + q.c[3]) / 2]; o.aperture = Math.max(o.aperture, Math.hypot(A[0] - k[0], A[1] - k[1])); });
      ['area', 'spigoli', 'aperture'].forEach(k => o[k] = +o[k].toFixed(4)); return o; }; window.buono = c => !c.manca && c.area < .011 && c.spigoli < .011 && c.aperture < .011;
    window.stz = n => Ponte.S.rooms.find(r => r.nome === n); window.latoHb = (n, l) => { const r = stz(n), x = Case.lato(Ponte.S, n, l); return {kind: 'c', t: 'l', r: n, f: 0, i: r.lati.indexOf(x)}; };
    window.chi = p => { const r = Ponte.S.rooms.find(r => C.dentro(p, r.P)); return r && r.nome; };
  }); };
  x.carica = carica;
  // toccando la scheda o «Disegna da zero» si è già a schermo intero: lì #bFull è «Esci»
  x.pieno = async () => { if (!await ev(() => ui.full)) await x.premi('#bFull'); };
  x.nuovo = async (P, T) => { await ev(() => { if (typeof R === 'object') R.unexp = false; }).catch(() => 0); await p.goto(url); await ev(() => localStorage.clear()); await p.reload(); await x.pausa(300); await carica(); await x.premi('#bNew'); await x.premi('button[data-pdis="0"]'); await ev(([P, T]) => { R.P = P; R.T = T; recompute(); }, [P, T]); await x.pieno(); await x.pausa(150); };
  x.ricarica = async () => { await ev(() => save(false)); await x.pausa(900); await p.reload(); await x.pausa(500); await carica(); await ev(() => vai('pianta')); await x.pausa(200); await x.pieno(); };
  x.fine = async () => { const f = await ev(() => furti); x.esito(!f.length, 'nessun comando scrive di nascosto sui muri ' + [...new Set(f)].slice(0, 3)); x.esito(!errs.length, 'nessun errore nella pagina ' + errs.slice(0, 2)); await b.close(); console.log(x.rosse ? x.rosse + ' PROVE ROTTE' : 'TUTTE OK'); process.exitCode = x.rosse ? 1 : 0; };
  return x;
};
