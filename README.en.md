# Puente Ninja 3D · Master Shinobi Edition v3.0.0

[Leer en español](README.md) · [![Tests](https://github.com/Alexis08041992/puente-ninja-3d/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Alexis08041992/puente-ninja-3d/actions/workflows/tests.yml)

[Play in your browser](https://alexisojeda.com.ar/publico/apps/02-juegos/Stick%20Hero%20Ninja/index.html) · [Releases](https://github.com/Alexis08041992/puente-ninja-3d/releases)

## 1. The problem

A timing and action arcade game must remain sharp and readable at 60 FPS on both portrait phones and widescreen monitors while keeping its total bundle around ~1 MB with zero external audio or 3D model downloads. Hold the screen, mouse button or space bar to channel the bridge, tap during a run to flip lanes, and strike with the Katana at close range to trigger a critical *Issen* parry.

## 2. Design decisions

Seven ES modules separate configuration, procedural geometry/textures, articulated character rigging, 3D world biomes, Web Audio lookahead synthesis, pure gameplay rules and orchestration:
- **Zero-KB procedural `CanvasTexture` & `LatheGeometry`:** cedar planks, Japanese castle masonry (*Ishigaki*), ribbed *Kawara* tiles, curved katana blades and conical *Ronin Kasa* hats are generated at startup in milliseconds.
- **Authentic *Iaijutsu* & 5 distinct biome stages:** the blade rests sheathed inside the *Saya* until drawn for combat, while each biome activates dedicated 3D scenery (cherry groves, wind-swaying bamboo stalks, lit feudal castles, snow-capped *Senbon Torii* gates and lightning obelisks).
- **Sample-accurate Lookahead Audio (`Tone.js`):** a 64-step multi-phrase Japanese suite (*Koto*, *Shakuhachi*, *Shamisen* bass, *Ō-daiko*, bamboo *Hyōshigi* and *Fūrin* bells) scheduled directly on the Web Audio clock without UI timer jitter.
- **Pure `gameplay.js` engine:** landing tolerances, acrobatic edge saves (*Coyote Save*), critical *Issen* parries, under-wall warnings and Dojo rank/armor unlocks run deterministically in Node.js tests without WebGL.

| Original prototype (`v1.0.0`) | Master Shinobi (`v2.0+ / v3.0.0`) |
| --- | --- |
| ![Original bridge](docs/screenshots/v1-antes.png) | ![Updated bridge](docs/screenshots/v2-despues.png) |

[See the mobile HUD layout](docs/screenshots/v2-1-movil.png)

## 3. Verification

Run the automated test suite with Node.js 18+ (zero external dependencies):

```bash
npm test
```

To play locally, run `npm start` and open the printed local URL.

## License

[MIT](LICENSE) for the application code. Third-party libraries in `vendor/` retain their original MIT licenses.
