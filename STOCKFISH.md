# Stockfish 18 incluido

Esta versión incluye Stockfish.js 18 Lite Single:

- `stockfish-18-lite-single.js`
- `stockfish-18-lite-single.wasm`
- `STOCKFISH-GPLv3-Copying.txt`

La app lo carga como Web Worker cuando seleccionas la dificultad **Stockfish 18**. Si el navegador no soporta WASM, si el worker falla o si el archivo no puede cargarse, la partida no se rompe: vuelve automáticamente al motor **Maestro** offline.

## Por qué se usa Lite Single

La build Lite Single pesa mucho menos que la build completa y no necesita cabeceras especiales de cross-origin isolation, por eso es más adecuada para GitHub Pages y móviles.

## Licencia

Stockfish/Stockfish.js se distribuye bajo GPLv3. Se incluye una copia de la licencia en `STOCKFISH-GPLv3-Copying.txt`.

Fuente del motor web usado como base:

- nmrugg/stockfish.js
- paquete npm `stockfish`

Si redistribuyes una versión modificada del motor, respeta las obligaciones de GPLv3 y conserva la atribución/licencia.
