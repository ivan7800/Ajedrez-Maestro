(() => {
  'use strict';

  const STORAGE_KEY = 'ajedrez-maestro-pro:v1';
  const APP_VERSION = '2.1.0';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const DB_NAME = 'ajedrez-maestro-pro-db';
  const DB_VERSION = 1;
  const GAME_STORE = 'gameRecords';
  const MAX_ANALYTICS_RECORDS = 250;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const dateKey = (date = new Date()) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  };
  const todayKey = () => dateKey();

  const PIECES = {
    wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
    bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟'
  };

  const LEVELS = [
    { id: 'beginner', name: 'Principiante', min: 0, icon: '♙' },
    { id: 'intermediate', name: 'Intermedio', min: 700, icon: '♘' },
    { id: 'advanced', name: 'Avanzado', min: 1600, icon: '♜' },
    { id: 'expert', name: 'Experto', min: 3000, icon: '♛' },
    { id: 'master', name: 'Maestro', min: 5200, icon: '♚' }
  ];

  // Estimación de rating (estilo Elo/Glicko simplificado) por dificultad de puzzle,
  // usada solo para el entrenamiento adaptativo local. No es un rating FIDE ni oficial.
  const PUZZLE_DIFFICULTY_RATING = { 'Principiante': 900, 'Intermedio': 1300, 'Avanzado': 1700, 'Maestro': 2100 };
  const PUZZLE_DIFFICULTY_XP = { 'Principiante': 100, 'Intermedio': 140, 'Avanzado': 180, 'Maestro': 240 };
  const SRS_INTERVALS_DAYS = [1, 3, 7, 16, 35, 90];

  const AI_LEVELS = {
    training: { name: 'Entrenamiento', depth: 0, noise: 260, top: 5, maxMoves: 10, description: 'Ideal para aprender: juega legal, pero perdona errores.' },
    easy: { name: 'Fácil', depth: 1, noise: 180, top: 4, maxMoves: 14, description: 'Prioriza material, aunque todavía comete imprecisiones.' },
    normal: { name: 'Normal', depth: 2, noise: 90, top: 3, maxMoves: 18, description: 'Calcula amenazas a corto plazo y castiga piezas colgadas.' },
    hard: { name: 'Difícil', depth: 2, noise: 35, top: 2, maxMoves: 22, description: 'Más estable, con menos regalos tácticos.' },
    expert: { name: 'Experto', depth: 3, noise: 10, top: 1, maxMoves: 14, description: 'La opción más fuerte sin depender de servidores externos.' },
    master: { name: 'Maestro', depth: 4, noise: 0, top: 1, maxMoves: 16, description: 'Motor interno más profundo para partidas serias offline.' },
    stockfish: { name: 'Stockfish 18', stockfish: true, fallbackKey: 'master', depth: 10, noise: 0, top: 1, maxMoves: 18, description: 'Usa Stockfish 18 Lite incluido en la app; si el navegador no lo soporta, mantiene el motor Maestro offline.' }
  };

  const PIECE_VALUES = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };

  const LESSONS = [
    {
      id: 'l01', level: 'beginner', title: 'El objetivo real del ajedrez', minutes: 5, xp: 80,
      summary: 'Entiende jaque, mate, tablas y por qué capturar piezas no siempre es lo principal.',
      theory: 'El ajedrez no se gana por comer más piezas, sino por atacar al rey enemigo hasta que no tenga salida legal. Una buena partida combina seguridad del rey, actividad de piezas y amenazas concretas.',
      bullets: ['Jaque: el rey está atacado.', 'Jaque mate: el rey está atacado y no existe defensa legal.', 'Tablas: nadie puede ganar o se produce una regla de empate.', 'La prioridad inicial es desarrollar piezas y proteger el rey.'],
      exercise: 'Mira cualquier posición y pregúntate primero: ¿mi rey está seguro?, ¿qué amenaza mi rival?, ¿qué pieza mía está peor colocada?'
    },
    {
      id: 'l02', level: 'beginner', title: 'Movimiento de piezas', minutes: 8, xp: 100,
      summary: 'Aprende cómo se mueven rey, dama, torre, alfil, caballo y peón.',
      theory: 'Cada pieza tiene una geometría distinta. La dama combina torre y alfil; el caballo salta; el peón avanza hacia delante pero captura en diagonal. Aprender esto con el tablero, no de memoria, es la base.',
      bullets: ['Rey: una casilla en cualquier dirección.', 'Dama: filas, columnas y diagonales.', 'Torre: filas y columnas.', 'Alfil: diagonales.', 'Caballo: forma de L y puede saltar.', 'Peón: avanza recto, captura en diagonal.'],
      exercise: 'Abre el tablero libre y prueba mover cada pieza legalmente. Observa las casillas resaltadas.'
    },
    {
      id: 'l03', level: 'beginner', title: 'Reglas especiales sin miedo', minutes: 7, xp: 100,
      summary: 'Enroque, promoción y captura al paso explicadas de forma práctica.',
      theory: 'Las reglas especiales existen para resolver situaciones concretas. El enroque pone el rey a salvo, la promoción convierte un peón en una pieza poderosa y la captura al paso evita que un peón esquive una captura al avanzar dos casillas.',
      bullets: ['Enroque: rey y torre se mueven a la vez si no hay jaque ni piezas entre medio.', 'Promoción: un peón que llega al final se convierte normalmente en dama.', 'Al paso: captura inmediata de un peón que acaba de avanzar dos casillas.'],
      exercise: 'Practica una partida libre y busca hacer un enroque antes de mover demasiados peones.'
    },
    {
      id: 'l04', level: 'beginner', title: 'Valor de las piezas', minutes: 6, xp: 90,
      summary: 'Aprende a decidir intercambios con una escala sencilla.',
      theory: 'El valor orientativo ayuda a no regalar material: peón 1, caballo 3, alfil 3, torre 5, dama 9. Pero la actividad, la seguridad del rey y las amenazas pueden valer más que la tabla.',
      bullets: ['Peón = 1.', 'Caballo y alfil = 3.', 'Torre = 5.', 'Dama = 9.', 'El rey no tiene precio: si cae en mate, termina la partida.'],
      exercise: 'Antes de cambiar piezas, calcula qué queda en el tablero después de dos jugadas de ambos.'
    },
    {
      id: 'l05', level: 'beginner', title: 'Apertura sana en 5 reglas', minutes: 9, xp: 120,
      summary: 'Centro, desarrollo, rey seguro, no mover la misma pieza y conectar torres.',
      theory: 'Una apertura sana no consiste en memorizar veinte jugadas. Consiste en pelear por el centro, sacar piezas menores, enrocar y evitar pérdidas tácticas tempranas.',
      bullets: ['Ocupa o controla el centro.', 'Desarrolla caballos y alfiles.', 'Enroca pronto.', 'No saques la dama demasiado pronto.', 'No muevas peones laterales sin motivo.'],
      exercise: 'Juega diez primeras jugadas intentando desarrollar todas las piezas menores y enrocar.'
    },
    {
      id: 'l06', level: 'intermediate', title: 'Tácticas: horquilla y clavada', minutes: 10, xp: 140,
      summary: 'Dos patrones que ganan partidas constantemente.',
      theory: 'Una horquilla ataca dos objetivos a la vez. Una clavada inmoviliza una pieza porque detrás hay algo más valioso. Son patrones invisibles al principio y evidentes cuando entrenas.',
      bullets: ['El caballo es especialista en horquillas.', 'La clavada absoluta afecta a una pieza delante del rey.', 'Ataca piezas indefensas.', 'Busca amenazas dobles antes de capturar automáticamente.'],
      exercise: 'Resuelve tácticas con tema horquilla y clavada hasta acertar tres seguidas.'
    },
    {
      id: 'l07', level: 'intermediate', title: 'Finales básicos que debes dominar', minutes: 12, xp: 150,
      summary: 'Mate con dama, mate con torre, oposición y peones pasados.',
      theory: 'Los finales enseñan coordinación. Si sabes ganar finales básicos, entiendes mejor qué piezas cambiar en el medio juego.',
      bullets: ['Corta al rey enemigo con torre o dama.', 'Acerca tu rey para apoyar el mate.', 'La oposición decide finales de rey y peón.', 'Un peón pasado crea obligaciones defensivas.'],
      exercise: 'Practica rey y torre contra rey hasta saber empujar al rey rival al borde.'
    },
    {
      id: 'l08', level: 'intermediate', title: 'Estructuras de peones', minutes: 11, xp: 140,
      summary: 'Peones doblados, aislados, retrasados y mayorías.',
      theory: 'La estructura de peones dice dónde jugar. Un peón débil puede ser objetivo; una mayoría puede crear un peón pasado; una cadena de peones marca casillas fuertes y débiles.',
      bullets: ['Ataca la base de las cadenas.', 'No crees peones aislados sin compensación.', 'Usa columnas semiabiertas contra peones retrasados.', 'Los peones avanzados ganan espacio pero dejan casillas.'],
      exercise: 'En tus partidas, marca mentalmente el peón más débil de cada bando.'
    },
    {
      id: 'l09', level: 'advanced', title: 'Plan de medio juego', minutes: 14, xp: 180,
      summary: 'Convierte ventajas pequeñas en decisiones concretas.',
      theory: 'Un plan nace de la posición: rey enemigo, estructura, columnas, casillas débiles, piezas malas y rupturas de peones. Sin plan, solo haces jugadas sueltas.',
      bullets: ['Mejora tu peor pieza.', 'Abre líneas donde tienes más piezas.', 'Cambia defensores importantes.', 'No ataques sin traer refuerzos.'],
      exercise: 'Antes de mover, escribe una frase: “mi plan es…”. Si no puedes escribirla, busca otra jugada.'
    },
    {
      id: 'l10', level: 'advanced', title: 'Cálculo de variantes', minutes: 15, xp: 190,
      summary: 'Aprende a calcular sin perderte en ramas infinitas.',
      theory: 'Calcula candidatas, no cualquier jugada. Empieza por jaques, capturas y amenazas. Visualiza la posición final y evalúa material, seguridad del rey y actividad.',
      bullets: ['Enumera 2-4 jugadas candidatas.', 'Primero jaques, luego capturas, luego amenazas.', 'No muevas piezas en tu cabeza sin orden.', 'Evalúa la posición final, no la emoción de la primera jugada.'],
      exercise: 'En una táctica, calcula hasta el final antes de tocar el tablero.'
    },
    {
      id: 'l11', level: 'expert', title: 'Profilaxis y pensamiento rival', minutes: 16, xp: 220,
      summary: 'Juega también contra la idea del adversario.',
      theory: 'La profilaxis consiste en impedir los planes fuertes del rival antes de que aparezcan como amenazas directas. Es ajedrez adulto: no solo preguntas qué quiero yo, sino qué quiere el otro.',
      bullets: ['Pregunta siempre: ¿qué amenaza mi rival?', 'Quita casillas fuertes antes de que se ocupen.', 'Evita rupturas liberadoras.', 'A veces la mejor jugada es preventiva.'],
      exercise: 'En tres posiciones, encuentra primero la mejor idea del rival y después tu respuesta.'
    },
    {
      id: 'l12', level: 'expert', title: 'Construir repertorio propio', minutes: 18, xp: 240,
      summary: 'Diseña aperturas que encajen con tu estilo y no solo con la moda.',
      theory: 'Un repertorio útil debe tener ideas claras, respuestas contra desviaciones y posiciones que entiendas. No necesitas jugar diez aperturas: necesitas jugar pocas y saber por qué.',
      bullets: ['Elige una apertura principal con blancas.', 'Prepara dos defensas sólidas con negras.', 'Estudia planes típicos, no solo memoria.', 'Guarda tus errores recurrentes y prepara antídotos.'],
      exercise: 'Escoge una apertura de la sección Aperturas y crea tu mini ficha: ideas, planes y trampas que evitar.'
    }
  ];

  const PUZZLES = [
    { id: 'p01', title: 'Mate en una jugada', theme: 'Mate', difficulty: 'Principiante', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', solution: 'a1a8', prompt: 'Las negras tienen el rey encerrado. Encuentra el mate inmediato.', explanation: 'La torre sube a a8 y controla toda la octava fila. El rey negro no puede escapar por sus propios peones.' },
    { id: 'p02', title: 'Gana la dama', theme: 'Caballo', difficulty: 'Principiante', fen: '4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1', solution: 'c3d5', prompt: 'El caballo blanco puede capturar una pieza muy valiosa.', explanation: 'Cxd5 gana la dama. Antes de buscar mates, revisa siempre piezas enemigas sin defensa.' },
    { id: 'p03', title: 'Captura por columna abierta', theme: 'Torre', difficulty: 'Intermedio', fen: '4r1k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', solution: 'e1e8', prompt: 'Hay una torre negra en la misma columna. Calcula la captura correcta.', explanation: 'Txe8+ elimina la torre enemiga. Las columnas abiertas son autopistas para las torres.' },
    { id: 'p04', title: 'Horquilla real', theme: 'Horquilla', difficulty: 'Intermedio', fen: 'r3k2r/ppp2ppp/8/3q4/8/2N5/PPP2PPP/R3K2R w KQkq - 0 1', solution: 'c3d5', prompt: 'El caballo puede saltar al centro y ganar material.', explanation: 'Cxd5 gana la dama. El caballo en el centro ataca casillas críticas.' },
    { id: 'p05', title: 'Ataque al rey expuesto', theme: 'Dama', difficulty: 'Avanzado', fen: '6k1/6pp/8/8/8/3Q4/5PPP/6K1 w - - 0 1', solution: 'd3c4', prompt: 'Mejora la dama con jaque y reduce las casillas del rey.', explanation: 'Dc4+ centraliza la dama y crea una red de mate. En posiciones de ataque, mejora la pieza más fuerte con tempo.' },
    { id: 'p06', title: 'Final: torre activa', theme: 'Final', difficulty: 'Avanzado', fen: '8/8/8/5k2/8/6K1/6P1/7R w - - 0 1', solution: 'h1h5', prompt: 'La torre debe activarse cortando al rey enemigo.', explanation: 'Th5+ corta al rey y permite avanzar el peón con apoyo. En finales de torre, actividad antes que pasividad.' },
    { id: 'p07', title: 'Diagonal ganadora', theme: 'Alfil', difficulty: 'Principiante', fen: '4k3/1r6/8/8/8/8/6B1/4K3 w - - 0 1', solution: 'g2b7', prompt: 'El alfil blanco tiene una diagonal limpia hacia una pieza indefensa.', explanation: 'Axb7 gana la torre. Las diagonales largas suelen esconder capturas simples pero decisivas.' },
    { id: 'p08', title: 'Jaque centralizador', theme: 'Dama', difficulty: 'Intermedio', fen: '6k1/6pp/8/8/8/8/5PPP/3Q2K1 w - - 0 1', solution: 'd1d8', prompt: 'La dama puede entrar con jaque y dominar la octava fila.', explanation: 'Dd8+ activa la dama con tempo. Cuando una jugada mejora una pieza y da jaque, merece cálculo prioritario.' },
    { id: 'p09', title: 'Promoción inmediata', theme: 'Promoción', difficulty: 'Principiante', fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1', solution: 'a7a8', prompt: 'El peón blanco está a un paso de convertirse en una pieza decisiva.', explanation: 'a8=D corona. En finales, un peón pasado avanzado puede valer más que una pieza menor.' },
    { id: 'p10', title: 'Captura al paso', theme: 'Regla especial', difficulty: 'Intermedio', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', solution: 'e5d6', prompt: 'El último avance negro permite una captura especial inmediata.', explanation: 'exd6 al paso captura el peón que acaba de avanzar dos casillas. Solo se puede hacer en la jugada siguiente.' },
    { id: 'p11', title: 'Peón pasado móvil', theme: 'Final', difficulty: 'Intermedio', fen: '8/8/8/4k3/8/3K4/4P3/8 w - - 0 1', solution: 'e2e4', prompt: 'Usa el peón para ganar espacio y obligar al rey enemigo a decidir.', explanation: 'e4 crea un peón pasado avanzado. En finales de peones, cada tiempo puede cambiar el resultado.' },
    { id: 'p12', title: 'Torre a la octava', theme: 'Torre', difficulty: 'Avanzado', fen: '4k3/8/8/8/8/8/4P3/4K2R w - - 0 1', solution: 'h1h8', prompt: 'La torre puede entrar por la columna abierta con jaque.', explanation: 'Th8+ activa la torre detrás del rey enemigo. Las torres pertenecen a columnas abiertas y filas activas.' }
  ];

  const MASTER_PUZZLES = [
    { id: 'm01', title: 'Jugada tranquila que decide', theme: 'Profilaxis', difficulty: 'Maestro', fen: '6k1/5ppp/8/8/8/1B6/5PPP/6K1 w - - 0 1', solution: 'b3d5', prompt: 'No hay jaque inmediato. Busca la jugada que centraliza el alfil y controla el tablero.', explanation: 'Ad5 centraliza el alfil sobre la diagonal larga, controla ambos flancos y prepara la entrada del rey. A nivel maestro, la mejor jugada no siempre es la más ruidosa.' },
    { id: 'm02', title: 'Restringir antes de atacar', theme: 'Profilaxis', difficulty: 'Maestro', fen: '4k3/4p3/4P3/3P4/8/4K3/8/8 w - - 0 1', solution: 'e3d4', prompt: 'El rey blanco debe apoyar el avance sin permitir que el rey negro entre por d6.', explanation: 'Rd4 ocupa la casilla crítica antes que el rival y prepara ganar la oposición para escoltar los peones centrales.' },
    { id: 'm03', title: 'Alfil bueno contra alfil malo', theme: 'Final', difficulty: 'Maestro', fen: '8/5k2/1b6/4p3/3PP3/8/5K2/6B1 w - - 0 1', solution: 'g1h2', prompt: 'El alfil blanco necesita reubicarse hacia la diagonal donde de verdad es útil.', explanation: 'Ah2 reagrupa el alfil hacia la diagonal f4-e5, donde puede presionar el peón e5 y compensar que el alfil negro controla las casillas centrales claras.' },
    { id: 'm04', title: 'Pieza sobrecargada en el final', theme: 'Torre', difficulty: 'Maestro', fen: '6k1/4r3/8/8/8/8/4R2P/6K1 w - - 0 1', solution: 'e2e7', prompt: 'La torre negra defiende una casilla clave y no puede abandonar la fila.', explanation: 'Txe7 elimina la única defensora activa negra; al estar sobrecargada cubriendo la fila y el jaque, el cambio de torres favorece claramente al bando con el peón h.' },
    { id: 'm05', title: 'No abrir el centro todavía', theme: 'Estructura', difficulty: 'Maestro', fen: 'r3k2r/ppp2ppp/2n5/3pp3/3PP3/2N5/PPP2PPP/R3K2R w KQkq - 0 1', solution: 'c3d5', prompt: 'Antes de decidir la estructura central, hay una captura que rompe el equilibrio a tu favor.', explanation: 'Cxd5 gana un peón limpio porque la recaptura ...cxd5 deja peones centrales aislados y débiles; ganar el peón conviene más que sostener tensión indefinida.' },
    { id: 'm06', title: 'Reagrupación silenciosa', theme: 'Profilaxis', difficulty: 'Maestro', fen: 'r4rk1/pp3ppp/2n5/8/3N4/8/PPP2PPP/2KR3R w - - 0 1', solution: 'd4b3', prompt: 'El caballo blanco está mal ubicado. Reagrúpalo antes de que el rival organice contrajuego.', explanation: 'Cb3 libera el centro, apunta a c5/a5 y evita que el caballo quede expuesto a ...Cd4 o ...e5-e4 con tiempo. La mejora silenciosa de una pieza suele valer más que una amenaza directa débil.' }
  ];
  MASTER_PUZZLES.forEach(p => PUZZLES.push(p));

  const OPENINGS = [
    { name: 'Apertura Italiana', moves: '1. e4 e5 2. Cf3 Cc6 3. Ac4', level: 'Principiante', idea: 'Desarrollo natural, presión sobre f7 y enroque rápido.', plans: ['Controla el centro con c3 y d4.', 'Enroca antes de atacar.', 'Evita sacar la dama demasiado pronto.'], fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3' },
    { name: 'Apertura Española', moves: '1. e4 e5 2. Cf3 Cc6 3. Ab5', level: 'Intermedio', idea: 'Presiona el caballo que defiende e5 y construye ventaja posicional.', plans: ['Mantén tensión central.', 'Prepara c3 y d4.', 'Recoloca el alfil si lo atacan con a6.'], fen: 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3' },
    { name: 'Gambito de Dama', moves: '1. d4 d5 2. c4', level: 'Intermedio', idea: 'Ataca el centro negro y busca ventaja espacial.', plans: ['Recupera el peón de c4 si lo aceptan.', 'Desarrolla Cc3, Cf3 y Ag5.', 'Juega e3 o e4 según la estructura.'], fen: 'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3 0 2' },
    { name: 'Sistema Londres', moves: '1. d4 d5 2. Af4 Cf6 3. e3', level: 'Principiante', idea: 'Sistema sólido y fácil de recordar con desarrollo armónico.', plans: ['Coloca peones en c3/e3.', 'Caballo a f3 y alfil a d3.', 'Ataca el rey con Ce5 si es posible.'], fen: 'rnbqkb1r/ppp1pppp/5n2/3p4/3P1B2/4P3/PPP2PPP/RN1QKBNR b KQkq - 1 3' },
    { name: 'Defensa Caro-Kann', moves: '1. e4 c6 2. d4 d5', level: 'Intermedio', idea: 'Defensa sólida contra e4 con estructura sana.', plans: ['Desarrolla el alfil de c8 antes de e6.', 'Ataca el centro blanco.', 'Busca finales cómodos.'], fen: 'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq d6 0 3' },
    { name: 'Defensa Siciliana básica', moves: '1. e4 c5', level: 'Avanzado', idea: 'Juego desequilibrado: las negras pelean por d4 desde el flanco.', plans: ['Cambia un peón lateral por uno central.', 'Desarrolla Cc6/d6/e6 según variante.', 'No descuides el rey: el ataque blanco puede ser rápido.'], fen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2' }
  ];

  const ENDGAMES = [
    { name: 'Mate con dama', level: 'Principiante', goal: 'Llevar al rey rival al borde y cerrar la caja.', steps: ['No ahogues al rey.', 'Usa la dama para cortar filas o columnas.', 'Acerca tu rey.', 'Da mate cuando el rey esté en el borde.'], fen: '8/8/8/8/8/6K1/4Q3/7k w - - 0 1' },
    { name: 'Mate con torre', level: 'Principiante', goal: 'Cortar al rey enemigo y empujarlo al borde.', steps: ['La torre corta.', 'Tu rey acompaña.', 'Cuando el rey rival se acerque, aleja la torre.', 'Mate en el borde con apoyo del rey.'], fen: '8/8/8/8/8/6K1/4R3/7k w - - 0 1' },
    { name: 'Oposición', level: 'Intermedio', goal: 'Ganar la casilla crítica en finales de rey y peón.', steps: ['Los reyes enfrentados con una casilla entre medio crean oposición.', 'Quien no mueve gana la oposición.', 'Usa la oposición para avanzar el rey.', 'No empujes el peón demasiado pronto.'], fen: '8/8/8/4k3/8/4K3/4P3/8 w - - 0 1' },
    { name: 'Peón pasado', level: 'Intermedio', goal: 'Crear una amenaza que obligue al rival a defender.', steps: ['El peón pasado debe avanzar con apoyo.', 'El rey propio debe escoltarlo.', 'Distrae piezas enemigas.', 'Calcula la carrera de peones.'], fen: '8/8/8/4k3/8/3K4/4P3/8 w - - 0 1' },
    { name: 'Lucena', level: 'Avanzado', goal: 'Ganar final de torre con peón en séptima.', steps: ['Rey delante del peón.', 'Torre construye puente.', 'Bloquea jaques laterales.', 'Corona con técnica.'], fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1' },
    { name: 'Philidor', level: 'Avanzado', goal: 'Defender final de torre manteniendo la tercera fila.', steps: ['La torre defensora corta en tercera.', 'No dejes avanzar al rey atacante.', 'Cuando el peón avance, jaques por detrás.', 'Actividad defensiva constante.'], fen: '8/4k3/8/4P3/4K3/8/8/R6r b - - 0 1' },
    { name: 'Alfiles de distinto color: segunda debilidad', level: 'Maestro', goal: 'Evalúa cuándo un peón de más realmente gana y cuándo son tablas casi seguras.', steps: ['Cuenta peones pasados en ambos flancos, no solo el total.', 'Busca crear una segunda debilidad lejos de la primera.', 'El rey atacante debe apoyarse en el alfil, no solo en peones.', 'Si el defensor sacrifica el alfil por el último peón, revisa si el rey llega a tiempo.'], fen: '8/5k2/8/3p4/3P4/2b2K2/8/6B1 w - - 0 1' },
    { name: 'Caballo bloqueador contra peón pasado lejano', level: 'Maestro', goal: 'Usa el caballo para bloquear a distancia y luego capturar el peón pasado.', steps: ['El caballo bloquea siempre desde delante del peón, nunca desde el lado.', 'Un caballo lejos de la acción pierde la carrera; recolócalo pronto.', 'El rey defensor ayuda a inmovilizar, no solo el caballo.', 'Cambia el caballo por el peón solo si el final de reyes resultante es tablas.'], fen: '8/8/4k3/8/3p4/8/2N2K2/8 w - - 0 1' }
  ];

  const CLASSICS = [
    { name: 'Morphy vs Duque de Brunswick', year: 1858, lesson: 'Desarrollo rápido, piezas activas y ataque al rey en el centro.', key: 'No abras el centro si tu rey sigue sin seguridad.', fen: '4kb1r/p1p2ppp/1p2p3/8/2B5/2N5/PP3PPP/R1B1K2R w KQk - 0 1' },
    { name: 'Capablanca: técnica limpia', year: 1918, lesson: 'Simplificar cuando tienes ventaja y convertir sin permitir contrajuego.', key: 'La ventaja pequeña se gana eliminando la actividad rival.', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1' },
    { name: 'Fischer: iniciativa y cálculo', year: 1956, lesson: 'La iniciativa puede valer más que material si todas las piezas participan.', key: 'Antes de sacrificar, cuenta piezas atacantes y defensores.', fen: 'r3r1k1/pp3ppp/2p5/3q4/3P4/2N2Q2/PPP2PPP/R3R1K1 w - - 0 1' },
    { name: 'Kasparov: presión dinámica', year: 1999, lesson: 'Rupturas, piezas coordinadas y cálculo profundo.', key: 'Una pieza mal colocada del rival puede justificar abrir la posición.', fen: 'r2q1rk1/pp3ppp/2n1bn2/3p4/3P4/2NBPN2/PPQ2PPP/R1B2RK1 w - - 0 1' },
    { name: 'Polgar: ataque sin complejos', year: 1994, lesson: 'Ataque directo basado en desarrollo y cálculo preciso.', key: 'Atacar no es lanzar piezas: es crear amenazas inevitables.', fen: 'r1bq1rk1/ppp2ppp/2np1n2/4p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1' },
    { name: 'Carlsen: exprimir finales', year: 2013, lesson: 'Presión larga, mejora de piezas y paciencia.', key: 'No fuerces cuando puedes mejorar lentamente tu peor pieza.', fen: '8/8/4k3/3p4/3P4/4K3/8/8 w - - 0 1' }
  ];

  const EXAM = [
    { q: '¿Cuál es el objetivo de una partida de ajedrez?', a: ['Comer la dama', 'Dar jaque mate', 'Llegar con un peón al final', 'Mover primero la torre'], correct: 1, xp: 50 },
    { q: '¿Qué pieza puede saltar por encima de otras piezas?', a: ['Alfil', 'Torre', 'Caballo', 'Dama'], correct: 2, xp: 50 },
    { q: '¿Qué debes priorizar en la apertura?', a: ['Sacar la dama a atacar', 'Mover muchos peones laterales', 'Centro, desarrollo y rey seguro', 'Cambiar todas las piezas'], correct: 2, xp: 60 },
    { q: 'Una horquilla es...', a: ['Atacar dos objetivos a la vez', 'Cambiar damas', 'Mover dos peones', 'Defender una torre'], correct: 0, xp: 70 },
    { q: 'En un final de torre, normalmente es mejor...', a: ['Tener la torre pasiva', 'Activar la torre', 'Esconder el rey', 'Regalar peones para dar jaques'], correct: 1, xp: 70 },
    { q: 'La profilaxis consiste en...', a: ['Atacar siempre el rey', 'Impedir planes fuertes del rival', 'Promocionar un peón', 'Jugar solo aperturas cerradas'], correct: 1, xp: 90 },
    { q: '¿Cuándo es legal enrocar?', a: ['Siempre que el rey quiera', 'Si rey y torre no se han movido, no hay piezas entre medio y el rey no cruza jaque', 'Solo en el primer movimiento', 'Aunque el rey esté en jaque'], correct: 1, xp: 80 },
    { q: 'Una clavada absoluta afecta a una pieza que...', a: ['Protege un peón', 'Está delante del rey', 'Puede promocionar', 'Está en una esquina'], correct: 1, xp: 80 },
    { q: '¿Qué significa desarrollar una pieza?', a: ['Sacarla a una casilla activa', 'Cambiarla por un peón', 'Esconderla detrás del rey', 'Moverla dos veces seguidas sin motivo'], correct: 0, xp: 60 },
    { q: '¿Qué suele indicar una columna abierta?', a: ['Una ruta útil para torres y dama', 'Que el rey debe quedarse en el centro', 'Que no hay amenazas', 'Que los caballos valen más'], correct: 0, xp: 80 },
    { q: 'En finales de rey y peón, la oposición sirve para...', a: ['Ganar casillas críticas con el rey', 'Dar jaques con la dama', 'Evitar toda captura', 'Cambiar alfiles'], correct: 0, xp: 90 },
    { q: 'Un peón pasado es un peón que...', a: ['No tiene peones enemigos delante en su columna o columnas vecinas', 'Está doblado', 'No puede mover', 'Siempre corona en una jugada'], correct: 0, xp: 90 },
    { q: 'La captura al paso solo puede hacerse...', a: ['En cualquier momento', 'Justo después de que el peón rival avance dos casillas y quede a tu lado', 'Solo con la dama', 'Cuando estás en jaque mate'], correct: 1, xp: 100 },
    { q: 'Si tu rival amenaza mate en una, normalmente debes...', a: ['Ignorarlo y atacar', 'Responder a la amenaza de mate', 'Cambiar un peón cualquiera', 'Mover la dama al borde'], correct: 1, xp: 80 },
    { q: 'Antes de calcular variantes conviene mirar primero...', a: ['Jaque, capturas y amenazas', 'Solo jugadas de peón', 'La pieza más bonita', 'El reloj del rival'], correct: 0, xp: 80 },
    { q: '¿Qué pieza suele funcionar muy bien en casillas bloqueadas y cerradas?', a: ['Caballo', 'Torre', 'Dama', 'Rey enemigo'], correct: 0, xp: 80 },
    { q: '¿Qué es una pieza sobrecargada?', a: ['Una pieza que defiende demasiadas cosas a la vez', 'Una pieza que no puede capturar', 'Un peón en séptima', 'Un rey enrocado'], correct: 0, xp: 90 },
    { q: 'En la apertura, sacar la dama demasiado pronto puede ser malo porque...', a: ['Puede ser atacada ganando tiempos al rival', 'La dama no se puede mover', 'Impide enrocar siempre', 'Pierde su valor'], correct: 0, xp: 70 },
    { q: 'Cuando tienes ventaja material clara, una estrategia sana es...', a: ['Cambiar piezas sin permitir contrajuego', 'Complicar siempre', 'Dejar el rey en el centro', 'Regalar peones por estilo'], correct: 0, xp: 90 },
    { q: '¿Qué significa mejorar tu peor pieza?', a: ['Recolocar la pieza menos activa hacia una función útil', 'Convertirla en dama directamente', 'Esconderla para no verla', 'Cambiarla siempre por un peón'], correct: 0, xp: 90 }
  ];



  // Biblioteca final ampliada: contenido curado y generado en local, sin dependencias externas.
  function miniFen(pieces, side = 'w', castling = '-', ep = '-', halfmove = 0, fullmove = 1) {
    const board = Array(64).fill(null);
    pieces.forEach(([sq, code]) => {
      const color = code[0];
      const type = code[1].toUpperCase();
      board[algebraicToIndex(sq)] = { color, type };
    });
    let placement = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        const piece = board[idx(r, f)];
        if (!piece) empty++;
        else {
          if (empty) { placement += empty; empty = 0; }
          placement += piece.color === 'w' ? piece.type : piece.type.toLowerCase();
        }
      }
      if (empty) placement += empty;
      if (r < 7) placement += '/';
    }
    return `${placement} ${side} ${castling} ${ep} ${halfmove} ${fullmove}`;
  }

  LESSONS.push(
    { id: 'l13', level: 'beginner', title: 'Jaque, defensa y respuesta obligada', minutes: 8, xp: 110, summary: 'Aprende las tres formas de salir de un jaque.', theory: 'Cuando el rey está en jaque no puedes jugar cualquier idea bonita. Solo sirven tres familias: mover el rey a una casilla segura, capturar la pieza atacante o bloquear la línea de ataque si el jaque viene de dama, torre o alfil.', bullets: ['Primero identifica quién da jaque.', 'Comprueba si el rey tiene casillas seguras.', 'Busca capturar la pieza atacante.', 'Bloquea solo cuando la línea lo permita.'], exercise: 'En cada jaque que recibas, enumera las tres defensas antes de mover.' },
    { id: 'l14', level: 'beginner', title: 'No regalar piezas: piezas defendidas', minutes: 9, xp: 120, summary: 'Entrena el hábito de contar atacantes y defensores.', theory: 'La mayoría de partidas de principiante se pierden por piezas colgadas. Una pieza está colgada cuando puede ser capturada sin compensación suficiente. Antes de mover, revisa qué pieza tuya queda indefensa.', bullets: ['Cuenta atacantes y defensores.', 'Una pieza defendida una vez puede seguir perdiéndose.', 'No captures automáticamente si tu pieza queda atrapada.', 'El rey también es defensor en finales.'], exercise: 'Durante una partida contra IA, antes de cada jugada pregunta: ¿qué pieza mía queda sin defensa?' },
    { id: 'l15', level: 'beginner', title: 'Desarrollo con ritmo', minutes: 8, xp: 120, summary: 'Saca piezas ganando tiempos y evitando movimientos repetidos.', theory: 'Desarrollar no es solo sacar piezas: es colocarlas donde crean presión. Si atacas una pieza rival mientras mejoras la tuya, ganas un tiempo. Si mueves la misma pieza tres veces sin necesidad, regalas desarrollo.', bullets: ['Caballos antes que alfiles suele ser seguro.', 'Desarrolla con amenaza cuando puedas.', 'No persigas peones si atrasas todo tu ejército.', 'Conecta torres tras enrocar.'], exercise: 'Juega diez aperturas intentando no mover dos veces la misma pieza antes de enrocar.' },
    { id: 'l16', level: 'beginner', title: 'Patrones de mate básicos', minutes: 10, xp: 140, summary: 'Reconoce mate de pasillo, beso de dama y rey encerrado.', theory: 'Los mates básicos aparecen constantemente porque el rey necesita casillas de escape. Si esas casillas están ocupadas por sus propias piezas o controladas por las tuyas, una pieza mayor puede rematar.', bullets: ['El mate de pasillo aparece con peones delante del rey.', 'La dama necesita apoyo si se acerca al rey.', 'Una torre en séptima u octava puede asfixiar.', 'Antes del mate, elimina casillas de huida.'], exercise: 'Resuelve primero todas las tácticas de tema Mate.' },
    { id: 'l17', level: 'intermediate', title: 'Ataques dobles y descubiertos', minutes: 11, xp: 150, summary: 'Crea amenazas que el rival no pueda parar a la vez.', theory: 'El ataque doble funciona porque obliga al rival a elegir qué perder. El ataque descubierto añade una pieza oculta que se activa al mover otra. Son recursos de cálculo que convierten desarrollo en material.', bullets: ['Busca rey + dama como objetivos.', 'Mueve la pieza que tapa una línea.', 'Los jaques descubiertos son especialmente fuertes.', 'No todos los dobles son de caballo.'], exercise: 'En tácticas, no mires solo capturas: busca jugadas que amenacen dos cosas.' },
    { id: 'l18', level: 'intermediate', title: 'Clavadas, rayos X y piezas sobrecargadas', minutes: 12, xp: 160, summary: 'Exploita piezas que no pueden cumplir dos funciones.', theory: 'Una pieza clavada no puede moverse sin perder algo más valioso. Una pieza sobrecargada defiende demasiadas cosas. El rayo X aparece cuando una pieza ataca a través de otra.', bullets: ['Ataca la pieza clavada más veces.', 'Elimina defensores.', 'Obliga a una pieza sobrecargada a abandonar una defensa.', 'Las columnas y diagonales abiertas son claves.'], exercise: 'Marca visualmente la pieza rival que defiende más objetivos.' },
    { id: 'l19', level: 'intermediate', title: 'Rupturas de peones', minutes: 13, xp: 170, summary: 'Abre la posición en el momento correcto.', theory: 'Una ruptura de peones cambia la estructura y abre líneas. Debe prepararse con piezas colocadas detrás. Abrir el centro cuando tu rey está inseguro suele ser un error grave.', bullets: ['Prepara la ruptura con piezas activas.', 'Calcula capturas y recapturas.', 'Abre donde tienes superioridad.', 'No abras si tu rey es el más vulnerable.'], exercise: 'En cada apertura de la sección, identifica la ruptura típica.' },
    { id: 'l20', level: 'intermediate', title: 'Columnas abiertas y séptima fila', minutes: 12, xp: 160, summary: 'Usa torres como piezas activas, no como decoración.', theory: 'Una torre necesita líneas. En columnas abiertas presiona peones y piezas; en séptima fila ataca peones de base y encierra al rey. Doblar torres puede convertir presión en victoria.', bullets: ['Coloca torres en columnas abiertas.', 'Dobla torres si hay punto de entrada.', 'La séptima fila suele ser decisiva.', 'Evita torres pasivas defendiendo peones débiles.'], exercise: 'Carga una posición de final de torre y busca activar la torre antes de avanzar peones.' },
    { id: 'l21', level: 'intermediate', title: 'Alfiles buenos y malos', minutes: 10, xp: 150, summary: 'Evalúa alfiles según la estructura de peones.', theory: 'Un alfil es bueno cuando sus propios peones no bloquean sus diagonales principales. Un alfil malo puede seguir siendo útil si defiende debilidades o se cambia por una pieza activa.', bullets: ['Mira el color de tus peones centrales.', 'Busca diagonales largas.', 'Cambia el alfil malo si no tiene futuro.', 'Abre la posición para la pareja de alfiles.'], exercise: 'En una partida contra IA, decide cuál de tus piezas menores es peor y mejórala.' },
    { id: 'l22', level: 'intermediate', title: 'Caballos fuertes y casillas de avanzada', minutes: 11, xp: 150, summary: 'Aprende a crear caballos que no puedan ser expulsados.', theory: 'Un caballo en una casilla avanzada, protegido por un peón y sin peones rivales que lo expulsen, puede dominar la partida. Las posiciones cerradas aumentan su valor.', bullets: ['Busca casillas en quinta o sexta fila.', 'Protege el caballo con peón.', 'Evita cambiar tu caballo fuerte sin motivo.', 'Bloquea peones para cerrar la posición.'], exercise: 'Busca una casilla fuerte para caballo en cada apertura que estudies.' },
    { id: 'l23', level: 'advanced', title: 'Sacrificios correctos', minutes: 15, xp: 200, summary: 'Distingue ataque real de fantasía.', theory: 'Un sacrificio correcto tiene compensación: mate, recuperación de material, rey expuesto, desarrollo brutal o peones pasados. Sacrificar porque sí solo convierte una partida igualada en una derrota.', bullets: ['Cuenta piezas atacantes y defensoras.', 'Busca jaques forzados.', 'Evalúa si el rey rival queda expuesto.', 'Calcula la posición final, no la primera emoción.'], exercise: 'Antes de sacrificar, escribe cuál será tu amenaza si el rival acepta.' },
    { id: 'l24', level: 'advanced', title: 'Defensa activa', minutes: 14, xp: 190, summary: 'Defender no significa esperar pasivamente.', theory: 'La mejor defensa suele crear contrajuego. Cambiar piezas atacantes, devolver material, buscar jaques o activar una pieza dormida puede salvar posiciones inferiores.', bullets: ['Cambia la pieza atacante clave.', 'Busca contrajuego contra el rey rival.', 'No defiendas todas las amenazas de forma pasiva.', 'A veces devolver material elimina el ataque.'], exercise: 'Cuando estés peor contra la IA, busca una amenaza propia en vez de solo taparte.' },
    { id: 'l25', level: 'advanced', title: 'Transformar ventajas', minutes: 15, xp: 200, summary: 'Convierte ventaja de desarrollo en ataque, material o final ganado.', theory: 'Las ventajas no son eternas. Si tienes desarrollo, abre líneas. Si tienes material, cambia piezas. Si tienes estructura superior, fija debilidades. La técnica consiste en transformar una ventaja temporal en otra duradera.', bullets: ['Identifica qué ventaja tienes.', 'No mezcles planes incompatibles.', 'Cambia piezas cuando tienes material.', 'Abre líneas cuando tienes desarrollo.'], exercise: 'Al acabar una partida, anota qué ventaja tuviste y si la transformaste bien.' },
    { id: 'l26', level: 'advanced', title: 'Juego contra el rey enrocado', minutes: 16, xp: 210, summary: 'Ataca con piezas, rupturas y control de casillas.', theory: 'Atacar un rey enrocado exige abrir líneas y traer piezas. Empujar peones sin piezas cerca solo debilita tu propio rey. Las rupturas h4-h5, g4-g5 o sacrificios en h7/h2 dependen de cálculo concreto.', bullets: ['Trae dama, torres y piezas menores.', 'Abre una columna contra el rey.', 'Elimina defensores.', 'Calcula sacrificios temáticos.'], exercise: 'En una posición con enroques opuestos, mide quién llega antes.' },
    { id: 'l27', level: 'advanced', title: 'Juego posicional práctico', minutes: 16, xp: 210, summary: 'Aprende a ganar sin táctica inmediata.', theory: 'El juego posicional mejora piezas, restringe al rival y acumula pequeñas ventajas. No todas las posiciones tienen combinación; muchas se ganan porque el rival se queda sin buenas jugadas.', bullets: ['Restringe piezas rivales.', 'Fija debilidades antes de atacarlas.', 'Mejora tu peor pieza.', 'No rompas la tensión sin beneficio.'], exercise: 'Durante cinco jugadas seguidas, intenta mejorar piezas sin cambiar la estructura.' },
    { id: 'l28', level: 'expert', title: 'Candidatas y árbol de cálculo', minutes: 18, xp: 240, summary: 'Ordena variantes como un jugador de torneo.', theory: 'El cálculo experto no intenta verlo todo. Filtra candidatas, ordena las más forzadas y corta ramas inútiles. Los jaques y capturas obligan; las jugadas tranquilas requieren evaluación más fina.', bullets: ['Elige candidatas antes de calcular.', 'Ordena por fuerza: jaques, capturas, amenazas.', 'Corta variantes obviamente inferiores.', 'Verifica la posición final con calma.'], exercise: 'En una táctica avanzada, calcula dos candidatas completas antes de mover.' },
    { id: 'l29', level: 'expert', title: 'Finales de torre avanzados', minutes: 20, xp: 260, summary: 'Lucena, Philidor, actividad y jaques laterales.', theory: 'Los finales de torre son los más frecuentes. La actividad de la torre, la posición del rey y la distancia de jaques importan más que memorizar una frase.', bullets: ['Torre activa detrás del peón pasado.', 'Philidor defiende con tercera fila.', 'Lucena construye puente.', 'Los jaques laterales necesitan distancia.'], exercise: 'Practica Lucena y Philidor desde ambos bandos.' },
    { id: 'l30', level: 'expert', title: 'Preparación de repertorio anti-sorpresas', minutes: 20, xp: 260, summary: 'Prepara respuestas simples contra gambitos y rarezas.', theory: 'Un repertorio profesional y práctico incluye líneas principales, pero también respuestas contra trampas. No necesitas refutar todo: necesitas salir vivo, desarrollado y con planes claros.', bullets: ['Ten una línea segura contra gambitos.', 'Evita memorizar sin entender planes.', 'Prepara respuesta contra 1.e4 y 1.d4.', 'Guarda tus derrotas como material de entrenamiento.'], exercise: 'Elige tres aperturas del módulo y escribe tu plan contra desviaciones.' },
    { id: 'l31', level: 'expert', title: 'Evaluación tipo motor humano', minutes: 19, xp: 250, summary: 'Evalúa material, rey, actividad, estructura y tiempo.', theory: 'La evaluación fuerte combina factores. Material sin rey seguro puede no valer. Actividad sin objetivo puede evaporarse. La buena evaluación prioriza el factor más urgente de la posición.', bullets: ['Material.', 'Seguridad del rey.', 'Actividad de piezas.', 'Estructura de peones.', 'Tiempo e iniciativa.'], exercise: 'Antes de pedir sugerencia a la IA, evalúa tú la posición con esos cinco factores.' },
    { id: 'l32', level: 'expert', title: 'Cómo analizar tus partidas', minutes: 22, xp: 280, summary: 'Convierte cada derrota en mejora real.', theory: 'Analizar no es mirar solo dónde se perdió la dama. Primero marca momentos críticos, luego clasifica errores: apertura, táctica, plan, final, gestión emocional. Después crea una regla práctica para la próxima partida.', bullets: ['Busca el primer momento crítico.', 'Clasifica el error.', 'Encuentra una alternativa humana.', 'Crea una regla para no repetirlo.'], exercise: 'Tras una partida contra IA, anota una decisión mala y una regla para corregirla.' },
    { id: 'l33', level: 'master', title: 'Sacrificios posicionales', minutes: 20, xp: 300, summary: 'Entrega material por actividad duradera, no por un golpe táctico puntual.', theory: 'Un sacrificio posicional no busca mate en pocas jugadas: busca un dominio de casillas, una estructura de peones rota para siempre o una pieza mala de por vida para el rival. La compensación se evalúa en términos de años de partida, no de variantes forzadas.', bullets: ['Pregunta qué obtienes de forma permanente, no solo inmediata.', 'La calidad de las piezas restantes importa más que el conteo de puntos.', 'Un peón por iniciativa duradera puede valer más que táctica corta.', 'Compara tu peor pieza después del sacrificio con la peor pieza rival.'], exercise: 'Busca en tus partidas guardadas un momento donde cambiaste material por actividad y evalúa si la compensación fue real o solo estética.' },
    { id: 'l34', level: 'master', title: 'Estructuras de peones dinámicas', minutes: 19, xp: 290, summary: 'Cadenas, rupturas y desequilibrios que definen el plan de toda la partida.', theory: 'A nivel maestro, la estructura de peones no se juzga como buena o mala en abstracto: se juzga según qué piezas quedan en el tablero. Un peón doblado puede ser una fortaleza si abre una columna para tus torres; una mayoría de peones en un flanco vale distinto según haya alfiles de un color o caballos.', bullets: ['Relaciona cada debilidad de peones con las piezas presentes.', 'Decide rupturas según qué bando gana más al abrir líneas.', 'No fijes una estructura sin calcular el final resultante.', 'Los desequilibrios (alfil vs caballo, mayorías cruzadas) son la base del medio juego maestro.'], exercise: 'En una posición de las Aperturas, identifica dos estructuras de peones posibles y decide cuál favorece tu tipo de piezas.' },
    { id: 'l35', level: 'master', title: 'Finales de piezas menores avanzados', minutes: 21, xp: 300, summary: 'Alfiles de distinto color, alfil contra caballo y parejas de alfiles en el final.', theory: 'Los finales de piezas menores parecen simples y esconden la mayor tasa de errores en partidas largas. Los alfiles de distinto color tienden a tablas incluso con peones de más, salvo que haya ataque directo al rey. El alfil suele ganar en posiciones abiertas; el caballo, en posiciones cerradas o con peones en un solo flanco.', bullets: ['Alfiles de distinto color: busca actividad y ataque, no solo material.', 'Caballo fuerte: bloquea peones pasados rivales desde delante.', 'Alfil fuerte: ataca peones en ambos flancos a la vez.', 'Cuenta siempre las casillas de color contrario al alfil rival como refugio.'], exercise: 'Practica en el tablero libre un final de alfiles de distinto color con un peón de más y comprueba si de verdad se puede ganar.' },
    { id: 'l36', level: 'master', title: 'Planificación en varias fases', minutes: 22, xp: 310, summary: 'Conecta apertura, medio juego y final en un solo plan coherente.', theory: 'Un jugador maestro no piensa en tres partidas separadas (apertura, medio juego, final): piensa en una sola línea de decisiones. La elección de apertura ya condiciona qué final buscarás. El plan de medio juego debe apuntar a un tipo de final favorable, no solo a ganar material a corto plazo.', bullets: ['Elige aperturas pensando en el final típico que generan.', 'Durante el medio juego, pregúntate qué final quieres alcanzar.', 'No cambies de plan por una amenaza menor si el plan de fondo sigue siendo bueno.', 'Revisa tus partidas completas, no solo el momento del error.'], exercise: 'Elige una apertura de tu repertorio y describe por escrito el tipo de final que buscas con ella dentro de 25 jugadas.' },
    { id: 'l37', level: 'master', title: 'Profilaxis avanzada y recursos ocultos', minutes: 21, xp: 300, summary: 'Detecta amenazas que aún no existen en el tablero pero existen en la posición.', theory: 'La profilaxis de nivel maestro no solo responde a la amenaza visible: anticipa recursos que el rival podría crear en dos o tres jugadas mediante reagrupaciones silenciosas. Esto exige comparar tu peor pieza con la peor pieza rival y preguntar quién puede mejorarla antes.', bullets: ['Busca reagrupaciones rivales de 2-3 jugadas, no solo la jugada inmediata.', 'Identifica qué pieza rival "sueña" con activarse.', 'Una jugada profiláctica útil suele mejorar tu posición aunque el rival no ataque.', 'No conviertas la profilaxis en pasividad total: sigue buscando tu propio plan.'], exercise: 'En una partida propia ya jugada, busca un momento donde el rival mejoró una pieza en silencio y decide cómo lo habrías impedido.' },
    { id: 'l38', level: 'master', title: 'Autoanálisis con motor: del dato a la mejora', minutes: 23, xp: 320, summary: 'Usa el motor para entender el porqué, no solo para saber el error.', theory: 'Un motor te dice qué jugada era mejor, pero no te dice por qué la jugaste mal ni cómo evitarlo. El trabajo maestro consiste en tomar cada momento crítico marcado por el motor, entender el patrón humano detrás del error y convertirlo en una regla de decisión concreta para tus próximas partidas.', bullets: ['Usa la revisión con motor para localizar momentos críticos, no para memorizar líneas.', 'Pregúntate: ¿fue cálculo, evaluación o falta de atención?', 'Convierte cada error recurrente en una pregunta que te haces antes de mover.', 'Revisa periódicamente si tu precisión mejora entre partidas, no solo en una.' ], exercise: 'Juega una partida contra la IA, usa la revisión automática con motor en Progreso y anota una regla concreta a partir de un momento crítico real.' }
  );

  const tacticTemplates = [
    ['Caballo gana dama', 'Caballo', 'Principiante', 'c3', 'd5', 'wN', 'bQ'], ['Caballo gana torre', 'Caballo', 'Principiante', 'f3', 'h4', 'wN', 'bR'], ['Caballo al centro', 'Horquilla', 'Intermedio', 'b5', 'd6', 'wN', 'bQ'], ['Caballo activo', 'Horquilla', 'Intermedio', 'e4', 'f6', 'wN', 'bR'], ['Caballo táctico', 'Caballo', 'Intermedio', 'g5', 'e6', 'wN', 'bQ'], ['Caballo captura', 'Caballo', 'Principiante', 'c4', 'b6', 'wN', 'bR'], ['Caballo en h5', 'Horquilla', 'Intermedio', 'f4', 'h5', 'wN', 'bQ'], ['Caballo defensivo', 'Caballo', 'Principiante', 'd2', 'f3', 'wN', 'bR'],
    ['Alfil en diagonal larga', 'Alfil', 'Principiante', 'g2', 'b7', 'wB', 'bR'], ['Alfil captura torre', 'Alfil', 'Intermedio', 'c4', 'f7', 'wB', 'bR'], ['Alfil por diagonal', 'Alfil', 'Intermedio', 'b5', 'e8', 'wB', 'bQ'], ['Alfil incisivo', 'Alfil', 'Principiante', 'h3', 'c8', 'wB', 'bR'], ['Alfil gana dama', 'Alfil', 'Avanzado', 'a2', 'g8', 'wB', 'bQ'], ['Alfil central', 'Alfil', 'Intermedio', 'e2', 'h5', 'wB', 'bR'], ['Alfil activo', 'Alfil', 'Principiante', 'd3', 'h7', 'wB', 'bR'], ['Alfil al flanco', 'Alfil', 'Intermedio', 'f1', 'b5', 'wB', 'bQ'],
    ['Torre a la octava', 'Torre', 'Intermedio', 'a1', 'a8', 'wR', 'bB'], ['Torre gana dama', 'Torre', 'Intermedio', 'h1', 'h7', 'wR', 'bQ'], ['Torre por columna', 'Torre', 'Principiante', 'd1', 'd7', 'wR', 'bR'], ['Torre lateral', 'Torre', 'Intermedio', 'a4', 'h4', 'wR', 'bQ'], ['Torre activa', 'Torre', 'Avanzado', 'f1', 'f7', 'wR', 'bQ'], ['Torre precisa', 'Torre', 'Intermedio', 'b1', 'b8', 'wR', 'bR'], ['Torre en séptima', 'Torre', 'Avanzado', 'g1', 'g7', 'wR', 'bQ'], ['Torre limpia', 'Torre', 'Principiante', 'c1', 'c8', 'wR', 'bB'],
    ['Dama entra con jaque', 'Dama', 'Intermedio', 'd1', 'd8', 'wQ', 'bR'], ['Dama gana torre', 'Dama', 'Principiante', 'a4', 'h4', 'wQ', 'bR'], ['Dama diagonal', 'Dama', 'Intermedio', 'b3', 'f7', 'wQ', 'bR'], ['Dama central', 'Dama', 'Avanzado', 'e2', 'e7', 'wQ', 'bR'], ['Dama al flanco', 'Dama', 'Intermedio', 'b5', 'e8', 'wQ', 'bR'], ['Dama captura', 'Dama', 'Principiante', 'c2', 'c7', 'wQ', 'bR'], ['Dama activa', 'Dama', 'Intermedio', 'f3', 'a8', 'wQ', 'bR'], ['Dama en diagonal', 'Dama', 'Avanzado', 'g4', 'c8', 'wQ', 'bR']
  ];

  tacticTemplates.forEach((t, index) => {
    const [title, theme, difficulty, from, to, whitePiece, blackPiece] = t;
    PUZZLES.push({
      id: `pc${String(index + 1).padStart(2, '0')}`,
      title,
      theme,
      difficulty,
      fen: miniFen([['e1','wK'], ['h8','bK'], [from, whitePiece], [to, blackPiece]]),
      solution: `${from}${to}`,
      prompt: 'Encuentra la captura táctica más fuerte y gana material decisivo.',
      explanation: `La jugada ${from}-${to} gana una pieza importante. Antes de mover, revisa siempre jaques, capturas y amenazas.`
    });
  });

  const promotionFiles = ['a', 'b', 'c', 'd', 'e', 'f'];
  promotionFiles.forEach((fileChar, index) => {
    PUZZLES.push({ id: `pp${index + 1}`, title: 'Promoción decisiva', theme: 'Promoción', difficulty: index < 2 ? 'Principiante' : 'Intermedio', fen: miniFen([['e1','wK'], ['h8','bK'], [`${fileChar}7`, 'wP']]), solution: `${fileChar}7${fileChar}8`, prompt: 'El peón pasado ha llegado a la séptima. Remata la ventaja.', explanation: 'Promocionar crea una dama nueva y normalmente decide el final. Calcula siempre si el rey rival puede acercarse.' });
  });

  const epPairs = [['e5','d6','d5'], ['c5','d6','d5'], ['d5','e6','e5'], ['f5','e6','e5'], ['b5','c6','c5'], ['g5','f6','f5']];
  epPairs.forEach(([from, ep, blackPawn], index) => {
    PUZZLES.push({ id: `pe${index + 1}`, title: 'Captura al paso práctica', theme: 'Regla especial', difficulty: 'Intermedio', fen: miniFen([['e1','wK'], ['h8','bK'], [from, 'wP'], [blackPawn, 'bP']], 'w', '-', ep), solution: `${from}${ep}`, prompt: 'El último avance del peón rival permite una captura al paso.', explanation: 'La captura al paso solo existe inmediatamente después del avance doble del peón rival. Si esperas, desaparece.' });
  });



  const blackTacticTemplates = [
    ['Caballo negro gana dama', 'Caballo', 'Principiante', 'c6', 'd4', 'bN', 'wQ'], ['Caballo negro activo', 'Caballo', 'Intermedio', 'f6', 'h5', 'bN', 'wR'], ['Caballo negro táctico', 'Horquilla', 'Intermedio', 'b4', 'd3', 'bN', 'wQ'], ['Caballo negro central', 'Caballo', 'Intermedio', 'e5', 'f3', 'bN', 'wR'], ['Caballo negro profundo', 'Horquilla', 'Avanzado', 'g4', 'e3', 'bN', 'wQ'], ['Caballo negro captura', 'Caballo', 'Principiante', 'c5', 'b3', 'bN', 'wR'], ['Caballo negro al borde', 'Caballo', 'Intermedio', 'f5', 'h4', 'bN', 'wQ'], ['Caballo negro defensivo', 'Caballo', 'Principiante', 'd7', 'f6', 'bN', 'wR'],
    ['Alfil negro diagonal', 'Alfil', 'Principiante', 'g7', 'b2', 'bB', 'wR'], ['Alfil negro captura', 'Alfil', 'Intermedio', 'c5', 'f2', 'bB', 'wQ'], ['Alfil negro largo', 'Alfil', 'Intermedio', 'h6', 'c1', 'bB', 'wR'], ['Alfil negro táctico', 'Alfil', 'Avanzado', 'a7', 'g1', 'bB', 'wQ'], ['Alfil negro activo', 'Alfil', 'Principiante', 'd6', 'h2', 'bB', 'wR'], ['Alfil negro preciso', 'Alfil', 'Intermedio', 'f8', 'b4', 'bB', 'wQ'], ['Alfil negro incisivo', 'Alfil', 'Avanzado', 'e7', 'h4', 'bB', 'wR'], ['Alfil negro gana pieza', 'Alfil', 'Principiante', 'b6', 'f2', 'bB', 'wR'],
    ['Torre negra en columna', 'Torre', 'Intermedio', 'a8', 'a1', 'bR', 'wB'], ['Torre negra gana dama', 'Torre', 'Intermedio', 'b8', 'b1', 'bR', 'wQ'], ['Torre negra activa', 'Torre', 'Principiante', 'd8', 'd2', 'bR', 'wR'], ['Torre negra lateral', 'Torre', 'Intermedio', 'h7', 'a7', 'bR', 'wQ'], ['Torre negra precisa', 'Torre', 'Avanzado', 'f8', 'f2', 'bR', 'wQ'], ['Torre negra séptima', 'Torre', 'Intermedio', 'c8', 'c2', 'bR', 'wR'], ['Torre negra limpia', 'Torre', 'Principiante', 'g8', 'g2', 'bR', 'wB'], ['Torre negra por fila', 'Torre', 'Avanzado', 'a6', 'h6', 'bR', 'wQ'],
    ['Dama negra entra', 'Dama', 'Intermedio', 'd8', 'd1', 'bQ', 'wR'], ['Dama negra diagonal', 'Dama', 'Intermedio', 'b6', 'f2', 'bQ', 'wR'], ['Dama negra central', 'Dama', 'Avanzado', 'e7', 'e2', 'bQ', 'wR'], ['Dama negra al flanco', 'Dama', 'Intermedio', 'a4', 'd4', 'bQ', 'wR'], ['Dama negra captura', 'Dama', 'Principiante', 'c7', 'c2', 'bQ', 'wR'], ['Dama negra larga', 'Dama', 'Intermedio', 'f6', 'a1', 'bQ', 'wR'], ['Dama negra precisa', 'Dama', 'Avanzado', 'g5', 'c1', 'bQ', 'wR'], ['Dama negra activa', 'Dama', 'Principiante', 'a7', 'a2', 'bQ', 'wR']
  ];

  blackTacticTemplates.forEach((t, index) => {
    const [title, theme, difficulty, from, to, blackPiece, whitePiece] = t;
    PUZZLES.push({
      id: `pb${String(index + 1).padStart(2, '0')}`,
      title,
      theme,
      difficulty,
      fen: miniFen([['e1','wK'], ['h8','bK'], [from, blackPiece], [to, whitePiece]], 'b'),
      solution: `${from}${to}`,
      prompt: 'Juegan negras. Encuentra la captura táctica que gana material.',
      explanation: `La jugada ${from}-${to} gana material porque aprovecha una pieza blanca vulnerable.`
    });
  });

  ['a', 'b', 'c', 'd', 'e', 'f'].forEach((fileChar, index) => {
    PUZZLES.push({ id: `bp${index + 1}`, title: 'Promoción negra decisiva', theme: 'Promoción', difficulty: index < 2 ? 'Principiante' : 'Intermedio', fen: miniFen([['h1','wK'], ['e8','bK'], [`${fileChar}2`, 'bP']], 'b'), solution: `${fileChar}2${fileChar}1`, prompt: 'Juegan negras. El peón pasado está a un paso de coronar.', explanation: 'La promoción convierte el peón en una dama y cambia por completo el final.' });
  });

  const blackEpPairs = [['e4','d3','d4'], ['c4','d3','d4'], ['d4','e3','e4'], ['f4','e3','e4'], ['b4','c3','c4'], ['g4','f3','f4']];
  blackEpPairs.forEach(([from, ep, whitePawn], index) => {
    PUZZLES.push({ id: `be${index + 1}`, title: 'Captura al paso negra', theme: 'Regla especial', difficulty: 'Intermedio', fen: miniFen([['h1','wK'], ['e8','bK'], [from, 'bP'], [whitePawn, 'wP']], 'b', '-', ep), solution: `${from}${ep}`, prompt: 'Juegan negras. El avance doble blanco permite capturar al paso.', explanation: 'La captura al paso también existe para negras y solo puede hacerse inmediatamente.' });
  });

  OPENINGS.push(
    { name: 'Defensa Francesa', moves: '1. e4 e6 2. d4 d5', level: 'Intermedio', idea: 'Estructura sólida y contraataque central.', plans: ['Ataca la cadena con c5.', 'Desarrolla el alfil malo con paciencia.', 'Busca presión sobre d4.'], fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w - - 0 3' },
    { name: 'Defensa Pirc', moves: '1. e4 d6 2. d4 Cf6 3. Cc3 g6', level: 'Avanzado', idea: 'Permite centro blanco para atacarlo después.', plans: ['Fianchetta el alfil.', 'Golpea con c5 o e5.', 'No permitas ataque directo sin contrajuego.'], fen: 'rnbqkb1r/ppp1pp1p/3p1np1/8/3PP3/2N5/PPP2PPP/R1BQKBNR w - - 0 4' },
    { name: 'Defensa Moderna', moves: '1. e4 g6 2. d4 Ag7', level: 'Avanzado', idea: 'Juego flexible desde el flanco.', plans: ['Presiona el centro desde lejos.', 'Rompe con c5 o e5.', 'Evita quedar demasiado pasivo.'], fen: 'rnbqk1nr/ppppppbp/6p1/8/3PP3/8/PPP2PPP/RNBQKBNR w - - 1 3' },
    { name: 'Defensa Escandinava', moves: '1. e4 d5', level: 'Principiante', idea: 'Desafía el centro desde la primera jugada.', plans: ['Recupera con dama o caballo.', 'Desarrolla rápido para no perder tiempos.', 'Busca estructura simple.'], fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w - d6 0 2' },
    { name: 'Defensa Alekhine', moves: '1. e4 Cf6', level: 'Avanzado', idea: 'Provoca avances de peones para atacarlos después.', plans: ['Ataca el centro extendido.', 'No pierdas demasiados tiempos con el caballo.', 'Busca rupturas d6 o c5.'], fen: 'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w - - 1 2' },
    { name: 'Apertura Inglesa', moves: '1. c4', level: 'Intermedio', idea: 'Controla d5 desde el flanco.', plans: ['Fianchetta opcional con g3.', 'Presiona el centro sin ocuparlo de golpe.', 'Transpone a estructuras de dama.'], fen: 'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b - c3 0 1' },
    { name: 'Apertura Reti', moves: '1. Cf3 d5 2. c4', level: 'Intermedio', idea: 'Desarrollo flexible y presión a distancia.', plans: ['Controla el centro con piezas.', 'Fianchetta el alfil.', 'Rompe con d4 cuando convenga.'], fen: 'rnbqkbnr/ppp1pppp/8/3p4/2P5/5N2/PP1PPPPP/RNBQKB1R b - c3 0 2' },
    { name: 'Ataque Indio de Rey', moves: 'Cf3, g3, Ag2, d3, e4', level: 'Intermedio', idea: 'Sistema universal con ataque en el flanco de rey.', plans: ['Desarrolla en esquema fijo.', 'Prepara e4.', 'Ataca con h4-h5 o e5 según posición.'], fen: 'rnbqkbnr/pppppppp/8/8/4P3/3P1NP1/PPP2PBP/RNBQK2R b - - 0 4' },
    { name: 'India de Rey', moves: '1. d4 Cf6 2. c4 g6 3. Cc3 Ag7', level: 'Avanzado', idea: 'Contraataque negro contra centro blanco.', plans: ['Enroca rápido.', 'Golpea con e5 o c5.', 'Ataca en flanco de rey si el centro se cierra.'], fen: 'rnbqk2r/ppppppbp/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR w - - 1 4' },
    { name: 'India de Dama', moves: '1. d4 Cf6 2. c4 e6 3. Cf3 b6', level: 'Avanzado', idea: 'Control oscuro y presión sobre e4.', plans: ['Fianchetta por b7.', 'Controla e4.', 'Busca rupturas c5 o d5.'], fen: 'rnbqkb1r/p1pp1ppp/1p2pn2/8/2PP4/5N2/PP2PPPP/RNBQKB1R w - - 0 4' },
    { name: 'Nimzoindia', moves: '1. d4 Cf6 2. c4 e6 3. Cc3 Ab4', level: 'Avanzado', idea: 'Presión sobre c3 y control de e4.', plans: ['Dobla peones si conviene.', 'Controla casillas oscuras.', 'Juega c5 o d5 según estructura.'], fen: 'rnbqk2r/pppp1ppp/4pn2/8/1bPP4/2N5/PP2PPPP/R1BQKBNR w - - 2 4' },
    { name: 'Catalana', moves: '1. d4 d5 2. c4 e6 3. g3', level: 'Avanzado', idea: 'Presión larga del alfil en g2.', plans: ['Recupera peón de c4 si se acepta.', 'Presiona diagonal h1-a8.', 'Juega finales con presión estable.'], fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/6P1/PP2PP1P/RNBQKBNR b - - 0 3' },
    { name: 'Gambito de Rey', moves: '1. e4 e5 2. f4', level: 'Avanzado', idea: 'Sacrificio agresivo para abrir la columna f.', plans: ['Desarrolla rápido.', 'No olvides la seguridad del rey.', 'Ataca f7 y el centro.'], fen: 'rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b - f3 0 2' },
    { name: 'Vienesa', moves: '1. e4 e5 2. Cc3', level: 'Principiante', idea: 'Desarrollo natural con opciones de f4.', plans: ['Desarrolla piezas rápido.', 'Prepara f4 si el centro lo permite.', 'No retrases el enroque.'], fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR b - - 1 2' },
    { name: 'Escocesa', moves: '1. e4 e5 2. Cf3 Cc6 3. d4', level: 'Intermedio', idea: 'Abre el centro pronto.', plans: ['Desarrolla con energía.', 'Acepta estructuras abiertas.', 'Calcula cambios centrales.'], fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b - d3 0 3' },
    { name: 'Cuatro Caballos', moves: '1. e4 e5 2. Cf3 Cc6 3. Cc3 Cf6', level: 'Principiante', idea: 'Desarrollo simétrico y sólido.', plans: ['Rompe simetría con Ab5 o d4.', 'Enroca rápido.', 'Evita cambios sin plan.'], fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w - - 4 4' },
    { name: 'Holandesa', moves: '1. d4 f5', level: 'Avanzado', idea: 'Control de e4 y ataque en flanco de rey.', plans: ['Desarrolla sin debilitar demasiado el rey.', 'Busca e6, Cf6 y enroque.', 'Ataca con piezas, no solo peones.'], fen: 'rnbqkbnr/ppppp1pp/8/5p2/3P4/8/PPP1PPPP/RNBQKBNR w - f6 0 2' },
    { name: 'Benoni Moderna', moves: '1. d4 Cf6 2. c4 c5 3. d5 e6', level: 'Experto', idea: 'Estructura desequilibrada con peón pasado blanco y contrajuego negro.', plans: ['Presiona e4 y b2.', 'Busca ruptura b5.', 'Acepta juego dinámico.'], fen: 'rnbqkb1r/pp1p1ppp/4pn2/2pP4/2P5/8/PP2PPPP/RNBQKBNR w - c6 0 4' }
  );

  ENDGAMES.push(
    { name: 'Rey y peón: casillas críticas', level: 'Principiante', goal: 'Ganar oposición y entrar delante del peón.', steps: ['Coloca el rey delante del peón.', 'Gana oposición.', 'No empujes si pierdes la casilla crítica.', 'Corona con apoyo del rey.'], fen: '8/8/8/4k3/8/4K3/4P3/8 w - - 0 1' },
    { name: 'Peón de torre: tablas típicas', level: 'Intermedio', goal: 'Entender por qué el peón de torre puede no ganar.', steps: ['El rey defensor busca la esquina.', 'El atacante necesita expulsarlo.', 'Sin espacio, puede ser tablas.', 'Evita cambiar al peón equivocado.'], fen: '7k/8/7K/7P/8/8/8/8 w - - 0 1' },
    { name: 'Dama contra peón en séptima', level: 'Avanzado', goal: 'Coordinar jaques para acercar el rey.', steps: ['Da jaques obligando al rey a tapar.', 'Acerca tu rey en los tempos.', 'Cuidado con peones de torre y alfil.', 'No permitas coronación con jaque.'], fen: '4k3/1P6/8/8/8/8/8/4K2Q w - - 0 1' },
    { name: 'Torre detrás del peón pasado', level: 'Intermedio', goal: 'Colocar la torre en la posición más activa.', steps: ['Torre detrás del peón propio.', 'Torre detrás del peón rival si defiendes.', 'Activa el rey.', 'Evita la torre pasiva delante del peón.'], fen: '8/8/8/4k3/4P3/8/4K3/R7 w - - 0 1' },
    { name: 'Alfiles de distinto color', level: 'Avanzado', goal: 'Entender ataque y defensa en diagonales opuestas.', steps: ['Con peones en un flanco suele ser tablas.', 'Con ataque al rey puede ser muy peligroso.', 'Bloquea en casillas del color correcto.', 'Crea dos debilidades.'], fen: '8/8/3bk3/8/3B4/4K3/4P3/8 w - - 0 1' },
    { name: 'Caballo contra peón pasado', level: 'Intermedio', goal: 'Usar el caballo para bloquear y atacar.', steps: ['El caballo bloquea muy bien.', 'Busca horquillas al rey y peón.', 'No alejes el rey defensor.', 'Calcula tiempos de coronación.'], fen: '8/8/8/4k3/4p3/8/4K3/2N5 w - - 0 1' },
    { name: 'Pareja de alfiles en final', level: 'Avanzado', goal: 'Abrir la posición para usar ambos colores.', steps: ['Abre diagonales.', 'Crea amenazas en ambos flancos.', 'Evita bloquear tus propios alfiles.', 'El rey centralizado remata.'], fen: '8/8/3k4/8/2B1B3/4K3/4P3/8 w - - 0 1' },
    { name: 'Torre activa defensiva', level: 'Intermedio', goal: 'Buscar jaques por detrás en vez de defensa pasiva.', steps: ['No pegues la torre al peón si puedes dar jaques.', 'Ataca peones desde atrás.', 'Mantén distancia lateral.', 'El rey defensor corta el avance.'], fen: '8/4k3/8/4P3/4K3/8/r7/8 b - - 0 1' },
    { name: 'Final de damas: jaque perpetuo', level: 'Avanzado', goal: 'Salvar posiciones con actividad y jaques.', steps: ['Busca rey expuesto.', 'No cambies damas si pierdes final.', 'Mantén jaques seguros.', 'Evita simplificar sin cálculo.'], fen: '6k1/8/P7/3q4/8/8/1Q6/6K1 b - - 0 1' },
    { name: 'Zugzwang básico', level: 'Experto', goal: 'Forzar al rival a empeorar por obligación.', steps: ['Quita jugadas útiles.', 'Mantén oposición.', 'No rompas la posición antes de tiempo.', 'El turno puede valer una pieza.'], fen: '8/8/3k4/3P4/3K4/8/8/8 b - - 0 1' },
    { name: 'Triangulación', level: 'Experto', goal: 'Perder un tiempo para ceder el turno malo.', steps: ['Usa el rey para volver a posición similar.', 'Cambia el turno.', 'Fuerza zugzwang.', 'Necesita espacio de maniobra.'], fen: '8/8/8/3k4/3P4/3K4/8/8 w - - 0 1' },
    { name: 'Fortaleza', level: 'Experto', goal: 'Construir una posición que no pueda romperse.', steps: ['Bloquea entradas.', 'No persigas material inútil.', 'Mantén piezas en casillas clave.', 'Obliga al rival a repetir.'], fen: '8/8/8/3k4/3P4/3K4/2B5/8 b - - 0 1' }
  );

  CLASSICS.push(
    { name: 'Anderssen: ataque romántico', year: 1851, lesson: 'Desarrollo, iniciativa y sacrificios coordinados.', key: 'Sacrificar solo funciona si cada pieza entra con tempo.', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w - - 0 1' },
    { name: 'Steinitz: acumulación posicional', year: 1886, lesson: 'Las ventajas pequeñas se convierten en presión estable.', key: 'No ataques si la posición pide mejorar piezas.', fen: 'r1bq1rk1/ppp2ppp/2n2n2/3pp3/3PP3/2N2N2/PPP2PPP/R1BQ1RK1 w - - 0 1' },
    { name: 'Lasker: defensa práctica', year: 1910, lesson: 'Crear problemas al rival puede valer tanto como la objetividad.', key: 'La resistencia activa fuerza errores humanos.', fen: 'r2q1rk1/ppp2ppp/2n2n2/3pp3/3PP3/2N1BN2/PPP2PPP/R2Q1RK1 b - - 0 1' },
    { name: 'Alekhine: ataque a largo plazo', year: 1927, lesson: 'La coordinación puede construir amenazas imparables.', key: 'Mejora todas las piezas antes de abrir líneas.', fen: 'r1bq1rk1/pp3ppp/2n1pn2/2pp4/3P4/2PBPN2/PP3PPP/RNBQ1RK1 w - - 0 1' },
    { name: 'Botvinnik: estructura y plan', year: 1948, lesson: 'La estructura dicta el ala donde jugar.', key: 'El plan correcto nace de los peones.', fen: 'r2q1rk1/pp1n1ppp/2p1pn2/3p4/2PP4/2N1PN2/PP3PPP/R1BQ1RK1 w - - 0 1' },
    { name: 'Tal: iniciativa sobre material', year: 1960, lesson: 'El cálculo táctico puede superar reglas materiales.', key: 'La iniciativa debe crear amenazas continuas.', fen: 'r1bq1rk1/ppp2ppp/2np1n2/4p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1' },
    { name: 'Karpov: restricción total', year: 1978, lesson: 'Quitar contrajuego al rival puede ser decisivo.', key: 'Antes de atacar, inmoviliza.', fen: 'r2q1rk1/pp1n1ppp/2p1pn2/3p4/2PP4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 1' },
    { name: 'Anand: velocidad y precisión', year: 2008, lesson: 'Desarrollo rápido con táctica limpia.', key: 'Una preparación clara simplifica decisiones complejas.', fen: 'r1bq1rk1/ppp2ppp/2np1n2/4p3/2BPP3/2N2N2/PPP2PPP/R1BQ1RK1 b - - 0 1' },
    { name: 'Kramnik: técnica de finales', year: 2000, lesson: 'Neutralizar actividad rival antes de convertir.', key: 'La técnica empieza impidiendo contrajuego.', fen: '8/8/4k3/3p4/3P4/4K3/4P3/8 w - - 0 1' },
    { name: 'Hou Yifan: armonía de piezas', year: 2017, lesson: 'Piezas coordinadas crean amenazas sin forzar.', key: 'Una pieza bien puesta mejora a las demás.', fen: 'r2q1rk1/ppp2ppp/2np1n2/4p3/2BPP3/2N2N2/PPP2PPP/R1BQ1RK1 w - - 0 1' },
    { name: 'Nakamura: dinamismo moderno', year: 2020, lesson: 'Actividad y cálculo rápido en posiciones desequilibradas.', key: 'En posiciones dinámicas, la iniciativa manda.', fen: 'r1bq1rk1/pp3ppp/2np1n2/2p1p3/2BPP3/2N2N2/PPP2PPP/R1BQ1RK1 w - - 0 1' },
    { name: 'Ding Liren: resistencia y cálculo', year: 2023, lesson: 'Mantener opciones prácticas cambia partidas críticas.', key: 'La precisión emocional también forma parte del ajedrez.', fen: 'r2q1rk1/pp3ppp/2npbn2/2p1p3/2BPP3/2N2N2/PPP2PPP/R1BQ1RK1 b - - 0 1' }
  );

  EXAM.push(
    { q: '¿Qué debes revisar antes de aceptar un sacrificio?', a: ['Solo el valor material', 'Jaque, capturas, amenazas y seguridad del rey', 'El nombre de la apertura', 'Si queda bonito'], correct: 1, xp: 100 },
    { q: '¿Qué es una casilla fuerte para un caballo?', a: ['Una casilla avanzada que no puede ser expulsada por peones', 'Cualquier esquina', 'La casilla inicial', 'Una casilla ocupada por tu rey'], correct: 0, xp: 100 },
    { q: '¿Cuándo suele ser correcto abrir el centro?', a: ['Cuando tienes mejor desarrollo o el rey rival está inseguro', 'Siempre en la jugada dos', 'Nunca', 'Solo si ganas un peón lateral'], correct: 0, xp: 100 },
    { q: '¿Dónde suelen estar mejor las torres?', a: ['En columnas abiertas o detrás de peones pasados', 'Detrás del rey sin moverse', 'En diagonales', 'En casillas ocupadas por peones'], correct: 0, xp: 90 },
    { q: '¿Qué significa eliminar el defensor?', a: ['Capturar o desviar la pieza que protege un punto clave', 'Cambiar cualquier peón', 'Mover el rey al centro', 'Repetir jugadas'], correct: 0, xp: 100 },
    { q: 'En una posición cerrada, normalmente mejora...', a: ['El caballo', 'La torre en columna bloqueada', 'La dama encerrada', 'El rey en jaque'], correct: 0, xp: 90 },
    { q: 'La pareja de alfiles suele agradecer...', a: ['Posiciones abiertas', 'Peones bloqueados en ambos colores', 'No tener diagonales', 'Cambiar damas siempre'], correct: 0, xp: 100 },
    { q: 'Una ruptura de peón sirve para...', a: ['Abrir líneas o cambiar la estructura', 'Perder tiempos sin plan', 'Mover solo por mover', 'Evitar desarrollar piezas'], correct: 0, xp: 90 },
    { q: 'Si tienes ventaja material clara, el plan más práctico es...', a: ['Simplificar sin permitir contrajuego', 'Sacrificar la dama', 'Ignorar amenazas', 'No cambiar nunca'], correct: 0, xp: 100 },
    { q: '¿Qué es un jaque descubierto?', a: ['Mover una pieza y abrir la línea de otra que da jaque', 'Dar jaque con dos reyes', 'Un jaque ilegal', 'Un empate'], correct: 0, xp: 100 },
    { q: '¿Qué factor suele decidir finales de rey y peón?', a: ['Oposición y casillas críticas', 'Tener más caballos imaginarios', 'Mover la dama', 'No usar el rey'], correct: 0, xp: 100 },
    { q: 'En finales de torre, la torre defensora suele buscar...', a: ['Actividad y jaques por detrás o laterales', 'Quedarse pasiva delante del peón', 'Esconderse en una esquina', 'No dar jaques'], correct: 0, xp: 100 },
    { q: 'Una fortaleza es...', a: ['Una posición defensiva que el rival no puede romper fácilmente', 'Un mate en una', 'Una apertura con muchos peones', 'Una pieza indefensa'], correct: 0, xp: 110 },
    { q: '¿Qué debe tener un repertorio útil?', a: ['Ideas, planes y respuestas contra desviaciones', 'Solo memoria de veinte jugadas', 'Nombres difíciles', 'Trampas sin desarrollo'], correct: 0, xp: 100 },
    { q: 'La profilaxis pregunta principalmente...', a: ['Qué quiere hacer mi rival', 'Cómo capturar cualquier peón', 'Cómo evitar pensar', 'Qué pieza vale más por nombre'], correct: 0, xp: 100 },
    { q: 'En un ataque al rey, lo más importante es...', a: ['Traer suficientes piezas y abrir líneas', 'Atacar con una sola pieza', 'Olvidar el centro', 'No calcular defensas'], correct: 0, xp: 100 },
    { q: 'Una pieza mala debe...', a: ['Mejorarse, cambiarse o recibir una función defensiva útil', 'Quedarse mala para siempre', 'Moverse al azar', 'Ser sacrificada siempre'], correct: 0, xp: 100 },
    { q: '¿Qué es transformar una ventaja?', a: ['Convertir una ventaja temporal en otra más estable', 'Cambiar todas las piezas sin mirar', 'Promocionar un rey', 'Hacer tablas por sistema'], correct: 0, xp: 110 },
    { q: 'El análisis de tus partidas debe buscar...', a: ['Momentos críticos y causas reales del error', 'Solo la última jugada', 'Excusas', 'Nombres de aperturas sin entender'], correct: 0, xp: 100 },
    { q: '¿Qué hace el modo Stockfish externo de esta app?', a: ['Usa Stockfish 18 incluido y si no está disponible mantiene motor Maestro offline', 'Envía datos a un servidor', 'Rompe la app si falta el archivo', 'Solo cambia colores'], correct: 0, xp: 80 },
    { q: 'Un sacrificio posicional se justifica principalmente por...', a: ['Compensación duradera: casillas, estructura o piezas mejores, no solo cálculo corto', 'Sorprender al rival aunque no haya compensación', 'Reducir el número de piezas siempre', 'Ganar tiempo en el reloj'], correct: 0, xp: 100 },
    { q: 'En un final de alfiles de distinto color con un peón de más, lo más determinante suele ser...', a: ['El número total de peones en el tablero', 'Poder crear una segunda debilidad lejos de la primera', 'El color del alfil propio', 'Cambiar las damas lo antes posible'], correct: 1, xp: 100 }
  );

  const defaultProgress = () => ({
    lessons: {}, puzzles: {}, points: 0, streak: 0, lastDaily: null, lastActivity: null,
    theme: 'dark', boardSkin: 'classic', boardFlipped: false,
    play: { color: 'w', difficulty: 'training', flipped: false },
    games: { played: 0, wins: 0, draws: 0, losses: 0 },
    exam: { index: 0, score: 0, done: false, completedOnce: false },
    errors: { tactics: 0, openings: 0, endgames: 0 },
    puzzleRating: 1200,
    srs: {},
    puzzleRush: { best: 0, lastScore: 0 }
  });

  function clampInt(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, Math.trunc(n)));
  }

  function normalizeBooleanMap(source, allowedIds) {
    const clean = {};
    allowedIds.forEach(id => { if (source && source[id] === true) clean[id] = true; });
    return clean;
  }

  function normalizeProgress(data) {
    const source = data && typeof data === 'object' ? data : {};
    const exam = source.exam && typeof source.exam === 'object' ? source.exam : {};
    const index = clampInt(exam.index, 0, EXAM.length);
    const done = Boolean(exam.done) || index >= EXAM.length;
    return {
      lessons: normalizeBooleanMap(source.lessons, LESSONS.map(l => l.id)),
      puzzles: normalizeBooleanMap(source.puzzles, PUZZLES.map(p => p.id)),
      points: clampInt(source.points, 0, 999999),
      streak: clampInt(source.streak, 0, 3650),
      lastDaily: /^\d{4}-\d{2}-\d{2}$/.test(source.lastDaily || '') ? source.lastDaily : null,
      lastActivity: /^\d{4}-\d{2}-\d{2}$/.test(source.lastActivity || '') ? source.lastActivity : null,
      theme: ['light','dark','midnight'].includes(source.theme) ? source.theme : 'dark',
      boardSkin: ['classic','esmeralda','ocean','noche','coral','madera','onix'].includes(source.boardSkin) ? source.boardSkin : 'classic',
      boardFlipped: Boolean(source.boardFlipped),
      play: {
        color: source.play?.color === 'b' ? 'b' : 'w',
        difficulty: AI_LEVELS[source.play?.difficulty] ? source.play.difficulty : 'training',
        flipped: Boolean(source.play?.flipped)
      },
      games: {
        played: clampInt(source.games?.played, 0, 99999),
        wins: clampInt(source.games?.wins, 0, 99999),
        draws: clampInt(source.games?.draws, 0, 99999),
        losses: clampInt(source.games?.losses, 0, 99999)
      },
      exam: {
        index: done ? EXAM.length : index,
        score: clampInt(exam.score, 0, EXAM.length),
        done,
        completedOnce: Boolean(exam.completedOnce) || done
      },
      errors: {
        tactics: clampInt(source.errors?.tactics, 0, 9999),
        openings: clampInt(source.errors?.openings, 0, 9999),
        endgames: clampInt(source.errors?.endgames, 0, 9999)
      },
      puzzleRating: Number.isFinite(Number(source.puzzleRating)) ? clampInt(source.puzzleRating, 100, 3200) : 1200,
      srs: normalizeSrs(source.srs),
      puzzleRush: {
        best: clampInt(source.puzzleRush?.best, 0, 9999),
        lastScore: clampInt(source.puzzleRush?.lastScore, 0, 9999)
      }
    };
  }

  function normalizeSrs(source) {
    const clean = {};
    if (!source || typeof source !== 'object') return clean;
    const validPuzzleIds = new Set(PUZZLES.map(p => p.id));
    Object.entries(source).forEach(([id, entry]) => {
      if (!validPuzzleIds.has(id) || !entry || typeof entry !== 'object') return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.due || '')) return;
      clean[id] = { due: entry.due, reps: clampInt(entry.reps, 0, 10) };
    });
    return clean;
  }

  let progress = loadProgress();
  let currentView = 'home';
  let selectedLevel = 'all';
  let currentLessonId = LESSONS[0].id;
  let currentPuzzle = 0;
  let deferredInstallPrompt = null;

  let boardGame = null;
  let playGame = null;
  let puzzleGame = null;
  let selectedSquare = null;
  let selectedPlaySquare = null;
  let selectedPuzzleSquare = null;
  let puzzleSolvedThisAttempt = false;
  let puzzleAttemptFailedOnce = false;
  let rushActive = false;
  let rushScore = 0;
  let rushTimeLeft = 0;
  let rushTimerHandle = null;
  let rushQueue = [];
  let aiThinking = false;
  let playResultRecorded = false;
  let playSession = 0; // invalida cálculos de IA pendientes al reiniciar la partida
  let stockfishWorker = null;
  let stockfishFailures = 0;
  let stockfishDisabled = false;
  let stockfishStatus = 'Stockfish 18 Lite incluido. Si el navegador no soporta WASM, se usará el motor Maestro offline.';
  let analyticsCache = { games: [], summary: null, indexedDbAvailable: false };


  function openAnalyticsDb() {
    if (!('indexedDB' in window)) return Promise.resolve(null);
    return new Promise(resolve => {
      let request;
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION);
      } catch {
        resolve(null);
        return;
      }
      request.onupgradeneeded = () => {
        try {
          const db = request.result;
          if (!db.objectStoreNames.contains(GAME_STORE)) {
            const store = db.createObjectStore(GAME_STORE, { keyPath: 'id' });
            store.createIndex('date', 'date', { unique: false });
            store.createIndex('difficulty', 'difficulty', { unique: false });
            store.createIndex('result', 'result', { unique: false });
          }
        } catch {
          resolve(null);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
  }


  function idbRequest(request) {
    return new Promise((resolve, reject) => {
      try {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    });
  }

  async function readGameRecords(limit = MAX_ANALYTICS_RECORDS) {
    const db = await openAnalyticsDb();
    if (!db) return [];
    analyticsCache.indexedDbAvailable = true;
    try {
      const tx = db.transaction(GAME_STORE, 'readonly');
      const records = await idbRequest(tx.objectStore(GAME_STORE).getAll());
      db.close();
      return records.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, limit);
    } catch {
      try { db.close(); } catch {}
      return [];
    }
  }

  async function writeGameRecord(record) {
    const db = await openAnalyticsDb();
    if (!db) return false;
    analyticsCache.indexedDbAvailable = true;
    try {
      const tx = db.transaction(GAME_STORE, 'readwrite');
      const store = tx.objectStore(GAME_STORE);
      await idbRequest(store.put(record));
      const all = await idbRequest(store.getAll());
      if (all.length > MAX_ANALYTICS_RECORDS) {
        const old = all.sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, all.length - MAX_ANALYTICS_RECORDS);
        old.forEach(item => store.delete(item.id));
      }
      db.close();
      return true;
    } catch {
      try { db.close(); } catch {}
      return false;
    }
  }

  async function clearGameRecords() {
    const db = await openAnalyticsDb();
    if (!db) return false;
    try {
      const tx = db.transaction(GAME_STORE, 'readwrite');
      await idbRequest(tx.objectStore(GAME_STORE).clear());
      db.close();
      analyticsCache.games = [];
      analyticsCache.summary = buildAnalyticsSummary([]);
      renderAnalyticsPanel();
      return true;
    } catch {
      try { db.close(); } catch {}
      return false;
    }
  }

  function evaluationFromFen(fen) {
    try {
      const g = new ChessGame(fen);
      const terminal = terminalResult(g);
      if (terminal) {
        if (terminal.result === 'draw') return 0;
        return terminal.result === 'w' ? 100000 : -100000;
      }
      return evaluateBoard(g);
    } catch { return 0; }
  }

  function perspectiveScore(fen, color) {
    const value = evaluationFromFen(fen);
    return color === 'w' ? value : -value;
  }

  // Evaluación con una jugada de profundidad extra, pero barata: solo mira capturas y jaques
  // del rival (no todo el árbol de la IA). El eval estático de evaluationFromFen no detecta
  // piezas colgadas cuyo coste solo aparece tras la recaptura rival; esto sí, y es rápido
  // porque no recorre jugadas tranquilas ni recursa en profundidad.
  function searchEvalWhitePerspective(fen) {
    try {
      const g = new ChessGame(fen);
      const terminal = terminalResult(g);
      if (terminal) return terminal.result === 'draw' ? 0 : (terminal.result === 'w' ? 100000 : -100000);
      const staticEval = evaluateBoard(g);
      const moves = [];
      for (let i = 0; i < 64; i++) if (g.board[i]?.color === g.side) moves.push(...g.legalMoves(i));
      const tactical = moves.filter(m => g.board[m.to] || m.enPassant);
      if (!tactical.length) return staticEval;
      let best = g.side === 'w' ? -Infinity : Infinity;
      tactical.forEach(move => {
        const copy = g.clone();
        copy.applyMove(move, false);
        const score = evaluateBoard(copy);
        if (g.side === 'w') { if (score > best) best = score; } else if (score < best) best = score;
      });
      if (best === Infinity || best === -Infinity) return staticEval;
      // El rival solo recapturará si le conviene; si la mejor captura es peor que quedarse quieto, se ignora.
      return g.side === 'w' ? Math.max(staticEval, best) : Math.min(staticEval, best);
    } catch { return 0; }
  }

  function perspectiveSearchScore(fen, color) {
    const value = searchEvalWhitePerspective(fen);
    return color === 'w' ? value : -value;
  }

  function classifyMoveLoss(loss) {
    if (loss >= 300) return 'Grave';
    if (loss >= 160) return 'Error';
    if (loss >= 70) return 'Imprecisión';
    return 'Correcta';
  }

  function moveColorFromFen(fen) {
    return /\s+b\s/.test(fen) ? 'b' : 'w';
  }

  function buildGameAnalysis(game, result, humanColor = playerColor()) {
    const timeline = game.history.map((h, i) => {
      const beforeFen = h.fen;
      const afterFen = game.history[i + 1]?.fen || game.toFEN();
      const color = moveColorFromFen(beforeFen);
      const useSearch = color === humanColor;
      const before = useSearch ? perspectiveSearchScore(beforeFen, color) : perspectiveScore(beforeFen, color);
      const after = useSearch ? perspectiveSearchScore(afterFen, color) : perspectiveScore(afterFen, color);
      const loss = Math.max(0, Math.round(before - after));
      return {
        ply: i + 1,
        side: color,
        move: h.san,
        beforeFen,
        afterFen,
        loss,
        tag: classifyMoveLoss(loss)
      };
    });
    const human = timeline.filter(item => item.side === humanColor);
    const severe = human.filter(item => item.tag === 'Grave').length;
    const mistakes = human.filter(item => item.tag === 'Error').length;
    const inaccuracies = human.filter(item => item.tag === 'Imprecisión').length;
    const avgLoss = human.length ? Math.round(human.reduce((sum, item) => sum + Math.min(item.loss, 600), 0) / human.length) : 0;
    const accuracy = Math.max(0, Math.min(100, Math.round(100 - severe * 12 - mistakes * 6 - inaccuracies * 2 - avgLoss / 18)));
    const phase = game.history.length < 16 ? 'Apertura' : game.board.filter(Boolean).length <= 12 ? 'Final' : 'Medio juego';
    const criticalMoments = human.filter(item => item.tag !== 'Correcta').slice(0, 5);
    annotateCriticalMoments(criticalMoments);
    return {
      resultText: result.text,
      humanAccuracy: accuracy,
      avgLoss,
      inaccuracies,
      mistakes,
      blunders: severe,
      phase,
      criticalMoments,
      pgn: game.history.map((h, i) => `${i % 2 === 0 ? Math.floor(i / 2) + 1 + '.' : ''} ${h.san}`).join(' ').replace(/\s+/g, ' ').trim()
    };
  }

  // Convierte una jugada en notación legible reutilizando el etiquetado propio del motor interno.
  function describeMove(game, move) {
    const captured = move.enPassant ? game.board[idx(row(move.from), file(move.to))] : game.board[move.to];
    return game.moveLabel(move, captured);
  }

  // Anota cada momento crítico con la mejor jugada según el motor interno (offline, sin red).
  // Usa una búsqueda más ligera que el nivel "Maestro" de la IA (pensado para partidas en vivo,
  // no para anotar varios momentos de golpe) para que la revisión sea casi instantánea.
  function reviewSuggestionMove(game) {
    return chooseAiMove(game.clone(), { depth: 2, noise: 0, top: 1, maxMoves: 12 });
  }

  function annotateCriticalMoments(criticalMoments) {
    criticalMoments.forEach(cm => {
      try {
        const g = new ChessGame(cm.beforeFen);
        const best = reviewSuggestionMove(g);
        cm.engineBest = best ? describeMove(g, best) : null;
      } catch { cm.engineBest = null; }
    });
  }

  function buildGameRecord(game, result) {
    const analysis = buildGameAnalysis(game, result);
    return {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      appVersion: APP_VERSION,
      date: new Date().toISOString(),
      difficulty: playDifficulty().name,
      difficultyKey: progress.play.difficulty,
      playerColor: playerColor(),
      aiColor: aiColor(),
      result: result.result === 'draw' ? 'draw' : result.result === playerColor() ? 'win' : 'loss',
      resultText: result.text,
      finalFen: game.toFEN(),
      moveCount: game.history.length,
      moves: game.history.map(h => h.san),
      analysis
    };
  }

  function buildAnalyticsSummary(records) {
    const total = records.length;
    const wins = records.filter(r => r.result === 'win').length;
    const draws = records.filter(r => r.result === 'draw').length;
    const losses = records.filter(r => r.result === 'loss').length;
    const avgAccuracy = total ? Math.round(records.reduce((sum, r) => sum + (r.analysis?.humanAccuracy || 0), 0) / total) : 0;
    const avgMoves = total ? Math.round(records.reduce((sum, r) => sum + (r.moveCount || 0), 0) / total) : 0;
    const blunders = records.reduce((sum, r) => sum + (r.analysis?.blunders || 0), 0);
    const mistakes = records.reduce((sum, r) => sum + (r.analysis?.mistakes || 0), 0);
    const difficultyMap = records.reduce((acc, r) => { acc[r.difficulty] = (acc[r.difficulty] || 0) + 1; return acc; }, {});
    const favoriteDifficulty = Object.entries(difficultyMap).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Sin datos';
    return { total, wins, draws, losses, avgAccuracy, avgMoves, blunders, mistakes, favoriteDifficulty };
  }

  async function refreshAnalytics() {
    analyticsCache.games = await readGameRecords();
    analyticsCache.summary = buildAnalyticsSummary(analyticsCache.games);
    renderAnalyticsPanel();
  }

  function renderAnalyticsPanel() {
    const root = $('#analyticsPanel');
    if (!root) return;
    const summary = analyticsCache.summary || buildAnalyticsSummary(analyticsCache.games || []);
    const storage = analyticsCache.indexedDbAvailable ? 'IndexedDB activo' : 'IndexedDB no disponible: se mantiene el progreso básico en localStorage.';
    root.innerHTML = `
      <div class="summary-grid compact">
        <div class="summary-box"><span>Partidas analizadas</span><strong>${summary.total}</strong></div>
        <div class="summary-box"><span>Balance</span><strong>${summary.wins}/${summary.draws}/${summary.losses}</strong></div>
        <div class="summary-box"><span>Precisión media</span><strong>${summary.avgAccuracy}%</strong></div>
        <div class="summary-box"><span>Media de jugadas</span><strong>${summary.avgMoves}</strong></div>
        <div class="summary-box"><span>Errores graves</span><strong>${summary.blunders}</strong></div>
        <div class="summary-box"><span>Dificultad habitual</span><strong>${summary.favoriteDifficulty}</strong></div>
      </div>
      <p class="hint left">${storage}. La precisión es una estimación local basada en pérdida de evaluación material/posicional, no una certificación oficial de Stockfish.</p>
      <div class="analytics-list">
        ${(analyticsCache.games || []).slice(0, 8).map(record => {
          const resultLabel = record.result === 'win' ? 'Victoria' : record.result === 'loss' ? 'Derrota' : 'Tablas';
          const dateLabel = Number.isNaN(new Date(record.date).getTime()) ? 'Fecha desconocida' : new Date(record.date).toLocaleString();
          const colorLabel = record.playerColor === 'b' ? 'negras' : 'blancas';
          const accuracy = clampInt(record.analysis?.humanAccuracy, 0, 100);
          const blunders = clampInt(record.analysis?.blunders, 0, 999);
          return `
          <article class="analytics-item">
            <div class="analytics-item-head">
              <div><strong>${resultLabel} · ${escapeHTML(record.difficulty || 'Sin nivel')}</strong><span>${escapeHTML(dateLabel)} · ${clampInt(record.moveCount, 0, 999)} medias jugadas · ${colorLabel}</span></div>
              <div class="analytics-badges"><span>${accuracy}% precisión</span><span>${escapeHTML(record.analysis?.phase || 'Partida')}</span><span>${blunders} graves</span></div>
            </div>
            ${renderCriticalMomentsHtml(record)}
          </article>`;
        }).join('') || '<p class="hint left">Juega una partida completa contra la IA para generar el primer informe avanzado.</p>'}
      </div>`;
  }

  function renderCriticalMomentsHtml(record) {
    return renderCriticalMomentsList(record.analysis?.criticalMoments || []);
  }

  function renderCriticalMomentsList(moments) {
    if (!moments.length) return '<p class="hint left">Sin momentos críticos: partida limpia según el motor interno.</p>';
    const items = moments.map(cm => {
      const sideLabel = cm.side === 'w' ? 'blancas' : 'negras';
      const suggestion = cm.engineBest ? `Motor sugiere: <strong>${escapeHTML(cm.engineBest)}</strong>` : 'Motor interno no disponible para este momento.';
      return `<li><span class="tag">Jugada ${cm.ply} · ${escapeHTML(cm.tag)} · ${sideLabel}</span> Jugaste ${escapeHTML(cm.move)} (pérdida ≈ ${clampInt(cm.loss, 0, 9999)}). ${suggestion}</li>`;
    }).join('');
    return `<details class="review-details"><summary>Revisión con motor (${moments.length} momento${moments.length === 1 ? '' : 's'} crítico${moments.length === 1 ? '' : 's'})</summary><ul class="review-list">${items}</ul></details>`;
  }

  // --- Importación de PGN externo: parser SAN mínimo reutilizando el generador de jugadas legales ---
  function parsePgnMoveTokens(pgnText) {
    let text = String(pgnText || '');
    text = text.replace(/\{[^}]*\}/g, ' ');
    text = text.replace(/;.*$/gm, ' ');
    text = text.replace(/^\s*\[.*\]\s*$/gm, ' ');
    text = text.replace(/\$\d+/g, ' ');
    text = text.replace(/\d+\.(\.\.)?/g, ' ');
    return text.split(/\s+/).map(t => t.trim()).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
  }

  function parseSanMove(game, token) {
    const san = String(token || '').replace(/[+#!?]+$/g, '');
    if (/^(O-O-O|0-0-0)$/i.test(san)) {
      return game.allLegalMoves(game.side).find(m => m.castle === (game.side === 'w' ? 'Q' : 'q')) || null;
    }
    if (/^(O-O|0-0)$/i.test(san)) {
      return game.allLegalMoves(game.side).find(m => m.castle === (game.side === 'w' ? 'K' : 'k')) || null;
    }
    const match = san.match(/^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=([QRBN]))?$/);
    if (!match) return null;
    const [, pieceLetter, disFile, disRank, dest, promo] = match;
    const type = pieceLetter || 'P';
    let destIdx;
    try { destIdx = algebraicToIndex(dest); } catch { return null; }
    const candidates = game.allLegalMoves(game.side).filter(m => {
      const piece = game.board[m.from];
      if (!piece || piece.type !== type || m.to !== destIdx) return false;
      if (promo && m.promotion !== promo) return false;
      if (!promo && m.promotion && m.promotion !== 'Q') return false;
      if (disFile && file(m.from) !== disFile.charCodeAt(0) - 97) return false;
      if (disRank && row(m.from) !== 8 - Number(disRank)) return false;
      return true;
    });
    return candidates.length === 1 ? candidates[0] : null;
  }

  function importPgnGame(pgnText) {
    const tokens = parsePgnMoveTokens(pgnText);
    const game = new ChessGame(START_FEN);
    let applied = 0;
    for (const token of tokens) {
      const move = parseSanMove(game, token);
      if (!move) throw new Error(`No se pudo interpretar la jugada "${token}" (jugada legible nº ${applied + 1}). Usa notación algebraica estándar en inglés (K,Q,R,B,N) sin abreviar piezas en español.`);
      game.applyMove(move);
      applied++;
      if (applied >= 400) break;
    }
    if (!applied) throw new Error('No se encontraron jugadas válidas en el texto pegado.');
    return game;
  }

  function resultFromPgn(pgnText, game) {
    const m = String(pgnText || '').match(/(1-0|0-1|1\/2-1\/2|\*)\s*$/);
    const tag = m ? m[1] : '*';
    const statusText = game.status();
    let resultColor = tag === '1-0' ? 'w' : tag === '0-1' ? 'b' : 'draw';
    const text = statusText !== 'Listo.' ? statusText : (tag === '*' ? 'Partida importada (resultado no especificado en el PGN).' : `Resultado del PGN: ${tag}.`);
    return { result: resultColor, text };
  }

  function initPgnImport() {
    const btn = $('#analyzePgnBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const textEl = $('#pgnInput');
      const text = textEl ? textEl.value : '';
      const colorSelect = $('#pgnColorSelect');
      const humanColor = colorSelect?.value === 'b' ? 'b' : 'w';
      const output = $('#pgnAnalysisOutput');
      if (!text.trim()) { toast('Pega una partida en formato PGN primero.'); return; }
      try {
        const game = importPgnGame(text);
        const result = resultFromPgn(text, game);
        const analysis = buildGameAnalysis(game, result, humanColor);
        if (output) {
          output.hidden = false;
          output.innerHTML = `
            <div class="summary-grid compact">
              <div class="summary-box"><span>Precisión estimada</span><strong>${analysis.humanAccuracy}%</strong></div>
              <div class="summary-box"><span>Errores graves</span><strong>${analysis.blunders}</strong></div>
              <div class="summary-box"><span>Errores</span><strong>${analysis.mistakes}</strong></div>
              <div class="summary-box"><span>Imprecisiones</span><strong>${analysis.inaccuracies}</strong></div>
            </div>
            <p class="hint left">Analizada como ${humanColor === 'w' ? 'blancas' : 'negras'} · ${clampInt(game.history.length, 0, 9999)} medias jugadas · ${escapeHTML(analysis.resultText)}</p>
            ${renderCriticalMomentsList(analysis.criticalMoments)}`;
        }
        const record = {
          id: `pgn-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          appVersion: APP_VERSION,
          date: new Date().toISOString(),
          difficulty: 'Importada (PGN)',
          difficultyKey: 'imported',
          playerColor: humanColor,
          aiColor: humanColor === 'w' ? 'b' : 'w',
          result: result.result === 'draw' ? 'draw' : result.result === humanColor ? 'win' : 'loss',
          resultText: result.text,
          finalFen: game.toFEN(),
          moveCount: game.history.length,
          moves: game.history.map(h => h.san),
          analysis
        };
        writeGameRecord(record).then(() => refreshAnalytics());
        toast('Partida importada y analizada con el motor interno.');
      } catch (err) {
        if (output) {
          output.hidden = false;
          output.innerHTML = `<p class="feedback bad">${escapeHTML(err.message)}</p>`;
        }
      }
    });
  }

  function exportGameRecords() {
    const payload = {
      app: 'Ajedrez Maestro Pro',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      summary: analyticsCache.summary || buildAnalyticsSummary(analyticsCache.games || []),
      records: analyticsCache.games || []
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ajedrez-maestro-analitica-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function readLocalStorage(key) {
    try {
      return window.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  function writeLocalStorage(key, value) {
    try {
      window.localStorage?.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  function loadProgress() {
    try {
      const raw = readLocalStorage(STORAGE_KEY);
      return raw ? normalizeProgress(JSON.parse(raw)) : defaultProgress();
    } catch {
      return defaultProgress();
    }
  }

  function saveProgress() {
    progress = normalizeProgress(progress);
    writeLocalStorage(STORAGE_KEY, JSON.stringify(progress));
    renderStats();
  }

  // --- Entrenamiento adaptativo de tácticas: rating estilo Elo + repetición espaciada ---
  // Estimación local, no oficial. Sirve solo para elegir la dificultad siguiente y priorizar repasos.
  function puzzleRatingEstimate(puzzle) {
    return PUZZLE_DIFFICULTY_RATING[puzzle.difficulty] || 1200;
  }

  function updatePuzzleRating(puzzle, solved, kFactor = 24) {
    const opponent = puzzleRatingEstimate(puzzle);
    const expected = 1 / (1 + Math.pow(10, (opponent - progress.puzzleRating) / 400));
    const score = solved ? 1 : 0;
    progress.puzzleRating = clampInt(Math.round(progress.puzzleRating + kFactor * (score - expected)), 100, 3200);
  }

  function scheduleReview(puzzleId, solved) {
    const prev = progress.srs[puzzleId];
    const reps = solved ? clampInt((prev?.reps || 0) + 1, 0, SRS_INTERVALS_DAYS.length - 1) : 0;
    const intervalDays = solved ? SRS_INTERVALS_DAYS[reps] : 1;
    const due = dateKey(new Date(Date.now() + intervalDays * 86400000));
    progress.srs[puzzleId] = { due, reps };
  }

  function dueReviewIds() {
    const today = todayKey();
    return Object.entries(progress.srs).filter(([, entry]) => entry.due <= today).map(([id]) => id);
  }

  function pickAdaptivePuzzleIndex() {
    const due = dueReviewIds();
    if (due.length) {
      const id = due[Math.floor(Math.random() * due.length)];
      const idx = PUZZLES.findIndex(p => p.id === id);
      if (idx !== -1) return idx;
    }
    const unseen = PUZZLES.map((p, i) => [p, i]).filter(([p]) => !progress.puzzles[p.id]);
    const pool = unseen.length ? unseen : PUZZLES.map((p, i) => [p, i]);
    let best = pool[0];
    let bestDiff = Infinity;
    pool.forEach(entry => {
      const diff = Math.abs(puzzleRatingEstimate(entry[0]) - progress.puzzleRating);
      const jitter = Math.random() * 120; // evita repetir siempre el mismo puzzle "más cercano"
      if (diff + jitter < bestDiff) { bestDiff = diff + jitter; best = entry; }
    });
    return best[1];
  }

  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function currentLevel() {
    return [...LEVELS].reverse().find(level => progress.points >= level.min) || LEVELS[0];
  }

  function completionPercent() {
    const lessons = Object.keys(progress.lessons).filter(id => progress.lessons[id]).length;
    const puzzles = Object.keys(progress.puzzles).filter(id => progress.puzzles[id]).length;
    const total = LESSONS.length + PUZZLES.length + EXAM.length;
    const examScore = Math.min(EXAM.length, progress.exam?.score || 0);
    return Math.round(((lessons + puzzles + examScore) / total) * 100);
  }

  function addPoints(xp, reason = 'Progreso guardado') {
    progress.points += xp;
    saveProgress();
    toast(`+${xp} XP · ${reason}`);
  }

  const BOARD_SKINS = ['classic','esmeralda','ocean','noche','coral','madera','onix'];
  const UI_THEMES = ['dark','light','midnight'];

  function applyTheme() {
    const t = progress.theme || 'dark';
    document.body.classList.toggle('light', t === 'light');
    document.body.classList.toggle('theme-midnight', t === 'midnight');
    applyBoardSkin(progress.boardSkin || 'classic');
    syncThemeChips();
    syncSkinBtns();
  }

  function applyBoardSkin(skin) {
    document.body.dataset.boardSkin = skin === 'classic' ? '' : skin;
    if (skin === 'classic') delete document.body.dataset.boardSkin;
    else document.body.dataset.boardSkin = skin;
  }

  function syncThemeChips() {
    $$('.theme-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.theme === progress.theme);
    });
    // legacy button
    const btn = $('#themeBtn');
    if (btn) btn.setAttribute('aria-label', `Tema: ${progress.theme}`);
  }

  function syncSkinBtns() {
    $$('.skin-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.skin === (progress.boardSkin || 'classic'));
    });
  }

  function setTheme(theme) {
    if (!UI_THEMES.includes(theme)) return;
    progress.theme = theme;
    applyTheme();
    saveProgress();
    toast(`Tema: ${theme === 'dark' ? 'Oscuro' : theme === 'light' ? 'Claro' : 'Midnight'}`);
  }

  function toggleTheme() {
    const idx = UI_THEMES.indexOf(progress.theme);
    setTheme(UI_THEMES[(idx + 1) % UI_THEMES.length]);
  }

  function setBoardSkin(skin) {
    if (!BOARD_SKINS.includes(skin)) return;
    progress.boardSkin = skin;
    applyBoardSkin(skin);
    syncSkinBtns();
    saveProgress();
    toast(`Skin: ${skin.charAt(0).toUpperCase() + skin.slice(1)}`);
  }

  function navigate(view) {
    const target = $(`#view-${view}`);
    if (!target) return;
    currentView = view;
    $$('.view').forEach(v => v.classList.remove('active'));
    target.classList.add('active');
    $$('.nav-item,.bottom-item').forEach(btn => {
      const active = btn.dataset.view === view;
      btn.classList.toggle('active', active);
      if (btn.classList.contains('nav-item')) btn.setAttribute('aria-current', active ? 'page' : 'false');
      if (btn.classList.contains('bottom-item')) btn.setAttribute('aria-current', active ? 'page' : 'false');
    });
    const title = $(`.nav-item[data-view="${view}"] span`)?.textContent || 'Ajedrez Maestro';
    $('#viewTitle').textContent = title;
    closeMobileMenu();
    $('#main').focus({ preventScroll: true });
    if (view === 'play') renderPlayGame();
    if (view === 'board') renderBoardGame();
    if (view === 'tactics') renderPuzzle();
    if (view === 'progress') renderProgressPage();
  }

  function closeMobileMenu() {
    document.body.classList.remove('menu-open');
    $('#menuBtn')?.setAttribute('aria-expanded', 'false');
  }

  function toggleMobileMenu() {
    const isOpen = document.body.classList.toggle('menu-open');
    $('#menuBtn')?.setAttribute('aria-expanded', String(isOpen));
  }

  function initNavigation() {
    $$('.nav-item,.bottom-item,[data-jump]').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.view || btn.dataset.jump));
    });
    $('#menuBtn').addEventListener('click', toggleMobileMenu);
    $('#menuBackdrop')?.addEventListener('click', closeMobileMenu);
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeMobileMenu(); });
    $('#themeBtn').addEventListener('click', toggleTheme);
    // Theme chips in settings
    $$('.theme-chip').forEach(chip => {
      chip.addEventListener('click', () => setTheme(chip.dataset.theme));
    });
    // Board skin buttons in settings
    $$('.skin-btn').forEach(btn => {
      btn.addEventListener('click', () => setBoardSkin(btn.dataset.skin));
    });
    $('#dailyBtn').addEventListener('click', completeDailyChallenge);
  }

  function renderStats() {
    const completedLessons = Object.values(progress.lessons).filter(Boolean).length;
    const solvedPuzzles = Object.values(progress.puzzles).filter(Boolean).length;
    $('#statLessons').textContent = `${completedLessons}/${LESSONS.length}`;
    $('#statTactics').textContent = solvedPuzzles;
    $('#statPoints').textContent = progress.points;
    $('#statStreak').textContent = progress.streak;
    $('#sidebarLevel').textContent = currentLevel().name;
    $('#sidebarProgress').style.width = `${completionPercent()}%`;
  }

  function renderRoadmap() {
    const root = $('#roadmap');
    root.innerHTML = '';
    LEVELS.forEach(level => {
      const items = LESSONS.filter(l => l.level === level.id);
      const done = items.filter(l => progress.lessons[l.id]).length;
      const div = document.createElement('div');
      div.className = `timeline-item ${done === items.length ? 'done' : ''}`;
      div.innerHTML = `<span class="timeline-dot"></span><div><b>${level.icon} ${level.name}</b><small>${done}/${items.length} lecciones · mínimo ${level.min} XP</small></div><span class="soft-badge">${done === items.length ? 'Completo' : 'Activo'}</span>`;
      root.appendChild(div);
    });
  }

  function renderLessons() {
    const tabs = $('#levelTabs');
    tabs.innerHTML = '';
    [{ id: 'all', name: 'Todo' }, ...LEVELS].forEach(level => {
      const btn = document.createElement('button');
      btn.textContent = level.name;
      btn.className = selectedLevel === level.id ? 'active' : '';
      btn.addEventListener('click', () => {
        selectedLevel = level.id;
        renderLessons();
      });
      tabs.appendChild(btn);
    });

    const list = $('#lessonList');
    list.innerHTML = '';
    LESSONS.filter(l => selectedLevel === 'all' || l.level === selectedLevel).forEach(lesson => {
      const btn = document.createElement('button');
      btn.className = `lesson-card ${progress.lessons[lesson.id] ? 'done' : ''} ${lesson.id === currentLessonId ? 'active' : ''}`;
      btn.innerHTML = `<span class="eyebrow">${levelName(lesson.level)} · ${lesson.minutes} min</span><h3>${lesson.title}</h3><p>${lesson.summary}</p><div class="lesson-meta"><span class="tag">${lesson.xp} XP</span><span class="tag">${progress.lessons[lesson.id] ? 'Completada' : 'Pendiente'}</span></div>`;
      btn.addEventListener('click', () => {
        currentLessonId = lesson.id;
        renderLessons();
      });
      list.appendChild(btn);
    });
    renderLessonDetail();
  }

  function levelName(id) {
    return LEVELS.find(l => l.id === id)?.name || id;
  }

  function renderLessonDetail() {
    const lesson = LESSONS.find(l => l.id === currentLessonId) || LESSONS[0];
    const detail = $('#lessonDetail');
    detail.innerHTML = `
      <span class="eyebrow">${levelName(lesson.level)} · ${lesson.minutes} minutos</span>
      <h3>${lesson.title}</h3>
      <p>${lesson.theory}</p>
      <ul>${lesson.bullets.map(b => `<li>${b}</li>`).join('')}</ul>
      <div class="lesson-exercise"><strong>Ejercicio práctico</strong><p>${lesson.exercise}</p></div>
      <div class="button-row lesson-actions">
        <button class="primary-btn" id="completeLessonBtn">${progress.lessons[lesson.id] ? 'Lección completada' : 'Marcar como completada'}</button>
        <button class="secondary-btn" id="lessonToBoardBtn">Practicar en tablero</button>
      </div>`;
    $('#completeLessonBtn').addEventListener('click', () => completeLesson(lesson));
    $('#lessonToBoardBtn').addEventListener('click', () => navigate('board'));
  }

  function completeLesson(lesson) {
    if (!progress.lessons[lesson.id]) {
      progress.lessons[lesson.id] = true;
      markActivityToday();
      addPoints(lesson.xp, 'Lección completada');
    } else {
      toast('Esta lección ya estaba completada.');
    }
    renderLessons();
    renderRoadmap();
  }

  function markActivityToday() {
    progress.lastActivity = todayKey();
  }

  function completeDailyChallenge() {
    const today = todayKey();
    if (progress.lastDaily === today) {
      toast('El reto diario de hoy ya está completado.');
      return;
    }
    if (progress.lastActivity !== today) {
      toast('Completa hoy una lección, táctica, pregunta de examen o partida y vuelve a reclamar el reto.');
      return;
    }
    const yesterday = dateKey(new Date(Date.now() - 86400000));
    progress.streak = progress.lastDaily === yesterday ? progress.streak + 1 : 1;
    progress.lastDaily = today;
    addPoints(120, 'Reto diario completado');
  }

  function renderFeatureCards() {
    $('#openingsGrid').innerHTML = OPENINGS.map(o => cardHtml(o.name, o.level, o.idea, o.moves, o.plans, o.fen)).join('');
    $('#endgamesGrid').innerHTML = ENDGAMES.map(e => cardHtml(e.name, e.level, e.goal, 'Posición técnica', e.steps, e.fen)).join('');
    $('#classicsGrid').innerHTML = CLASSICS.map(c => `
      <article class="feature-card">
        <span class="eyebrow">${c.year}</span><h3>${c.name}</h3><p>${c.lesson}</p>
        <div class="moves">Idea clave: ${c.key}</div>
        <button class="secondary-btn" data-load-fen="${c.fen}">Cargar posición crítica</button>
      </article>`).join('');
    $$('[data-load-fen]').forEach(btn => btn.addEventListener('click', () => {
      boardGame.loadFEN(btn.dataset.loadFen);
      renderBoardGame();
      navigate('board');
      toast('Posición cargada en el tablero.');
    }));
  }

  function cardHtml(title, level, text, moves, items, fen) {
    return `<article class="feature-card"><span class="eyebrow">${level}</span><h3>${title}</h3><p>${text}</p><div class="moves">${moves}</div><ul>${items.map(i => `<li>${i}</li>`).join('')}</ul><button class="secondary-btn" data-load-fen="${fen}">Practicar posición</button></article>`;
  }

  class ChessGame {
    constructor(fen = START_FEN) { this.history = []; this.flipped = false; this.loadFEN(fen); }
    loadFEN(fen) {
      const parsed = ChessGame.parseFEN(fen);
      this.fen = parsed.fen;
      this.board = parsed.board;
      this.side = parsed.side;
      this.castling = parsed.castling;
      this.ep = parsed.ep;
      this.halfmove = parsed.halfmove;
      this.fullmove = parsed.fullmove;
      this.history = [];
      this.lastMove = null;
    }
    static parseFEN(fen) {
      if (typeof fen !== 'string') throw new Error('FEN no válida');
      const cleanFen = fen.trim().replace(/\s+/g, ' ');
      const parts = cleanFen.split(' ');
      if (parts.length < 4 || parts.length > 6) throw new Error('La FEN debe tener entre 4 y 6 campos');
      const [placement, side, castling = '-', ep = '-', half = '0', full = '1'] = parts;
      if (!/^[wb]$/.test(side)) throw new Error('Turno no válido en FEN');
      if (!(castling === '-' || /^[KQkq]+$/.test(castling)) || new Set(castling).size !== castling.length) throw new Error('Derechos de enroque no válidos');
      if (!(ep === '-' || /^[a-h][36]$/.test(ep))) throw new Error('Casilla al paso no válida');
      if (!/^\d+$/.test(half) || !/^\d+$/.test(full) || Number(full) < 1) throw new Error('Contadores FEN no válidos');

      const board = Array(64).fill(null);
      const ranks = placement.split('/');
      if (ranks.length !== 8) throw new Error('La FEN debe tener 8 filas');
      let whiteKings = 0, blackKings = 0;
      ranks.forEach((rank, r) => {
        let f = 0;
        for (const ch of rank) {
          if (/^[1-8]$/.test(ch)) {
            f += Number(ch);
          } else if (/^[pnbrqkPNBRQK]$/.test(ch)) {
            if (f >= 8) throw new Error('Fila FEN demasiado larga');
            const color = ch === ch.toUpperCase() ? 'w' : 'b';
            const type = ch.toUpperCase();
            if (type === 'K') color === 'w' ? whiteKings++ : blackKings++;
            board[idx(r, f)] = { color, type };
            f++;
          } else {
            throw new Error('Caracter no válido en FEN');
          }
        }
        if (f !== 8) throw new Error('Cada fila FEN debe sumar 8 casillas');
      });
      if (whiteKings !== 1 || blackKings !== 1) throw new Error('La posición debe tener exactamente un rey blanco y uno negro');
      const pieceAt = sq => board[algebraicToIndex(sq)];
      const validCastle = {
        K: pieceAt('e1')?.type === 'K' && pieceAt('e1')?.color === 'w' && pieceAt('h1')?.type === 'R' && pieceAt('h1')?.color === 'w',
        Q: pieceAt('e1')?.type === 'K' && pieceAt('e1')?.color === 'w' && pieceAt('a1')?.type === 'R' && pieceAt('a1')?.color === 'w',
        k: pieceAt('e8')?.type === 'K' && pieceAt('e8')?.color === 'b' && pieceAt('h8')?.type === 'R' && pieceAt('h8')?.color === 'b',
        q: pieceAt('e8')?.type === 'K' && pieceAt('e8')?.color === 'b' && pieceAt('a8')?.type === 'R' && pieceAt('a8')?.color === 'b'
      };
      if (castling !== '-' && [...castling].some(right => !validCastle[right])) throw new Error('Derechos de enroque incoherentes con la posición');
      // El rey del bando que NO mueve no puede estar en jaque: posición ilegal.
      const probe = Object.create(ChessGame.prototype);
      probe.board = board;
      const notToMove = side === 'w' ? 'b' : 'w';
      const idleKing = board.findIndex(p => p && p.color === notToMove && p.type === 'K');
      if (idleKing !== -1 && probe.isAttacked(idleKing, side)) throw new Error('Posición ilegal: el rey que no mueve está en jaque');
      return { fen: cleanFen, board, side, castling: castling === '-' ? '' : castling, ep, halfmove: Number(half), fullmove: Number(full) };
    }
    clone() {
      // Clon estructural ligero: sin round-trip FEN ni copia del historial.
      // El historial solo pertenece a la partida real; los clones se usan
      // para legalidad y búsqueda, donde copiarlo era O(n²) y congelaba la IA.
      const c = Object.create(ChessGame.prototype);
      c.board = this.board.map(p => p ? { color: p.color, type: p.type } : null);
      c.side = this.side;
      c.castling = this.castling;
      c.ep = this.ep;
      c.halfmove = this.halfmove;
      c.fullmove = this.fullmove;
      c.fen = this.fen;
      c.history = [];
      c.lastMove = this.lastMove ? { ...this.lastMove } : null;
      c.flipped = this.flipped;
      return c;
    }
    toFEN() {
      let placement = '';
      for (let r = 0; r < 8; r++) {
        let empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 8 + f];
          if (!p) empty++;
          else {
            if (empty) { placement += empty; empty = 0; }
            placement += p.color === 'w' ? p.type : p.type.toLowerCase();
          }
        }
        if (empty) placement += empty;
        if (r < 7) placement += '/';
      }
      return `${placement} ${this.side} ${this.castling || '-'} ${this.ep} ${this.halfmove} ${this.fullmove}`;
    }
    pieceAt(i) { return this.board[i]; }
    legalMoves(from) {
      const p = this.board[from];
      if (!p || p.color !== this.side) return [];
      return this.pseudoMoves(from).filter(m => {
        const copy = this.clone();
        copy.applyMove(m, false);
        return !copy.isKingInCheck(p.color);
      });
    }
    allLegalMoves(color = this.side) {
      const old = this.side;
      this.side = color;
      const moves = [];
      for (let i = 0; i < 64; i++) if (this.board[i]?.color === color) moves.push(...this.legalMoves(i));
      this.side = old;
      return moves;
    }
    pseudoMoves(from) {
      const p = this.board[from];
      if (!p) return [];
      const moves = [];
      const r = row(from), f = file(from);
      const push = (to, extra = {}) => {
        if (to < 0 || to >= 64) return;
        const target = this.board[to];
        if (!target || (target.color !== p.color && target.type !== 'K')) moves.push({ from, to, ...extra });
      };
      if (p.type === 'P') {
        const dir = p.color === 'w' ? -1 : 1;
        const start = p.color === 'w' ? 6 : 1;
        const promoRow = p.color === 'w' ? 0 : 7;
        const one = idx(r + dir, f);
        const pushPromo = (to, extra = {}) => {
          if (r + dir === promoRow) {
            for (const pt of ['Q','R','B','N']) moves.push({ from, to, ...extra, promotion: pt });
          } else {
            push(to, extra);
          }
        };
        if (inside(r + dir, f) && !this.board[one]) {
          pushPromo(one);
          const two = idx(r + dir * 2, f);
          if (r === start && !this.board[two]) push(two, { doublePawn: true });
        }
        for (const df of [-1, 1]) {
          const rr = r + dir, ff = f + df;
          if (!inside(rr, ff)) continue;
          const to = idx(rr, ff);
          const target = this.board[to];
          const alg = indexToAlg(to);
          if (target && target.color !== p.color) {
            if (rr === promoRow) { for (const pt of ['Q','R','B','N']) moves.push({ from, to, promotion: pt }); }
            else push(to, {});
          } else if (this.ep === alg) push(to, { enPassant: true });
        }
      }
      if (p.type === 'N') {
        [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(([dr,df]) => inside(r+dr,f+df) && push(idx(r+dr,f+df)));
      }
      if (['B','R','Q'].includes(p.type)) {
        const dirs = [];
        if (['B','Q'].includes(p.type)) dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        if (['R','Q'].includes(p.type)) dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        dirs.forEach(([dr,df]) => {
          let rr = r + dr, ff = f + df;
          while (inside(rr, ff)) {
            const to = idx(rr, ff);
            if (!this.board[to]) moves.push({ from, to });
            else { if (this.board[to].color !== p.color && this.board[to].type !== 'K') moves.push({ from, to }); break; }
            rr += dr; ff += df;
          }
        });
      }
      if (p.type === 'K') {
        for (let dr=-1; dr<=1; dr++) for (let df=-1; df<=1; df++) if (dr || df) inside(r+dr,f+df) && push(idx(r+dr,f+df));
        if (!this.isKingInCheck(p.color)) {
          const hasRook = sq => this.board[algebraicToIndex(sq)]?.type === 'R' && this.board[algebraicToIndex(sq)]?.color === p.color;
          const free = squares => squares.every(sq => !this.board[algebraicToIndex(sq)]);
          const safe = (squares, byColor) => squares.every(sq => !this.isAttacked(algebraicToIndex(sq), byColor));
          if (p.color === 'w' && from === algebraicToIndex('e1')) {
            if (this.castling.includes('K') && hasRook('h1') && free(['f1','g1']) && safe(['f1','g1'], 'b')) moves.push({ from, to: algebraicToIndex('g1'), castle: 'K' });
            if (this.castling.includes('Q') && hasRook('a1') && free(['d1','c1','b1']) && safe(['d1','c1'], 'b')) moves.push({ from, to: algebraicToIndex('c1'), castle: 'Q' });
          }
          if (p.color === 'b' && from === algebraicToIndex('e8')) {
            if (this.castling.includes('k') && hasRook('h8') && free(['f8','g8']) && safe(['f8','g8'], 'w')) moves.push({ from, to: algebraicToIndex('g8'), castle: 'k' });
            if (this.castling.includes('q') && hasRook('a8') && free(['d8','c8','b8']) && safe(['d8','c8'], 'w')) moves.push({ from, to: algebraicToIndex('c8'), castle: 'q' });
          }
        }
      }
      return moves;
    }
    applyMove(move, record = true) {
      const piece = this.board[move.from];
      if (!piece) return false;
      const captured = move.enPassant ? this.board[idx(row(move.from), file(move.to))] : this.board[move.to];
      if (record) this.history.push({ fen: this.toFEN(), san: this.moveLabel(move, captured), from: move.from, to: move.to });
      this.board[move.to] = { ...piece };
      this.board[move.from] = null;
      if (move.promotion) this.board[move.to].type = move.promotion;
      if (move.enPassant) this.board[idx(row(move.from), file(move.to))] = null;
      if (move.castle) {
        const rookFrom = move.castle === 'K' ? 'h1' : move.castle === 'Q' ? 'a1' : move.castle === 'k' ? 'h8' : 'a8';
        const rookTo = move.castle === 'K' ? 'f1' : move.castle === 'Q' ? 'd1' : move.castle === 'k' ? 'f8' : 'd8';
        this.board[algebraicToIndex(rookTo)] = this.board[algebraicToIndex(rookFrom)];
        this.board[algebraicToIndex(rookFrom)] = null;
      }
      this.updateCastlingRights(piece, move.from, move.to);
      this.ep = move.doublePawn ? indexToAlg(idx((row(move.from) + row(move.to)) / 2, file(move.from))) : '-';
      this.halfmove = piece.type === 'P' || captured ? 0 : this.halfmove + 1;
      if (this.side === 'b') this.fullmove++;
      this.side = this.side === 'w' ? 'b' : 'w';
      this.lastMove = { from: move.from, to: move.to };
      return true;
    }
    updateCastlingRights(piece, from, to) {
      const remove = chars => chars.split('').forEach(ch => this.castling = this.castling.replace(ch, ''));
      if (piece.type === 'K') remove(piece.color === 'w' ? 'KQ' : 'kq');
      if (piece.type === 'R') {
        if (from === algebraicToIndex('h1')) remove('K');
        if (from === algebraicToIndex('a1')) remove('Q');
        if (from === algebraicToIndex('h8')) remove('k');
        if (from === algebraicToIndex('a8')) remove('q');
      }
      if (to === algebraicToIndex('h1')) remove('K');
      if (to === algebraicToIndex('a1')) remove('Q');
      if (to === algebraicToIndex('h8')) remove('k');
      if (to === algebraicToIndex('a8')) remove('q');
    }
    moveLabel(move, captured) {
      const p = this.board[move.from];
      const from = indexToAlg(move.from), to = indexToAlg(move.to);
      if (move.castle) return move.castle.toLowerCase() === 'k' ? 'O-O' : 'O-O-O';
      const ES = { P: '', N: 'C', B: 'A', R: 'T', Q: 'D', K: 'R' };
      const name = ES[p.type] ?? p.type;
      return `${name}${captured ? 'x' : ''}${to}${move.promotion ? '=' + (ES[move.promotion] || move.promotion) : ''} (${from}-${to})`;
    }
    isKingInCheck(color) {
      const king = this.board.findIndex(p => p && p.color === color && p.type === 'K');
      if (king === -1) return false;
      return this.isAttacked(king, color === 'w' ? 'b' : 'w');
    }
    isAttacked(square, byColor) {
      const r = row(square), f = file(square);
      const pawnDir = byColor === 'w' ? -1 : 1;
      for (const df of [-1, 1]) {
        const rr = r - pawnDir, ff = f + df;
        if (inside(rr, ff)) {
          const p = this.board[idx(rr, ff)];
          if (p?.color === byColor && p.type === 'P') return true;
        }
      }
      for (const [dr, df] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
        const rr = r + dr, ff = f + df;
        if (inside(rr, ff)) { const p = this.board[idx(rr, ff)]; if (p?.color === byColor && p.type === 'N') return true; }
      }
      for (const [dr, df, types] of [[-1,-1,'BQ'],[-1,1,'BQ'],[1,-1,'BQ'],[1,1,'BQ'],[-1,0,'RQ'],[1,0,'RQ'],[0,-1,'RQ'],[0,1,'RQ']]) {
        let rr = r + dr, ff = f + df;
        while (inside(rr, ff)) {
          const p = this.board[idx(rr, ff)];
          if (p) { if (p.color === byColor && types.includes(p.type)) return true; break; }
          rr += dr; ff += df;
        }
      }
      for (let dr=-1; dr<=1; dr++) for (let df=-1; df<=1; df++) {
        if (!dr && !df) continue;
        const rr = r + dr, ff = f + df;
        if (inside(rr, ff)) { const p = this.board[idx(rr, ff)]; if (p?.color === byColor && p.type === 'K') return true; }
      }
      return false;
    }
    isInsufficientMaterial() {
      const pieces = this.board.filter(Boolean);
      const nonKings = pieces.filter(p => p.type !== 'K');
      if (!nonKings.length) return true;
      if (nonKings.length === 1 && ['B', 'N'].includes(nonKings[0].type)) return true;
      if (nonKings.every(p => p.type === 'B')) {
        const bishops = [];
        this.board.forEach((p, i) => { if (p?.type === 'B') bishops.push((row(i) + file(i)) % 2); });
        if (bishops.length && bishops.every(c => c === bishops[0])) return true;
      }
      return false;
    }
    repetitionCount() {
      // Solo la partida real conserva historial; los clones devuelven 1.
      if (this.history.length < 8) return 1;
      const key = fen => fen.split(' ').slice(0, 4).join(' ');
      const current = key(this.toFEN());
      let count = 1;
      for (const h of this.history) if (key(h.fen) === current) count++;
      return count;
    }
    status() {
      if (this.halfmove >= 100) return 'Tablas por regla de los 50 movimientos.';
      if (this.repetitionCount() >= 3) return 'Tablas por triple repetición.';
      if (this.isInsufficientMaterial()) return 'Tablas por material insuficiente.';
      const check = this.isKingInCheck(this.side);
      const moves = this.allLegalMoves(this.side);
      if (!moves.length && check) return `Jaque mate. Ganan ${this.side === 'w' ? 'negras' : 'blancas'}.`;
      if (!moves.length) return 'Tablas por ahogado.';
      return check ? 'Jaque.' : 'Listo.';
    }
    undo() {
      const last = this.history.pop();
      if (!last) return false;
      const keep = this.history.slice();
      this.loadFEN(last.fen);
      this.history = keep;
      const prev = this.history[this.history.length - 1];
      this.lastMove = prev && Number.isInteger(prev.from) ? { from: prev.from, to: prev.to } : null;
      return true;
    }
  }

  function row(i) { return Math.floor(i / 8); }
  function file(i) { return i % 8; }
  function idx(r, f) { return r * 8 + f; }
  function inside(r, f) { return r >= 0 && r < 8 && f >= 0 && f < 8; }
  function algebraicToIndex(s) { return idx(8 - Number(s[1]), s.charCodeAt(0) - 97); }
  function indexToAlg(i) { return String.fromCharCode(97 + file(i)) + (8 - row(i)); }
  function moveCode(m) { return indexToAlg(m.from) + indexToAlg(m.to) + (m.promotion ? m.promotion.toLowerCase() : ''); }

  const PIECE_NAMES_ES = { K: 'rey', Q: 'dama', R: 'torre', B: 'alfil', N: 'caballo', P: 'peón' };

  function boardSquareLabel(game, i, isLegalTarget) {
    const coord = indexToAlg(i);
    const piece = game.board[i];
    const pieceName = piece
      ? `${PIECE_NAMES_ES[piece.type] || piece.type} ${piece.color === 'w' ? (piece.type === 'Q' || piece.type === 'R' ? 'blanca' : 'blanco') : (piece.type === 'Q' || piece.type === 'R' ? 'negra' : 'negro')}`
      : 'vacía';
    return `${coord}, ${pieceName}${isLegalTarget ? ', destino legal' : ''}`;
  }

  function renderBoard(container, game, selected, onSquare, options = {}) {
    container.innerHTML = '';
    const legal = selected !== null ? game.legalMoves(selected) : [];
    const legalTos = new Map(legal.map(m => [m.to, m]));
    const indices = [...Array(64).keys()];
    if (game.flipped) indices.reverse();
    indices.forEach((i, visualPosition) => {
      const square = document.createElement('button');
      square.type = 'button';
      const r = row(i), f = file(i);
      const visualRow = Math.floor(visualPosition / 8);
      const visualCol = visualPosition % 8;
      square.className = `square ${(r + f) % 2 ? 'dark' : 'light'}`;
      square.dataset.index = i;
      square.setAttribute('aria-label', boardSquareLabel(game, i, legalTos.has(i)));
      if (i === selected) square.classList.add('selected');
      if (legalTos.has(i)) square.classList.add(game.board[i] ? 'capture' : 'legal');
      if (game.lastMove && (game.lastMove.from === i || game.lastMove.to === i)) square.classList.add('last');
      const p = game.board[i];
      if (p && p.type === 'K' && game.isKingInCheck(p.color)) square.classList.add('check');
      if (p) {
        const piece = document.createElement('span');
        piece.className = `piece ${p.color === 'w' ? 'white' : 'black'}`;
        piece.textContent = PIECES[p.color + p.type];
        piece.draggable = p.color === game.side && !options.noDrag;
        if (piece.draggable) {
          piece.addEventListener('dragstart', ev => {
            ev.dataTransfer.setData('text/plain', String(i));
            ev.dataTransfer.effectAllowed = 'move';
            if (options.onDragStart) options.onDragStart(i);
          });
        }
        square.appendChild(piece);
      }
      if (visualCol === 0) {
        const rankCoord = document.createElement('span');
        rankCoord.className = 'coord coord-rank';
        rankCoord.textContent = String(8 - r);
        square.appendChild(rankCoord);
      }
      if (visualRow === 7) {
        const fileCoord = document.createElement('span');
        fileCoord.className = 'coord coord-file';
        fileCoord.textContent = String.fromCharCode(97 + f);
        square.appendChild(fileCoord);
      }
      square.addEventListener('click', () => onSquare(i));
      square.addEventListener('dragover', ev => ev.preventDefault());
      square.addEventListener('drop', ev => {
        ev.preventDefault();
        const from = Number(ev.dataTransfer.getData('text/plain'));
        if (!Number.isInteger(from) || from < 0 || from > 63 || from === i) return;
        if (options.onDrop) options.onDrop(from, i);
      });
      container.appendChild(square);
    });
  }


  function playDifficulty() {
    return AI_LEVELS[progress.play?.difficulty] || AI_LEVELS.training;
  }

  function playerColor() {
    return progress.play?.color === 'b' ? 'b' : 'w';
  }

  function aiColor() {
    return playerColor() === 'w' ? 'b' : 'w';
  }

  function sideName(color) {
    return color === 'w' ? 'Blancas' : 'Negras';
  }

  function materialScore(game) {
    return game.board.reduce((sum, p) => {
      if (!p) return sum;
      return sum + (p.color === 'w' ? 1 : -1) * (PIECE_VALUES[p.type] || 0);
    }, 0);
  }

  function evaluateBoard(game) {
    let score = 0;
    for (let i = 0; i < 64; i++) {
      const p = game.board[i];
      if (!p) continue;
      const sign = p.color === 'w' ? 1 : -1;
      const r = row(i), f = file(i);
      const center = 14 - (Math.abs(3.5 - r) + Math.abs(3.5 - f)) * 4;
      const advancement = p.type === 'P' ? (p.color === 'w' ? (6 - r) : (r - 1)) * 7 : 0;
      const minorActivity = (p.type === 'N' || p.type === 'B') ? center * 2 : center;
      score += sign * ((PIECE_VALUES[p.type] || 0) + minorActivity + advancement);
    }
    if (game.isKingInCheck('w')) score -= 35;
    if (game.isKingInCheck('b')) score += 35;
    return score;
  }

  function terminalResult(game) {
    if (game.halfmove >= 100) return { result: 'draw', text: 'Tablas por regla de los 50 movimientos.' };
    if (game.repetitionCount() >= 3) return { result: 'draw', text: 'Tablas por triple repetición.' };
    if (game.isInsufficientMaterial()) return { result: 'draw', text: 'Tablas por material insuficiente.' };
    const moves = game.allLegalMoves(game.side);
    if (moves.length) return null;
    if (game.isKingInCheck(game.side)) {
      const winner = game.side === 'w' ? 'b' : 'w';
      return { result: winner, text: `Jaque mate. Ganan ${sideName(winner).toLowerCase()}.` };
    }
    return { result: 'draw', text: 'Tablas por ahogado.' };
  }

  function moveScoreForOrdering(game, move) {
    const moving = game.board[move.from];
    const captured = move.enPassant ? game.board[idx(row(move.from), file(move.to))] : game.board[move.to];
    let score = captured ? (PIECE_VALUES[captured.type] || 0) - ((PIECE_VALUES[moving.type] || 0) / 12) : 0;
    if (move.promotion) score += PIECE_VALUES[move.promotion] || 0;
    if (move.castle) score += 35;
    const copy = game.clone();
    copy.applyMove(move, false);
    if (copy.isKingInCheck(copy.side)) score += 45;
    return score;
  }

  function orderedMoves(game, limit = 32) {
    return game.allLegalMoves(game.side)
      .sort((a, b) => moveScoreForOrdering(game, b) - moveScoreForOrdering(game, a))
      .slice(0, limit);
  }

  function minimax(game, depth, alpha, beta, stats, limit) {
    stats.nodes++;
    const terminal = terminalResult(game);
    if (terminal) {
      if (terminal.result === 'draw') return 0;
      return terminal.result === 'w' ? 100000 - stats.ply : -100000 + stats.ply;
    }
    if (depth <= 0 || stats.nodes > limit) return evaluateBoard(game);

    const maximizing = game.side === 'w';
    const moves = orderedMoves(game, depth >= 3 ? 18 : 28);
    if (maximizing) {
      let best = -Infinity;
      for (const move of moves) {
        const copy = game.clone();
        copy.applyMove(move, false);
        stats.ply++;
        const score = minimax(copy, depth - 1, alpha, beta, stats, limit);
        stats.ply--;
        best = Math.max(best, score);
        alpha = Math.max(alpha, score);
        if (beta <= alpha || stats.nodes > limit) break;
      }
      return best;
    }

    let best = Infinity;
    for (const move of moves) {
      const copy = game.clone();
      copy.applyMove(move, false);
      stats.ply++;
      const score = minimax(copy, depth - 1, alpha, beta, stats, limit);
      stats.ply--;
      best = Math.min(best, score);
      beta = Math.min(beta, score);
      if (beta <= alpha || stats.nodes > limit) break;
    }
    return best;
  }


  function findMoveByUci(game, uci) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(uci || '')) return null;
    const desired = uci.toLowerCase();
    return game.allLegalMoves(game.side).find(move => moveCode(move).toLowerCase() === desired || moveCode(move).replace(/q$/, '').toLowerCase() === desired.replace(/q$/, '')) || null;
  }

  function disableStockfish(reason) {
    stockfishDisabled = true;
    stockfishStatus = reason || 'Stockfish no disponible en este navegador; usando motor Maestro offline.';
    if (stockfishWorker) {
      try { stockfishWorker.terminate(); } catch {}
      stockfishWorker = null;
    }
  }

  async function ensureStockfishWorker() {
    if (stockfishDisabled) throw new Error('Stockfish desactivado');
    if (stockfishWorker) return stockfishWorker;
    if (!('Worker' in window) || !('fetch' in window)) throw new Error('Worker no disponible');
    const candidates = ['stockfish-18-lite-single.js', 'stockfish.js'];
    let enginePath = null;
    for (const candidate of candidates) {
      try {
        const response = await fetch(candidate, { cache: 'no-store' });
        if (response.ok) { enginePath = candidate; break; }
      } catch {}
    }
    if (!enginePath) throw new Error('Motor Stockfish no encontrado');
    stockfishWorker = new Worker(enginePath);
    stockfishWorker.addEventListener('error', () => {
      disableStockfish('Stockfish falló al iniciarse; usando motor Maestro offline.');
    });
    stockfishStatus = enginePath.includes('18') ? 'Stockfish 18 Lite incluido y activo.' : 'Stockfish externo detectado y listo.';
    stockfishWorker.postMessage('uci');
    stockfishWorker.postMessage('isready');
    return stockfishWorker;
  }

  function askStockfishBestMove(game, depth = 10, timeoutMs = 3500) {
    return ensureStockfishWorker().then(worker => new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => { worker.removeEventListener('message', onMessage); clearTimeout(timer); };
      const onMessage = ev => {
        const line = String(ev.data || '');
        const match = line.match(/bestmove\s+([a-h][1-8][a-h][1-8][qrbn]?)/i);
        if (!match || settled) return;
        settled = true;
        cleanup();
        resolve(match[1]);
      };
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('Stockfish tardó demasiado'));
      }, timeoutMs);
      worker.addEventListener('message', onMessage);
      worker.postMessage('ucinewgame');
      worker.postMessage(`position fen ${game.toFEN()}`);
      worker.postMessage(`go depth ${Math.max(1, Math.min(16, depth || 10))}`);
    }));
  }

  async function chooseAiMoveAsync(game, level = playDifficulty()) {
    if (level.stockfish) {
      if (!stockfishDisabled) {
        try {
          const uci = await askStockfishBestMove(game, level.depth || 10);
          const move = findMoveByUci(game, uci);
          if (move) {
            stockfishFailures = 0;
            return move;
          }
          stockfishFailures++;
        } catch {
          stockfishFailures++;
          stockfishStatus = 'Stockfish no responde; usando motor Maestro offline.';
        }
        if (stockfishFailures >= 2) disableStockfish('Stockfish no disponible tras varios intentos; motor Maestro offline activo.');
      }
      return chooseAiMove(game, AI_LEVELS[level.fallbackKey] || AI_LEVELS.master);
    }
    return chooseAiMove(game, level);
  }

  function chooseAiMove(game, level = playDifficulty()) {
    const moves = orderedMoves(game, level.maxMoves || 18);
    if (!moves.length) return null;
    if (level.depth === 0) {
      const captures = moves.filter(m => game.board[m.to] || m.enPassant);
      const pool = captures.length && Math.random() > 0.38 ? captures : moves;
      return pool[Math.floor(Math.random() * Math.min(pool.length, level.top || pool.length))];
    }

    const maxNodes = level.depth >= 3 ? 5500 : 4500;
    const scored = moves.map(move => {
      const copy = game.clone();
      copy.applyMove(move, false);
      const stats = { nodes: 0, ply: 0 };
      const base = minimax(copy, Math.max(0, level.depth - 1), -Infinity, Infinity, stats, maxNodes);
      const noise = (Math.random() - 0.5) * (level.noise || 0);
      return { move, score: base + noise };
    }).sort((a, b) => game.side === 'w' ? b.score - a.score : a.score - b.score);

    const top = Math.max(1, Math.min(level.top || 1, scored.length));
    return scored[Math.floor(Math.random() * top)].move;
  }

  function bestHumanMove(game) {
    const clone = game.clone();
    const level = { ...AI_LEVELS.master, noise: 0, top: 1 };
    return chooseAiMove(clone, level);
  }

  function initPlay() {
    playGame = new ChessGame(START_FEN);
    playGame.flipped = progress.play.flipped || progress.play.color === 'b';
    $('#playerColorSelect').value = playerColor();
    $('#aiDifficultySelect').value = progress.play.difficulty;

    $('#playerColorSelect').addEventListener('change', ev => {
      progress.play.color = ev.target.value === 'b' ? 'b' : 'w';
      progress.play.flipped = progress.play.color === 'b';
      saveProgress();
      startPlayGame();
    });
    $('#aiDifficultySelect').addEventListener('change', ev => {
      progress.play.difficulty = AI_LEVELS[ev.target.value] ? ev.target.value : 'training';
      saveProgress();
      renderPlayGame();
      toast(`Dificultad: ${playDifficulty().name}.`);
    });
    $('#playStartBtn').addEventListener('click', startPlayGame);
    $('#playNewBtn').addEventListener('click', startPlayGame);
    $('#playFlipBtn').addEventListener('click', () => {
      playGame.flipped = !playGame.flipped;
      progress.play.flipped = playGame.flipped;
      saveProgress();
      renderPlayGame();
    });
    $('#playUndoBtn').addEventListener('click', undoPlayPair);
    $('#playSuggestBtn').addEventListener('click', showPlaySuggestion);
    renderPlayGame();
    maybeAiMove();
  }

  function startPlayGame() {
    playSession++;
    playGame.loadFEN(START_FEN);
    playGame.flipped = progress.play.flipped || playerColor() === 'b';
    selectedPlaySquare = null;
    aiThinking = false;
    playResultRecorded = false;
    $('#playSuggestionBox').hidden = true;
    renderPlayGame();
    if (playGame.side === aiColor()) maybeAiMove();
    toast('Partida nueva preparada.');
  }

  function undoPlayPair() {
    if (aiThinking) return;
    let undone = false;
    const humanToMove = playGame.side === playerColor();
    if (playGame.history.length && humanToMove) undone = playGame.undo() || undone;
    if (playGame.history.length) undone = playGame.undo() || undone;
    selectedPlaySquare = null;
    playResultRecorded = false;
    renderPlayGame();
    if (!undone) toast('No hay movimientos para deshacer.');
  }

  function handlePlaySquare(i) {
    if (aiThinking || playGame.side !== playerColor() || terminalResult(playGame)) return;
    const piece = playGame.pieceAt(i);
    if (selectedPlaySquare === null) {
      if (piece && piece.color === playerColor()) selectedPlaySquare = i;
    } else if (selectedPlaySquare === i) {
      selectedPlaySquare = null;
    } else {
      const moves = playGame.legalMoves(selectedPlaySquare).filter(m => m.to === i);
      if (moves.length) {
        const move = moves[0];
        if (move.promotion) {
          showPromoDialog(playerColor()).then(type => {
            selectedPlaySquare = null;
            if (!type) { renderPlayGame(); return; }
            const promoMove = moves.find(m => m.promotion === type) || { ...move, promotion: type };
            playGame.applyMove(promoMove);
            $('#playSuggestionBox').hidden = true;
            renderPlayGame();
            maybeRecordPlayResult();
            maybeAiMove();
          });
          return;
        }
        playGame.applyMove(move);
        selectedPlaySquare = null;
        $('#playSuggestionBox').hidden = true;
        renderPlayGame();
        maybeRecordPlayResult();
        maybeAiMove();
        return;
      } else if (piece && piece.color === playerColor()) {
        selectedPlaySquare = i;
      } else {
        selectedPlaySquare = null;
        toast('Movimiento no legal.');
      }
    }
    renderPlayGame();
  }

  function maybeAiMove() {
    if (!playGame || aiThinking || playGame.side !== aiColor() || terminalResult(playGame)) return;
    aiThinking = true;
    const session = playSession;
    renderPlayGame();
    window.setTimeout(async () => {
      let move = null;
      try {
        move = await chooseAiMoveAsync(playGame);
      } catch { move = null; }
      // La partida pudo reiniciarse o cambiar de color durante el cálculo:
      // descartar cualquier jugada obsoleta.
      if (session !== playSession) return;
      aiThinking = false;
      const stillAiTurn = playGame.side === aiColor() && !terminalResult(playGame);
      if (move && stillAiTurn) {
        const legal = playGame.legalMoves(move.from).some(m => m.to === move.to && m.promotion === move.promotion);
        if (legal) playGame.applyMove(move);
      }
      renderPlayGame();
      maybeRecordPlayResult();
    }, playDifficulty().stockfish ? 80 : 180);
  }

  function showPlaySuggestion() {
    if (aiThinking || terminalResult(playGame)) return;
    if (playGame.side !== playerColor()) {
      toast('Espera a que mueva la IA.');
      return;
    }
    const move = bestHumanMove(playGame);
    const box = $('#playSuggestionBox');
    if (!move) {
      box.hidden = false;
      box.textContent = 'No hay jugadas legales disponibles.';
      return;
    }
    box.hidden = false;
    box.innerHTML = `<strong>Sugerencia:</strong> ${indexToAlg(move.from)}-${indexToAlg(move.to)}. Busca jaques, capturas y amenazas antes de confirmar.`;
  }

  async function maybeRecordPlayResult() {
    const result = terminalResult(playGame);
    if (!result || playResultRecorded) return;
    playResultRecorded = true;
    markActivityToday();
    const record = buildGameRecord(playGame, result);
    progress.games.played++;
    if (result.result === 'draw') progress.games.draws++;
    else if (result.result === playerColor()) {
      progress.games.wins++;
      progress.points += 180;
    } else {
      progress.games.losses++;
    }
    saveProgress();
    await writeGameRecord(record);
    await refreshAnalytics();
    renderStats();
    renderProgressPage();
  }

  function renderPlayGame() {
    if (!playGame) return;
    renderBoard($('#playBoard'), playGame, selectedPlaySquare, handlePlaySquare, {
      noDrag: aiThinking || playGame.side !== playerColor(),
      onDragStart: i => { selectedPlaySquare = i; renderPlayGame(); },
      onDrop: (from, to) => {
        if (aiThinking || playGame.side !== playerColor()) return;
        selectedPlaySquare = from;
        handlePlaySquare(to);
      }
    });
    const level = playDifficulty();
    const result = terminalResult(playGame);
    const material = materialScore(playGame);
    $('#playTurnBadge').textContent = aiThinking ? 'La IA está calculando…' : `Turno: ${sideName(playGame.side)}`;
    $('#playAiBadge').textContent = `IA: ${level.name}`;
    $('#playStatusBadge').textContent = result ? result.text : playGame.status();
    $('#playMaterial').textContent = material === 0 ? 'Igualado' : `${material > 0 ? '+' : ''}${material}`;
    $('#playResult').textContent = result ? (result.result === 'draw' ? 'Tablas' : result.result === playerColor() ? 'Victoria' : 'Derrota') : 'En juego';
    $('#playHintText').textContent = aiThinking ? 'La máquina está pensando su respuesta.' : `Juegas con ${sideName(playerColor()).toLowerCase()}. ${level.description}`;
    const stockfishBox = $('#stockfishStatus');
    if (stockfishBox) stockfishBox.textContent = level.stockfish ? stockfishStatus : 'Motor interno offline activo. No usa servidores ni tracking.';
    $('#playMoveList').innerHTML = playGame.history.map((h, i) => `<li><b>${i + 1}.</b> ${h.san}</li>`).join('') || '<li>Sin movimientos todavía.</li>';
  }

  function initBoard() {
    boardGame = new ChessGame(START_FEN);
    boardGame.flipped = progress.boardFlipped;
    $('#flipBoardBtn').addEventListener('click', () => {
      boardGame.flipped = !boardGame.flipped;
      progress.boardFlipped = boardGame.flipped;
      saveProgress();
      renderBoardGame();
    });
    $('#undoBtn').addEventListener('click', () => {
      if (boardGame.undo()) { selectedSquare = null; renderBoardGame(); }
      else toast('No hay movimientos para deshacer.');
    });
    $('#resetBoardBtn').addEventListener('click', () => {
      boardGame.loadFEN(START_FEN); selectedSquare = null; renderBoardGame(); toast('Tablero reiniciado.');
    });
    $('#loadFenBtn').addEventListener('click', () => {
      try { boardGame.loadFEN($('#fenInput').value.trim() || START_FEN); selectedSquare = null; renderBoardGame(); toast('FEN cargado.'); }
      catch { toast('No he podido cargar esa FEN.'); }
    });
    renderBoardGame();
  }

  // ── PROMOTION DIALOG ─────────────────────────────────────────
  let promoResolve = null;

  function showPromoDialog(color) {
    return new Promise(resolve => {
      promoResolve = resolve;
      const overlay = $('#promoOverlay');
      const piecesEl = $('#promoPieces');
      const pieceTypes = ['Q','R','B','N'];
      const pieceMap = color === 'w'
        ? { Q:'♕', R:'♖', B:'♗', N:'♘' }
        : { Q:'♛', R:'♜', B:'♝', N:'♞' };
      const finish = type => {
        overlay.classList.remove('visible');
        overlay.removeEventListener('click', onBackdrop);
        document.removeEventListener('keydown', onKey);
        promoResolve = null;
        resolve(type);
      };
      const onBackdrop = ev => { if (ev.target === overlay) finish(null); };
      const onKey = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); finish(null); } };
      piecesEl.innerHTML = '';
      pieceTypes.forEach(type => {
        const btn = document.createElement('button');
        btn.className = 'promo-piece-btn';
        btn.textContent = pieceMap[type];
        btn.title = { Q:'Dama', R:'Torre', B:'Alfil', N:'Caballo' }[type];
        btn.setAttribute('aria-label', { Q:'Dama', R:'Torre', B:'Alfil', N:'Caballo' }[type]);
        btn.style.color = color === 'w' ? 'var(--piece-light)' : 'var(--piece-dark)';
        btn.style.textShadow = color === 'w' ? '0 2px 0 rgba(0,0,0,.7)' : '0 1px 0 rgba(255,255,255,.45)';
        btn.addEventListener('click', () => finish(type));
        piecesEl.appendChild(btn);
      });
      overlay.addEventListener('click', onBackdrop);
      document.addEventListener('keydown', onKey);
      overlay.classList.add('visible');
      piecesEl.firstChild?.focus();
    });
  }

  function handleBoardSquare(i) {
    const piece = boardGame.pieceAt(i);
    if (selectedSquare === null) {
      if (piece && piece.color === boardGame.side) selectedSquare = i;
    } else if (selectedSquare === i) {
      selectedSquare = null;
    } else {
      const moves = boardGame.legalMoves(selectedSquare).filter(m => m.to === i);
      if (moves.length) {
        const move = moves[0];
        if (move.promotion) {
          showPromoDialog(boardGame.side).then(type => {
            selectedSquare = null;
            if (!type) { renderBoardGame(); return; }
            const promoMove = moves.find(m => m.promotion === type) || { ...move, promotion: type };
            boardGame.applyMove(promoMove);
            renderBoardGame();
          });
          return;
        }
        boardGame.applyMove(move);
        selectedSquare = null;
      } else if (piece && piece.color === boardGame.side) {
        selectedSquare = i;
      } else {
        selectedSquare = null;
        toast('Movimiento no legal en esta posición.');
      }
    }
    renderBoardGame();
  }

  function renderBoardGame() {
    renderBoard($('#chessBoard'), boardGame, selectedSquare, handleBoardSquare, {
      onDragStart: i => { selectedSquare = i; renderBoardGame(); },
      onDrop: (from, to) => { selectedSquare = from; handleBoardSquare(to); }
    });
    $('#turnBadge').textContent = `Turno: ${boardGame.side === 'w' ? 'Blancas' : 'Negras'}`;
    $('#statusBadge').textContent = boardGame.status();
    $('#fenInput').value = boardGame.toFEN();
    const list = $('#moveList');
    list.innerHTML = boardGame.history.map((h, i) => `<li><b>${i + 1}.</b> ${h.san}</li>`).join('') || '<li>Sin movimientos todavía.</li>';
  }

  function initPuzzles() {
    $('#prevPuzzleBtn').addEventListener('click', () => { currentPuzzle = (currentPuzzle - 1 + PUZZLES.length) % PUZZLES.length; renderPuzzle(); });
    $('#nextPuzzleBtn').addEventListener('click', () => { currentPuzzle = (currentPuzzle + 1) % PUZZLES.length; renderPuzzle(); });
    $('#showSolutionBtn').addEventListener('click', showSolution);
    $('#retryPuzzleBtn').addEventListener('click', renderPuzzle);
    const recommendBtn = $('#recommendPuzzleBtn');
    if (recommendBtn) recommendBtn.addEventListener('click', () => { currentPuzzle = pickAdaptivePuzzleIndex(); renderPuzzle(); });
    const rushStartBtn = $('#rushStartBtn');
    if (rushStartBtn) rushStartBtn.addEventListener('click', startPuzzleRush);
    const rushStopBtn = $('#rushStopBtn');
    if (rushStopBtn) rushStopBtn.addEventListener('click', () => stopPuzzleRush('manual'));
    renderPuzzle();
    renderPuzzleMeta();
  }

  function renderPuzzle() {
    const p = PUZZLES[currentPuzzle];
    puzzleGame = new ChessGame(p.fen);
    puzzleGame.flipped = false;
    selectedPuzzleSquare = null;
    puzzleSolvedThisAttempt = false;
    puzzleAttemptFailedOnce = false;
    $('#puzzleTheme').textContent = p.theme;
    $('#puzzleDifficulty').textContent = p.difficulty;
    $('#puzzleTitle').textContent = p.title;
    $('#puzzlePrompt').textContent = p.prompt;
    $('#puzzleFeedback').className = 'feedback neutral';
    $('#puzzleFeedback').textContent = 'Elige la mejor jugada en el tablero.';
    $('#solutionBox').hidden = true;
    renderBoard($('#puzzleBoard'), puzzleGame, selectedPuzzleSquare, handlePuzzleSquare, { noDrag: true });
  }

  function renderPuzzleMeta() {
    const ratingBadge = $('#puzzleRatingBadge');
    const dueBadge = $('#puzzleDueBadge');
    if (ratingBadge) ratingBadge.textContent = `Rating táctico: ${progress.puzzleRating}`;
    if (dueBadge) {
      const due = dueReviewIds().length;
      dueBadge.textContent = due ? `${due} repaso${due === 1 ? '' : 's'} pendiente${due === 1 ? '' : 's'}` : 'Sin repasos pendientes';
    }
    const rushBest = $('#rushBestBadge');
    if (rushBest) rushBest.textContent = `Mejor Puzzle Rush: ${progress.puzzleRush.best}`;
  }

  function handlePuzzleSquare(i) {
    const piece = puzzleGame.pieceAt(i);
    if (selectedPuzzleSquare === null) {
      if (piece && piece.color === puzzleGame.side) selectedPuzzleSquare = i;
    } else if (selectedPuzzleSquare === i) {
      selectedPuzzleSquare = null;
    } else {
      const move = puzzleGame.legalMoves(selectedPuzzleSquare).find(m => m.to === i);
      if (move) {
        const code = moveCode(move).replace(/q$/, '');
        const p = PUZZLES[currentPuzzle];
        if (code === p.solution) {
          puzzleGame.applyMove(move);
          selectedPuzzleSquare = null;
          const firstTry = puzzleSolvedThisAttempt === false && !puzzleAttemptFailedOnce;
          puzzleSolvedThisAttempt = true;
          $('#puzzleFeedback').className = 'feedback ok';
          $('#puzzleFeedback').textContent = 'Correcto. Has encontrado la idea principal.';
          markActivityToday();
          if (!progress.puzzles[p.id]) {
            progress.puzzles[p.id] = true;
            addPoints(PUZZLE_DIFFICULTY_XP[p.difficulty] || 100, 'Táctica resuelta');
          }
          if (!rushActive) {
            updatePuzzleRating(p, firstTry);
            scheduleReview(p.id, firstTry);
            saveProgress();
            renderPuzzleMeta();
          } else {
            rushHandleSolved(p);
          }
          showSolution(false);
        } else {
          selectedPuzzleSquare = null;
          progress.errors.tactics++;
          if (rushActive) {
            rushHandleFailed(p);
          } else {
            if (!puzzleAttemptFailedOnce) {
              puzzleAttemptFailedOnce = true;
              updatePuzzleRating(p, false);
              scheduleReview(p.id, false);
              renderPuzzleMeta();
            }
            saveProgress();
          }
          $('#puzzleFeedback').className = 'feedback bad';
          $('#puzzleFeedback').textContent = 'No es la mejor jugada. Revisa jaques, capturas y amenazas.';
        }
      } else if (piece && piece.color === puzzleGame.side) {
        selectedPuzzleSquare = i;
      } else {
        selectedPuzzleSquare = null;
      }
    }
    renderBoard($('#puzzleBoard'), puzzleGame, selectedPuzzleSquare, handlePuzzleSquare, { noDrag: true });
  }

  function showSolution(markError = true) {
    const p = PUZZLES[currentPuzzle];
    if (markError && !puzzleSolvedThisAttempt && !progress.puzzles[p.id]) {
      progress.errors.tactics++;
      saveProgress();
    }
    const box = $('#solutionBox');
    box.hidden = false;
    box.innerHTML = `<strong>Solución:</strong> ${p.solution.slice(0,2)}-${p.solution.slice(2,4)}<br>${p.explanation}`;
  }

  // --- Puzzle Rush: modo cronometrado para automatizar reconocimiento de patrones ---
  const RUSH_DURATION = 90;

  function setEl(id, mutate) { const el = $('#' + id); if (el) mutate(el); }

  function buildRushQueue() {
    const near = PUZZLES.map((p, i) => [p, i]).filter(([p]) => Math.abs(puzzleRatingEstimate(p) - progress.puzzleRating) <= 600);
    const pool = near.length >= 10 ? near : PUZZLES.map((p, i) => [p, i]);
    const idxs = pool.map(([, i]) => i);
    for (let i = idxs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idxs[i], idxs[j]] = [idxs[j], idxs[i]]; }
    return idxs;
  }

  function startPuzzleRush() {
    if (rushActive) return;
    rushActive = true;
    rushScore = 0;
    rushTimeLeft = RUSH_DURATION;
    rushQueue = buildRushQueue();
    setEl('rushStartBtn', el => el.hidden = true);
    setEl('rushStopBtn', el => el.hidden = false);
    setEl('rushTimer', el => el.hidden = false);
    setEl('rushScoreLive', el => el.hidden = false);
    setEl('prevPuzzleBtn', el => el.disabled = true);
    setEl('nextPuzzleBtn', el => el.disabled = true);
    setEl('showSolutionBtn', el => el.disabled = true);
    setEl('retryPuzzleBtn', el => el.disabled = true);
    rushLoadNext();
    renderRushHud();
    rushTimerHandle = window.setInterval(() => {
      rushTimeLeft--;
      renderRushHud();
      if (rushTimeLeft <= 0) stopPuzzleRush('time');
    }, 1000);
    toast(`Puzzle Rush iniciado: resuelve tantas tácticas como puedas en ${RUSH_DURATION} segundos.`);
  }

  function rushLoadNext() {
    if (!rushQueue.length) rushQueue = buildRushQueue();
    currentPuzzle = rushQueue.pop();
    renderPuzzle();
  }

  function rushHandleSolved(p) {
    rushScore++;
    updatePuzzleRating(p, true, 12);
    renderRushHud();
    window.setTimeout(() => { if (rushActive) rushLoadNext(); }, 450);
  }

  function rushHandleFailed(p) {
    updatePuzzleRating(p, false, 10);
    rushTimeLeft = Math.max(0, rushTimeLeft - 5);
    renderRushHud();
    if (rushTimeLeft <= 0) { stopPuzzleRush('time'); return; }
    window.setTimeout(() => { if (rushActive) rushLoadNext(); }, 650);
  }

  function renderRushHud() {
    setEl('rushTimer', el => el.textContent = `${Math.max(0, rushTimeLeft)}s`);
    setEl('rushScoreLive', el => el.textContent = `Aciertos: ${rushScore}`);
  }

  function stopPuzzleRush(reason) {
    if (!rushActive) return;
    rushActive = false;
    if (rushTimerHandle) { window.clearInterval(rushTimerHandle); rushTimerHandle = null; }
    setEl('rushStartBtn', el => el.hidden = false);
    setEl('rushStopBtn', el => el.hidden = true);
    setEl('rushTimer', el => el.hidden = true);
    setEl('rushScoreLive', el => el.hidden = true);
    setEl('prevPuzzleBtn', el => el.disabled = false);
    setEl('nextPuzzleBtn', el => el.disabled = false);
    setEl('showSolutionBtn', el => el.disabled = false);
    setEl('retryPuzzleBtn', el => el.disabled = false);
    progress.puzzleRush.lastScore = rushScore;
    progress.puzzleRush.best = Math.max(progress.puzzleRush.best, rushScore);
    saveProgress();
    renderPuzzleMeta();
    currentPuzzle = pickAdaptivePuzzleIndex();
    renderPuzzle();
    if (reason === 'time') toast(`Tiempo. Puzzle Rush: ${rushScore} aciertos (mejor marca: ${progress.puzzleRush.best}).`);
    else toast(`Puzzle Rush detenido. Aciertos: ${rushScore}.`);
  }

  function renderExam() {
    const ex = progress.exam || { index: 0, score: 0, done: false };
    const bar = $('#examProgressBar');
    bar.style.width = `${Math.round((ex.index / EXAM.length) * 100)}%`;
    const root = $('#examContent');
    if (ex.done) {
      const passed = ex.score >= Math.ceil(EXAM.length * 0.8);
      root.innerHTML = `<span class="eyebrow">Resultado final</span><h3>${passed ? 'Examen aprobado' : 'Examen no superado'}</h3><p>Has acertado ${ex.score}/${EXAM.length}. ${passed ? 'Buen trabajo: puedes pasar al siguiente bloque de estudio.' : 'Repasa lecciones y tácticas antes de repetir.'}</p><button class="primary-btn" id="examAgainBtn">Repetir examen</button>`;
      $('#examAgainBtn').addEventListener('click', restartExam);
      return;
    }
    const item = EXAM[ex.index];
    root.innerHTML = `<span class="eyebrow">Pregunta ${ex.index + 1} de ${EXAM.length}</span><h3>${item.q}</h3><div class="answer-list">${item.a.map((a, i) => `<button data-answer="${i}">${a}</button>`).join('')}</div>`;
    $$('[data-answer]', root).forEach(btn => btn.addEventListener('click', () => answerExam(Number(btn.dataset.answer))));
  }

  function answerExam(i) {
    const ex = progress.exam;
    const item = EXAM[ex.index];
    markActivityToday();
    if (i === item.correct) {
      ex.score++;
      if (ex.completedOnce) {
        toast('Correcto · repaso sin XP adicional');
      } else {
        progress.points += item.xp;
        toast(`Correcto · +${item.xp} XP`);
      }
    } else {
      progress.errors.openings++;
      toast('Respuesta incorrecta. La app te recomienda repasar el curso.');
    }
    ex.index++;
    if (ex.index >= EXAM.length) { ex.done = true; ex.completedOnce = true; }
    saveProgress();
    renderExam();
  }

  function restartExam() {
    progress.exam = { index: 0, score: 0, done: false, completedOnce: Boolean(progress.exam?.completedOnce) };
    saveProgress();
    renderExam();
  }

  function renderProgressPage() {
    const completedLessons = Object.values(progress.lessons).filter(Boolean).length;
    const solvedPuzzles = Object.values(progress.puzzles).filter(Boolean).length;
    $('#progressSummary').innerHTML = `
      <div class="summary-box"><span>Nivel</span><strong>${currentLevel().name}</strong></div>
      <div class="summary-box"><span>Progreso total</span><strong>${completionPercent()}%</strong></div>
      <div class="summary-box"><span>Lecciones</span><strong>${completedLessons}/${LESSONS.length}</strong></div>
      <div class="summary-box"><span>Tácticas</span><strong>${solvedPuzzles}/${PUZZLES.length}</strong></div>
      <div class="summary-box"><span>Partidas IA</span><strong>${progress.games.wins}/${progress.games.played}</strong></div>
      <div class="summary-box"><span>XP</span><strong>${progress.points}</strong></div>
      <div class="summary-box"><span>Racha</span><strong>${progress.streak}</strong></div>
      <div class="summary-box"><span>Rating táctico</span><strong>${progress.puzzleRating}</strong></div>
      <div class="summary-box"><span>Mejor Puzzle Rush</span><strong>${progress.puzzleRush.best}</strong></div>`;
    const weak = [];
    if (completedLessons < LESSONS.length / 2) weak.push(['Curso', 'Completa más lecciones antes de memorizar aperturas.']);
    if (solvedPuzzles < Math.ceil(PUZZLES.length * 0.35) || progress.errors.tactics > 2) weak.push(['Táctica', 'Entrena jaques, capturas y amenazas antes de mover.']);
    if (progress.games.played < 3) weak.push(['Partida real', 'Juega contra la máquina para convertir la teoría en decisiones reales.']);
    if (progress.errors.openings > 1) weak.push(['Teoría', 'Repasa las reglas de apertura sana y planes básicos.']);
    const due = dueReviewIds().length;
    if (due > 0) weak.push(['Repaso pendiente', `Tienes ${due} táctica${due === 1 ? '' : 's'} programada${due === 1 ? '' : 's'} para repasar hoy. Usa "Recomendado" en Tácticas.`]);
    if (!weak.length) weak.push(['Equilibrado', 'Tu progreso va bien. Siguiente paso: finales y partidas clásicas.']);
    $('#weaknessList').innerHTML = weak.map((w, i) => `<div><b>${i + 1}</b><span><strong>${w[0]}:</strong> ${w[1]}</span></div>`).join('');
    renderAnalyticsPanel();
  }

  function initDataTools() {
    $('#exportBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `ajedrez-maestro-progreso-${todayKey()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });
    $('#importInput').addEventListener('change', async ev => {
      const file = ev.target.files[0];
      if (!file) return;
      try {
        if (file.size > 200_000) throw new Error('Archivo demasiado grande');
        const data = JSON.parse(await file.text());
        progress = normalizeProgress(data);
        saveProgress();
        applyTheme();
        renderAll();
        toast('Progreso importado correctamente.');
      } catch { toast('Archivo de progreso no válido.'); }
      ev.target.value = '';
    });
    const exportGamesBtn = $('#exportGamesBtn');
    if (exportGamesBtn) exportGamesBtn.addEventListener('click', exportGameRecords);
    const clearAnalyticsBtn = $('#clearAnalyticsBtn');
    if (clearAnalyticsBtn) clearAnalyticsBtn.addEventListener('click', async () => {
      if (!confirm('¿Seguro que quieres borrar el historial avanzado de partidas? El progreso general se conserva.')) return;
      const ok = await clearGameRecords();
      toast(ok ? 'Analítica avanzada borrada.' : 'No se pudo borrar la analítica avanzada.');
    });
    $('#wipeDataBtn').addEventListener('click', () => {
      if (!confirm('¿Seguro que quieres borrar todo el progreso local?')) return;
      progress = defaultProgress();
      clearGameRecords();
      saveProgress();
      applyTheme();
      renderAll();
      toast('Progreso borrado.');
    });
  }

  function initPWA() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    window.addEventListener('beforeinstallprompt', ev => {
      ev.preventDefault();
      deferredInstallPrompt = ev;
      $('#installBtn').disabled = false;
    });
    $('#installBtn').addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      $('#installBtn').disabled = true;
    });
  }

  function renderAll() {
    renderStats();
    renderRoadmap();
    renderLessons();
    renderFeatureCards();
    renderExam();
    renderProgressPage();
    renderAnalyticsPanel();
    renderPlayGame();
    renderBoardGame();
    renderPuzzle();
    renderPuzzleMeta();
  }

  function init() {
    applyTheme();
    initNavigation();
    initPlay();
    initBoard();
    initPuzzles();
    initDataTools();
    initPgnImport();
    initPWA();
    $('#resetLessonFilter').addEventListener('click', () => { selectedLevel = 'all'; renderLessons(); });
    $('#restartExamBtn').addEventListener('click', restartExam);
    renderAll();
    refreshAnalytics();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
