// Salvataggio online (Firebase). Il tablet invia i suoi rilievi, gli altri dispositivi li guardano e li esportano soltanto.
// La coda è l'archivio stesso del tablet: un rilievo è «da inviare» finché la sua chiave è diversa dall'ultima inviata.
// Online: rilievi/{id} = scheda per l'elenco; rilievi/{id}/pezzi/dati = rilievo compresso; pezzi/f-… e s-… = foto e sfondi rimpiccioliti.
const Nube = (() => {
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/', CK = 'rilievo2-nube', IK = 'rilievo2-nube-inviati', PRE = 'nube-', OGNI = 5 * 60000, MAX = 900000;
  const leggiLS = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
  const scriviLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const cfg = () => leggiLS(CK), invia = () => !!(cfg().fb && cfg().invia), attiva = () => !!cfg().fb && location.protocol !== 'file:';
  const inviati = () => leggiLS(IK), segna = (id, v) => { const a = inviati(); a[id] = v; scriviLS(IK, a); };
  // la chiusura non cambia «mod»: senza «chiuso» nella chiave un rilievo già inviato resterebbe «in corso»
  const chiave = r => (r.mod || '') + '|' + (r.chiuso || '') + (r.arch ? '|a' : '');
  const entro = (p, ms = 90000) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('la rete non risponde')), ms); })]).finally(() => clearTimeout(t)); };
  const via = (id, pezzo) => 'rilievi/' + encodeURIComponent(id) + (pezzo ? '/pezzi/' + encodeURIComponent(pezzo) : '');

  /* ---- Firebase: si carica solo se il collegamento è impostato e c'è rete ---- */
  let B = null, carico = null;
  async function firebase(c) {
    const [a, u, f] = await Promise.all(['app', 'auth', 'firestore-lite'].map(x => import(SDK + 'firebase-' + x + '.js')));
    const app = a.initializeApp(c), au = u.getAuth(app), db = f.getFirestore(app); await au.authStateReady();
    const da = d => { const o = Object.assign({}, d); if (o.b) o.b = o.b.toUint8Array(); return o; }, a_ = o => o.b ? Object.assign({}, o, {b:f.Bytes.fromUint8Array(o.b)}) : o;
    return {
      utente:() => au.currentUser && au.currentUser.email, entra:() => u.signInWithPopup(au, new u.GoogleAuthProvider()), esci:() => u.signOut(au),
      elenco:async () => (await f.getDocs(f.collection(db, 'rilievi'))).docs.map(d => d.data()),
      leggi:async p => { const d = await f.getDoc(f.doc(db, p)); return d.exists() ? da(d.data()) : null; },
      // tutto o niente: la scheda e i dati non si vedono mai uno senza l'altro
      scrivi:l => { const w = f.writeBatch(db); l.forEach(([p, o]) => o ? w.set(f.doc(db, p), a_(o)) : w.delete(f.doc(db, p))); return w.commit(); }
    };
  }
  function banca() { if (B) return Promise.resolve(B); if (!carico) carico = entro(firebase(cfg().fb), 30000).then(b => B = b).finally(() => { carico = null; }); return carico; }
  const utente = () => B ? B.utente() : null;
  const perche = e => /permission|insufficient/i.test((e && (e.code || '') + e.message) || '') ? 'questo account non è autorizzato' : (e && e.message) || String(e);

  /* ---- compressione ---- */
  const passa = (dati, z) => new Response(new Blob([dati]).stream().pipeThrough(z)).arrayBuffer().then(b => new Uint8Array(b));
  const comprimi = v => passa(JSON.stringify(v), new CompressionStream('gzip')), espandi = async b => JSON.parse(new TextDecoder().decode(await passa(b, new DecompressionStream('gzip'))));
  // immagine sotto 0,9 MB (un documento online arriva a 1 MB); null se non si riesce a leggere
  async function stringi(blob, lato) {
    const byte = async b => new Uint8Array(await b.arrayBuffer()); let img;
    try { img = await createImageBitmap(blob); } catch (e) { return null; }
    try { const max = Math.max(img.width, img.height); let k = Math.min(1, lato / max), q = 0.82;
      if (k === 1 && blob.size <= MAX) return {b:await byte(blob), tipo:blob.type || 'image/jpeg', w:img.width, h:img.height};
      for (let i = 0; i < 12; i++) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        const o = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (!o) return null;
        if (o.size <= MAX) return {b:await byte(o), tipo:'image/jpeg', w:c.width, h:c.height};
        if (q > 0.65) q -= 0.1; else k *= 0.8; }
      return null; } finally { img.close(); }
  }

  /* ---- invio (tablet) ---- */
  let giraOra = false, ancora = null; const errori = {};
  async function manda(r) {
    const b = await banca(); if (!b.utente()) throw new Error('entra con Google');
    const k = chiave(r), fs = await fList(r.id), v = inviati()[r.id] || {}, su = new Set(v.pezzi || []), qui = new Set(); let manca = 0;
    const pezzo = async (nome, blob, lato, altro) => { qui.add(nome); if (su.has(nome)) return;
      const x = blob && await stringi(blob, lato); if (!x) { qui.delete(nome); manca++; return; }
      await entro(b.scrivi([[via(r.id, nome), Object.assign(x, altro)]])); su.add(nome); segna(r.id, Object.assign({}, inviati()[r.id], {pezzi:[...su]})); };   // se cade la rete si riprende da qui
    for (const f of fs) await pezzo('f-' + f.id, f.blob, 2000, {thumb:f.thumb || ''});
    for (const p of r.piani) if (p.bg) { const s = await bgGet(p.bg.id); await pezzo('s-' + p.bg.id, s && s.blob, 3200); }
    const foto = fs.map(f => { const m = Object.assign({}, f); ['blob', 'thumb', '_zip'].forEach(q => delete m[q]); return m; }), dati = await comprimi({r, foto});
    if (dati.length > MAX) throw new Error('il rilievo è troppo grande per l\'archivio online');
    const ora = new Date().toISOString(), scheda = {id:r.id, nome:r.nome || '', indirizzo:r.indirizzo || '', data:r.data || '', mod:r.mod || '', chiuso:r.chiuso || '', arch:!!r.arch, sop:r.sop || 1, foto:foto.length, inviato:ora};
    // prima le foto, poi scheda e dati insieme: chi guarda non trova mai un invio a metà. Le foto eliminate si tolgono solo dopo
    await entro(b.scrivi([[via(r.id), scheda], [via(r.id, 'dati'), {b:dati}]]));
    const tolti = [...su].filter(x => !qui.has(x)); segna(r.id, {k, quando:ora, manca, pezzi:[...su]});
    if (tolti.length) { for (let i = 0; i < tolti.length; i += 400) await entro(b.scrivi(tolti.slice(i, i + 400).map(x => [via(r.id, x), null]))); segna(r.id, {k, quando:ora, manca, pezzi:[...qui]}); }
  }
  // subito = anche i rilievi aperti inviati da meno di 5 minuti
  async function giro(subito) {
    if (!attiva() || !invia() || !navigator.onLine) return segni();
    if (giraOra) { ancora = ancora || !!subito; return; }
    giraOra = true;
    try { for (const x of arcIndex()) { const r = arcGet(x.id), v = r && inviati()[r.id]; if (!r || r.demo || (v && v.k === chiave(r)) || (!r.piani.some(p => p.walls.length || p.bg) && !(await fList(r.id)).length)) continue;
        if (!r.chiuso && !subito && v && v.quando && Date.now() - new Date(v.quando) < OGNI) continue;
        try { await manda(r); delete errori[r.id]; if (r.chiuso && !(v && String(v.k).includes('|' + r.chiuso))) toast(`«${r.nome || 'Senza nome'}» inviato: ora si può aprire dal PC.`); }
        catch (e) { errori[r.id] = perche(e); }
        segni(); } }
    finally { giraOra = false; segni(); }
    if (ancora !== null) { const s = ancora; ancora = null; return giro(s); }
  }
  const ore = iso => new Date(iso).toLocaleTimeString('it-IT', {hour:'2-digit', minute:'2-digit'});
  function stato(r) { if (!r || !invia() || !attiva()) return ''; const v = inviati()[r.id];
    if (v && v.k === chiave(r)) return (r.chiuso ? 'inviato' : 'online alle ' + ore(v.quando)) + (v.manca ? ` (${v.manca} immagini non lette)` : '');
    return 'da inviare' + (errori[r.id] ? ': ' + errori[r.id] : '') + (v && v.quando ? ` (online fino alle ${ore(v.quando)})` : ''); }
  const segno = r => { const t = stato(r); return t ? `<span class="b${t.startsWith('da') ? '' : ' g'}" data-nst="${esc(r.id)}">${ico('nuvola')} ${esc(t)}</span>` : ''; };
  function segni() { document.querySelectorAll('[data-nst]').forEach(el => { const t = stato(el.dataset.nst === R.id ? R : arcGet(el.dataset.nst)); el.innerHTML = t && ico('nuvola') + ' ' + esc(t); el.classList.toggle('g', !t.startsWith('da')); }); const n = $('#nubeAvviso'); if (n) n.innerHTML = avviso(); }

  /* ---- elenco e apertura (PC) ---- */
  let lista = null, errLista = '';
  const avviso = () => !attiva() || utente() ? '' : B ? '<div class="card">' + ico('nuvola') + ' Salvataggio online: non sei entrato. <button class="pri" data-nub="entra">Entra con Google</button></div>' : navigator.onLine ? '<p class="hint">' + ico('nuvola') + ' Mi collego al salvataggio online…</p>' : '<p class="hint">' + ico('nuvola') + ' Senza rete: il salvataggio online riprende da solo.</p>';
  function carte() {
    if (errLista) return `<p class="hint">Elenco non scaricato: ${esc(errLista)}. <button class="sm" data-nub="ricarica">Riprova</button></p>`;
    if (!lista) return utente() ? '<p class="hint">Scarico l\'elenco…</p>' : '';
    const l = lista.filter(s => !!s.arch === (tab === 'arch')); if (!l.length) return `<p class="hint">${tab === 'arch' ? 'Dal tablet non c\'è nessun rilievo archiviato.' : lista.length ? 'I rilievi del tablet sono tutti in «Archivio».' : 'Online non c\'è ancora nessun rilievo.'}</p>`;
    return `<div class="rgrid">${l.map(s => `<div class="pwrap"><button class="rcard" style="min-height:0" data-nub="apri" data-id="${esc(s.id)}"><b>${esc(s.nome || 'Senza nome')}</b><span>${esc(s.indirizzo || '')}</span><span>inviato ${esc(quando(s.inviato))}${s.foto ? ` · ${+s.foto} foto` : ''}</span><span class="b ${s.chiuso ? 's' : 'w'}">${s.chiuso ? ico('chiuso') + ' ' + (s.sop > 1 ? sopTxt(s) + ' ' : '') + 'chiuso il ' + giorno(s.chiuso) : 'in corso' + (s.sop > 1 ? ' · ' + sopTxt(s) : '')}</span></button></div>`).join('')}</div>`;
  }
  const vede = () => attiva() && !invia();
  const casa = () => !attiva() ? '' : `<div id="nubeAvviso">${avviso()}</div>` + (vede() ? `<div id="nubeLista">${carte()}</div><div class="hbar" style="margin-top:20px"><h2>Su questo dispositivo</h2></div>` : '');
  async function ricarica() {
    if (!attiva()) return; errLista = '';
    if (invia()) return giro(true);   // tornando al menù si manda subito quello che è cambiato
    try { const b = await banca(); if (b.utente() && !invia()) lista = (await entro(b.elenco(), 30000)).sort((x, y) => String(y.inviato).localeCompare(String(x.inviato))); }
    catch (e) { errLista = perche(e); }
    const el = $('#nubeLista'); if (el) el.innerHTML = carte(); segni();
  }
  let apro = false;
  async function apri(id) {
    if (apro) return; apro = true; velo('Scarico il rilievo…');
    try {
      const b = await banca(), d = await entro(b.leggi(via(id, 'dati'))); if (!d) throw new Error('online non c\'è più');
      const {r, foto} = await espandi(d.b), ril = PRE + r.id; if (!Array.isArray(r.piani) || !r.piani.length || !r.piani.every(p => p && Array.isArray(p.walls) && Array.isArray(p.nodes))) throw new Error('il rilievo è rovinato');
      const n = Object.assign(blank(), r); n.opt = Object.assign(blank().opt, r.opt || {}); let manca = 0;
      for (const p of n.piani) if (p.bg) { const s = p.bg.id, qui = PRE + s; if (!await bgGet(qui)) { const x = await entro(b.leggi(via(r.id, 's-' + s))); if (x) await bgPut({id:qui, ril, blob:new Blob([x.b], {type:x.tipo})}); else manca++; } p.bg.id = qui; }
      const gia = new Map((await fList(ril)).map(f => [f.id, f])); let i = 0;
      for (const f of foto) { velo(`Scarico le foto: ${++i} di ${foto.length}…`); const qui = PRE + f.id; let g = gia.get(qui); gia.delete(qui);
        if (!g) { const x = await entro(b.leggi(via(r.id, 'f-' + f.id))); if (!x) { manca++; continue; } g = {blob:new Blob([x.b], {type:x.tipo}), type:x.tipo, size:x.b.length, w:x.w, h:x.h, thumb:x.thumb}; }
        await fPut(Object.assign({}, f, {id:qui, ril, blob:g.blob, type:g.type, size:g.size, w:g.w, h:g.h, thumb:g.thumb})); }
      for (const x of gia.keys()) await fDel(x);   // eliminate sul tablet
      // «chiuso» sempre pieno: così valgono tutti i blocchi del rilievo chiuso, anche per quelli in corso. arcPut non lo scrive mai nell'archivio del PC
      Object.assign(n, {id:ril, demo:false, unexp:false, chiuso:r.chiuso || r.mod || new Date().toISOString(), nube:{id:r.id, fam:r.fam, chiuso:r.chiuso || '', mod:r.mod}});
      velo(null); ui.fotos = null; openRilievo(n);
      if (manca) alert(manca + ' immagini non sono arrivate online: sono solo sul tablet.');
    } catch (e) { velo(null); alert('Rilievo non aperto: ' + perche(e)); } finally { apro = false; }
  }
  const riga = r => `${ico('nuvola')} Dal tablet · ${r.nube.chiuso ? `${sopTxt(r)} chiuso il ${giorno(r.nube.chiuso)}` : `${sopTxt(r)} in corso, com'era il ${esc(quando(r.nube.mod))}`} · sola lettura`;
  // per lo zip: il rilievo com'era sul tablet, senza i segni messi qui
  const pulito = r => r.nube ? Object.assign({}, r, {id:r.nube.id, fam:r.nube.fam, chiuso:r.nube.chiuso || undefined, nube:undefined}) : r;

  /* ---- impostazioni ---- */
  // si incolla il riquadro «firebaseConfig» così com'è: è JavaScript, si prendono solo i valori che servono e non si esegue niente
  function leggiCfg(t) { const o = {}; ['apiKey', 'authDomain', 'projectId', 'appId'].forEach(k => { const m = new RegExp('\\b' + k + '["\']?\\s*:\\s*["\']([\\w.:-]+)["\']').exec(t); if (m) o[k] = m[1]; }); return o.apiKey && o.authDomain && o.projectId ? o : null; }
  function impostazioni() {
    if (location.protocol === 'file:') return '';
    const c = cfg(), u = utente();
    return `<div class="card" id="nubeCfg"><div class="cardh">Salvataggio online</div>${!c.fb ? `<textarea id="nubeTxt" rows="6" style="width:100%;box-sizing:border-box;font:inherit" placeholder="Incolla qui il riquadro «firebaseConfig» del tuo progetto Firebase"></textarea><div style="margin-top:8px"><button class="pri" data-nub="salva">Collega</button></div>`
      : `<p>Progetto <b>${esc(c.fb.projectId)}</b>${u ? ` · entrato come <b>${esc(u)}</b>` : ''}</p><div style="display:flex;gap:8px;flex-wrap:wrap">${u ? '<button data-nub="esci">Esci</button>' : '<button class="pri" data-nub="entra">Entra con Google</button>'}<button data-nub="scollega">Togli il collegamento</button></div>
        <label class="chk" style="margin-top:8px"><input type="checkbox" data-nub="invia" ${c.invia ? 'checked' : ''}> Questo dispositivo invia i rilievi (solo sul tablet)</label>`}
      <p class="hint">Sul tablet: ogni rilievo va online ogni 5 minuti mentre lavori e subito quando lo chiudi. Sugli altri dispositivi si guarda e si esporta, senza modificare. Le foto online sono rimpicciolite: gli originali restano sul tablet.</p></div>`;
  }
  const rifai = () => { if (['cfg', 'home', 'arch'].includes(tab)) render(); };
  async function tasto(t) {
    const a = t.dataset.nub, c = cfg();
    if (a === 'apri') return apri(t.dataset.id);
    if (a === 'ricarica') { lista = null; const el = $('#nubeLista'); if (el) el.innerHTML = carte(); return ricarica(); }
    if (a === 'salva') { const f = leggiCfg($('#nubeTxt').value); if (!f) return alert('Non trovo i dati del progetto: incolla tutto il riquadro «firebaseConfig».'); scriviLS(CK, {fb:f}); try { localStorage.removeItem(IK); } catch (e) {} rifai(); await avvia(); return rifai(); }
    if (a === 'scollega') { if (!confirm('Togliere il collegamento da questo dispositivo? I rilievi online restano dove sono.')) return; try { if (B) await B.esci(); } catch (e) {} localStorage.removeItem(CK); localStorage.removeItem(IK); location.reload(); return; }
    if (a === 'entra' || a === 'esci') { try { const b = await banca(); await b[a](); } catch (e) { if (!/popup-closed|cancelled/.test(e && e.code || '')) alert('Accesso non riuscito: ' + perche(e)); } lista = null; rifai(); if (a === 'entra') { ricarica(); giro(); } return; }
    if (a === 'invia') { c.invia = t.checked; scriviLS(CK, c); giro(); }
  }
  async function avvia() { if (!attiva()) return; try { await banca(); } catch (e) { errLista = perche(e); } segni(); if (tab === 'home' || tab === 'arch') ricarica(); return giro(); }
  function parti() {
    $('#main').addEventListener('click', e => { const t = e.target.closest('button[data-nub]'); if (t) tasto(t); });
    $('#main').addEventListener('change', e => { if (e.target.dataset.nub === 'invia') tasto(e.target); });
    window.addEventListener('online', avvia); window.addEventListener('offline', segni);
    document.addEventListener('visibilitychange', () => { if (document.hidden) giro(true); });   // l'app va in secondo piano: si manda quello che c'è, se si fa in tempo
    setInterval(giro, 60000); avvia();
  }
  return {vede, parti, giro, casa, ricarica, segno, riga, pulito, impostazioni, invia, leggiCfg};
})();
