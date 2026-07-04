# Release Notes — Ajedrez Maestro Pro v1.9

## Correcciones críticas

- Corregida la rotulación del tablero: ya no aparece `1a` solapado en la casilla inferior; las coordenadas de fila y columna se dibujan por separado.
- Mejorado el responsive del modo Jugar: en anchos intermedios el panel lateral pasa debajo del tablero y evita cortes visuales.
- Mejorada la fuente de piezas para que los símbolos de ajedrez se vean más limpios en Windows, Linux, macOS y móvil.
- Sincronizada la versión real de la app: `APP_VERSION`, README, Service Worker e informe.
- Añadido guardado tolerante a fallos cuando `localStorage` está bloqueado o no disponible.
- Añadida apertura segura de IndexedDB cuando el navegador bloquea almacenamiento.
- Añadido arranque robusto si el script se ejecuta después de `DOMContentLoaded`.
- Endurecida la salida HTML de la analítica avanzada para evitar inyección accidental si IndexedDB contiene datos manipulados.
- Mejorado el Service Worker: la instalación ya no falla por completo si un recurso no crítico no puede cachearse en el primer intento.

## Validación

- `node --check app.js`: correcto.
- `node --check sw.js`: correcto.
- Navegación móvil por menú lateral y bottom nav: correcta.
- Coordenadas del tablero revisadas: filas y columnas separadas, sin solapamiento en `a1`/`h1`.
- Responsive intermedio revisado para evitar tablero/panel cortado.
- Secciones principales: Inicio, Aprender, Jugar, Tablero, Tácticas, Aperturas, Finales, Partidas, Examen, Progreso y Ajustes: correctas.
- PWA/manifest revisado.
- CSP revisada sin dependencias externas.

## Riesgos pendientes no bloqueantes

- Stockfish WASM puede tardar más en móviles antiguos; existe fallback al motor Maestro.
- No hay test E2E automatizado en GitHub Actions.
- No hay exportación PGN completa de partidas.
- La analítica de precisión es estimada, no equivalente a análisis profundo centipawn completo.

## v1.9 — Corrección visual del tablero

- Corregido el tablero que todavía podía verse cortado en escritorio estrecho, zoom alto o resoluciones intermedias.
- El panel de motor/historial pasa debajo del tablero antes, evitando que invada la columna del tablero.
- Reducido el tamaño máximo del tablero a una medida más estable.
- Ajustado el tamaño real de las piezas para que las torres y piezas de los bordes no se corten.
- Añadido `overflow` seguro en cartas y casillas para evitar desbordamientos horizontales.
