// Penna, palmo e segno a mano libera. Il segno in corso va su una tela sopra la pianta, così la pianta non si rifà a ogni movimento.
// I tratti a mano libera non si agganciano mai: solo tenendo ferma la penna alla fine diventano una linea dritta (inkHold nella pagina).
const Mano = (() => {
  // LARGO = spessore per i cinque livelli di pressione (il terzo numero dei punti, se c'è); ATTESA = quanto dopo la penna un tocco vale ancora come palmo
  const LARGO = [.55, .78, 1, 1.35, 1.8], NORMA = 2, ATTESA = 350;
  /* ---- palmo: un tocco che c'è mentre la penna scrive, o che arriva subito dopo, non conta finché non si alza.
     Sulla pianta, fuori dal disegno a mano, dopo la penna il dito sposta subito il foglio ---- */
  let giu = false, ultimo = -1e9, scrive = 0, palmo = false; const tocchi = new Set(), ign = new Set(), ora = () => performance.now(), attivo = () => ui.mode === 'ink' || ui.mode === 'gomma';
  // se Android prende la penna senza dirlo, dopo 4 secondi di silenzio la penna si considera alzata
  const scrivendo = () => giu && ora() - ultimo < 4000, occupata = () => scrivendo() || ora() - ultimo < ATTESA || ora() < scrive;
  const ferma = e => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'pen') { giu = true; ultimo = ora(); scrive = 0; tocchi.forEach(t => ign.add(t)); } else if (e.pointerType === 'touch') { tocchi.add(e.pointerId); if (scrivendo() || (occupata() && !(e.target.closest('#svg') && !attivo()))) { ign.add(e.pointerId); ferma(e); } } }, true);
  document.addEventListener('pointermove', e => { if (e.pointerType === 'pen' && giu) ultimo = ora(); if (ign.has(e.pointerId)) e.stopImmediatePropagation(); }, true);
  const su = e => { palmo = ign.has(e.pointerId); if (e.pointerType === 'pen') { giu = false; ultimo = ora(); if (e.type === 'pointercancel' && /INPUT|TEXTAREA/.test(e.target.tagName)) scrive = ora() + 4000; }   // Android ha preso la penna per la scrittura: la pagina non la vede più
    else if (tocchi.delete(e.pointerId) && ign.has(e.pointerId)) setTimeout(() => ign.delete(e.pointerId), 100); };   // il «click» arriva dopo
  document.addEventListener('pointerup', su, true); document.addEventListener('pointercancel', su, true);
  document.addEventListener('input', () => { if (scrive > ora()) scrive = ora() + 600; }, true);
  ['mousedown', 'click'].forEach(t => document.addEventListener(t, e => { if (ign.has(e.pointerId) || (t === 'mousedown' && palmo && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) ferma(e); }, true));

  /* ---- segno in corso: si aggiunge solo l'ultimo pezzetto ---- */
  const livello = e => e.pointerType === 'pen' && e.pressure > 0 ? Math.min(4, Math.floor(e.pressure * 5)) : NORMA;
  const punti = (e, pos) => { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; return (l.length ? l : [e]).map(q => [...pos(q), livello(q)]); };   // anche i punti che il tablet raggruppa in un evento solo
  let fatti = 0;
  function vivo(pts, colore) { const cv = $('#cv'), svg = $('#svg'); if (!cv) return; let t = cv.querySelector('canvas'); if (!pts) { fatti = 0; if (t) t.width = t.width; return; }
    if (!t) { t = document.createElement('canvas'); t.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:1'; svg.after(t); }
    const c = t.getContext('2d'); if (!fatti) { const d = devicePixelRatio || 1, m = $('#vg').getCTM(); t.width = Math.round(ui.Wr * d); t.height = Math.round(ui.Hr * d); t.style.width = ui.Wr + 'px'; t.style.height = ui.Hr + 'px'; c.setTransform(m.a * d, m.b * d, m.c * d, m.d * d, m.e * d, m.f * d); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = getComputedStyle(svg).getPropertyValue(colore); }
    for (; fatti < pts.length; fatti++) { const q = pts[fatti], p = pts[fatti - 1] || [q[0] - .01, q[1]]; c.lineWidth = inkW() * LARGO[q[2] ?? NORMA]; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } }
  // punti da tenere: si semplifica tra un cambio di pressione e l'altro
  function sfoltisci(P) { const out = [P[0]]; let da = 0; for (let i = 1; i < P.length; i++) if (P[i][2] !== P[i - 1][2] || i === P.length - 1) { out.push(...rdp(P.slice(da, i + 1), .4).slice(1)); da = i; } return out; }
  // un tratto già fatto, diviso per spessore: [[punti…], larghezza] ; senza pressione è uno solo
  function pezzi(k) { if (k.pts[0].length < 3) return [[[k.pts], 1]]; const L = LARGO.map(() => []); k.pts.forEach((q, i) => { if (!i) return; const a = L[q[2] ?? NORMA], u = a[a.length - 1], p = k.pts[i - 1]; if (u && u[u.length - 1] === p) u.push(q); else a.push([p, q]); }); return L.map((l, i) => [l, LARGO[i]]).filter(x => x[0].length); }
  return {punti, vivo, sfoltisci, pezzi, NORMA};
})();
