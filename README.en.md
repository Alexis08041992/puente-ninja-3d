# Puente Ninja 3D · Shinobi Pro v2.1.0

[Leer en español](README.md) · [![Tests](https://github.com/Alexis08041992/puente-ninja-3d/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Alexis08041992/puente-ninja-3d/actions/workflows/tests.yml)

[Play in your browser](https://alexisojeda.com.ar/publico/apps/02-juegos/Stick%20Hero%20Ninja/index.html) · [Releases](https://github.com/Alexis08041992/puente-ninja-3d/releases)

## 1. The problem

A timing game should remain readable on a phone while the scenery, landing targets and obstacles move. Hold the screen, mouse button or space bar to extend the bridge, then release to cross. Tap during a run to switch lanes. Use the Katana button to cut an obstacle.

## 2. Design decisions

Seven JavaScript modules separate configuration, geometry, character, world, audio, gameplay and orchestration. Three.js renders the articulated character and scenery. Collision checks, landing tolerances and scoring run independently of WebGL, allowing tests to run in Node. The app bundles its browser libraries locally.

## 3. AI assistance and review

During the AI-assisted refactor, review caught an incompatible geometry API, gaps between pillars and platforms, and cached styles that squeezed a touch control. In v2.1, feedback from a physical phone led to a separate area for alerts and a persistent Katana button. Players can practice the action before crossing.

| Original prototype | Shinobi Pro |
| --- | --- |
| ![Original bridge](docs/screenshots/v1-antes.png) | ![Updated bridge](docs/screenshots/v2-despues.png) |

[See the v2.1 mobile layout](docs/screenshots/v2-1-movil.png)

## 4. Verification

Tests cover local assets, module structure, landing and obstacle rules, scoring, mission progress, required controls and version labels. For manual review, try portrait mode on a phone and check that alerts leave the character visible.

### Run locally

From the project root with Node.js 22, run `npm test`. The Node checks use built-in modules. To serve the app, run `npm start` and open the local URL printed by the server. The first launch of the development server may download the `serve` package.

## License

[MIT](LICENSE) for the application code. Third-party libraries retain their own licenses.
