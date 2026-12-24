// Un file solo da portare sul tablet: node costruisci.js [nome]   → «../Rilievo nuova versione - prova 1.html»
// Dentro ci sono tutti gli script; tolti manifest, icone e service worker, che da un file aperto con un tocco non funzionano.
// Dopo ogni modifica in app/ si rilancia, poi si prova il file fatto: node prova-file.js
const fs = require('fs'), path = require('path'), qui = f => path.join(__dirname, f), dove = path.join(__dirname, '..', process.argv[2] || 'Rilievo nuova versione - prova 1.html');
let h = fs.readFileSync(qui('index.html'), 'utf8');
// la sostituzione passa da una funzione: nel codice ci sono «$&» e simili che una stringa cambierebbe
h = h.replace(/<script src="([^":]+)"><\/script>/g, (_, f) => '<script>\n' + fs.readFileSync(qui(f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
h = h.replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '').replace(/^if \('serviceWorker' in navigator.*\n?/m, '');
const resti = h.match(/<script src=[^>]*>|<link [^>]*>|serviceWorker|manifest\.webmanifest|icons\/[a-z]/g); if (resti) { console.error('Restano pezzi esterni: ' + resti); process.exit(1); }
fs.writeFileSync(dove, h); console.log(dove + ' · ' + Math.round(h.length / 1024) + ' KB');
