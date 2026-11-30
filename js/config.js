// =====================================================================
//  CONFIGURACIÓN DEL JUEGO
//  Todo lo que se puede ajustar está acá: balance, clases, objetos, niveles.
//  Para agregar una clase u objeto nuevo, sumalo a la lista correspondiente.
// =====================================================================

const CONFIG = {
  MAX_PLAYERS: 8,
  PR: 18,                      // radio de cada jugador
  MAXR: 950,                   // radio inicial de la plataforma (mapa)
  MINR: 160,                   // radio mínimo al que se achica
  SHRINK_DELAY: 8,             // segundos antes de que la lava empiece a avanzar
  SHRINK_SPEED: 15,            // cuánto se achica por segundo
  FRICTION: 0.12,              // cuánto frena (más bajo = frena más)
  DASH: { cd: 1.1, power: 700 },
  QUAKE: { cd: 5.5, radius: 160, power: 760, min: 280 },
  FLY_CD: 7,                   // recarga del vuelo (alas)
  KO_WINDOW: 4,                // segundos en los que un empujón cuenta como KO
  PICKUP: { every: [2.5, 4.5], max: 7, radius: 34 },
  NET_EVERY: 3,                // manda el estado cada 3 ticks (20 veces por segundo)
  PREFIX: 'empujon-juego-v10-',
  ULT: { cd: 13, lv: 5, lv2: 15 },   // habilidad definitiva: recarga, nivel para tenerla y para mejorarla
  SKILL2_LV: 10,                     // nivel en el que mejora la habilidad propia
  BUFF: { lv: 3, cd: 40, dur: 30, range: 650 },   // habilidad de mejora (buff) de cada clase; se comparte con el grupo
  DUNGEON_WAIT: 3,                   // segundos que tardan en despertar los monstruos de cada sala
  PARTY_RANGE: 1500,                 // distancia para compartir XP con el grupo
  ADV_PICKUPS: { per: 2, max: 14, every: [3, 6], life: 45 },  // potenciadores en la Aventura
};

const COLORS = ['#ff4d6d', '#4dabff', '#ffd43b', '#69db7c', '#da77f2', '#ff922b', '#3bc9db', '#f8f9fa'];

// Clases: masa (peso), acc (aceleración), cd (recarga de su habilidad propia)
const CLASSES = [
  { id: 'warrior', n: 'Guerrero', e: '🛡️', sk: 'Hacha',  ski: '🪓', mass: 1.6,  acc: 820,  cd: 1.9,
    ult: 'Torbellino', ulti: '🌪️', ultDesc: 'Girás 2,5 s golpeando todo alrededor.', sk2: 'El hacha atraviesa y es más grande.',
    bf: 'Vida Interior', bfi: '💖', bfc: '#ff4d4d', bfDesc: '+30% vida máxima y +10% daño (Arena: cuesta mucho más empujarte).',
    desc: 'Pesado, cuesta tirarlo. Lanza un hacha que empuja muchísimo.' },
  { id: 'mage',    n: 'Mago',     e: '🧙', sk: 'Fuego',  ski: '🔥', mass: 1.0,  acc: 870,  cd: 1.9,
    ult: 'Meteoro', ulti: '☄️', ultDesc: 'Un meteoro cae adelante tuyo: daño enorme en área.', sk2: 'Tirás 3 bolas de fuego en abanico.',
    bf: 'Barrera de Alma', bfi: '🔮', bfc: '#7aa8ff', bfDesc: 'Recibís 40% menos daño (Arena: te empujan menos).',
    desc: 'Lanza bolas de fuego que empujan fuerte.' },
  { id: 'rogue',   n: 'Pícaro',   e: '🗡️', sk: 'Sombra', ski: '🌀', mass: 0.85, acc: 1000, cd: 1.9,
    ult: 'Frenesí', ulti: '⚡', ultDesc: '4 s de velocidad y fuerza, y la embestida se recarga.', sk2: 'Al aparecer golpea más fuerte y más lejos.',
    bf: 'Pies Ligeros', bfi: '👟', bfc: '#ffe14d', bfDesc: '+25% velocidad y 20% menos recarga.',
    desc: 'El más rápido. Se teletransporta hacia adelante.' },
  { id: 'archer',  n: 'Arquero',  e: '🏹', sk: 'Flecha', ski: '🏹', mass: 0.9,  acc: 880,  cd: 1.0,
    ult: 'Lluvia de flechas', ulti: '🌧️', ultDesc: 'Llueven flechas en un área durante casi 2 s.', sk2: 'Disparás 3 flechas a la vez.',
    bf: 'Bendición Élfica', bfi: '🍃', bfc: '#69db7c', bfDesc: '+30% daño y te vas curando (Arena: empujás más fuerte).',
    desc: 'Flechas rápidas de lejos que se recargan enseguida.' },
];

// Proyectiles: 0 fuego, 1 flecha, 2 hacha (jugadores) · 3 flecha de hueso, 4 bola de fuego (monstruos)
const SHOTS = [
  { speed: 600,  life: 1.4, rad: 12, knock: 580 },
  { speed: 1050, life: 0.9, rad: 6,  knock: 400 },
  { speed: 660,  life: 1.0, rad: 14, knock: 720 },
  { speed: 620,  life: 1.0, rad: 8,  knock: 0 },
  { speed: 460,  life: 1.5, rad: 13, knock: 0 },
  { speed: 560,  life: 1.4, rad: 11, knock: 0 },   // 5: esquirla de hielo (monstruos)
];

// Cosméticos que se desbloquean por nivel. lv = nivel en el que se desbloquea.
const ITEMS = {
  hat: [
    { id: 'none',  n: 'Nada',     e: '—',  lv: 1 },
    { id: 'horns', n: 'Cuernos',  e: '😈', lv: 4,  desc: 'Solo para facha.' },
    { id: 'halo',  n: 'Aureola',  e: '😇', lv: 8,  desc: 'Solo para facha.' },
    { id: 'crown', n: 'Corona',   e: '👑', lv: 10, desc: 'Para los que llegan a nivel 10.' },
    { id: 'icecrown',  n: 'Corona de hielo', e: '❄️', lv: 22, desc: 'Para los que sobrevivieron a la Tundra.' },
    { id: 'firecrown', n: 'Corona de fuego', e: '🔥', lv: 30, desc: 'Para los que llegan a nivel 30.' },
    { id: 'starcrown', n: 'Corona estelar',  e: '⭐', lv: 60, desc: 'Para los que llegan a nivel 60.' },
    { id: 'chaoscrown', n: 'Corona del caos', e: '🌌', lv: 100, desc: 'Solo para leyendas de nivel 100.' },
  ],
  // Mascotas: te siguen y te dan más experiencia (y por lo tanto más monedas)
  pet: [
    { id: 'none',    n: 'Ninguna',     e: '—',  lv: 1 },
    { id: 'chick',   n: 'Pollito',     e: '🐤', lv: 4,  xp: 0.05, desc: '+5% de experiencia y monedas.' },
    { id: 'cat',     n: 'Gatito',      e: '🐱', lv: 9,  xp: 0.08, desc: '+8% de experiencia y monedas.' },
    { id: 'dragon',  n: 'Dragoncito',  e: '🐲', lv: 15, xp: 0.12, desc: '+12% de experiencia y monedas.' },
    { id: 'owl',     n: 'Búho sabio',  e: '🦉', lv: 21, xp: 0.16, desc: '+16% de experiencia y monedas.' },
    { id: 'unicorn', n: 'Unicornio',   e: '🦄', lv: 27, xp: 0.20, desc: '+20% de experiencia y monedas.' },
    { id: 'fox',     n: 'Zorro de fuego', e: '🦊', lv: 45, xp: 0.25, desc: '+25% de experiencia y monedas.' },
    { id: 'eagle',   n: 'Águila real',  e: '🦅', lv: 65, xp: 0.30, desc: '+30% de experiencia y monedas.' },
    { id: 'phoenix', n: 'Fénix',        e: '🐉', lv: 85, xp: 0.35, desc: '+35% de experiencia y monedas.' },
  ],
};
const SLOT_NAMES = { hat: 'Sombrero', pet: 'Mascota' };
// Arma, armadura, botas, anillo y alas son objetos con tier y mejora: ver js/items.js

// Potenciadores que aparecen en el mapa
const POWERUPS = [
  { e: '⚡', n: 'Velocidad',  dur: 6, color: '#ffe14d' },
  { e: '💪', n: 'Fuerza',     dur: 6, color: '#ff4d4d' },
  { e: '🔄', n: 'Recarga',    dur: 0, color: '#4dd2ff' },
  { e: '🛡️', n: 'Escudo',     dur: 4, color: '#9b8cff' },
];

// Experiencia
const XP = { hit: 4, ko: 40, win: 60, pickup: 10, round: 15, survive10: 5 };   // las monedas son la mitad de la XP
const MAX_LEVEL = 100;
// Experiencia total para llegar a cada nivel. Hasta el 30 igual que siempre; después cada nivel cuesta un poco más.
// (Nivel 2 = 100, 10 = 4.500, 30 = 43.500, 50 ≈ 194.000, 80 ≈ 793.000, 100 ≈ 1.485.000)
function xpForLevel(l) { return Math.round(50 * l * (l - 1) * (1 + Math.max(0, l - 30) / 35)); }
function levelFromXp(xp) { let l = 1; while (l < MAX_LEVEL && xp >= xpForLevel(l + 1)) l++; return l; }

const EMOTES = ['😂', '😡', '😎', '👋', '💀', '🔥', '🤡', '❤️'];
// Frases rápidas (aparecen arriba de tu personaje y en el chat de la partida)
const QUICK = ['¡Ayuda!', 'Vamos al jefe', '¡Esperen!', '¡Gracias!', 'Sigamos', 'Me voy al pueblo', '¡Bien ahí!', 'Juntémonos', 'Necesito pociones', '¡Cuidado!'];
// Modos de la Arena
const ARENA_MODES = [
  { id: 'ffa',   n: 'Todos contra todos', e: '⚔️', d: 'El último en pie gana.' },
  { id: 'teams', n: 'Por equipos',        e: '🔴🔵', d: 'Rojos contra azules: no se empujan entre compañeros.' },
  { id: 'king',  n: 'Rey de la colina',   e: '👑', d: 'Quedate solo en el círculo del medio. El primero en llegar a 30 s gana.' },
];
