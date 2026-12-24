# Comandi ancora da collegare al nuovo calcolo

Chi li tocca legge «Non ancora disponibile nella versione nuova.» e il rilievo non cambia.
L'elenco vero è `BLOCCHI` in cima a `scrivi.js`: collegato un comando, si toglie da lì e da qui.

## Bloccati

| Comando | Dove | Nota |
|---|---|---|
| Sistema inclinando un muro | pannelli | gruppo 6 |
| Rendi la stanza fuori squadra | pannello della stanza | gruppo 6 |
| Rendi obliquo o dritto un muro | pannello del muro | gruppo 6; i muri obliqui si disegnano già |
| Riporta la scala sugli altri piani | pannello della scala | gruppo 7 |
| Varco della scala nel solaio | pannello della scala | gruppo 8 |
| Importa DXF | rilievo nuovo e pannello Sfondo | gruppo 8 |

## Voci tolte dal pannello del muro

Il pannello nuovo ha tipo, spessore, elimina e aperture. Non ci sono più: muro a filo, sposta di lato, rientro,
faccia misurata (interna, esterna, asse), totali scritti dal pannello, totali di facciata.
Le misure si scrivono toccando i numeri in pianta. Le facciate esterne si fanno dopo, per decisione dell'utente.

## Stato dei gruppi

0 sicurezza, 1 disegno e annulla/ripeti, 2 misure e dente, 3 porte e finestre, 4 cancellazioni, 5 tipo e spessore: collegati e provati.
6–8 da fare.

Agganci: messe le modifiche 3, 4 e 5 di `moduli/snap-app/patch.js`. In più, in `track()`, un tratto che parte dritto si sgancia subito
dal livello di partenza: prima un dente di 0,30 tirato in fretta spariva.

## Quota libera (collegata)

Si aggancia a spigoli dei muri e delle aperture. Tra due spigoli è una misura del cuore (`mis` con `q: {H, o}`: direzione e posto della linea), con la domanda «non torna».
Con un'apertura è una parziale (`par` con `q`). Se è già un lato, una larghezza o una parziale si apre quella casella.
Resta solo nota (`pl.dims` con `nota: 1`, tratteggiata, senza lucchetto) e la casella lo dice: punto all'esterno delle stanze, bordo lontano dell'apertura,
spigoli senza un muro dritto da seguire. La nota segue i muri e, se non torna col disegno, compare nei Controlli.

## Tastierino, nomi, note e segni a mano (collegati)

- `tastierino.js`: finestra delle misure, aperta solo da `openInline(hb)`; conferma con `Scrivi.scrivi(hb, testo)`, valore uguale → `Scrivi.ripensa(hb)`.
  Valgono solo i tocchi cominciati sul tastierino. Mai `touch-action:none` o `pan-y` sul campo o su chi lo contiene: Chrome spegne la scrittura a mano.
- `mano.js`: protezione dal palmo e segno in corso. Un dito entro 350 ms dalla penna non vale (sulla pianta sì, fuori da «A mano» e gomma).
- In «A mano» e gomma, vista una penna, un dito solo non sposta più la pianta: ne servono due.
- Segno: `k.c` = colore (manca = quello di sempre), terzo numero dei punti = pressione (manca = una sola larghezza). Nota: `n.g` = grandezza (manca = piccola).
- Nomi doppi: li numera `Ponte.sync`, perché il cuore ritrova le stanze per nome.

## File unico per il tablet

`node costruisci.js` scrive `../Rilievo nuova versione - prova 1.html`; poi `node prova-file.js` lo prova da solo in una cartella vuota.

## Prove

`node prova-scrivi.js base`, poi `a`, `b`, `c`, `d`, `e`, `f`, `g` (penna e dito veri; `g` tutta col dito), `node prova-ergonomia.js tasti`, `forma`, `tipi`, `nomi`, `mano`, `palmo`, `peso`, `node prova-comandi.js barra`, `quota` …, `node prova-ponte.js`, `node prova-archivio.js <copia dell'app di oggi>`.
