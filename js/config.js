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
  PREFIX: 'empujon-juego-v4-', // cambiarlo hace que no se mezclen versiones viejas
};

const COLORS = ['#ff4d6d', '#4dabff', '#ffd43b', '#69db7c', '#da77f2', '#ff922b', '#3bc9db', '#f8f9fa'];

// Clases: masa (peso), acc (aceleración), cd (recarga de su habilidad propia)
const CLASSES = [
  { id: 'warrior', n: 'Guerrero', e: '🛡️', sk: 'Hacha',  ski: '🪓', mass: 1.6,  acc: 820,  cd: 2.8,
    desc: 'Pesado, cuesta tirarlo. Lanza un hacha que empuja muchísimo.' },
  { id: 'mage',    n: 'Mago',     e: '🧙', sk: 'Fuego',  ski: '🔥', mass: 1.0,  acc: 870,  cd: 2.8,
    desc: 'Lanza bolas de fuego que empujan fuerte.' },
  { id: 'rogue',   n: 'Pícaro',   e: '🗡️', sk: 'Sombra', ski: '🌀', mass: 0.85, acc: 1000, cd: 2.8,
    desc: 'El más rápido. Se teletransporta hacia adelante.' },
  { id: 'archer',  n: 'Arquero',  e: '🏹', sk: 'Flecha', ski: '🏹', mass: 0.9,  acc: 880,  cd: 1.4,
    desc: 'Flechas rápidas de lejos que se recargan enseguida.' },
];

// Proyectiles: 0 fuego, 1 flecha, 2 hacha
const SHOTS = [
  { speed: 600,  life: 1.4, rad: 12, knock: 580 },
  { speed: 1050, life: 0.9, rad: 6,  knock: 400 },
  { speed: 660,  life: 1.0, rad: 14, knock: 720 },
];

// Objetos equipables. lv = nivel en el que se desbloquea.
const ITEMS = {
  back: [
    { id: 'none',   n: 'Nada',            e: '—',  lv: 1 },
    { id: 'angel',  n: 'Alas de ángel',   e: '🪽', lv: 3, fly: 1.3, desc: 'Volá 1,3 s: pasás sobre la lava y nadie te toca.' },
    { id: 'dragon', n: 'Alas de dragón',  e: '🐉', lv: 6, fly: 2.2, flySpeed: 1.3, desc: 'Volá 2,2 s y más rápido.' },
  ],
  charm: [
    { id: 'none',   n: 'Nada',              e: '—',  lv: 1 },
    { id: 'boots',  n: 'Botas veloces',     e: '👟', lv: 2, speed: 1.12, desc: '+12% velocidad.' },
    { id: 'anchor', n: 'Ancla',             e: '⚓', lv: 4, mass: 1.25,  desc: '+25% peso: cuesta más tirarte.' },
    { id: 'clock',  n: 'Reloj',             e: '⏱️', lv: 5, cdr: 0.85,   desc: '-15% de recarga en todo.' },
    { id: 'gloves', n: 'Guantes de fuerza', e: '🥊', lv: 7, knock: 1.18, desc: '+18% de empuje.' },
  ],
  hat: [
    { id: 'none',  n: 'Nada',     e: '—',  lv: 1 },
    { id: 'horns', n: 'Cuernos',  e: '😈', lv: 4,  desc: 'Solo para facha.' },
    { id: 'halo',  n: 'Aureola',  e: '😇', lv: 8,  desc: 'Solo para facha.' },
    { id: 'crown', n: 'Corona',   e: '👑', lv: 10, desc: 'Para los que llegan a nivel 10.' },
  ],
};
const SLOT_NAMES = { back: 'Espalda', charm: 'Amuleto', hat: 'Sombrero' };

// Potenciadores que aparecen en el mapa
const POWERUPS = [
  { e: '⚡', n: 'Velocidad',  dur: 6, color: '#ffe14d' },
  { e: '💪', n: 'Fuerza',     dur: 6, color: '#ff4d4d' },
  { e: '🔄', n: 'Recarga',    dur: 0, color: '#4dd2ff' },
  { e: '🛡️', n: 'Escudo',     dur: 4, color: '#9b8cff' },
];

// Experiencia
const XP = { hit: 4, ko: 40, win: 60, pickup: 10, round: 15, survive10: 5 };
const MAX_LEVEL = 20;
function xpForLevel(l) { return 50 * l * (l - 1); }   // nivel 2 = 100, 3 = 300, 4 = 600, 5 = 1000...
function levelFromXp(xp) { let l = 1; while (l < MAX_LEVEL && xp >= xpForLevel(l + 1)) l++; return l; }

const EMOTES = ['😂', '😡', '😎', '👋', '💀', '🔥', '🤡', '❤️'];
