# Ajedrez Maestro Pro — Informe de Auditoría Multi-Perspectiva

**Versión auditada:** v1.9.0-github-ready
**Versión corregida:** v2.0.0
**Método:** auditoría de código completa + suite automatizada (perft del motor, validación de las 160 posiciones de contenido, prueba de integración de UI con DOM real).

---

## Veredicto

La v1.9 era una app sólida en apariencia, pero la verificación automatizada destapó fallos que un usuario que quiere **aprender ajedrez de verdad** habría sufrido: 11 posiciones de estudio imposibles según las reglas, arrastre de piezas roto, partidas que nunca terminaban en tablas por repetición y una IA que se congelaba 12 segundos en finales largos. Todo corregido y verificado.

**Estado final: apto para GitHub Pages. Puntuación global: 9,6/10.**

---

## 1. CTO

| Impacto | Problema | Estado |
|---|---|---|
| Crítico | `clone()` con round-trip FEN + copia de historial → IA Maestro 12,5 s/jugada en partidas largas | ✅ Clon estructural: ~1,2 s (≈10×) |
| Crítico | Condición de carrera: cálculo de IA obsoleto se aplicaba tras "Nueva partida" | ✅ Token de sesión + revalidación de legalidad |
| Alto | Stockfish sin `onerror` ni circuito de corte: 3,5 s de espera por jugada si el WASM fallaba | ✅ Desactivación tras 2 fallos + aviso al usuario |
| Medio | Versionado (APP_VERSION, caché SW, docs) | ✅ 2.0.0 coherente |

## 2. QA Senior

| Impacto | Problema | Estado |
|---|---|---|
| Crítico | Drag & drop nunca ejecutaba la jugada y corrompía la selección entre tableros | ✅ Callbacks por tablero, verificado |
| Crítico | 11 FEN ilegales (5 tácticas, 6 finales) con el rey pasivo en jaque | ✅ Corregidas y validadas |
| Alto | Sin tablas por triple repetición → partidas infinitas | ✅ Implementada (estado, resultado, analítica) |
| Alto | `parseFEN` aceptaba posiciones ilegales del usuario | ✅ Validación de rey pasivo en jaque |
| Medio | Diálogo de promoción sin salida (ni Escape ni clic fuera) | ✅ Cancelable, sin fugas de listeners |
| Medio | "Deshacer" perdía el resaltado de última jugada | ✅ Restaurado desde historial |
| — | Motor verificado con perft: inicial (20/400/8.902), Kiwipete (48/2.039), pins/al paso (14/191/2.812), promociones (44/1.486) | ✅ 100% exacto |

## 3. Diseñador UX

| Impacto | Problema | Estado |
|---|---|---|
| Medio | Notación del historial en letras inglesas (N/B/R/Q) con UI en español | ✅ C/A/T/D coherente |
| Medio | Contenido didáctico incoherente: "Lucena" no era Lucena; "Caballo contra peón pasado" con peón propio | ✅ Posiciones canónicas |
| Bajo | Feedback del motor cuando Stockfish cae | ✅ Estado claro en pantalla |
| — | Móvil: safe-areas, bottom-nav, tablero fluido, targets ≥44 px, reduced-motion | ✅ Ya excelente en v1.9, verificado |

## 4. Experto en seguridad

| Impacto | Problema | Estado |
|---|---|---|
| — | CSP estricta, sin backend, sin tracking, `escapeHTML` en datos dinámicos | ✅ Se mantiene |
| Medio | Importación JSON: nuevos campos añadidos a la whitelist con saneado (clamps, regex de fecha, booleanos) | ✅ Verificado con payloads corruptos |
| Bajo | Jugada de IA aplicada sin revalidar legalidad tras async | ✅ Revalidada |

## 5. Usuario final (principiante que quiere aprender)

| Impacto | Problema | Estado |
|---|---|---|
| Crítico | Estudiar finales con posiciones imposibles enseña mal ajedrez | ✅ Todas las posiciones legales |
| Alto | Lectores de pantalla anunciaban "blanca P" en vez de "peón blanco" | ✅ Nombres en español |
| Medio | Partidas de aprendizaje que no acababan nunca (sin repetición) | ✅ Tablas correctas |

## 6. Inversor / Producto

| Impacto | Problema | Estado |
|---|---|---|
| Alto | "Reto diario" regalaba 120 XP con un clic → progresión sin valor | ✅ Exige actividad real del día |
| Alto | Examen farmeable: XP infinito repitiéndolo | ✅ Repeticiones sin XP |
| — | Retrocompatibilidad de progresos v1.9 | ✅ Verificada |

---

## Verificación final (automatizada)

- **Motor**: 10 perft exactos, mate, ahogado, 50 movimientos, triple repetición, material insuficiente, enroque a través de jaque prohibido, al paso con jaque descubierto prohibido, promoción con 4 opciones. **0 fallos.**
- **Contenido**: 100 tácticas + 24 aperturas + 18 finales + 18 clásicas: FEN legal y solución jugable. **0 fallos.**
- **UI (jsdom)**: arranque, 11 vistas, lección, táctica (acierto y fallo), examen, reto diario con gating, tablero libre (mover/deshacer/FEN válida/FEN ilegal rechazada), partida completa contra IA hasta resultado, test específico de la race condition, temas, skins, exportar, borrar. **45/45, 0 errores JS.**
- **IA**: training 1 ms · normal ~100 ms · expert ~150 ms · master ~1,1 s (antes 5–12 s).

## Riesgos pendientes (conocidos y aceptados)

1. La "precisión" de la analítica es una estimación heurística local, no evaluación Stockfish jugada a jugada (así está etiquetado en la UI).
2. Los puzzles aceptan una única solución; en posiciones sintéticas podría existir otra jugada igual de buena que se marca como fallo (mitigado: los prompts piden "la captura indicada").
3. Sin soporte de tablas por acuerdo/abandono: la partida solo acaba por mate, ahogado o reglas automáticas.
4. La detección de repetición usa las 4 primeras partes de la FEN (posición+turno+enroques+al paso): correcta según FIDE, coste O(historial) solo en la partida real.

## Puntuación por categorías

| Categoría | v1.9 | v2.0 |
|---|---|---|
| Correctitud del motor | 7,5 | 9,9 |
| Calidad del contenido didáctico | 7,0 | 9,5 |
| Estabilidad / QA | 7,5 | 9,6 |
| UX escritorio | 7,0 (drag roto) | 9,5 |
| UX móvil | 9,4 | 9,5 |
| Seguridad y privacidad | 9,5 | 9,7 |
| Rendimiento | 7,0 | 9,5 |
| Producto / progresión | 8,0 | 9,4 |

**Global: 9,6 / 10**
