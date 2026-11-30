# Empujón

Juego multijugador en 3D para el navegador (celular o compu), hasta 8 jugadores. Dos modos:

- **⚔️ Arena (PvP):** tirá a tus amigos a la lava, el último en pie gana.
- **🌍 Aventura (PvE):** mundo abierto con 14 zonas por nivel (del pueblo al Abismo del Caos; niveles 1 a 100, lo mejor del juego desde el 81),
  monstruos, un jefe por zona, vida y daño, botín y experiencia. En el pueblo: 🛒 Mercader (pociones y cofres),
  📜 Capitán (misiones) y 🌀 Portal a 3 mazmorras de 3 salas con jefe final.

Además: mejora de clase o buff (nivel 3, se comparte con el grupo), habilidad definitiva por clase (nivel 5, mejora en el 15), habilidad propia mejorada en el nivel 10, 👥 grupos en la Aventura,
🤝 comercio entre jugadores, 🚨 eventos de mundo (Coloso Ancestral), sets de equipo, 💎 Joyas del Alma para mejorar desde +7, mascotas,
Arena por equipos y Rey de la colina, frases rápidas, 🏅 logros, 📅 ranking semanal con premio y código de recuperación de cuenta.

**Jugar:** https://empujon-juego.vercel.app

## Cómo funciona

- No hay servidor de juego propio. Uno de los jugadores crea la sala y ese celular es el
  **anfitrión**: corre la simulación y les manda el resultado a los demás 20 veces por segundo.
- Los celulares se conectan directo entre sí con **WebRTC** (librería PeerJS, gratis).
- Para datos móviles se usa un servidor **TURN** de metered.ca (plan gratis de 500 MB/mes).
- El 3D está hecho con **three.js**.
- **Cuentas:** con cuenta, el progreso (nivel, XP, clase, equipo, victorias, KOs) se guarda en la nube
  (Postgres en **Neon**) a través de funciones de Vercel en `api/`. Sin cuenta se juega como invitado
  y el progreso queda en el celular (`localStorage`); al crear la cuenta se lo lleva.

Todo es gratis: Vercel (hosting y funciones), Neon (base de datos), PeerJS (conexión), metered.ca (TURN), three.js (3D).

## Publicar cambios

El repositorio está conectado a Vercel: cada cambio que se sube a la rama `main`
se publica solo en https://empujon-juego.vercel.app (tarda menos de un minuto).
No hace falta compilar nada: el juego son archivos estáticos y `api/` son funciones de Vercel.

Variables de entorno en Vercel (Settings → Environment Variables):

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Conexión a Neon (la carga sola la integración de Neon) |
| `AUTH_SECRET` | Firma las sesiones. Texto largo al azar; si se cambia, todos tienen que volver a entrar |

La tabla `empujon_players` se crea sola la primera vez que se usa la API.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | Estructura de la página (menú, pantalla de juego, botones) |
| `css/style.css` | Estilos |
| `js/config.js` | **Todo el balance y contenido**: clases, proyectiles, objetos, potenciadores, XP y niveles |
| `js/state.js` | Estado compartido entre módulos |
| `js/profile.js` | Perfil guardado en el celular (nombre, clase, XP, equipo) |
| `js/net.js` | Conexión: crear sala, unirse, mensajes |
| `js/sim.js` | Simulación (física, habilidades, KOs, XP). Solo la corre el anfitrión |
| `js/world.js` | **Mundo abierto**: zonas, monstruos, jefes, fórmulas de vida/daño/XP y decoración con semilla |
| `js/pve.js` | Simulación del modo Aventura: inteligencia de monstruos, ataques de jefes, daño, muerte y recompensas |
| `js/render-world.js` | Mundo 3D: terreno con texturas por zona, árboles, pueblo, guaridas y modelos de monstruos |
| `js/voice.js` | Chat de voz |
| `js/render3d.js` | Mundo 3D: plataforma, personajes, alas, efectos |
| `js/ui.js` | Menú, botones, controles táctiles y teclado, avisos |
| `js/music.js` | Música original de fantasía generada en el navegador (tranquila en el menú, épica en la pelea) |
| `js/install.js`, `sw.js`, `manifest.webmanifest`, `icons/` | Instalar como app en Android/iPhone (PWA) |
| `js/sfx.js` | Efectos de sonido generados en el navegador (habilidades, potenciadores, KOs, etc.) |
| `js/items.js` | **Reglas de los objetos** (tiers, mejoras +0 a +15, botín, estadísticas). Lo usan el juego y el servidor |
| `js/inventory.js` | Inventario, monedas, botín de cada ronda y pantalla para equipar/mejorar/vender |
| `js/town.js` | Pueblo: panel genérico, misiones, tienda, portal de mazmorras y hablar con los personajes |
| `js/party.js` | Grupo (party): invitar, aceptar y salir. En grupo se comparte XP, misiones, potenciadores y mejoras de clase |
| `js/achievements.js` | Logros: metas con recompensa de XP (se guardan en el celular, por cuenta) |
| `api/account.js` | Cambiar contraseña, código de recuperación y recuperar la cuenta |
| `js/trade.js` | Comercio entre jugadores (mensajes por el anfitrión; con cuenta lo confirma el servidor) |
| `js/account.js` | Cuentas: crear, entrar, guardar progreso en la nube, ranking |
| `js/main.js` | Arranque |
| `api/_lib.js` | Base de datos, sesiones y utilidades de la API |
| `api/register.js`, `api/login.js` | Crear cuenta y entrar |
| `api/me.js`, `api/progress.js` | Leer y guardar el progreso |
| `api/ranking.js` | Top 20 por experiencia |
| `api/items.js` | Botín, equipar, mejorar y vender (con cuenta, el servidor tira los dados) |

## Cómo agregar cosas

- **Un objeto con estadísticas (arma, armadura, botas, anillo, alas):** sumá una base en `SLOTS` de `js/items.js`
  y su modelo 3D en `render3d.js` (`addWeapon`, `addArmor`, `addBoots`, `addRing`, `addWings`).
  Tiers, probabilidades de botín y de mejora también están ahí.
- **Un cosmético (alas, sombrero):** sumalo a `ITEMS` en `config.js` (con `lv` = nivel de desbloqueo).
  Si cambia estadísticas, usá los campos que ya existen (`speed`, `mass`, `cdr`, `knock`, `fly`)
  o agregá uno nuevo y leelo en las funciones `mass/accel/knock/cdr` de `sim.js`.
  Si se tiene que ver en el personaje, dibujalo en `render3d.js` (`addHat` / `addWings`).
- **Una clase nueva:** sumala a `CLASSES` en `config.js`, su habilidad en `Sim.skill()` y su
  modelo en `addClassGear()`.
- **Un monstruo nuevo:** sumalo a `WORLD.MOBS` en `world.js` (y a la lista `mobs` de una zona). Si necesita
  un modelo nuevo, agregalo en `RenderWorld.makeMob()`.
- **Una misión nueva:** sumala a `QUESTS` en `world.js` (monstruo a derrotar, cantidad, XP, cofre).
- **Algo nuevo en la tienda:** sumalo a `SHOP` en `world.js` y su precio en `api/items.js` (acción `buy`).
- **Una mazmorra nueva:** sumala a `DUNGEON.LIST` en `world.js`.
- **Una zona nueva:** sumala a `WORLD.ZONES` (radio, niveles, textura, monstruos y jefe).
- **Un potenciador nuevo:** sumalo a `POWERUPS` y su efecto en `Sim.applyPickup()`.
- **Balance:** casi todo se ajusta cambiando números en `CONFIG` (`config.js`).

Si cambiás cómo se comunican los celulares, cambiá `CONFIG.PREFIX` para que no se mezclen
versiones viejas y nuevas en la misma sala.

## Ideas para seguir

- Resets: al llegar a nivel 100 volver a empezar con ventajas y sets nuevos.

- Más mapas de Arena (hielo, plataformas que se rompen, obstáculos).
- Servidor dedicado si algún día juegan muchas salas a la vez o se quiere evitar trampas.
