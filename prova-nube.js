// Salvataggio online: tablet che invia, PC che guarda. Firebase è finto (stessi nomi della libreria vera), le regole dei due account sono imitate.
// node prova-nube.js
const {chromium} = require('./trova-playwright.js'), http = require('http'), fs = require('fs'), path = require('path');
const TIPI = {html:'text/html', js:'text/javascript', png:'image/png', webmanifest:'application/json'}, SCRIVE = 'tablet@prova.test', LEGGE = 'pc@prova.test';
const db = new Map(); let giu = false, scritture = [], lento = 0;
const srv = http.createServer((q, r) => {
  if (q.url === '/_fb') { let t = ''; q.on('data', d => t += d).on('end', async () => { const m = JSON.parse(t), no = c => { r.writeHead(c); r.end(); };
      if (lento) await new Promise(ok => setTimeout(ok, lento));
      if (giu) return q.socket.destroy(); if (![SCRIVE, LEGGE].includes(m.chi) || (m.op === 'scrivi' && m.chi !== SCRIVE)) return no(403);
      if (m.op === 'scrivi') { if (m.l.some(([, o]) => o && o.length > 1398000)) return no(400); m.l.forEach(([p, o]) => { scritture.push(p); if (o) db.set(p, o); else db.delete(p); }); return r.end('{}'); }
      r.end(JSON.stringify(m.op === 'elenco' ? [...db].filter(([p]) => p.split('/').length === 2).map(x => x[1]) : db.get(m.p) || null)); }); return; }
  const p = path.join(__dirname, decodeURI(q.url.split(/[?#]/)[0]).slice(1) || 'index.html'); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {'content-type':TIPI[p.split('.').pop()] || 'text/plain'}); r.end(fs.readFileSync(p)); });
const FINTO = {
  app:`export const initializeApp = c => c;`,
  auth:`export class GoogleAuthProvider {} export const getAuth = () => ({authStateReady:async () => {}, get currentUser() { const e = localStorage.getItem('finto-utente'); return e ? {email:e} : null; }});
    export const signInWithPopup = async () => localStorage.setItem('finto-utente', window.CHI); export const signOut = async () => localStorage.removeItem('finto-utente');`,
  'firestore-lite':`export class Bytes { constructor(u) { this.u = u; } static fromUint8Array(u) { return new Bytes(u); } toUint8Array() { return this.u; } }
    const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
    const su = o => { for (const [k, v] of Object.entries(o)) { if (v === undefined || (Array.isArray(v) && v.some(Array.isArray))) throw new Error('valore non ammesso: ' + k); } return JSON.stringify(o, (k, v) => v instanceof Bytes ? {_b:b64(v.u)} : v); };
    const giu = t => JSON.parse(t, (k, v) => v && v._b !== undefined ? new Bytes(Uint8Array.from(atob(v._b), c => c.charCodeAt(0))) : v);
    const fb = async m => { const r = await fetch('/_fb', {method:'POST', body:JSON.stringify({...m, chi:localStorage.getItem('finto-utente')})}); if (r.status === 403) throw Object.assign(new Error('Missing or insufficient permissions.'), {code:'permission-denied'}); if (!r.ok) throw new Error('rifiutato'); return r.json(); };
    export const getFirestore = () => ({}), collection = (d, p) => p, doc = (d, p) => p;
    export const getDocs = async p => ({docs:(await fb({op:'elenco'})).map(t => ({data:() => giu(t)}))}), getDoc = async p => { const t = await fb({op:'leggi', p}); return {exists:() => !!t, data:() => giu(t)}; };
    export const writeBatch = () => { const l = []; return {set:(p, o) => l.push([p, su(o)]), delete:p => l.push([p, null]), commit:() => fb({op:'scrivi', l})}; };`};
srv.listen(0, 'localhost', async () => {
  let rosse = 0; const esito = (ok, t, d) => { if (!ok) rosse++; console.log((ok ? 'OK   ' : 'ROTTA ') + t + (ok || d === undefined ? '' : ' → ' + JSON.stringify(d))); };
  const b = await chromium.launch(), base = `http://localhost:${srv.address().port}/`, errori = [], avvisi = [];
  const apri = async chi => { const c = await b.newContext({viewport:{width:1165, height:630}, serviceWorkers:'block', acceptDownloads:true}), p = await c.newPage();
    await c.route('https://www.gstatic.com/firebasejs/**', r => r.fulfill({contentType:'text/javascript', headers:{'access-control-allow-origin':'*'}, body:FINTO[/firebase-(.+)\.js/.exec(r.request().url())[1]]}));
    await c.addInitScript(chi => { window.CHI = chi; }, chi); p.on('pageerror', e => errori.push(String(e))); p.on('dialog', d => { avvisi.push(d.message()); d.accept(); }); await p.goto(base); return p; };
  const collega = async (p, invia) => { await p.click('#bCfg'); await p.fill('#nubeTxt', 'const firebaseConfig = {\n  apiKey: "AIzaFinta-1_2",\n  authDomain: "prova.firebaseapp.com",\n  projectId: "prova",\n  storageBucket: "x",\n  appId: "1:2:web:3"\n};'); await p.click('[data-nub="salva"]');
    await p.click('[data-nub="entra"]'); await p.waitForSelector('[data-nub="esci"]'); if (invia) await p.check('[data-nub="invia"]'); await p.click('#bBack'); };
  const fermo = p => p.waitForFunction(async () => { await Nube.giro(); return true; }), archivio = p => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => /^rilievo2-(r-|archivio|corrente)/.test(k)).sort().map(k => [k, localStorage.getItem(k)])));
  const aspetta = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return true; await new Promise(ok => setTimeout(ok, 100)); } return false; };
  const elenco = async (p, atteso) => { await p.click('[data-nub="ricarica"]'); await aspetta(async () => (await p.textContent('#nubeLista')).includes(atteso)); return p.textContent('#nubeLista'); };

  // 1. senza collegamento l'app è quella di prima
  const t = await apri(SCRIVE), pc = await apri(LEGGE);
  esito(await t.evaluate(() => !document.querySelector('#nubeAvviso,[data-nst]') && Nube.casa() === ''), 'Senza collegamento il menu è quello di sempre');
  esito(await t.evaluate(() => Nube.leggiCfg('ciao') === null && Nube.leggiCfg('{"apiKey":"a","authDomain":"b.c","projectId":"d"}').projectId === 'd'), 'Configurazione: letta anche con le virgolette, rifiutato un testo qualsiasi');
  await collega(t, true); await collega(pc, false);
  esito(await t.evaluate(() => !document.querySelector('#nubeLista')) && /ancora nessun rilievo/.test(await elenco(pc, 'ancora nessun')), 'Il tablet non mostra l\'elenco online, il PC sì (vuoto)');

  // 2. rilievo in corso (casa vera misurata, da case.js) con foto grande e sfondo
  await t.addScriptTag({path:path.join(__dirname, 'case.js')});
  const id = await t.evaluate(async () => { const n = blank(); n.piani[0].cuore = Scrivi.nuovo(); n.id = uid(); n.nome = 'Casa <b>Prova</b>'; n.mod = new Date().toISOString(); n.unexp = true; R = n;
    const st = piano().cuore = Object.assign(Scrivi.nuovo(), Case.gotter()); Case.rilievoGotter(st, () => {}); recompute();
    const c = document.createElement('canvas'); c.width = 3600; c.height = 2700; const x = c.getContext('2d'), im = x.createImageData(3600, 2700); for (let i = 0; i < im.data.length; i++) im.data[i] = i % 4 === 3 ? 255 : Math.random() * 255; x.putImageData(im, 0, 0);
    const grande = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.95)); await addFotos([new File([grande], 'grande.jpg', {type:'image/jpeg'})], null); ui.fotos[0].nome = 'Facciata'; await fPut(ui.fotos[0]);
    await bgPut({id:'sf1', ril:n.id, blob:grande}); piano().bg = {id:'sf1', pw:3200, ph:2400, ox:0, oy:3, m:0.001, rot:0, op:0.5};
    const pl2 = JSON.parse(JSON.stringify(R.piani[0])); pl2.id = uid(); pl2.nome = 'Piano primo'; delete pl2.bg; R.piani.push(pl2);
    update(true); arcPut(R); vai('home'); await Nube.giro(); return n.id; });
  await aspetta(async () => /online alle/.test(await t.textContent('[data-nst]')), 30000); esito(db.has('rilievi/' + id) && db.has(`rilievi/${id}/pezzi/dati`) && [...db.keys()].filter(k => /\/(f|s)-/.test(k)).length === 2, 'Il rilievo aperto va online con foto e sfondo', [...db.keys()]);
  esito(scritture.slice(-2).join().endsWith('/pezzi/dati') && !/pezzi\/[fs]-/.test(scritture.slice(-2).join()), 'Le immagini partono prima, scheda e dati per ultimi', scritture);
  esito(/online alle \d/.test(await t.textContent('[data-nst]')), 'Sul tablet si legge «online alle…»', await t.textContent('[data-nst]'));
  const n0 = scritture.length; await t.evaluate(() => { R.nome = 'Casa Nuova'; save(); }); await t.waitForTimeout(350); await fermo(t);
  esito(scritture.length === n0 && /da inviare \(online fino alle \d/.test(await t.evaluate(() => { vai('prj'); return document.querySelector('[data-nst]').textContent; })), 'Cambiato da meno di 5 minuti: mentre si lavora aspetta e lo dice');
  await t.evaluate(() => vai('home')); await aspetta(async () => /online alle/.test(await t.textContent('[data-nst]'))); const n00 = scritture.length;
  esito(n00 === n0 + 2, 'Tornando al menù va subito'); await t.evaluate(() => { vai('prj'); R.indirizzo = 'Via Prova'; save(); }); await t.waitForTimeout(350);
  await t.evaluate(id => { const k = 'rilievo2-nube-inviati', a = JSON.parse(localStorage.getItem(k)); a[id].quando = new Date(Date.now() - 6 * 60000).toISOString(); localStorage.setItem(k, JSON.stringify(a)); }, id); await fermo(t);
  esito(scritture.length === n00 + 2, 'Dopo 5 minuti va da solo, senza rimandare le immagini', scritture.slice(n00)); await t.evaluate(() => vai('home'));

  // 3. il PC lo guarda in sola lettura
  const prima = await archivio(pc), txt = await elenco(pc, 'in corso'); esito(/Casa Nuova/.test(txt) && /in corso/.test(txt) && /1 foto/.test(txt), 'Il PC vede il rilievo «in corso»', txt);
  await pc.click('[data-nub="apri"]'); await pc.waitForSelector('#bExp'); await pc.waitForTimeout(300);
  const v = await pc.evaluate(async () => { await loadFotos(true); const f = ui.fotos[0], i = await createImageBitmap(f.blob), s = await bgGet(piano().bg.id), g = await createImageBitmap(s.blob); return {testo:document.querySelector('.sop').textContent, muri:piano().walls.length, mis:piano().cuore.mis.length, scr:genScript(piano()), foto:ui.fotos.length, nome:f.nome, lato:Math.max(i.width, i.height), byte:f.blob.size, thumb:!!f.thumb, sfondo:s.blob.size, prop:g.width / g.height, tasti:['bDup', 'bElim', 'bSop', 'bChiudi'].filter(x => document.getElementById(x))}; });
  const suTab = await t.evaluate(id => { const q = R; R = arcGet(id); recompute(); const s = genScript(piano()), n = piano().walls.length, m = piano().cuore.mis.length; R = q; recompute(); return {s, n, m}; }, id);
  esito(v.scr === suTab.s && v.muri === suTab.n && v.mis === suTab.m && v.mis > 20 && v.muri > 8, `Script AutoCAD identico a quello del tablet (${v.muri} muri, ${v.mis} misure)`, [v.muri, suTab.n, v.mis, suTab.m]); delete v.scr;
  esito(v.foto === 1 && v.nome === 'Facciata' && v.thumb && v.lato <= 2000 && v.byte <= 900000 && v.sfondo <= 900000 && Math.abs(v.prop - 4 / 3) < 0.01, 'Foto (ridotta) con didascalia e sfondo arrivati', v);
  esito(!v.tasti.length && /in corso/.test(v.testo) && /sola lettura/.test(v.testo), 'Niente Duplica, Elimina, Chiudi o nuovo sopralluogo', v);
  await pc.click('[data-pdis="0"]'); await pc.waitForTimeout(300); const piano0 = await pc.evaluate(() => JSON.stringify(R.piani)); const box = await pc.locator('#svg').boundingBox();
  await pc.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await pc.mouse.move(box.x + 300, box.y + 200); await pc.mouse.down(); await pc.mouse.move(box.x + 500, box.y + 320, {steps:5}); await pc.mouse.up(); await pc.keyboard.press('Control+z');
  await pc.evaluate(() => { duplicaRilievo(); duplicaRilievo(true); eliminaRilievo(); save(); }); await pc.waitForTimeout(400);
  esito(await pc.evaluate(() => JSON.stringify(R.piani)) === piano0 && await pc.evaluate(() => addFotos([new File(['x'], 'x.jpg')], null)) === 0 && !await pc.locator('.tmain').isVisible(), 'Tocchi, trascinamenti, Ctrl+Z e comandi non lo cambiano');
  await pc.evaluate(() => { window.FILE = []; saveBlob = (n, b) => FILE.push([n, b]); vai('prj'); }); const n1 = avvisi.length;
  await pc.click('#bScr'); await pc.click('[data-scrp="0"]'); await pc.waitForFunction(() => FILE.length === 1); await pc.click('#bScheda'); await pc.waitForFunction(() => FILE.length === 2, null, {timeout:40000}); await pc.click('#bFotoZip'); await pc.waitForFunction(() => FILE.length === 3); await pc.click('#bExp'); await pc.waitForFunction(() => FILE.length === 4, null, {timeout:40000});
  const f = await pc.evaluate(async () => { const p = await apriPacchetto(new File([FILE[3][1]], 'x.zip')); return {nomi:FILE.map(x => x[0]), d:p.d.id, nube:'nube' in p.d, chiuso:p.d.chiuso, foto:p.foto.length, sf:p.sfondi.length, scr:await FILE[0][1].text()}; });
  esito(/\.scr$/.test(f.nomi[0]) && /\.pdf$/.test(f.nomi[1]) && /\.zip$/.test(f.nomi[2]) && f.scr.includes('PLAN_MURI_PERIM') && f.foto === 1 && f.sf === 1, 'Dal PC escono script, scheda PDF, foto e pacchetto', {...f, scr:0, avvisi:avvisi.slice(n1)});
  esito(f.d === id && !f.nube && !f.chiuso, 'Nel pacchetto il rilievo è quello del tablet, senza segni del PC', {d:f.d, nube:f.nube, chiuso:f.chiuso});
  await pc.click('#bBack'); await pc.waitForSelector('#nubeLista [data-nub="apri"]'); esito(await archivio(pc) === prima, 'Nell\'archivio del PC non è entrato niente');

  // 4. chiusura senza altre modifiche, senza rete e poi con la rete
  giu = true; await t.evaluate(id => { openRilievo(arcGet(id)); }, id); await t.click('#bChiudi'); await fermo(t);
  esito(/da inviare/.test(await t.textContent('.sop [data-nst]')) && await t.evaluate(() => !!R.chiuso), 'Chiuso senza rete: resta chiuso e «da inviare»', await t.textContent('.sop'));
  giu = false; await t.evaluate(() => window.dispatchEvent(new Event('online'))); await aspetta(async () => /☁ inviato/.test(await t.textContent('.sop [data-nst]')));
  esito(/☁ inviato/.test(await t.textContent('.sop [data-nst]')), 'Tornata la rete parte da solo'); esito(/chiuso il/.test(await elenco(pc, 'chiuso il')), 'Il PC lo vede chiuso, anche se dopo l\'ultimo invio non era cambiato altro');

  // 5. secondo sopralluogo: un rilievo a parte, il primo online resta com'era
  const uno = db.get(`rilievi/${id}/pezzi/dati`); await t.click('#bSop'); await t.waitForFunction(() => R.sop === 2); await t.evaluate(() => { piano().cuore.mis.pop(); update(true); }); await t.waitForTimeout(350); await fermo(t);
  esito(db.get(`rilievi/${id}/pezzi/dati`) === uno && /2º sopralluogo/.test(await elenco(pc, '2º')) && await pc.locator('#nubeLista [data-nub="apri"]').count() === 2, 'Secondo sopralluogo: due voci numerate, la prima non cambia');

  // 6. modifica durante l'invio: riparte; foto eliminata: sparisce anche online
  const id2 = await t.evaluate(() => R.id), foto2 = () => [...db.keys()].filter(k => k.startsWith(`rilievi/${id2}/pezzi/f-`)).length; const c0 = foto2(); lento = 300;
  await t.evaluate(async () => { const f = ui.fotos ? ui.fotos : (await loadFotos(true), ui.fotos); await fDel(f[0].id); ui.fotos = []; save(); clearTimeout(tSave); arcPut(R); const g = Nube.giro(true); await new Promise(ok => setTimeout(ok, 100)); R.nome = 'Ultimo nome'; save(); clearTimeout(tSave); arcPut(R); Nube.giro(true); await g; });
  lento = 0; esito(c0 === 1 && foto2() === 0 && /Ultimo nome/.test(db.get('rilievi/' + id2)), 'Modifica durante l\'invio rimandata; foto eliminata tolta anche online', [c0, foto2(), db.get('rilievi/' + id2)]);

  // 6b. archivio: i due sopralluoghi passano in «Archivio» anche sul PC, senza rimandare le immagini; poi tornano
  const s6 = scritture.length, inArch = () => pc.evaluate(() => [...document.querySelectorAll('#nubeLista [data-nub="apri"]')].length); await t.evaluate(() => vai('prj')); await t.click('#bArch'); await aspetta(async () => [id, id2].every(i => JSON.parse(db.get('rilievi/' + i)).arch)); await fermo(t);
  esito([id, id2].every(i => JSON.parse(db.get('rilievi/' + i)).arch) && !scritture.slice(s6).some(p => /pezzi\/[fs]-/.test(p)), 'Archiviato sul tablet: online si aggiornano solo le schede', scritture.slice(s6));
  await elenco(pc, 'tutti in'); const m6 = await inArch(); await pc.click('[data-vai="arch"]'); await aspetta(async () => await inArch() === 2); const a6 = await inArch(); await pc.click(`#nubeLista [data-id="${id}"]`); await pc.waitForSelector('#bExp');
  esito(m6 === 0 && a6 === 2 && !await pc.locator('#bArch').isVisible(), 'Il PC li trova in «Archivio», li apre e non può archiviare', [m6, a6]); await pc.click('#bBack'); await aspetta(async () => await inArch() === 2); esito(await pc.evaluate(() => tab) === 'arch', 'Indietro sul PC torna in «Archivio»'); await pc.click('#bBack'); await pc.waitForSelector('[data-vai="arch"]');
  await t.evaluate(() => vai('arch')); await t.click('[data-pag]'); await t.click('#bArch'); await t.evaluate(() => vai('home')); await aspetta(async () => [id, id2].every(i => !JSON.parse(db.get('rilievi/' + i)).arch)); await fermo(t); await elenco(pc, 'Casa Nuova'); esito(await inArch() === 2, 'Tolti dall\'archivio tornano nell\'elenco del PC');

  // 7. stesso codice già presente sul PC (pacchetto importato): non si mescolano; il PC non invia mai
  await pc.evaluate(async id => { const n = blank(); n.piani[0].cuore = Scrivi.nuovo(); n.id = id; n.nome = 'Copia locale'; n.mod = '2099-01-01T00:00:00.000Z'; addSegment(n.piani[0], [0, 0], [1, 0], 'P'); arcPut(n); }, id);
  const s0 = scritture.length, a0 = await archivio(pc); await pc.click(`#nubeLista [data-id="${id}"]`); await pc.waitForSelector('#bExp'); const q = await pc.evaluate(async id => { await Nube.giro(true); return [R.nome, R.id, arcGet(id).nome, (await fList(id)).length]; }, id); await pc.click('#bBack'); await pc.waitForSelector('#nubeLista');
  esito(q[0] === 'Casa Nuova' && q[1] === 'nube-' + id && q[2] === 'Copia locale' && q[3] === 0 && await archivio(pc) === a0, 'Copia locale con lo stesso codice: separata e intatta', q); esito(scritture.length === s0, 'Il PC non invia');

  // 8. account non autorizzato, libreria irraggiungibile
  const x = await apri('altro@prova.test'); await collega(x, false); esito(/non è autorizzato/.test(await elenco(x, 'autorizzato')), 'Un altro account Google non vede niente');
  const y = await apri(LEGGE); await y.context().route('https://www.gstatic.com/**', r => r.abort()); await y.evaluate(() => localStorage.setItem('rilievo2-nube', JSON.stringify({fb:{apiKey:'a', authDomain:'b', projectId:'c'}, invia:true}))); await y.reload(); await y.click('#bNew'); await y.click('[data-pdis="0"]');
  esito(await y.evaluate(() => { addSegment(piano(), [0, 0], [3, 0], 'P'); update(true); return arcPut(R) && !!arcGet(R.id) && tab === 'pianta'; }), 'Libreria Google irraggiungibile: si lavora e si salva come sempre');
  // 9. app aperta senza rete col tablet già collegato; l'hotspot si accende dopo, senza ricaricare
  const z = await apri(SCRIVE); await collega(z, true); await z.context().route('https://www.gstatic.com/**', r => r.abort()); giu = true; await z.reload();
  const idz = await z.evaluate(async () => { const n = blank(); n.piani[0].cuore = Scrivi.nuovo(); n.id = uid(); n.nome = 'Senza rete'; n.mod = new Date().toISOString(); n.piani[0].cuore.walls = [['P', [0, 0], [4, 0]], ['P', [4, 0], [4, 3]], ['P', [4, 3], [0, 3]], ['P', [0, 3], [0, 0]]].map(([t, a, b]) => ({t, a, b})); R = n; update(true); arcPut(R); vai('home'); await Nube.giro(true); return n.id; });
  const zs = await z.textContent('[data-nst]'), no = !db.has('rilievi/' + idz); await z.context().unroute('https://www.gstatic.com/**'); giu = false;
  await z.context().route('https://www.gstatic.com/firebasejs/**', r => r.fulfill({contentType:'text/javascript', headers:{'access-control-allow-origin':'*'}, body:FINTO[/firebase-(.+)\.js/.exec(r.request().url())[1]]}));
  await z.evaluate(() => window.dispatchEvent(new Event('online'))); const zok = await aspetta(async () => db.has('rilievi/' + idz));
  esito(no && /da inviare/.test(zs) && zok, 'Aperta senza rete, poi arriva l\'hotspot: invia senza ricaricare', [no, zs, zok, await z.textContent('[data-nst]')]);
  esito(!errori.length, 'Nessun errore di pagina', errori);
  console.log(rosse ? rosse + ' PROVE ROTTE' : 'TUTTE LE PROVE OK'); await b.close(); srv.close(); process.exit(rosse ? 1 : 0); });
