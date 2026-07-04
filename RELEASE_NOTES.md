# Release Notes — Ajedrez Maestro Pro

## v2.0.0 — Auditoría completa multi-perspectiva

### Bugs críticos corregidos
1. **Drag & drop roto en escritorio**: arrastrar una pieza nunca ejecutaba la jugada (el drop deseleccionaba antes de mover) y además corrompía la selección entre el tablero libre y el de partida. Rediseñado con callbacks por tablero.
2. **Condición de carrera de la IA**: reiniciar la partida o cambiar de color mientras la IA calculaba (hasta 3,5 s con Stockfish) podía aplicar una jugada obsoleta a la partida nueva, incluso moviendo piezas del jugador. Ahora un token de sesión invalida cualquier cálculo pendiente.
3. **11 posiciones ilegales en el contenido**: 5 tácticas y 6 finales tenían al rey del bando pasivo en jaque (posiciones imposibles). Además, la FEN de "Lucena" no era la posición de Lucena y "Caballo contra peón pasado" tenía el peón del color equivocado. Todas corregidas y verificadas automáticamente.
4. **Rendimiento de la IA**: `clone()` hacía round-trip completo de FEN y copiaba el historial entero en cada nodo de búsqueda. La IA Maestro tardaba 12,5 s en partidas largas; ahora ~1,2 s (≈10×).
5. **Sin detección de triple repetición**: las partidas podían ciclar infinitamente. Añadidas tablas por triple repetición en estado, resultado y analítica.
6. **Stockfish sin recuperación de fallos**: si el WASM fallaba, cada jugada esperaba 3,5 s de timeout. Ahora se desactiva tras fallos consecutivos, gestiona `onerror` del worker e informa al usuario.

### Robustez y seguridad
- `parseFEN` rechaza posiciones ilegales (rey del bando que no mueve en jaque, incluye reyes adyacentes).
- El diálogo de promoción se puede cancelar con Escape o clic fuera, sin fugas de listeners.
- La jugada de la IA se revalida como legal antes de aplicarse.

### Producto y experiencia
- El **Reto diario** exige actividad real del día (lección, táctica, examen o partida) antes de dar XP.
- El **examen** ya no permite farmear XP: las repeticiones puntúan pero no re-otorgan experiencia.
- Notación del historial en español (D/T/A/C) y nombres de piezas en español en los lectores de pantalla.
- "Deshacer" conserva el resaltado de la última jugada.

### Verificación
- Perft correcto en 4 posiciones de referencia (inicial, Kiwipete, pins/al paso, promociones): 20 / 400 / 8.902 / 2.039 / 2.812 / 1.486 nodos exactos.
- 100 tácticas, 24 aperturas, 18 finales y 18 clásicas validadas automáticamente (FEN legal + solución jugable).
- Suite de integración de UI (jsdom): 45 comprobaciones, 0 fallos, 0 errores JS.
- Importación de progreso v1.9 retrocompatible y saneada contra datos corruptos.

## v1.9.0 — GitHub Ready (anterior)
- Stockfish 18 Lite local, analítica IndexedDB, PWA offline, skins de tablero.
