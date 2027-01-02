# Desafío del Puente Ninja 3D — Edición Maestro Shinobi (`v3.0.0`)

[Read in English](README.en.md) · [![Pruebas](https://github.com/Alexis08041992/puente-ninja-3d/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Alexis08041992/puente-ninja-3d/actions/workflows/tests.yml)

Arcade 3D de acción y precisión en tiempo real construido con **`Three.js`** (shader atmosférico GLSL, personaje Shinobi articulado con *Iaijutsu* real, accesorios 3D por clan y 5 biomas escénicos texturizados proceduralmente) y suite musical japonesa generativa en **`Tone.js`**, ejecutable directamente en móvil y escritorio sin servidores ni CDNs externos de código o audio.

- **Jugar en vivo:** [alexisojeda.com.ar/publico/apps/02-juegos/Stick%20Hero%20Ninja/](https://alexisojeda.com.ar/publico/apps/02-juegos/Stick%20Hero%20Ninja/index.html)
- **Releases comparables:** [`v1.0.0` (prototipo inicial)](https://github.com/Alexis08041992/puente-ninja-3d/releases/tag/v1.0.0) → [`v2.0.0` (Edición Shinobi Pro)](https://github.com/Alexis08041992/puente-ninja-3d/releases/tag/v2.0.0) → [`v2.1.0` (controles móviles)](https://github.com/Alexis08041992/puente-ninja-3d/releases/tag/v2.1.0) → **`v3.0.0` (Edición Maestro Shinobi)**

---

## Caso de Evolución Documentada: `v1.0.0` → `v3.0.0`

Este repositorio conserva etiquetadas sus etapas para mostrar de forma verificable cómo evolucionó el proyecto desde un clon arcade básico hasta una arquitectura modular completa.

| `v1.0.0` — Línea base inicial | `v2.0+ / v3.0` — Edición Maestro Shinobi |
| :---: | :---: |
| ![Estado v1.0.0](docs/screenshots/v1-antes.png) | ![Estado v2.0.0](docs/screenshots/v2-despues.png) |
| *8 cubos rígidos sin articulaciones, hueco de 3,45 m entre tarimas y columnas, cielo plano, partículas cuadradas, 6 tonos secos sin música y `script.js` único de 2.311 líneas.* | *Rig jerárquico con Katana envainada/desenfundada (Iaijutsu + Corte Crítico Issen), accesorios 3D (sombrero Ronin Kasa, Kodachi, cuernos Oni), texturas Canvas 0 KB, 5 biomas con escenografía propia, Dojo persistente y suite musical de 64 pasos.* |

---

## 1. Problema real y restricciones

Llevar un juego web 3D más allá de una demo superficial exige resolver cuatro restricciones técnicas simultáneas:
1. **Peso total ~1 MB sin descargas multimedia:** cero archivos `.mp3`/`.wav` ni modelos `.glb` pesados; toda la madera de cedro, mampostería *Ishigaki*, tejas *Kawara* y halos de faroles se generan en `< 15 ms` por `CanvasTexture`.
2. **60 FPS tanto en celulares verticales como en monitores panorámicos:** encuadre dinámico de FOV/cámara y escenario cinematográfico 16:9 automático desde `720px` de ancho.
3. **Profundidad jugable sin perder controles inmediatos:** combate *Iaijutsu* con ventana crítica **Corte Issen**, shurikens patrulleros y oscilantes, salvada acrobática al borde (*Coyote Save*), alerta temprana bajo puente y progresión persistente en el **Dojo Shinobi** (6 rangos y 6 armaduras).
4. **Lógica desacoplada y verificable:** separar las reglas matemáticas, de colisión y de progresión del renderizador WebGL para ejecutar pruebas unitarias reales en Node.js sin navegador.

---

## 2. Decisiones de arquitectura

```
index.html
 ├── css/style.css          → Escenario panorámico 16:9 / full-bleed móvil, Dojo UI y HUD despejado
 ├── vendor/                → Three.js (r128) y Tone.js autohospedados
 ├── js/
 │    ├── config.js         → Físicas, 5 biomas escénicos/musicales, 6 armaduras con accesorios y rangos Dojo
 │    ├── geometry.js       → Primitivas por revolución (cápsulas, Fuji, sombrero Kasa, katana curva) y CanvasTextures
 │    ├── character.js      → Rig Shinobi articulado con Iaijutsu auténtico (envainado en Saya), accesorios y acrobacias
 │    ├── world.js          → SkyDome GLSL, 5 capas escénicas por bioma, templos texturizados, puente elástico y VFX Issen
 │    ├── audio.js          → Secuenciador Lookahead Web Audio (suite de 64 pasos: Koto, Shakuhachi, Shamisen y Taiko)
 │    ├── gameplay.js       → Motor puro y determinista de aterrizaje, Coyote Save, Corte Issen, Dojo y misiones
 │    └── main.js           → Orquestador de estados, cámara, iluminación de 3 puntos, hit-stop e inputs
 └── tests/verify.test.mjs  → 7 suites de pruebas unitarias sobre gameplay.js y contrato de arquitectura/HUD
```

---

## 3. Novedades de `v3.0.0` (Edición Maestro Shinobi)

1. **Personaje con *Iaijutsu* real y accesorios 3D por Clan:** la katana curva reposa envainada en la *Saya* y se desenfunda dinámicamente al atacar o aproximarse a un Orbe Oni, cerrando con destello *Nōtō* en la *Tsuba*. Incluye 6 armaduras con mallas propias (*Bufanda Iga*, *Kodachi gemelas*, *Cresta Sakura*, *Sombrero Ronin Kasa*, *Raikiri del Trueno* y *Cuernos Oni Kage*), proyección de chakra entre las manos al cargar y volteretas acrobáticas.
2. **Escenario texturizado y 5 Biomas con identidad propia:** cumbres con mesetas reales para asentar pagodas y pinos sin flotar, plataformas con tablones de cedro, mampostería japonesa y faroles *Tōrō* con halo cálido, más capas escénicas únicas por dominio (cerezos y puente rojo en *Valle Sakura*, cañas mecidas por el viento en *Bosque de Bambú*, castillos iluminados en *Noche Shinobi*, corredor *Senbon Torii* nevado y obeliscos de fuego con rayos 3D en *Pico del Dragón*).
3. **Jugabilidad y Dojo:** **Corte Crítico *Issen*** de último instante (`+7` pts, flash cruzado y `+55%` Chakra), shurikens patrulleros y oscilantes, dúos tácticos en niveles altos, salvada acrobática al borde, alerta temprana bajo puente y **Arca de Cerezas** persistente para desbloquear armaduras y escalar rangos (*Genin* → *Leyenda Shinobi*).
4. **Música Lookahead sin *jitter* y SFX reactivos:** secuenciador sobre `Tone.now()` con composición japonesa de 64 pasos (silencios *Ma*, glissandos de *Koto*, *Shakuhachi* con vibrato, bajo *Shamisen* en progresión de 4 compases, *Ō-daiko*, *Hyōshigi* de bambú y campanas *Fūrin*), más pasos sobre madera, envainado metálico y truenos sincronizados con los relámpagos.

---

## 4. Pruebas automáticas y ejecución local

```bash
npm test
npx --yes serve .
```

## Licencia

Código propio bajo licencia [MIT](LICENSE). `Three.js` y `Tone.js` en `vendor/` conservan sus licencias MIT originales.
