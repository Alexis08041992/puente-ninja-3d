# Desafío del Puente Ninja 3D — WebGL + Audio Procedural

Juego arcade 3D de precisión en tiempo real desarrollado con **`Three.js`** y síntesis de sonido procedural con **`Tone.js`**, jugable directamente en pantallas táctiles y escritorio sin descargas externas ni backend.

- **Jugar en vivo:** [alexisojeda.com.ar/publico/apps/02-juegos/Stick%20Hero%20Ninja/](https://alexisojeda.com.ar/publico/apps/02-juegos/Stick%20Hero%20Ninja/index.html)

---

## 1. Problema real y restricciones

Construir un juego interactivo completo para navegador —en lugar de una demo estática— obliga a resolver problemas concretos de ingeniería frontend en tiempo real:
- **Encuadre responsivo en 3D:** las relaciones de aspecto extremas entre celulares verticales (`9:19.5`) y monitores panorámicos (`16:9`) suelen cortar las plataformas de destino o dejar la acción minúscula.
- **Peso y disponibilidad:** los juegos web llenos de texturas rasterizadas y archivos `.mp3`/`.wav` tardan en cargar en redes móviles y fallan si cae un CDN.
- **Latencia táctil y bloqueo de audio móvil:** los navegadores modernos suspenden el `AudioContext` hasta el primer gesto válido del usuario y penalizan cualquier *garbage collection* excesivo dentro del bucle `requestAnimationFrame`.

---

## 2. Decisiones de arquitectura y alternativas descartadas

```
index.html
 ├── css/style.css           → HUD adaptable, safe-areas móviles y modales sin layout shift
 ├── assets/images/          → Sprites vectoriales livianos (.svg)
 ├── vendor/                 → Three.js y Tone.js autohospedados (independencia de CDNs)
 └── js/script.js            → Máquina de estados, cámara adaptativa, geometría 3D y audio
```

- **Geometría 3D y audio 100 % procedurales (~1 MB total):** tanto los cinco biomas (*Valle Sakura*, *Bosque de Bambú*, *Noche Shinobi*, *Santuario Torii*, etc.), arquitecturas tradicionales (*kawara*, pagodas, Monte Fuji, nubes y partículas) como los efectos sonoros se sintetizan en cliente con primitivas de `Three.js` y sintetizadores de `Tone.js`, eliminando decenas de megabytes de texturas y pistas de audio.
- **Motores `Three.js` y `Tone.js` servidos localmente (`vendor/`):** se descartó depender de `unpkg` o `jsdelivr` en tiempo de ejecución para asegurar apertura instantánea y estabilidad a largo plazo.

---

## 3. Flujo con IA y auditoría humana

Se emplearon asistentes de IA para iterar sobre paletas de iluminación por bioma, composición de mallas decorativas y estructura del HUD, corrigiendo mediante pruebas reales en móvil y escritorio tres defectos típicos del código generado:

1. **Recorte de plataformas en pantallas verticales:** un FOV fijo de cámara perspectiva dejaba la segunda columna fuera de pantalla cuando la separación crecía en celulares angostos. Se recalibró el encuadre dinámico de cámara en función del `aspect` real del viewport y la distancia objetivo para garantizar visibilidad completa sin distorsión.
2. **Colisiones de inversión ninja (caminata boca abajo):** al invertir al personaje debajo del puente para recolectar cerezas/artefactos, el chequeo temporal debía detectar con exactitud el borde frontal de la plataforma siguiente antes de finalizar el cruce; se ajustaron las ventanas de colisión y el sistema de *Jutsu de Sustitución* / vidas para evitar muertes injustas por *delta-time* variable.
3. **Gestión de ciclo de vida de `Tone.js` y silencio:** se centralizó la activación segura del contexto de audio tras interacción real del usuario y el estado global de mute para evitar errores de autoplay en iOS Safari y Chrome Android.

---

## 4. Pruebas automáticas y ejecución en 2 minutos

### Ejecutar verificación automática de integridad (Node.js 18+)

```bash
node --test tests/verify.test.mjs
# o bien:
npm test
```

Verifica sintaxis completa del motor del juego (`vm.Script`), presencia e integridad de motores locales (`Three.js` y `Tone.js`), activos vectoriales y contrato de nodos DOM del HUD principal.

### Ejecutar en local

```bash
npx --yes serve .
```

Abrir `http://localhost:3000` en escritorio (teclado/mouse) o desde el celular en la misma red local.

---

## Licencia

Código propio bajo licencia [MIT](LICENSE). `Three.js` y `Tone.js` en `vendor/` se distribuyen bajo sus respectivas licencias MIT originales.
