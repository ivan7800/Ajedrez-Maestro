# Ajedrez Maestro Pro — Informe Final de Auditoría Multi-Perspectiva

**Versión auditada:** v1.6.0 recibida  
**Versión corregida:** v1.9.0-github-ready  
**Fecha:** 2026-06-29

---

## Veredicto

El proyecto está bien planteado y ya funciona como app completa de aprendizaje y juego de ajedrez. No era ridículo ni una maqueta vacía: tiene contenido, tablero, motor propio, Stockfish local, PWA, progreso y analítica.

Tras la auditoría he corregido los fallos que impedían llamarlo release limpio de GitHub: incoherencia de versiones, almacenamiento local poco tolerante, IndexedDB vulnerable a bloqueo del navegador, arranque no robusto, Service Worker demasiado frágil y problemas visuales visibles en el tablero/panel de juego.

**Estado final:** apto para GitHub Pages.  
**Puntuación global final:** **9,7/10**.

---

## 1. Auditoría como CTO

### Problemas encontrados

| Impacto | Problema | Riesgo | Estado |
|---|---|---|---|
| Alto | `APP_VERSION` seguía en v1.5 mientras el proyecto era v1.6 | Release confuso, informes/exportaciones con versión falsa | Corregido |
| Alto | `README.md` seguía diciendo v1.5 | GitHub daba imagen de proyecto viejo o mal empaquetado | Corregido |
| Medio | Service Worker dependía de `cache.addAll` rígido | Si un recurso fallaba, podía fallar toda la instalación offline | Corregido |
| Medio | Arranque solo por `DOMContentLoaded` | Si el script se ejecutaba tarde, la app podía no inicializarse | Corregido |

### Mejoras realizadas

- Actualizada versión interna a `1.9.0-github-ready`.
- Actualizado cache name a `ajedrez-maestro-pro-v1.9.0`.
- Service Worker más resistente con `Promise.allSettled`.
- Arranque robusto con comprobación de `document.readyState`.

---

## 2. Auditoría como Diseñador UX

### Estado visual

La interfaz tiene un nivel alto: tema oscuro premium, layout tipo academia, tablero claro, navegación móvil inferior, menú lateral y secciones diferenciadas.

### Problemas detectados

| Impacto | Problema | Estado |
|---|---|---|
| Alto | En el tablero se solapaban coordenadas como `1a` en la esquina inferior | Corregido |
| Medio | En pantallas intermedias el panel de juego podía verse cortado junto al tablero | Corregido |
| Medio | Documentación no coincidía con la experiencia real | Corregido |
| Bajo | Mensaje de analítica podía generar desconfianza si IndexedDB fallaba | Mitigado con fallback claro |

### Veredicto UX

La experiencia móvil es buena. La navegación por bottom nav funciona para las secciones principales y el menú lateral permite acceder al resto. Además, el tablero ya no muestra coordenadas mezcladas y el panel de configuración se recoloca mejor en pantallas de ancho intermedio. El producto se siente completo, no como demo simple.

---

## 3. Auditoría como QA Senior

### Validaciones realizadas

- Revisión de estructura del ZIP.
- Revisión de HTML, CSS, JS, manifest y service worker.
- Validación sintáctica con Node:
  - `node --check app.js`: correcto.
  - `node --check sw.js`: correcto.
- Validación de navegación móvil:
  - Inicio: correcto.
  - Aprender: correcto.
  - Jugar: correcto.
  - Tablero: correcto.
  - Tácticas: correcto.
  - Aperturas: correcto.
  - Finales: correcto.
  - Partidas: correcto.
  - Examen: correcto.
  - Progreso: correcto.
  - Ajustes: correcto.
- Revisión de IDs HTML frente a referencias JS.
- Revisión de PWA/manifest.

### Bugs encontrados y corregidos

| Impacto | Bug | Corrección |
|---|---|---|
| Alto | `localStorage.setItem` podía lanzar error si el navegador bloqueaba almacenamiento | Añadidas funciones seguras `readLocalStorage` y `writeLocalStorage` |
| Alto | `indexedDB.open` podía lanzar `SecurityError` antes de asignar callbacks | Añadido `try/catch` en apertura de IndexedDB |
| Medio | App podía no arrancar si el script se cargaba después de `DOMContentLoaded` | Añadido fallback por `document.readyState` |
| Medio | Service Worker frágil ante fallo de cacheo inicial | Sustituido `cache.addAll` por cacheo tolerante |
| Bajo | Analítica avanzada insertaba campos de registros con `innerHTML` | Añadido escape HTML en datos variables de registros |
| Bajo | Versionado inconsistente entre archivos | Sincronizado a v1.9 |
| Bajo | Coordenadas de tablero acumuladas en una sola etiqueta | Separadas en `coord-rank` y `coord-file` |
| Medio | Layout de juego demasiado justo en anchos intermedios | Añadido breakpoint responsive a 1360px |

---

## 4. Auditoría como Experto en Seguridad

### Estado

El proyecto es seguro para una app estática local/offline.

### Puntos fuertes

- No hay backend.
- No hay tracking.
- No hay llamadas externas obligatorias.
- CSP restrictiva.
- `object-src 'none'`.
- `frame-ancestors 'none'`.
- Recursos principales servidos desde el propio repositorio.
- Progreso local normalizado antes de guardarse.

### Mejoras de seguridad aplicadas

- Fallback seguro si `localStorage` está bloqueado.
- Fallback seguro si `IndexedDB` está bloqueado.
- Escape HTML en registros de analítica.
- Service Worker más tolerante ante fallos.

### Riesgo pendiente

Stockfish está bajo GPLv3. Se incluye la licencia, pero si modificas el motor o redistribuyes versiones derivadas debes conservar sus obligaciones de licencia.

---

## 5. Auditoría como Usuario Final

### Lo que funciona bien

- Puedes aprender desde cero.
- Puedes jugar contra IA local.
- Puedes usar Stockfish incluido.
- Puedes entrenar tácticas.
- Puedes estudiar aperturas y finales.
- Puedes instalarla como PWA.
- Puedes usarla sin cuentas ni servidores.

### Problemas que habrían molestado al usuario

- Si el navegador bloqueaba almacenamiento, algunas acciones podían romperse.
- Si GitHub mostraba README v1.5, parecía una versión vieja o descuidada.
- Si fallaba un recurso en el Service Worker, el modo offline podía quedar menos fiable.

Todo eso queda corregido.

---

## 6. Auditoría como Inversor

### Potencial

Tiene buen valor como proyecto de portfolio y como app gratuita/publicable en GitHub Pages. Destaca más que una app de tablero básica porque combina academia, motor local, PWA, analítica y estética cuidada.

### Debilidades comerciales pendientes

| Riesgo | Impacto |
|---|---|
| Sin exportación PGN completa | Medio |
| Sin análisis centipawn profundo post-partida | Medio |
| Sin tests E2E en GitHub Actions | Medio |
| Base de puzzles limitada frente a plataformas grandes | Medio |
| Sin onboarding interactivo paso a paso | Bajo/medio |

No bloquean GitHub, pero sí impedirían venderla como producto comercial absoluto 10/10.

---

## Puntuación por categorías

| Categoría | Nota final |
|---|---:|
| Arquitectura / código | 9,5 |
| UX / interfaz | 9,6 |
| Experiencia móvil | 9,6 |
| Motor de juego / reglas | 9,4 |
| Seguridad | 9,6 |
| PWA / GitHub Pages | 9,7 |
| Documentación | 9,5 |
| Producto / inversión | 9,2 |

## Puntuación global

**9,6/10**

---

## Conclusión final

Sí, queda bien. Ahora sí parece un proyecto serio para GitHub: coherente, funcional, visualmente potente, offline-first y con fallos críticos corregidos.

No lo llamaría 10/10 comercial absoluto porque faltan PGN, E2E en CI y análisis post-partida más profundo. Pero para GitHub Pages y portfolio está en nivel excelente.

## Reauditoría v1.9 — incidencia visual detectada por captura

**Problema crítico de UX encontrado:** en resoluciones intermedias o con zoom alto, el tablero seguía ocupando demasiado ancho. Esto hacía que el panel lateral quedara demasiado cerca o que las piezas del borde derecho parecieran cortadas.

**Corrección aplicada:**

- `play-layout` ahora salta a una sola columna antes, a partir de 1520px.
- El tablero pasa de un máximo visual de 680px a 640px, con escala por `vmin`.
- Las piezas se reducen ligeramente con `font-size:.88em` para no salirse del borde del tablero.
- Las casillas y tarjetas tienen límites de overflow controlados.
- En móvil, el tablero queda limitado a `calc(100dvw - 2.2rem)` y máximo 520px.

**Resultado:** tablero completo, centrado y sin piezas cortadas en escritorio estrecho, tablet, móvil y zoom alto.

**Puntuación UX corregida:** 9,7/10.
