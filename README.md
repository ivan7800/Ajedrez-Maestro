# Ajedrez Maestro Pro — v2.0

App web de ajedrez offline-first, preparada para GitHub Pages y uso como PWA instalable.

## Qué incluye

- **v2.0**: motor verificado con perft (generación de movimientos 100% correcta), tablas por triple repetición, validación de FEN ilegales, arrastrar y soltar reparado en escritorio, IA hasta 10× más rápida en partidas largas y 11 posiciones de contenido corregidas.

- Curso ampliado por niveles: principiante, intermedio, avanzado y experto.
- Tácticas, aperturas, finales, partidas clásicas y examen completo.
- Modo partida contra IA local offline.
- Dificultades: Entrenamiento, Fácil, Normal, Difícil, Experto, Maestro y Stockfish 18.
- Stockfish 18 Lite Single incluido como motor WASM local.
- Analítica avanzada de partidas con IndexedDB local.
- Informe de precisión estimada, errores graves, balance y partidas recientes.
- Progreso básico con `localStorage` y exportación/importación JSON.
- Temas visuales y skins de tablero.
- Coordenadas del tablero separadas y legibles en escritorio y móvil.
- Service Worker con caché offline.
- Sin backend, sin tracking y sin datos enviados a servidores.

## Cómo usarla en local

No necesita instalación ni build.

Opción rápida:

1. Abre `index.html` en el navegador.
2. Para probar la PWA/Service Worker correctamente, usa un servidor local.

Servidor local recomendado:

```bash
python -m http.server 8080
```

Después abre:

```text
http://localhost:8080
```

## Subida a GitHub Pages

1. Descomprime el ZIP.
2. Sube el contenido de esta carpeta a tu repositorio.
3. En GitHub, entra en `Settings > Pages`.
4. Selecciona la rama principal y carpeta raíz.
5. Abre la URL publicada.

## Stockfish incluido

La versión v2.0 incluye Stockfish.js 18 Lite Single como motor WASM local:

- `stockfish-18-lite-single.js`
- `stockfish-18-lite-single.wasm`
- `STOCKFISH-GPLv3-Copying.txt`

En la app selecciona dificultad **Stockfish 18**. Si el navegador no soporta WASM, si el worker falla o si el archivo no puede cargarse, la app vuelve automáticamente al motor **Maestro** offline.

## Privacidad

El progreso básico se guarda en `localStorage` y el historial avanzado de partidas en `IndexedDB`, siempre dentro del navegador. No hay cuentas, cookies publicitarias, tracking ni peticiones externas.

## Archivos principales

- `index.html`: estructura de la app.
- `style.css`: interfaz responsive y sistema visual.
- `app.js`: lógica, motor, contenido, progreso, analítica local y PWA.
- `sw.js`: service worker offline.
- `manifest.webmanifest`: instalación PWA.
- `AUDIT_REPORT.md`: informe de auditoría final.
- `STOCKFISH.md`: guía y licencia del motor Stockfish incluido.
- `stockfish-18-lite-single.js` / `.wasm`: motor Stockfish.js 18 Lite Single.

## Estado de release

Versión auditada y corregida: **v1.9.0-github-ready**.

Corrección visual incluida: tablero sin solapamiento de coordenadas y layout de juego más estable en pantallas intermedias.
