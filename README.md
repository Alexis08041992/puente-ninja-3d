# Desafío del Puente Ninja 3D — Edición Shinobi Pro (`v2.1.0`)

[Read in English](README.en.md) · [![Pruebas](https://github.com/Alexis08041992/puente-ninja-3d/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Alexis08041992/puente-ninja-3d/actions/workflows/tests.yml)

Arcade 3D de acción y precisión en tiempo real construido con **`Three.js`** (shader atmosférico GLSL, personaje Shinobi articulado con katana y estela 3D) y banda sonora japonesa generativa/adaptativa en **`Tone.js`**, ejecutable directamente en móvil y escritorio sin servidores ni CDNs externos de código o audio.

- **Jugar en vivo:** [alexisojeda.com.ar/publico/apps/02-juegos/Stick%20Hero%20Ninja/](https://alexisojeda.com.ar/publico/apps/02-juegos/Stick%20Hero%20Ninja/index.html)
- **Releases comparables:** [`v1.0.0` (prototipo inicial)](https://github.com/Alexis08041992/puente-ninja-3d/releases/tag/v1.0.0) → [`v2.0.0` (Edición Shinobi Pro)](https://github.com/Alexis08041992/puente-ninja-3d/releases/tag/v2.0.0) → [`v2.1.0` (controles móviles)](https://github.com/Alexis08041992/puente-ninja-3d/releases/tag/v2.1.0)

---

## Caso de Evolución Documentada: `v1.0.0` → `v2.1.0`

Este repositorio conserva etiquetadas ambas etapas para mostrar de forma verificable cómo evolucionó el proyecto desde un clon arcade básico hasta una arquitectura modular completa.

| `v1.0.0` — Línea base inicial | `v2.0.0` — Edición Shinobi Pro |
| :---: | :---: |
| ![Estado v1.0.0](docs/screenshots/v1-antes.png) | ![Estado v2.0.0](docs/screenshots/v2-despues.png) |
| *8 cubos rígidos sin articulaciones, hueco de 3,45 m entre tarimas y columnas, cielo plano, partículas cuadradas, 6 tonos secos sin música y `script.js` único de 2.311 líneas.* | *Rig jerárquico articulado con Katana Iaijutsu y estela 3D, SkyDome GLSL, templos conectados con faroles Tōrō, pilares móviles, Furia Shinobi, música pentatónica reactiva y 7 módulos ES con tests unitarios.* |

---

## 1. Problema real y restricciones

Llevar un juego web 3D más allá de una demo superficial exige resolver cuatro restricciones técnicas simultáneas:
1. **Peso total ~1 MB sin descargas multimedia:** cero archivos `.mp3`/`.wav` ni modelos `.glb` pesados para garantizar apertura instantánea en datos móviles.
2. **60 FPS tanto en celulares verticales como en monitores panorámicos:** encuadre dinámico de FOV/cámara y escenario cinematográfico 16:9 automático desde `720px` de ancho.
3. **Profundidad jugable sin perder controles inmediatos:** sumar combate con katana (*Iaijutsu*), obstáculos por carril, pilares en movimiento, medidor de Chakra/Furia y misiones dinámicas manteniendo controles de 1 o 2 toques.
4. **Lógica desacoplada y verificable:** separar las reglas matemáticas y de colisión del renderizador WebGL para ejecutar pruebas unitarias reales en Node.js sin navegador.

---

## 2. Decisiones de arquitectura y alternativas descartadas

```
index.html
 ├── css/style.css          → Escenario panorámico 16:9 / full-bleed móvil, HUD glass de alto contraste
 ├── vendor/                → Three.js (r128) y Tone.js autohospedados
 ├── js/
 │    ├── config.js         → Físicas, 5 biomas multicapa, escalas japonesas, skins y misiones
 │    ├── geometry.js       → Primitivas orgánicas por revolución (cápsulas r128, Fuji catenario, texturas Canvas)
 │    ├── character.js      → Rig Shinobi articulado (cadera/rodilla/hombro/codo), cinta de 7 nodos, Katana y trail
 │    ├── world.js          → SkyDome GLSL, templos conectados, pilares móviles, Orbes Oni y VFX suaves
 │    ├── audio.js          → Banda sonora generativa (Koto FM, Shakuhachi AM, Taiko reactivo + Reverb/Delay)
 │    ├── gameplay.js       → Motor puro y determinista de aterrizaje, corte Iaijutsu, Furia y misiones
 │    └── main.js           → Orquestador de estados, cámara, iluminación de 3 puntos, hit-stop e inputs
 └── tests/verify.test.mjs  → Pruebas unitarias sobre gameplay.js y contrato de arquitectura/HUD
```

- **Geometría orgánica por revolución (`LatheGeometry`) en lugar de mallas externas:** permite esculpir extremidades suaves y la curva cóncava volcánica del Monte Fuji en tiempo de carga `< 15 ms` sin depender de cargadores externos.
- **Música adaptativa procedural (`Tone.js`) en escalas japonesas (*Hirajōshi*, *In-sen*, *Yo*):** en reposo suena contemplativa (*Koto* + *Shakuhachi*); al correr o activar *Furia Shinobi* suma percusión *Taiko* e incrementa densidad rítmica, cambiando de escala automáticamente al avanzar de bioma.

---

## 3. Flujo con IA y auditoría humana

El salto `v1.0.0 → v2.1.0` se desarrolló asistido por agentes (**Antigravity**) bajo revisión técnica e inspección visual paso a paso en navegador real, detectando y corrigiendo cinco problemas concretos:

1. **Incompatibilidad de API con `Three.js r128` (`CapsuleGeometry`):** `vendor/three.min.js` corresponde a la revisión `r128`, donde `THREE.CapsuleGeometry` aún no existía (se incorporó recién en `r139`). Antes de escribir el rig del personaje se auditó el runtime en un sandbox `node:vm` y se implementó `createCapsuleGeometry` mediante `THREE.LatheGeometry` en `js/geometry.js`, evitando fallos en tiempo de ejecución.
2. **Columnas desconectadas y partículas cuadradas en `v1.0.0`:** la auditoría visual sobre la captura base reveló que en `v1.0.0` el fuste de los pilares comenzaba en `y = -4.0` mientras la tarima terminaba en `y = -0.55`, dejando 3,45 unidades de vacío flotante, y `PointsMaterial` renderizaba cuadrados grises sin mapa alfa. En `v2.0.0` se rediseñó la unión arquitectónica completa (*tarima → alero kawara → cuello kumimono → fuste continuo*) y se generó una textura elíptica suave por `CanvasTexture`.
3. **Colisión de caché HTTP en `style.css`:** en la primera corrida en navegador de `v2.0.0`, el motor cargó los módulos ES nuevos pero reutilizó `css/style.css` cacheado de `v1.0.0`, comprimiendo el nuevo botón de música a `3.2 px` de ancho. Se detectó en la inspección de HUD, agregando versionado explícito (`css/style.css?v=2.0`) y `flex-shrink: 0` en controles táctiles.
4. **Hit-stop sin congelar inputs ni desincronizar `delta-time`:** el micro-congelamiento cinematográfico (`55 ms`) al partir un Orbe Oni con la katana se acotó con un tope estricto de `rawDt <= 0.08 s` para evitar saltos de posición al reanudar la simulación.
5. **Ergonomía móvil en teléfono físico (`v2.1.0`):** tras probar en celular real se detectaron dos fricciones de UX: los avisos de nivel/progreso aparecían al `38 %` vertical tapando al personaje, y el botón de ataque aparecía recién al empezar a caminar, dificultando descubrirlo a nuevos jugadores. Se reestructuró el HUD con un carril exclusivo superior (`#hud-alerts-lane`, `y = 110–146 px`) que despeja todo el escenario central y se dejó el botón `⚔️ KATANA` visible de forma permanente con tres estados autoexplicativos (en guardia con práctica segura en plataforma, activo al cruzar y pulso de alerta dorado cuando hay un Orbe Oni adelante).

---

## 4. Pruebas automáticas y ejecución en 2 minutos

### Ejecutar pruebas unitarias y de integridad (Node.js 18+, cero instalación)

```bash
node --test tests/verify.test.mjs
# o bien:
npm test
```

Verifica:
- Arquitectura modular completa y ausencia de CDNs externos para motores JS.
- Evaluación matemática de aterrizajes normales, perfectos y ventana expandida en *Furia Shinobi*.
- Interacción de combate *Iaijutsu* (`slashed` sobre Orbes Oni, colisión por carril y esquive `dodged` sobre Shurikens de Sombra).
- Progresión determinista del medidor de Furia, multiplicadores de puntaje y misiones dinámicas.
- Contrato completo de elementos interactivos del HUD `v2.1`.

### Jugar en local

```bash
npx --yes serve .
```

- **Controles:** Mantener `Espacio` / `Click` / `Toque` para canalizar y estirar el puente · Tocar pantalla / `Espacio` / `↓` durante la carrera para invertirse · Botón `⚔️ KATANA` / `D` / `E` / `Shift` / `→` para cortar Orbes Oni con la katana · `B` música · `M` efectos · `F` pantalla completa.

---

## Licencia

Código propio bajo licencia [MIT](LICENSE). `Three.js` y `Tone.js` en `vendor/` conservan sus licencias MIT originales.
