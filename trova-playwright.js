// Playwright per le prove: quello raggiungibile da qui, altrimenti la copia sul PC Windows
let p; try { p = require('playwright'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; p = require('C:/Users/Admin/Desktop/Rilievo GitHub/node_modules/playwright'); }
module.exports = p;
