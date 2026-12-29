/**
 * world.js — Escenario 3D Cinematográfico v2.0:
 * - SkyDome GLSL con degradado tri-banda, estrellas titilantes y relámpagos dinámicos
 * - Monte Fuji catenario continuo, cordilleras fractales, arcos Torii y mar de nubes Unkai animado
 * - Plataformas de Templo conectadas desde la tarima hasta el abismo (sin huecos) + pilares móviles
 * - Obstáculos interactivos (Orbes Oni cortables en 2 mitades y Shurikens de Sombra) + VFX suaves
 */

import { BIOMES, PHYSICS } from './config.js';
import {
  createFujiGeometry,
  createJaggedMountainGeometry,
  createSoftParticleTexture,
} from './geometry.js';

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform float uStarIntensity;
  uniform float uLightning;
  uniform float uTime;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    float h = clamp(vWorldPos.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.42, 0.66, h));
    col = mix(col, uTopColor, smoothstep(0.64, 0.96, h));

    if (uStarIntensity > 0.01 && h > 0.52) {
      vec2 grid = floor(vWorldPos.xy * 150.0 + vWorldPos.z * 70.0);
      float n = hash(grid);
      if (n > 0.992) {
        float twinkle = 0.55 + 0.45 * sin(uTime * 3.2 + n * 80.0);
        col += vec3(twinkle * uStarIntensity * smoothstep(0.52, 0.8, h));
      }
    }

    col += vec3(0.75, 0.82, 1.0) * uLightning * smoothstep(0.35, 0.95, h);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class ScenicEnvironment3D {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.scene = scene;
    this.group = new THREE.Group();

    const b = BIOMES[0];
    this.currentColors = {
      skyTop: new THREE.Color(b.skyTop),
      skyMid: new THREE.Color(b.skyMid),
      skyHorizon: new THREE.Color(b.skyHorizon),
      sunColor: new THREE.Color(b.sunColor),
      mountainFar: new THREE.Color(b.mountainFar),
      mountainSnow: new THREE.Color(b.mountainSnow),
      mountainMid: new THREE.Color(b.mountainMid),
      groundCloud: new THREE.Color(b.groundCloud),
    };
    this.targetBiome = b;
    this.starIntensity = b.starIntensity;
    this.lightningFlash = 0;
    this.time = 0;

    // 1. Cúpula de cielo GLSL
    this.skyUniforms = {
      uTopColor: { value: this.currentColors.skyTop.clone() },
      uMidColor: { value: this.currentColors.skyMid.clone() },
      uHorizonColor: { value: this.currentColors.skyHorizon.clone() },
      uStarIntensity: { value: b.starIntensity },
      uLightning: { value: 0 },
      uTime: { value: 0 },
    };
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(190, 28, 20), skyMat);
    this.group.add(this.skyDome);

    // 2. Astro Celestial Multicapa (Sol / Luna con triple halo)
    this.celestialGroup = new THREE.Group();
    this.celestialGroup.position.set(11, 11.5, -56);
    this.sunMat = new THREE.MeshBasicMaterial({ color: b.sunColor, fog: false });
    this.celestialGroup.add(new THREE.Mesh(new THREE.SphereGeometry(7.2, 28, 28), this.sunMat));

    this.haloMats = [];
    [
      [7.3, 10.6, 0.36],
      [10.7, 15.2, 0.16],
    ].forEach(([rIn, rOut, op]) => {
      const m = new THREE.MeshBasicMaterial({
        color: b.sunColor,
        transparent: true,
        opacity: op,
        side: THREE.DoubleSide,
        fog: false,
      });
      this.haloMats.push(m);
      this.celestialGroup.add(new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 40), m));
    });
    this.group.add(this.celestialGroup);

    // 3. Cordillera Lejana + Monte Fuji continuo sin costuras
    this.mountainsFar = new THREE.Group();
    this.mountainsFar.position.set(0, -7.5, -46);
    this.farMat = new THREE.MeshStandardMaterial({ color: b.mountainFar, roughness: 0.88, flatShading: true });
    this.snowMat = new THREE.MeshStandardMaterial({ color: b.mountainSnow, roughness: 0.45, flatShading: true });
    this._buildFarRange();
    this.group.add(this.mountainsFar);

    // 4. Cordillera Media con Pagodas, Torii lejanos y Pinos Matsu
    this.mountainsMid = new THREE.Group();
    this.mountainsMid.position.set(0, -6.2, -26);
    this.midMat = new THREE.MeshStandardMaterial({ color: b.mountainMid, roughness: 0.84, flatShading: true });
    this._buildMidRange();
    this.group.add(this.mountainsMid);

    // 5. Mar de Nubes Ondulante en el Abismo (Unkai)
    this.abyssGroup = new THREE.Group();
    this.abyssGroup.position.set(0, -8.6, -10);
    this.abyssMat = new THREE.MeshStandardMaterial({
      color: b.groundCloud,
      roughness: 0.92,
      transparent: true,
      opacity: 0.9,
      flatShading: true,
    });
    this.abyssPuffs = [];
    for (let i = 0; i < 34; i++) {
      const r = 3.8 + (i % 4) * 1.1;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), this.abyssMat);
      const baseY = ((i % 3) - 1) * 0.65;
      puff.position.set((i - 17) * 3.5, baseY, ((i * 7) % 13) - 6);
      puff.scale.set(1.65, 0.42, 1.25);
      this.abyssGroup.add(puff);
      this.abyssPuffs.push({ mesh: puff, baseY, phase: i * 0.55 });
    }
    this.group.add(this.abyssGroup);

    // 6. Nubes altas Kumo
    this.cloudsGroup = new THREE.Group();
    this.clouds = [];
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      roughness: 0.9,
      flatShading: true,
    });
    [-32, -10, 12, 35, 58].forEach((cx, idx) => {
      const cl = new THREE.Group();
      for (let p = 0; p < 5; p++) {
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + (p % 2) * 0.6, 1), cloudMat);
        s.position.set((p - 2) * 1.6, Math.sin(p * 1.3) * 0.35, 0);
        s.scale.set(1.55, 0.55, 0.9);
        cl.add(s);
      }
      cl.position.set(cx, 13 + (idx % 3) * 2.1, -38);
      this.clouds.push(cl);
      this.cloudsGroup.add(cl);
    });
    this.group.add(this.cloudsGroup);

    scene.add(this.group);
  }

  _buildFarRange() {
    const THREE = this.THREE;
    // Monte Fuji monumental esculpido con LatheGeometry (curva volcánica suave)
    const fuji = new THREE.Group();
    fuji.position.set(9, -1, -6);
    const fujiBody = new THREE.Mesh(createFujiGeometry(THREE, 23, 3.1, 20.5, 28), this.farMat);
    fuji.add(fujiBody);

    const fujiCap = new THREE.Mesh(createFujiGeometry(THREE, 7.6, 3.05, 6.4, 24), this.snowMat);
    fujiCap.position.y = 14.3;
    fuji.add(fujiCap);
    this.mountainsFar.add(fuji);

    const peaks = [
      [-44, 15, 17, 1],
      [-26, 13, 15.5, 2],
      [-11, 11, 13.5, 3],
      [29, 14, 16.5, 4],
      [46, 16, 18, 5],
      [65, 13, 15, 6],
    ];
    peaks.forEach(([x, r, h, seed], idx) => {
      const m = new THREE.Mesh(createJaggedMountainGeometry(THREE, r, h, 9, seed), this.farMat);
      m.position.set(x, h * 0.5, (idx % 2) * -5);
      this.mountainsFar.add(m);

      const cap = new THREE.Mesh(createJaggedMountainGeometry(THREE, r * 0.42, h * 0.36, 9, seed), this.snowMat);
      cap.position.set(x, h * 0.83, (idx % 2) * -5);
      this.mountainsFar.add(cap);
    });
  }

  _buildMidRange() {
    const THREE = this.THREE;
    [-34, -15, 4, 22, 42, 60].forEach((x, idx) => {
      const r = 9.5 + (idx % 2) * 2.4;
      const h = 8.5 + (idx % 3) * 2.2;
      const hill = new THREE.Mesh(createJaggedMountainGeometry(THREE, r, h, 8, idx + 10), this.midMat);
      hill.position.set(x, h * 0.5 - 1.5, 0);
      this.mountainsMid.add(hill);

      if (idx % 2 === 0) {
        const pagoda = this._createPagoda();
        pagoda.position.set(x + 0.6, h - 2.3, 0.5);
        this.mountainsMid.add(pagoda);
      } else {
        const torii = this._createToriiGate(1.3);
        torii.position.set(x - 0.5, h - 2.2, 0.8);
        this.mountainsMid.add(torii);
      }

      const pine = this._createPine();
      pine.position.set(x - 2.8, h * 0.52, 1.2);
      this.mountainsMid.add(pine);
    });
  }

  _createToriiGate(scale = 1) {
    const THREE = this.THREE;
    const g = new THREE.Group();
    g.scale.setScalar(scale);
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc1121f, roughness: 0.45 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1c24, roughness: 0.5 });

    [-0.75, 0.75].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.2, 8), redMat);
      post.position.set(px, 1.1, 0);
      g.add(post);
    });
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 0.24), darkMat);
    kasagi.position.y = 2.22;
    g.add(kasagi);

    const shimaki = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.18), redMat);
    shimaki.position.y = 2.08;
    g.add(shimaki);

    const nuki = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 0.12), redMat);
    nuki.position.y = 1.65;
    g.add(nuki);
    return g;
  }

  _createPagoda() {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d2323, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.38 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8 });
    const windowMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    for (let i = 0; i < 4; i++) {
      const y = i * 1.25;
      const s = 2.0 - i * 0.32;
      const room = new THREE.Mesh(new THREE.BoxGeometry(s * 0.68, 0.78, s * 0.68), woodMat);
      room.position.y = y + 0.39;
      g.add(room);

      const win = new THREE.Mesh(new THREE.BoxGeometry(s * 0.26, 0.26, s * 0.71), windowMat);
      win.position.y = y + 0.4;
      g.add(win);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(s * 1.28, 0.56, 4), roofMat);
      roof.position.y = y + 0.96;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 1.3, 6), goldMat);
    spire.position.y = 5.4;
    g.add(spire);
    return g;
  }

  _createPine() {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1d4e3e, roughness: 0.78, flatShading: true });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 2.0, 6), trunkMat);
    trunk.position.y = 1.0;
    trunk.rotation.z = 0.16;
    g.add(trunk);

    for (let i = 0; i < 3; i++) {
      const pad = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 - i * 0.14, 0), leafMat);
      pad.position.set(i * 0.18 - 0.1, 1.35 + i * 0.52, 0);
      pad.scale.set(1.35, 0.45, 1.1);
      g.add(pad);
    }
    return g;
  }

  setBiome(biome) {
    this.targetBiome = biome;
  }

  update(dt, cameraX, lights) {
    const THREE = this.THREE;
    this.time += dt;
    this.skyUniforms.uTime.value = this.time;

    // 1. Interpolación cinematográfica suave de colores del bioma
    const lerpRate = Math.min(1, dt * 1.9);
    const b = this.targetBiome;
    this.currentColors.skyTop.lerp(new THREE.Color(b.skyTop), lerpRate);
    this.currentColors.skyMid.lerp(new THREE.Color(b.skyMid), lerpRate);
    this.currentColors.skyHorizon.lerp(new THREE.Color(b.skyHorizon), lerpRate);
    this.currentColors.sunColor.lerp(new THREE.Color(b.sunColor), lerpRate);
    this.currentColors.mountainFar.lerp(new THREE.Color(b.mountainFar), lerpRate);
    this.currentColors.mountainSnow.lerp(new THREE.Color(b.mountainSnow), lerpRate);
    this.currentColors.mountainMid.lerp(new THREE.Color(b.mountainMid), lerpRate);
    this.currentColors.groundCloud.lerp(new THREE.Color(b.groundCloud), lerpRate);

    this.skyUniforms.uTopColor.value.copy(this.currentColors.skyTop);
    this.skyUniforms.uMidColor.value.copy(this.currentColors.skyMid);
    this.skyUniforms.uHorizonColor.value.copy(this.currentColors.skyHorizon);

    this.starIntensity = THREE.MathUtils.lerp(this.starIntensity, b.starIntensity, lerpRate);
    this.skyUniforms.uStarIntensity.value = this.starIntensity;

    this.sunMat.color.copy(this.currentColors.sunColor);
    this.haloMats.forEach((m) => m.color.copy(this.currentColors.sunColor));
    this.farMat.color.copy(this.currentColors.mountainFar);
    this.snowMat.color.copy(this.currentColors.mountainSnow);
    this.midMat.color.copy(this.currentColors.mountainMid);
    this.abyssMat.color.copy(this.currentColors.groundCloud);

    // Relámpagos dinámicos en bioma de tormenta
    if (b.stormChance > 0 && Math.random() < b.stormChance * dt) {
      this.lightningFlash = 0.85;
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    this.skyUniforms.uLightning.value = this.lightningFlash;

    if (lights) {
      lights.fog.color.lerp(new THREE.Color(b.fog), lerpRate);
      lights.fog.density = THREE.MathUtils.lerp(lights.fog.density, b.fogDensity, lerpRate);
      lights.hemi.color.lerp(new THREE.Color(b.ambientSky), lerpRate);
      lights.hemi.groundColor.lerp(new THREE.Color(b.ambientGround), lerpRate);
      lights.dir.color.lerp(new THREE.Color(b.light), lerpRate);
      lights.rim.color.lerp(new THREE.Color(b.rimLight), lerpRate);
      lights.dir.intensity = 1.9 + this.lightningFlash * 1.4;
    }

    // 2. Paralaje multicapa y ondulación viva del mar de nubes
    this.skyDome.position.x = cameraX;
    this.celestialGroup.position.x = cameraX * 0.94 + 11;
    this.mountainsFar.position.x = cameraX * 0.84;
    this.mountainsMid.position.x = cameraX * 0.66;
    this.abyssGroup.position.x = cameraX * 0.9;

    for (let i = 0; i < this.abyssPuffs.length; i++) {
      const p = this.abyssPuffs[i];
      p.mesh.position.y = p.baseY + Math.sin(this.time * 0.9 + p.phase) * 0.28;
    }

    for (let i = 0; i < this.clouds.length; i++) {
      const cl = this.clouds[i];
      cl.position.x += dt * 0.85;
      if (cl.position.x > cameraX + 55) cl.position.x = cameraX - 48;
    }
  }
}

/**
 * Plataforma de Templo conectada íntegramente desde y=0 hasta el abismo (sin hueco flotante)
 * y con soporte para oscilación horizontal (pilares móviles) y pilares de precisión.
 */
export class Platform3D {
  constructor(THREE, scene, x, width, biome, options = {}) {
    this.THREE = THREE;
    this.scene = scene;
    this.baseX = x;
    this.x = x;
    this.width = width;
    this.isMoving = Boolean(options.isMoving);
    this.isPrecision = Boolean(options.isPrecision);
    this.moveAmp = options.moveAmp || 1.15;
    this.moveSpeed = options.moveSpeed || 1.85;
    this.movePhase = options.movePhase || Math.random() * Math.PI * 2;
    this.locked = false;

    // El grupo se posiciona en el centro X de la plataforma para moverla con precisión
    this.group = new THREE.Group();
    this.group.position.set(x + width * 0.5, 0, 0);

    const depth = PHYSICS.PILLAR_DEPTH;
    const height = PHYSICS.PILLAR_HEIGHT;

    // 1. Tarima superior de cedro pulido (y: 0 -> -0.32)
    const deckMat = new THREE.MeshStandardMaterial({
      color: this.isPrecision ? 0x2b2118 : biome.pillarWood,
      roughness: 0.46,
      metalness: 0.14,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.32, depth), deckMat);
    deck.position.y = -0.16;
    deck.receiveShadow = true;
    deck.castShadow = true;
    this.group.add(deck);

    // 2. Alero Kawara unido directamente debajo (y: -0.32 -> -0.62)
    const tileMat = new THREE.MeshStandardMaterial({
      color: biome.pillarTile,
      roughness: 0.34,
      metalness: 0.28,
    });
    const eave = new THREE.Mesh(new THREE.BoxGeometry(width + 0.34, 0.3, depth + 0.34), tileMat);
    eave.position.y = -0.47;
    eave.receiveShadow = true;
    this.group.add(eave);

    // 3. Cuello arquitectónico / Ménsulas Kumimono (y: -0.62 -> -1.05) — elimina cualquier hueco
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x1e222d, roughness: 0.6 });
    const collar = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 0.46, depth - 0.08), collarMat);
    collar.position.y = -0.84;
    this.group.add(collar);

    // 4. Fuste principal del pilar conectado al cuello hasta el fondo del abismo (y: -1.05 -> -21.05)
    const bodyMat = new THREE.MeshStandardMaterial({
      color: this.isMoving ? 0x0f4c5c : biome.pillarBody,
      roughness: 0.65,
      metalness: 0.18,
    });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(width - 0.22, height, depth - 0.24), bodyMat);
    shaft.position.y = -1.05 - height * 0.5;
    shaft.receiveShadow = true;
    shaft.castShadow = true;
    this.group.add(shaft);

    // Vigas esquineras oscuras y faja Shimenawa
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
    [
      [-width * 0.5 - 0.13, -depth * 0.5 - 0.13],
      [width * 0.5 + 0.13, -depth * 0.5 - 0.13],
      [-width * 0.5 - 0.13, depth * 0.5 + 0.13],
      [width * 0.5 + 0.13, depth * 0.5 + 0.13],
    ].forEach(([cx, cz]) => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 4), goldMat);
      tip.position.set(cx, -0.38, cz);
      tip.rotation.z = cx < 0 ? 0.35 : -0.35;
      this.group.add(tip);
    });

    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, Math.max(0.6, width * 0.82), 8),
      new THREE.MeshStandardMaterial({ color: 0xf5cd79, roughness: 0.88 })
    );
    rope.rotation.z = Math.PI / 2;
    rope.position.set(0, -0.82, depth * 0.5 - 0.01);
    this.group.add(rope);

    // Si es pilar móvil, rieles rúnicos luminosos en cian
    if (this.isMoving) {
      const runeMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
      const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.1, 0.08), runeMat);
      runeStrip.position.set(0, -1.25, depth * 0.5 - 0.08);
      this.group.add(runeStrip);
    }

    // 5. Diana de Aterrizaje Perfecto (Emblema Mon)
    const emblem = new THREE.Group();
    emblem.position.set(0, 0.012, 0);
    const ringColor = this.isPrecision ? 0x00f5d4 : 0xfacc15;
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(PHYSICS.PERFECT_RADIUS * 0.72, PHYSICS.PERFECT_RADIUS, 28),
      new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide })
    );
    outer.rotation.x = -Math.PI / 2;
    emblem.add(outer);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(PHYSICS.PERFECT_RADIUS * 0.62, 24),
      new THREE.MeshBasicMaterial({
        color: this.isPrecision ? 0xf72585 : 0xe63946,
        side: THREE.DoubleSide,
      })
    );
    core.rotation.x = -Math.PI / 2;
    emblem.add(core);
    this.emblem = emblem;
    this.group.add(emblem);

    // 6. Decoración japonesa trasera (Farol Tōrō encendido o Cerezo Sakura / Torii)
    if (width >= 2.2) {
      this._addDecoration(biome);
    }

    scene.add(this.group);
  }

  _addDecoration(biome) {
    const THREE = this.THREE;
    const dec = new THREE.Group();
    const offsetX = -this.width * 0.25;
    const offsetZ = -1.55;

    // Farol de piedra Tōrō con núcleo cálido emisivo
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6c757d, roughness: 0.85 });
    const glowMat = new THREE.MeshBasicMaterial({ color: biome.lanternColor });

    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.75, 6), stoneMat);
    stand.position.set(offsetX, 0.37, offsetZ);
    dec.add(stand);

    const lampBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), glowMat);
    lampBox.position.set(offsetX, 0.86, offsetZ);
    dec.add(lampBox);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 4), stoneMat);
    cap.position.set(offsetX, 1.08, offsetZ);
    cap.rotation.y = Math.PI / 4;
    dec.add(cap);

    if (this.width >= 3.1 && biome.id === 'sakura') {
      const treeX = this.width * 0.22;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.15, 1.35, 6),
        new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.9 })
      );
      trunk.position.set(treeX, 0.67, offsetZ);
      trunk.rotation.z = -0.14;
      dec.add(trunk);

      const blossomMat = new THREE.MeshStandardMaterial({
        color: 0xffb3c6,
        roughness: 0.75,
        flatShading: true,
      });
      [
        [0, 1.45, 0, 0.72],
        [-0.38, 1.3, 0.15, 0.52],
        [0.34, 1.28, -0.1, 0.48],
      ].forEach(([bx, by, bz, br]) => {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), blossomMat);
        crown.position.set(treeX + bx, by, offsetZ + bz);
        crown.scale.set(1.2, 0.82, 1.1);
        dec.add(crown);
      });
    }

    this.group.add(dec);
  }

  get rightEdgeX() {
    return this.x + this.width;
  }

  get perfectCenterX() {
    return this.x + this.width * 0.5;
  }

  lockMovement() {
    this.locked = true;
  }

  update(dt, minAllowedX) {
    this.emblem.rotation.y += dt * 1.4;
    if (this.isMoving && !this.locked) {
      this.movePhase += dt * this.moveSpeed;
      const candidateX = this.baseX + Math.sin(this.movePhase) * this.moveAmp;
      this.x = Math.max(minAllowedX, candidateX);
      this.group.position.x = this.x + this.width * 0.5;
    }
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

export class Stick3D {
  constructor(THREE, scene, startX) {
    this.THREE = THREE;
    this.scene = scene;
    this.startX = startX;
    this.length = 0;
    this.rotation = 0;
    this.isFailed = false;

    this.group = new THREE.Group();
    this.group.position.set(startX, 0, 0);

    const rodGeom = new THREE.CylinderGeometry(0.085, 0.095, 1, 10);
    rodGeom.translate(0, 0.5, 0);
    this.rodMat = new THREE.MeshStandardMaterial({
      color: 0x9e2a2b,
      emissive: 0xff6b6b,
      emissiveIntensity: 0.08,
      roughness: 0.35,
      metalness: 0.22,
    });
    this.stickMesh = new THREE.Mesh(rodGeom, this.rodMat);
    this.stickMesh.castShadow = true;
    this.group.add(this.stickMesh);

    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.18,
    });
    this.tip = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.12, 10), tipMat);
    this.tip.position.y = 0.06;
    this.group.add(this.tip);

    scene.add(this.group);
  }

  setStartX(x) {
    this.startX = x;
    this.group.position.x = x;
  }

  grow(dt, furyActive = false) {
    this.length += PHYSICS.STICK_GROW_SPEED * dt;
    this.stickMesh.scale.y = Math.max(0.01, this.length);
    this.tip.position.y = this.length;
    this.rodMat.emissiveIntensity = furyActive ? 0.65 : Math.min(0.45, 0.08 + this.length * 0.04);
  }

  rotateDown(dt) {
    this.rotation -= dt * 7.2;
    if (this.rotation <= -Math.PI / 2) {
      this.rotation = -Math.PI / 2;
      this.group.rotation.z = this.rotation;
      return true;
    }
    this.group.rotation.z = this.rotation;
    return false;
  }

  fallOver(dt) {
    this.rotation -= dt * 8.5;
    this.group.rotation.z = this.rotation;
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

/**
 * Obstáculos y enemigos en el puente:
 * - 'oni_orb': Orbe Oni demoníaco con cuernos y anillo energético (se corta con Katana!)
 * - 'shuriken_trap': Shuriken de Sombra giratorio (se esquiva cambiando de carril arriba/abajo)
 */
export class Obstacle3D {
  constructor(THREE, scene, x, isUnder, kind = 'oni_orb') {
    this.THREE = THREE;
    this.scene = scene;
    this.x = x;
    this.isUnder = isUnder;
    this.kind = kind;
    this.resolved = false;
    this.dodgedCounted = false;
    this.baseY = isUnder ? -0.92 : 0.88;
    this.phase = Math.random() * Math.PI * 2;

    this.group = new THREE.Group();
    this.group.position.set(x, this.baseY, 0);

    if (kind === 'oni_orb') {
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x7209b7,
        emissive: 0xf72585,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      });
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.6, roughness: 0.25 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe600 });

      this.core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), coreMat);
      this.group.add(this.core);

      [-1, 1].forEach((s) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), hornMat);
        horn.position.set(s * 0.22, 0.32, 0);
        horn.rotation.z = -s * 0.42;
        this.group.add(horn);

        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.06), eyeMat);
        eye.position.set(-0.33, 0.05, s * 0.12);
        eye.rotation.y = Math.PI / 2;
        eye.rotation.z = s * 0.25;
        this.group.add(eye);
      });

      this.orbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.03, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xff4d6d })
      );
      this.group.add(this.orbitRing);
    } else {
      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.15,
      });
      const hubMat = new THREE.MeshBasicMaterial({ color: 0xff2a54 });

      this.spinner = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.52, 4), bladeMat);
        blade.position.set(Math.cos(ang) * 0.28, Math.sin(ang) * 0.28, 0);
        blade.rotation.z = ang - Math.PI / 2;
        blade.scale.set(0.55, 1, 0.22);
        this.spinner.add(blade);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), hubMat);
      hub.rotation.x = Math.PI / 2;
      this.spinner.add(hub);
      this.group.add(this.spinner);
    }

    scene.add(this.group);
  }

  update(dt) {
    this.phase += dt * 4.2;
    if (this.kind === 'oni_orb') {
      this.group.position.y = this.baseY + Math.sin(this.phase) * 0.12;
      this.orbitRing.rotation.x += dt * 4.5;
      this.orbitRing.rotation.y += dt * 3.2;
    } else if (this.spinner) {
      this.spinner.rotation.z += dt * 11.5;
    }
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

export class Collectible3D {
  constructor(THREE, scene, x, isUnder, type = 'cherry') {
    this.THREE = THREE;
    this.scene = scene;
    this.x = x;
    this.isUnder = isUnder;
    this.y = isUnder ? -0.92 : 0.85;
    this.type = type;
    this.phase = Math.random() * Math.PI * 2;
    this.group = new THREE.Group();
    this.group.position.set(x, this.y, 0);

    if (type === 'cherry') {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xff2a54,
        emissive: 0xc9184a,
        emissiveIntensity: 0.42,
        roughness: 0.2,
      });
      const stemMat = new THREE.MeshBasicMaterial({ color: 0x52b788 });
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), mat);
      c1.position.set(-0.14, -0.12, 0);
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), mat);
      c2.position.set(0.16, -0.1, 0.06);
      const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.4), stemMat);
      s1.position.set(-0.06, 0.1, 0);
      s1.rotation.z = -0.36;
      const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38), stemMat);
      s2.position.set(0.07, 0.1, 0.03);
      s2.rotation.z = 0.36;
      this.group.add(c1, c2, s1, s2);
    } else {
      const colors = {
        shield: 0x00f5d4,
        magnet: 0x38bdf8,
        laser: 0xfacc15,
        double: 0xf72585,
        heart: 0xfb8500,
      };
      const c = colors[type] || 0xfacc15;
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.65, roughness: 0.18 })
      );
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.52, 20),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
      );
      this.group.add(gem, halo);
    }

    scene.add(this.group);
  }

  update(dt, heroPos, magnetActive = false) {
    this.phase += dt * 3.6;
    this.group.rotation.y += dt * 2.8;
    if (magnetActive && heroPos) {
      const dist = this.group.position.distanceTo(heroPos);
      if (dist < 8.5) {
        const dir = new this.THREE.Vector3().subVectors(heroPos, this.group.position).normalize();
        this.group.position.addScaledVector(dir, Math.max(15, dist * 3.6) * dt);
        return;
      }
    }
    this.group.position.y = this.y + Math.sin(this.phase) * 0.14;
  }

  destroy() {
    this.scene.remove(this.group);
  }
}

export class VFXSystem {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.scene = scene;
    this.effects = [];
    this.rings = [];
    this.logs = [];

    // Partículas ambientales con textura suave (adiós a los cuadrados grises duros)
    const count = 90;
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    this.velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.3) * 65;
      positions[i * 3 + 1] = Math.random() * 18 - 4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
      this.velocities.push({
        x: -(Math.random() * 1.6 + 0.7),
        y: -(Math.random() * 0.75 + 0.25),
        wobble: Math.random() * Math.PI * 2,
      });
    }
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const tex = createSoftParticleTexture(THREE);
    this.ambientMat = new THREE.PointsMaterial({
      color: BIOMES[0].particleColor,
      map: tex,
      size: 0.48,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.ambientPoints = new THREE.Points(geom, this.ambientMat);
    scene.add(this.ambientPoints);
  }

  setBiomeColor(hex) {
    this.ambientMat.color.setHex(hex);
  }

  spawnShockwave(x, y, z, colorHex = 0xfacc15) {
    const THREE = this.THREE;
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.45, 28),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y + 0.03, z);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0.55, maxLife: 0.55 });
  }

  spawnBurst(x, y, z, colorHex, count = 18) {
    const THREE = this.THREE;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 })
      );
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.5;
      const vel = new THREE.Vector3(Math.cos(ang) * spd, 2 + Math.random() * 5.5, Math.sin(ang) * spd);
      this.scene.add(m);
      this.effects.push({ mesh: m, vel, life: 0.65 + Math.random() * 0.3, maxLife: 0.95, gravity: 15 });
    }
  }

  spawnSlicedOni(x, y, z) {
    const THREE = this.THREE;
    this.spawnBurst(x, y, z, 0xf72585, 22);
    this.spawnShockwave(x, y, z, 0x00f5d4);

    // Dos mitades del Orbe Oni que salen despedidas en direcciones opuestas
    [-1, 1].forEach((dir) => {
      const half = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({
          color: 0x7209b7,
          emissive: 0xff4d6d,
          emissiveIntensity: 0.85,
          side: THREE.DoubleSide,
        })
      );
      half.position.set(x, y, z);
      half.rotation.x = dir > 0 ? 0 : Math.PI;
      const vel = new THREE.Vector3(2.2 + Math.random() * 2, dir * 4.2, dir * 1.6);
      this.scene.add(half);
      this.effects.push({ mesh: half, vel, life: 0.75, maxLife: 0.75, gravity: 9, spin: dir * 9 });
    });
  }

  spawnKawarimi(x, y, z) {
    const THREE = this.THREE;
    for (let i = 0; i < 20; i++) {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.28 + Math.random() * 0.3, 0),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.85, roughness: 0.9 })
      );
      puff.position.set(x + (Math.random() - 0.5) * 0.7, y + Math.random() * 1.2, (Math.random() - 0.5) * 0.7);
      const vel = new THREE.Vector3((Math.random() - 0.5) * 4.5, 2 + Math.random() * 3.5, (Math.random() - 0.5) * 4.5);
      this.scene.add(puff);
      this.effects.push({ mesh: puff, vel, life: 0.65, maxLife: 0.65, gravity: 3 });
    }

    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.9 })
    );
    log.position.set(x, y + 0.9, z);
    this.scene.add(log);
    this.logs.push({
      mesh: log,
      vel: new THREE.Vector3(-1.5, 5.5, 1.2),
      life: 1.8,
    });
  }

  update(dt, heroX) {
    // Partículas ambientales
    const pos = this.ambientPoints.geometry.attributes.position.array;
    const count = pos.length / 3;
    for (let i = 0; i < count; i++) {
      const v = this.velocities[i];
      v.wobble += dt * 2.1;
      pos[i * 3] += (v.x + Math.sin(v.wobble) * 0.45) * dt;
      pos[i * 3 + 1] += v.y * dt;
      if (pos[i * 3 + 1] < -7) pos[i * 3 + 1] = 14;
      if (pos[i * 3] < heroX - 18) pos[i * 3] = heroX + 40;
    }
    this.ambientPoints.geometry.attributes.position.needsUpdate = true;

    // Ondas de choque
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const p = 1 - Math.max(0, r.life / r.maxLife);
      r.mesh.scale.setScalar(1 + p * 3.6);
      r.mesh.material.opacity = (1 - p) * 0.9;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        this.rings.splice(i, 1);
      }
    }

    // Fragmentos y chispas
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.vel.y -= e.gravity * dt;
      e.mesh.position.addScaledVector(e.vel, dt);
      if (e.spin) e.mesh.rotation.z += e.spin * dt;
      e.life -= dt;
      e.mesh.material.opacity = Math.max(0, e.life / e.maxLife);
      if (e.life <= 0) {
        this.scene.remove(e.mesh);
        this.effects.splice(i, 1);
      }
    }

    for (let i = this.logs.length - 1; i >= 0; i--) {
      const l = this.logs[i];
      l.vel.y -= 18 * dt;
      l.mesh.position.addScaledVector(l.vel, dt);
      l.mesh.rotation.x += dt * 6;
      l.mesh.rotation.z += dt * 5;
      l.life -= dt;
      if (l.life <= 0) {
        this.scene.remove(l.mesh);
        this.logs.splice(i, 1);
      }
    }
  }
}
