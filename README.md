# Ajedrez Maestro Pro — v1.5 Final GitHub

App web de ajedrez offline-first, preparada para GitHub Pages y uso como PWA.

## Qué incluye

- Curso ampliado por niveles: principiante, intermedio, avanzado y experto.
- 100 tácticas verificadas con soluciones legales.
- 24 aperturas con planes típicos y posición de práctica.
- 18 finales técnicos.
- 18 partidas/ideas clásicas para estudiar posiciones críticas.
- Examen completo de 40 preguntas.
- Modo partida contra IA local offline.
- Dificultades: Entrenamiento, Fácil, Normal, Difícil, Experto y Maestro.
- Stockfish 18 Lite Single incluido como motor WASM local.
- Analítica avanzada de partidas con IndexedDB local.
- Informe de precisión estimada, errores graves, balance y partidas recientes.
- Progreso local con exportación/importación JSON.
- PWA compatible con GitHub Pages.
- Sin backend, sin tracking y sin datos enviados a servidores.

## Motor de juego

La app trae un motor interno offline suficiente para aprendizaje y partidas casuales. El nivel **Maestro** usa búsqueda más profunda y evaluación material/posicional.

## Stockfish incluido

La versión v1.5 incluye Stockfish.js 18 Lite Single como motor WASM local:

- `stockfish-18-lite-single.js`
- `stockfish-18-lite-single.wasm`
- `STOCKFISH-GPLv3-Copying.txt`

En la app selecciona dificultad **Stockfish 18**. Si el navegador no soporta WASM o el worker falla, la app vuelve automáticamente al motor **Maestro** offline.

## Subida a GitHub Pages

1. Descomprime el ZIP.
2. Sube todo el contenido de la carpeta a tu repositorio.
3. Activa GitHub Pages desde `Settings > Pages`.
4. Selecciona la rama principal y carpeta raíz.

## Privacidad

El progreso básico se guarda en `localStorage` y el historial avanzado de partidas en `IndexedDB`, siempre dentro del navegador. No hay cuentas, cookies publicitarias, tracking ni peticiones externas.

## Archivos principales

- `index.html`: estructura de la app.
- `style.css`: interfaz responsive y tema visual.
- `app.js`: lógica, motor, contenido, progreso, analítica local y PWA.
- `sw.js`: service worker.
- `manifest.webmanifest`: instalación PWA.
- `AUDIT_REPORT.md`: informe de auditoría final.
- `STOCKFISH.md`: guía y licencia del motor Stockfish incluido.
- `stockfish-18-lite-single.js` / `.wasm`: motor Stockfish.js 18 Lite Single.
