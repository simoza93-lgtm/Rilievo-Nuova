// PDF a linee e testo veri: il browser impagina i fogli fuori schermo, qui ogni riga, scritta e immagine si ricopia dov'è. Ingrandendo non sgrana.
// Pdf.fai([{el, w, h}]) → Blob; el è già nella pagina, w e h in mm. Un elemento che non conosce ferma tutto con un errore: niente sparisce in silenzio.
const Pdf = (() => {
  // larghezze di Helvetica (32-126), normale e grassetto: il testo occupa lo stesso spazio anche se il tablet impagina con un altro carattere
  const LAR = ['278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584',
    '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'].map(t => t.split(' ').map(Number));
  const ALTRI = {'€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, '\u00a0': 32};
  const n = x => { if (!isFinite(x)) throw Error('numero non valido nel disegno'); return +x.toFixed(3) + ''; };
  const codice = c => { const k = c.charCodeAt(0); if (ALTRI[c]) return ALTRI[c]; if ((k > 31 && k < 127) || (k > 160 && k < 256)) return k; const b = c.normalize('NFD').charCodeAt(0); return b > 31 && b < 127 ? b : 63; };
  const lung = (t, g) => [...t].reduce((s, c) => { const b = c.normalize('NFD').charCodeAt(0); return s + ({'—': 1000, '…': 1000, '²': 333, '³': 333, '·': 278, '•': 350, '°': 400}[c] || LAR[g][b - 32] || 556); }, 0) / 1000;
  const testo = t => '(' + [...t].map(c => { const k = codice(c); return k > 126 || k === 40 || k === 41 || k === 92 ? '\\' + k.toString(8).padStart(3, '0') : String.fromCharCode(k); }).join('') + ')';
  const colore = c => { const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(c); return m ? {c: m.slice(1, 4).map(v => n(v / 255)).join(' '), a: m[4] === undefined ? 1 : +m[4]} : c === 'none' ? {a: 0} : (() => { throw Error('colore ' + c); })(); };
  const tela = document.createElement('canvas').getContext('2d'), alto = {};
  // dove sta la riga di base dentro la casella di una scritta: dipende dal carattere del dispositivo
  const base = cs => { const f = `${cs.fontStyle} ${cs.fontWeight} 100px ${cs.fontFamily}`; if (!alto[f]) { tela.font = f; const m = tela.measureText('0'); alto[f] = m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent); } return alto[f]; };

  function foglio(P, d) {   // d = {op: opacità usate, img: immagini usate}
    const O = P.el.getBoundingClientRect(), K = P.w / 25.4 * 72 / O.width, out = [], w = (...a) => out.push(a.join(' '));
    const opaco = (a, b) => { const k = n(a) + ' ' + n(b); if (!d.op.includes(k)) d.op.push(k); w(`/G${d.op.indexOf(k)} gs`); };
    const scritta = (t, x, y, larga, cs, a, alone) => { if (!t.trim()) return; const g = +cs.fontWeight >= 600 ? 1 : 0, fs = parseFloat(cs.fontSize), f = colore(alone ? alone.riempi : cs.color), nat = lung(t, g) * fs;
      const riga = tr => w(`BT /F${1 + g + (cs.fontStyle === 'italic' ? 2 : 0)} ${n(fs)} Tf ${n(100 * larga / nat)} Tz ${tr} Tr 1 0 0 -1 ${n(x)} ${n(y)} Tm ${testo(t)} Tj ET`);
      if (alone && alone.sotto) { const s = colore(alone.sotto); if (s.a && alone.w) { opaco(a, a * s.a); w(s.c, 'RG', n(alone.w), 'w 1 j 1 J [] 0 d'); riga(1); } }
      if (f.a) { opaco(a * f.a, a); w(f.c, 'rg'); riga(0); } };
    const immagine = (src, x, y, iw, ih) => { let k = d.img.indexOf(src); if (k < 0) k = d.img.push(src) - 1; w(`q ${n(iw)} 0 0 ${n(-ih)} ${n(x)} ${n(y + ih)} cm /I${k} Do Q`); };

    /* ---- disegni (svg) ---- */
    const curva = (x, y, r1, r2) => { const c = .5523; return [`${n(x + r1)} ${n(y)} m`, ...[[1, c, c, 1, 0, 1], [-c, 1, -1, c, -1, 0], [-1, -c, -c, -1, 0, -1], [c, -1, 1, -c, 1, 0]].map(q => q.map((v, i) => n(i % 2 ? y + v * r2 : x + v * r1)).join(' ') + ' c'), 'h']; };
    // arco di cerchio di un tracciato (rx = ry, senza rotazione) in curve da non più di 90°
    const arco = (x0, y0, r, r2, rot, gr, ve, x, y) => { if (r !== r2) throw Error('arco ellittico'); const dx = (x0 - x) / 2, dy = (y0 - y) / 2, q = dx * dx + dy * dy; if (!q) return []; r = Math.max(r, Math.sqrt(q)); const k = (gr === ve ? -1 : 1) * Math.sqrt(Math.max(0, (r * r - q) / q)), cx = k * dy + (x0 + x) / 2, cy = -k * dx + (y0 + y) / 2;
      const a0 = Math.atan2(y0 - cy, x0 - cx); let da = Math.atan2(y - cy, x - cx) - a0; if (ve && da < 0) da += 2 * Math.PI; if (!ve && da > 0) da -= 2 * Math.PI; const m = Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-9), t = 4 / 3 * Math.tan(da / m / 4);
      return Array.from({length: m}, (_, i) => { const a = a0 + da * i / m, b = a + da / m, [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]; return [cx + r * (ca - t * sa), cy + r * (sa + t * ca), cx + r * (cb + t * sb), cy + r * (sb - t * cb), cx + r * cb, cy + r * sb].map(n).join(' ') + ' c'; }); };
    const tracciato = s => { const T = s.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [], o = []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0; const N = () => { const v = +T[i++]; if (!isFinite(v)) throw Error('tracciato ' + s.slice(0, 60)); return v; };
      while (i < T.length) { if (/[a-z]/i.test(T[i])) c = T[i++]; const r = c === c.toLowerCase(), dx = r ? x : 0, dy = r ? y : 0, C = c.toUpperCase();
        if (C === 'Z') { o.push('h'); x = sx; y = sy; continue; }
        if (C === 'M') { x = sx = dx + N(); y = sy = dy + N(); o.push(`${n(x)} ${n(y)} m`); c = r ? 'l' : 'L'; continue; }
        if (C === 'A') { const p = [N(), N(), N(), N(), N()], X = dx + N(), Y = dy + N(); o.push(...arco(x, y, ...p, X, Y)); x = X; y = Y; continue; }
        if (C === 'C') { const p = [0, 1, 2, 3, 4, 5].map(j => (j % 2 ? dy : dx) + N()); o.push(p.map(n).join(' ') + ' c'); [x, y] = p.slice(4); continue; }
        if (C === 'Q') { const p = [0, 1, 2, 3].map(j => (j % 2 ? dy : dx) + N()); o.push([x + (p[0] - x) * 2 / 3, y + (p[1] - y) * 2 / 3, p[2] + (p[0] - p[2]) * 2 / 3, p[3] + (p[1] - p[3]) * 2 / 3, p[2], p[3]].map(n).join(' ') + ' c'); [x, y] = p.slice(2); continue; }
        if (C === 'L') { x = dx + N(); y = dy + N(); } else if (C === 'H') x = dx + N(); else if (C === 'V') y = dy + N(); else throw Error('tracciato con ' + c);
        o.push(`${n(x)} ${n(y)} l`); }
      return o; };
    const M = el => { const m = el.getScreenCTM(); return [m.a, m.b, m.c, m.d, m.e - O.left, m.f - O.top].map(n).join(' ') + ' cm'; }, num = (el, a) => el[a].baseVal.value;
    function forma(el, a) {
      const cs = getComputedStyle(el), t = el.localName; if (cs.display === 'none' || cs.visibility === 'hidden' || ['title', 'defs', 'pattern', 'style'].includes(t)) return; a *= +cs.opacity;
      if (t === 'g' || t === 'svg') { [...el.children].forEach(c => { const k = out.length; try { forma(c, a); } catch (e) { out.length = k; d.saltati.push(e.message); } }); return; }   // un segno che non si sa ricopiare non blocca la scheda: si salta e lo si dice
      if (t === 'image') { w('q', M(el)); opaco(a, a); immagine(el.href.baseVal, num(el, 'x'), num(el, 'y'), num(el, 'width'), num(el, 'height')); w('Q'); return; }
      const f = colore(cs.fill), s = colore(cs.stroke), sw = parseFloat(cs.strokeWidth);
      if (t === 'text') { w('q', M(el)); let k = 0; const giu = p => p.childNodes.forEach(c => { if (c.nodeType === 1) { if (c.localName !== 'tspan') throw Error('testo con ' + c.localName); return giu(c); } if (c.nodeType !== 3) return; const q = getComputedStyle(p), v = c.data.replace(/\s+/g, ' '); if (!v.trim() || !el.getNumberOfChars()) return;
          const m = Math.min(v.length, el.getNumberOfChars() - k), A = el.getExtentOfChar(k), Z = el.getExtentOfChar(k + m - 1); k += m; scritta(v.slice(0, m), A.x, A.y + A.height * base(q), Z.x + Z.width - A.x, q, a, {riempi: q.fill, sotto: q.stroke, w: q.stroke === 'none' ? 0 : parseFloat(q.strokeWidth)}); });
        giu(el); w('Q'); return; }
      let p;
      if (t === 'line') p = [`${n(num(el, 'x1'))} ${n(num(el, 'y1'))} m`, `${n(num(el, 'x2'))} ${n(num(el, 'y2'))} l`];
      else if (t === 'rect') { const [x, y, b, h] = ['x', 'y', 'width', 'height'].map(k => num(el, k)); if (!b || !h) return; p = [`${n(x)} ${n(y)} ${n(b)} ${n(h)} re`]; }   // shortcut: angoli tondi resi dritti, se un giorno si notano usare le curve
      else if (t === 'circle') p = curva(num(el, 'cx'), num(el, 'cy'), num(el, 'r'), num(el, 'r'));
      else if (t === 'ellipse') p = curva(num(el, 'cx'), num(el, 'cy'), num(el, 'rx'), num(el, 'ry'));
      else if (t === 'path') p = tracciato(el.getAttribute('d') || '');
      else if (t === 'polygon' || t === 'polyline') { p = [...el.points].map((q, i) => `${n(q.x)} ${n(q.y)} ${i ? 'l' : 'm'}`); if (t === 'polygon' && p.length) p.push('h'); }
      else throw Error('elemento ' + t);
      const F = f.a > 0 && t !== 'line', S = s.a > 0 && sw > 0; if (!p.length || !(F || S)) return;
      w('q', M(el)); opaco(a * (f.a || 1) * cs.fillOpacity, a * (s.a || 1) * cs.strokeOpacity); if (F) w(f.c, 'rg');
      if (S) w(s.c, 'RG', n(sw), 'w', {butt: 0, round: 1, square: 2}[cs.strokeLinecap], 'J', {miter: 0, round: 1, bevel: 2}[cs.strokeLinejoin] || 0, 'j', cs.strokeDasharray === 'none' ? '[]' : '[' + cs.strokeDasharray.split(/[, ]+/).map(v => n(parseFloat(v))).join(' ') + ']', '0 d');
      w(...p, F ? (cs.fillRule === 'evenodd' ? (S ? 'B*' : 'f*') : S ? 'B' : 'f') : 'S', 'Q');
    }

    /* ---- testo, tabelle e foto della pagina ---- */
    const giro = document.createRange();
    function pezzo(el, a) {
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.localName === 'style') return; a *= +cs.opacity;
      const r = el.getBoundingClientRect(), x = r.left - O.left, y = r.top - O.top;
      if (el.localName === 'svg') { w('q', n(x), n(y), n(r.width), n(r.height), 're W n'); forma(el, a); w('Q'); return; }
      if (el.localName === 'img') { if (!el.naturalWidth) return; const k = cs.objectFit === 'contain' ? Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight) : 0, b = k ? el.naturalWidth * k : r.width, h = k ? el.naturalHeight * k : r.height; opaco(a, a); immagine(el.src, x + (r.width - b) / 2, y, b, h); return; }   // in alto al centro, come nella pagina
      const f = colore(cs.backgroundColor); if (f.a) { opaco(a * f.a, a); w(f.c, 'rg', n(x), n(y), n(r.width), n(r.height), 're f'); }
      [['Top', x, y, x + r.width, y], ['Right', x + r.width, y, x + r.width, y + r.height], ['Bottom', x, y + r.height, x + r.width, y + r.height], ['Left', x, y, x, y + r.height]].forEach(([l, ...q]) => { const b = parseFloat(cs[`border${l}Width`]), c = colore(cs[`border${l}Color`]); if (!b || cs[`border${l}Style`] === 'none' || !c.a) return; opaco(a, a * c.a); w(c.c, 'RG', n(b), 'w 0 J [] 0 d', n(q[0]), n(q[1]), 'm', n(q[2]), n(q[3]), 'l S'); });
      el.childNodes.forEach(c => { if (c.nodeType === 1) return pezzo(c, a); if (c.nodeType !== 3) return;
        for (const m of c.data.matchAll(/\S+/g)) { const riga = (i, j) => { giro.setStart(c, i); giro.setEnd(c, j); const q = giro.getClientRects(); if (q.length > 1 && j - i > 1) { for (let k = i; k < j; k++) riga(k, k + 1); return; } if (q[0]) scritta(c.data.slice(i, j), q[0].left - O.left, q[0].top - O.top + q[0].height * base(cs), q[0].width, cs, a); }; riga(m.index, m.index + m[0].length); } });
    }
    w(`${n(K)} 0 0 ${n(-K)} 0 ${n(P.h / 25.4 * 72)} cm`); pezzo(P.el, 1); return out.join('\n');
  }

  const stringa = t => Uint8Array.from(t, c => c.charCodeAt(0)), comprimi = async t => new Uint8Array(await new Response(new Blob([stringa(t)]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const VUOTA = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  // le immagini entrano come JPEG a colori: si ridisegnano solo se non lo sono già
  async function jpeg(src) { const im = new Image(); im.src = src; await im.decode(); let b = await (await fetch(src)).blob(); if (b.type !== 'image/jpeg') { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); } return {b: new Uint8Array(await b.arrayBuffer()), w: im.naturalWidth, h: im.naturalHeight}; }
  async function fai(pagine, dici = () => 0) {
    const d = {op: [], img: [], saltati: []}, fogli = []; for (const [i, P] of pagine.entries()) { dici(`Scheda PDF: pagina ${i + 1} di ${pagine.length}…`); await new Promise(r => setTimeout(r)); fogli.push(foglio(P, d)); }
    const parti = [], pos = []; let q = 0; const add = x => { const b = typeof x === 'string' ? stringa(x) : x; parti.push(b); q += b.length; }, obj = (k, t, dati) => { pos[k] = q; add(`${k} 0 obj\n${t}\n`); if (dati) { add('stream\n'); add(dati); add('\nendstream\n'); } add('endobj\n'); };
    add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); const N = fogli.length, I = 4 + N * 2;
    obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${N}/Kids[${fogli.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}]>>`);
    obj(3, `<</Font<<${['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'].map((f, i) => `/F${i + 1}<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`).join('')}>>/ExtGState<<${d.op.map((o, i) => `/G${i}<</ca ${o.split(' ')[0]}/CA ${o.split(' ')[1]}>>`).join('')}>>/XObject<<${d.img.map((_, i) => `/I${i} ${I + i} 0 R`).join('')}>>>>`);
    for (const [i, t] of fogli.entries()) { const P = pagine[i], z = await comprimi(t); obj(4 + i * 2, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(P.w / 25.4 * 72)} ${n(P.h / 25.4 * 72)}]/Resources 3 0 R/Contents ${5 + i * 2} 0 R>>`); obj(5 + i * 2, `<</Length ${z.length}/Filter/FlateDecode>>`, z); }
    for (const [i, src] of d.img.entries()) { const j = await jpeg(src).catch(e => { d.saltati.push('immagine illeggibile'); return jpeg(VUOTA); }); obj(I + i, `<</Type/XObject/Subtype/Image/Width ${j.w}/Height ${j.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.b.length}>>`, j.b); }
    const xr = q, tot = I + d.img.length; add(`xref\n0 ${tot}\n0000000000 65535 f \n` + pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${tot}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF\n`);
    return Object.assign(new Blob(parti, {type: 'application/pdf'}), {saltati: d.saltati});
  }
  return {fai};
})();
