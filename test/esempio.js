// La casa di esempio che stava nell'app: ora serve solo a queste prove. run.js lo carica prima di ogni prova (node -r):
// la mette nella pagina come demo() e, dove l'archivio è vuoto, la apre come faceva l'app.
const casa = () => {
function demo() {
  const r = blank(); r.demo = true; r.nome = 'Esempio'; r.indirizzo = 'Via di Prova 1, Tortoreto';
  const pl = r.piani[0];
  const N = {}; [['n1',0,0],['n2',5,0],['n3',9.5,0],['n4',9.5,4],['n5',9.5,7.5],['n6',5.8,7.5],['n7',3.5,7.5],['n8',0,7.5],['n9',0,4],['n10',3.5,4],['n11',5,4],['n12',5.8,4]].forEach(([id, x, y]) => { N[id] = id; pl.nodes.push({id, x, y}); });
  const ap = (tipo, d, l, h = '', dav = '') => ({id:uid(), tipo, d, l, h, dav, inv:false});
  const W = (a, b, tipo, mis = '', aps = []) => pl.walls.push({id:uid(), a, b, tipo, sp:'', mis, rif:'int', ap:aps});
  W('n1','n2','P','4,80',[ap('finestra','1,00','1,40','1,40','0,90'), ap('ingresso','3,20','1,00','2,10')]);
  W('n2','n3','P','4,30',[ap('finestra','1,40','1,20','1,40','0,90')]);
  W('n3','n4','P','3,82'); W('n4','n5','P','3,30');
  W('n8','n7','P','3,30',[ap('finestra','1,00','1,20','1,40','0,90')]);
  W('n7','n6','P','2,20',[ap('finestra','0,80','0,60','0,80','1,50')]);
  W('n6','n5','P','',[ap('finestra','1,20','1,20','1,40','0,90')]);
  W('n1','n9','P','3,80',[ap('uscita','1,20','1,20','2,20')]); W('n9','n8','P','3,30');
  W('n9','n10','T','',[ap('porta','2,30','0,80')]); W('n10','n11','T','',[ap('porta','0,30','0,70')]);
  W('n11','n12','T',''); W('n12','n4','T','',[ap('porta','0,30','0,80')]);
  W('n2','n11','T','3,80',[ap('porta','0,60','0,80')]); W('n10','n7','T',''); W('n12','n6','T','');
  pl.rooms = [['Soggiorno','Soggiorno',2.5,2],['Cucina','Cucina',7,2],['Camera','Camera',1.7,5.7],['Bagno','Bagno',4.6,5.7],['Camera 2','Camera',7.6,5.7]].map(([nome, dest, px, py]) => ({id:uid(), nome, dest, H:'2,70', px, py}));
  return r;
}
if (R.demo && !R.piani[0].walls.length) { R = demo(); render(); }
};
const testo = casa.toString().replace(/^\(\) => \{|\}$/g, '');
const { chromium } = require('playwright'), lancia = chromium.launch.bind(chromium);
chromium.launch = async o => { const b = await lancia(o), script = `addEventListener('DOMContentLoaded', () => { const s = document.createElement('script'); s.textContent = ${JSON.stringify(testo)}; document.head.appendChild(s); s.remove(); });`;
  const pagina = b.newPage.bind(b), contesto = b.newContext.bind(b); b.newPage = async o => { const p = await pagina(o); await p.addInitScript(script); return p; }; b.newContext = async o => { const c = await contesto(o); await c.addInitScript(script); return c; }; return b; };
