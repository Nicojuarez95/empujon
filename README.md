# Empujón

Juego multijugador en 3D para el navegador (celular o compu), hasta 8 jugadores.
Tirá a tus amigos a la lava: el último en pie gana.

**Jugar:** https://empujon-juego.vercel.app

## Cómo funciona

- No hay servidor de juego propio. Uno de los jugadores crea la sala y ese celular es el
  **anfitrión**: corre la simulación y les manda el resultado a los demás 20 veces por segundo.
- Los celulares se conectan directo entre sí con **WebRTC** (librería PeerJS, gratis).
- Para datos móviles se usa un servidor **TURN** de metered.ca (plan gratis de 500 MB/mes).
- El 3D está hecho con **three.js**.
- El progreso (nivel, XP, equipo) se guarda en cada celular (`localStorage`).

Todo es gratis: Vercel (hosting), PeerJS (conexión), metered.ca (TURN), three.js (3D).

## Publicar cambios

El repositorio está conectado a Vercel: cada cambio que se sube a la rama `main`
se publica solo en https://empujon-juego.vercel.app (tarda menos de un minuto).
No hace falta compilar nada: son archivos estáticos.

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
| `js/voice.js` | Chat de voz |
| `js/render3d.js` | Mundo 3D: plataforma, personajes, alas, efectos |
| `js/ui.js` | Menú, botones, controles táctiles y teclado, avisos |
| `js/main.js` | Arranque |

## Cómo agregar cosas

- **Un objeto nuevo:** sumalo a `ITEMS` en `config.js` (con `lv` = nivel de desbloqueo).
  Si cambia estadísticas, usá los campos que ya existen (`speed`, `mass`, `cdr`, `knock`, `fly`)
  o agregá uno nuevo y leelo en las funciones `mass/accel/knock/cdr` de `sim.js`.
  Si se tiene que ver en el personaje, dibujalo en `render3d.js` (`addHat` / `addWings`).
- **Una clase nueva:** sumala a `CLASSES` en `config.js`, su habilidad en `Sim.skill()` y su
  modelo en `addClassGear()`.
- **Un potenciador nuevo:** sumalo a `POWERUPS` y su efecto en `Sim.applyPickup()`.
- **Balance:** casi todo se ajusta cambiando números en `CONFIG` (`config.js`).

Si cambiás cómo se comunican los celulares, cambiá `CONFIG.PREFIX` para que no se mezclen
versiones viejas y nuevas en la misma sala.

## Ideas para seguir

- Cuentas y progreso en la nube (por ejemplo Supabase) para no perder el nivel al cambiar de celular.
- Tienda con monedas ganadas en partida.
- Más mapas (hielo, plataformas que se rompen, obstáculos).
- Modos de juego (equipos, rey de la colina).
- Servidor dedicado si algún día juegan muchas salas a la vez o se quiere evitar trampas.
