// Tastierino delle misure (la finestra che apre openInline) e nomi delle stanze.
// Due strade insieme: tasti per il dito, campo vero per scrivere con la penna (la scrittura la riconosce la tastiera di Android).
// Mai mettere touch-action:none o pan-y sul campo o su chi lo contiene: Chrome spegne la scrittura a mano senza avvisare.
const Tastierino = (() => {
  const NOMI = ['Camera', 'Bagno', 'Cucina', 'Soggiorno', 'Disimpegno', 'Ripostiglio', 'Ingresso', 'Balcone'];
  // «3,79» «3.79» «3 79» valgono 3,79; «379» propone 3,79 (forte = l'ha messa l'app, si evidenzia). null = non si capisce
  function leggi(t) {
    t = String(t).trim().replace(/\s*m$/i, '').replace(/\s*[.,]\s*/, ',').replace(/\s+/g, ' ');
    if (/^\d+ \d+$/.test(t)) t = t.replace(' ', ','); else t = t.replace(/ /g, '');
    if (!/^(\d+,?\d*|,\d+)$/.test(t)) return null;
    if (/^0\d$/.test(t)) return null;   // «060» = 0,60: con due cifre non si sa ancora
    if (/^\d{3,}$/.test(t)) return t.length > 4 ? null : {v: +t / 100, forte: true};
    return {v: +t.replace(',', '.'), intero: /^\d{2}$/.test(t)};
  }
  const testo = v => v.toFixed(Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 ? 3 : 2).replace('.', ',');
  // quello che si salva: il testo com'è se è già un numero semplice, altrimenti il valore letto e mostrato. '' = vuoto, null = non si capisce
  const salva = t => { t = t.trim(); const r = t && leggi(t); return !t ? '' : !r ? null : !r.forte && /^\d+(,\d+)?$/.test(t) ? t : testo(r.v); };

  // o = {sub, old, ph, acc (proposta che «Conferma» accetta a campo vuoto), guida, poi, valido(testo), dubbio(testo) → domanda o '', conferma(testo, avanti), chiudi(salta)}; il valore letto sta sopra il campo: scrivendo con la destra la mano copre ciò che è sotto
  function apri(o) {
    const pop = document.createElement('div'), prop = o.ph !== 'm' ? o.ph.replace('prop. ', '') : ''; pop.id = 'inl'; pop.className = 'mpop';
    pop.innerHTML = `<div class="mbox" role="dialog" aria-label="Scrivi la misura"><div class="msu"><div class="mhd"><div class="ms">${esc(o.sub)}</div><button class="mx" data-k="x" aria-label="Chiudi senza salvare">✕</button></div>
      <div class="mval"><span id="mvTxt" role="status"></span></div><input id="mvIn" inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="Misura in metri" value="${esc(o.old)}" placeholder="${esc(prop)}">
      <div class="mfoot"><button class="mok" data-k="ok">Conferma${o.guida ? ' e prossima' : ''}</button>${o.guida ? '<button data-k="skip">Salta</button>' : o.poi ? '<button data-k="poi">Conferma e prossima</button>' : ''}</div></div>
      <div class="mkeys">${[...'123456789,0⌫'].map(k => `<button data-k="${k}"${k === '⌫' ? ' aria-label="Cancella una cifra"' : ''}>${k}</button>`).join('')}</div>${o.old ? '<button class="mdel" data-k="del">Togli misura</button>' : ''}</div>`;
    document.body.appendChild(pop);
    const q = s => pop.querySelector(s), x = q('#mvIn'); let fresco = !!o.old, era = null, premuto = false, tipo = '', sicuro = null;   // fresco = il primo tasto sostituisce il valore di prima
    // la penna svuota il campo già pieno per scriverci sopra: se poi non arriva niente torna il valore di prima, mai una misura persa in silenzio
    const rimetti = () => { if (era !== null && !x.value) { x.value = era; fresco = true; } era = null; };
    const ok = q('.mok').textContent;
    const accetta = () => !!o.acc && !o.old && !x.value.trim();
    const mostra = () => { q('.mok').textContent = accetta() ? ok.replace('Conferma', 'Conferma ' + prop) : ok; const r = leggi(x.value), d = q('#mvTxt'); d.textContent = !x.value.trim() ? (prop ? 'Proposta: ' + prop + ' m' : 'Scrivi la misura presa') : !r ? 'non si legge' : r.intero ? `${+r.v} metri interi?` : testo(r.v) + ' m';
      d.className = !x.value.trim() ? 'vuoto' : !r || r.forte || r.intero ? 'forte' : ''; };
    const chiede = t => t && t !== o.old && o.dubbio ? o.dubbio(t) : '';
    const invia = avanti => { rimetti(); mostra(); const t = accetta() ? o.acc : salva(x.value); if (t === null || (t && !o.valido(t))) { const d = q('#mvTxt'); d.textContent = 'Scrivi in metri, per esempio 3,79'; d.className = 'errore'; return; }   /* al posto del valore letto: una riga in più spingerebbe i tasti fuori dallo schermo */
      const d = t !== sicuro && chiede(t); if (d) { sicuro = t; const m = q('#mvTxt'); m.textContent = d; m.className = 'errore'; q('.mok').textContent = 'Sì, è giusta'; return; }   // si conferma ripremendo
      o.conferma(t, avanti); };
    const batti = k => { let t = fresco ? '' : x.value; fresco = false; era = null;
      if (k === '⌫') t = t.slice(0, -1); else if (k === ',') { if (!/[.,]/.test(t)) t = (t || '0') + ','; } else if (!/[.,]\d{3}$/.test(t) && t.replace(/\D/g, '').length < 6) t += k;
      x.value = t; mostra(); };
    // il clic del tocco che ha aperto la finestra cade sul tasto apparso sotto il dito: valgono solo i tocchi cominciati qui
    pop.addEventListener('pointerdown', e => { premuto = true; tipo = e.pointerType; if (tipo === 'pen' && e.target === x && fresco && x.value) { era = x.placeholder = x.value; x.value = ''; mostra(); } });
    // il dito usa i tasti e non fa salire la tastiera del tablet; i tasti non tolgono il cursore dal campo
    pop.addEventListener('mousedown', e => { if (!premuto || tipo === 'touch' || e.target !== x) e.preventDefault(); });
    pop.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || (e.detail && !premuto)) return; const k = b.dataset.k;
      if (k === 'x') o.chiudi(); else if (k === 'skip') o.chiudi(true); else if (k === 'ok') invia(); else if (k === 'poi') invia(true); else if (k === 'del') o.conferma(''); else batti(k); });
    x.onfocus = () => { if (fresco) x.select(); }; x.onblur = () => { rimetti(); mostra(); }; x.oninput = () => { fresco = false; era = null; mostra(); };
    const kd = e => { if (!pop.isConnected) return document.removeEventListener('keydown', kd, true); if (e.ctrlKey || e.altKey || e.metaKey) return; const suo = e.target === x; if (!suo && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'Enter') invia(); else if (e.key === 'Escape') o.chiudi(); else if (suo) return; else if (/^\d$/.test(e.key)) batti(e.key); else if (e.key === ',' || e.key === '.') batti(','); else if (e.key === 'Backspace') batti('⌫'); else return;
      e.preventDefault(); e.stopPropagation(); };
    document.addEventListener('keydown', kd, true); mostra();
    // chi la chiude toccando altrove: un valore scritto si salva, uno non toccato no
    pop.addEventListener('commit', () => { rimetti(); const t = salva(x.value); if (t === null || (t && !o.valido(t))) { toast('Misura non valida.'); o.chiudi(); } else if (t === o.old) o.chiudi(); else { const d = t !== sicuro && chiede(t); o.conferma(t); if (d) toast(d + ' Se è sbagliata premi Annulla.'); } });
    return pop;
  }

  // «Camera», poi «Camera 2», «Camera 3»… contando solo le altre stanze
  const numera = (nome, altri) => { const m = Math.max(0, ...altri.map(a => a === nome ? 1 : a.startsWith(nome + ' ') && /^\d+$/.test(a.slice(nome.length + 1)) ? +a.slice(nome.length + 1) : 0)); return m ? `${nome} ${m + 1}` : nome; };
  return {NOMI, leggi, salva, apri, numera};
})();
