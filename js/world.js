/**
 * world.js — Escenario 3D Cinematográfico v3.0:
 * - SkyDome GLSL con resplandor solar/lunar direccional, estrellas titilantes y relámpagos 3D ramificados
 * - Cumbres con meseta real (pagodas, pinos y Torii apoyados sobre roca firme, sin flotar en pendientes)
 * - 5 Capas Escénicas Exclusivas por Bioma (cerezos + puente rojo, cañas de bambú mecidas por el viento,
 *   tejados feudales iluminados, corredor Senbon Torii nevado y columnas imperiales con fuego dracónico)
 * - Plataformas texturizadas proceduralmente (tablones de cedro, muros Ishigaki/templo, tejas Kawara y faroles con halo real)
 * - Bastón Bō segmentado con rebote elástico al impactar + Shurikens patrulleros/oscilantes + VFX de Corte Issen
 */

import { BIOMES, PHYSICS } from './config.js';
import {
  createFujiGeometry,
  createJaggedMountainGeometry,
  createSoftParticleTexture,
  createGlowSpriteTexture,
  createCedarWoodTexture,
  createTempleWallTexture,
  createKawaraTileTexture,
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
  uniform vec3 uSunColor;
  uniform float uStarIntensity;
  uniform float uLightning;
  uniform float uTime;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    float h = clamp(vWorldPos.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.42, 0.67, h));
    col = mix(col, uTopColor, smoothstep(0.65, 0.96, h));

    // Resplandor atmosférico direccional alrededor del sol/luna
    vec3 sunDir = normalize(vec3(0.18, 0.2, -0.96));
    float sunGlow = pow(max(0.0, dot(normalize(vWorldPos), sunDir)), 9.0);
    col += uSunColor * sunGlow * 0.26;

    if (uStarIntensity > 0.01 && h > 0.51) {
      vec2 grid = floor(vWorldPos.xy * 155.0 + vWorldPos.z * 72.0);
      float n = hash(grid);
      if (n > 0.9915) {
        float twinkle = 0.52 + 0.48 * sin(uTime * 3.1 + n * 85.0);
        col += vec3(twinkle * uStarIntensity * smoothstep(0.51, 0.8, h));
      }
    }

    col += vec3(0.78, 0.85, 1.0) * uLightning * smoothstep(0.32, 0.95, h);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class ScenicEnvironment3D {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.scene = scene;
    this.group = new THREE.Group();
    this.glowTex = createGlowSpriteTexture(THREE);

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
    this.activeBiomeId = b.id;
    this.starIntensity = b.starIntensity;
    this.lightningFlash = 0;
    this.time = 0;

    // 1. Cúpula de cielo GLSL
    this.skyUniforms = {
      uTopColor: { value: this.currentColors.skyTop.clone() },
      uMidColor: { value: this.currentColors.skyMid.clone() },
      uHorizonColor: { value: this.currentColors.skyHorizon.clone() },
      uSunColor: { value: this.currentColors.sunColor.clone() },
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
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(195, 28, 20), skyMat);
    this.group.add(this.skyDome);

    // 2. Astro Celestial Multicapa (Sol / Luna + halo aditivo suave)
    this.celestialGroup = new THREE.Group();
    this.celestialGroup.position.set(11, 11.2, -56);
    this.sunMat = new THREE.MeshBasicMaterial({ color: b.sunColor, fog: false });
    this.celestialGroup.add(new THREE.Mesh(new THREE.SphereGeometry(7.0, 28, 28), this.sunMat));

    this.haloMats = [];
    [
      [7.15, 10.4, 0.34],
      [10.5, 15.0, 0.14],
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
    if (this.glowTex) {
      this.sunGlowMat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: b.sunColor,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const sunSprite = new THREE.Sprite(this.sunGlowMat);
      sunSprite.scale.set(34, 34, 1);
      this.celestialGroup.add(sunSprite);
    }
    this.group.add(this.celestialGroup);

    // Rayo 3D ramificado para tormentas en Pico del Dragón
    this._buildLightningBolt();

    // 3. Cordillera Lejana + Monte Fuji continuo sin costuras
    this.mountainsFar = new THREE.Group();
    this.mountainsFar.position.set(0, -7.5, -46);
    this.farMat = new THREE.MeshStandardMaterial({ color: b.mountainFar, roughness: 0.88, flatShading: true });
    this.snowMat = new THREE.MeshStandardMaterial({ color: b.mountainSnow, roughness: 0.45, flatShading: true });
    this._buildFarRange();
    this.group.add(this.mountainsFar);

    // 4. Cordillera Media con Mesetas Reales (nada flota en las laderas)
    this.mountainsMid = new THREE.Group();
    this.mountainsMid.position.set(0, -6.5, -27);
    this.midMat = new THREE.MeshStandardMaterial({ color: b.mountainMid, roughness: 0.84, flatShading: true });
    this._buildMidRange();
    this.group.add(this.mountainsMid);

    // 5. Escenografía cercana exclusiva para cada uno de los 5 Biomas
    this.biomeStageGroup = new THREE.Group();
    this.biomeStageGroup.position.set(0, -4.6, -13.5);
    this.biomeLayers = {};
    this.swayingBamboos = [];
    this.biomeFlameSprites = [];
    this._buildBiomeSpecificStages();
    this.group.add(this.biomeStageGroup);

    // 6. Mar de Nubes Ondulante en el Abismo (Unkai en dos tonos de profundidad)
    this.abyssGroup = new THREE.Group();
    this.abyssGroup.position.set(0, -8.6, -10);
    this.abyssMat = new THREE.MeshStandardMaterial({
      color: b.groundCloud,
      roughness: 0.92,
      transparent: true,
      opacity: 0.9,
      flatShading: true,
    });
    this.abyssDeepMat = new THREE.MeshStandardMaterial({
      color: b.mountainMid,
      roughness: 0.95,
      transparent: true,
      opacity: 0.65,
      flatShading: true,
    });
    this.abyssPuffs = [];
    for (let i = 0; i < 36; i++) {
      const r = 3.6 + (i % 4) * 1.15;
      const mat = i % 3 === 0 ? this.abyssDeepMat : this.abyssMat;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
      const baseY = ((i % 3) - 1) * 0.68 - (i % 3 === 0 ? 0.45 : 0);
      puff.position.set((i - 18) * 3.4, baseY, ((i * 7) % 15) - 7);
      puff.scale.set(1.68, 0.42, 1.25);
      this.abyssGroup.add(puff);
      this.abyssPuffs.push({ mesh: puff, baseY, phase: i * 0.55 });
    }
    this.group.add(this.abyssGroup);

    // 7. Nubes altas Kumo
    this.cloudsGroup = new THREE.Group();
    this.clouds = [];
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.58,
      roughness: 0.9,
      flatShading: true,
    });
    [-32, -10, 12, 35, 58].forEach((cx, idx) => {
      const cl = new THREE.Group();
      for (let p = 0; p < 5; p++) {
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35 + (p % 2) * 0.55, 1), cloudMat);
        s.position.set((p - 2) * 1.55, Math.sin(p * 1.3) * 0.32, 0);
        s.scale.set(1.55, 0.52, 0.9);
        cl.add(s);
      }
      cl.position.set(cx, 12.6 + (idx % 3) * 1.9, -38);
      this.clouds.push(cl);
      this.cloudsGroup.add(cl);
    });
    this.group.add(this.cloudsGroup);

    scene.add(this.group);
  }

  _buildLightningBolt() {
    const THREE = this.THREE;
    const pts = [
      new THREE.Vector3(0, 26, -34),
      new THREE.Vector3(-1.4, 21, -34),
      new THREE.Vector3(0.9, 16.5, -34),
      new THREE.Vector3(-1.8, 11, -34),
      new THREE.Vector3(0.4, 5.5, -34),
      new THREE.Vector3(-0.9, -1, -34),
    ];
    const geom = new THREE.BufferGeometry().setFromPoints(pts);
    this.boltMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
    });
    this.lightningBolt = new THREE.Line(geom, this.boltMat);
    this.group.add(this.lightningBolt);
  }

  _buildFarRange() {
    const THREE = this.THREE;
    const fuji = new THREE.Group();
    fuji.position.set(10, -1.2, -6);
    const fujiBody = new THREE.Mesh(createFujiGeometry(THREE, 23, 3.1, 20.2, 28), this.farMat);
    fuji.add(fujiBody);

    const fujiCap = new THREE.Mesh(createFujiGeometry(THREE, 7.5, 3.05, 6.3, 24), this.snowMat);
    fujiCap.position.y = 14.0;
    fuji.add(fujiCap);
    this.mountainsFar.add(fuji);

    const peaks = [
      [-44, 15, 16.5, 1],
      [-26, 13, 15.0, 2],
      [-11, 11, 13.2, 3],
      [29, 14, 16.0, 4],
      [46, 16, 17.5, 5],
      [65, 13, 14.8, 6],
    ];
    peaks.forEach(([x, r, h, seed], idx) => {
      const m = new THREE.Mesh(createJaggedMountainGeometry(THREE, r, h, 10, seed, 0), this.farMat);
      m.position.set(x, h * 0.5, (idx % 2) * -5);
      this.mountainsFar.add(m);

      const cap = new THREE.Mesh(createJaggedMountainGeometry(THREE, r * 0.42, h * 0.35, 10, seed, 0), this.snowMat);
      cap.position.set(x, h * 0.83, (idx % 2) * -5);
      this.mountainsFar.add(cap);
    });
  }

  _buildMidRange() {
    const THREE = this.THREE;
    // Montañas medias con meseta superior plana (plateauRatio = 0.28) para asentar templos y pinos sin flotar
    [-34, -15, 4, 22, 42, 60].forEach((x, idx) => {
      const r = 9.2 + (idx % 2) * 2.2;
      const h = 7.4 + (idx % 3) * 1.65;
      const plateauR = 0.3;
      const hill = new THREE.Mesh(
        createJaggedMountainGeometry(THREE, r, h, 10, idx + 10, plateauR),
        this.midMat
      );
      const hillCenterY = h * 0.5 - 1.6;
      const summitY = hillCenterY + h * 0.5 - 0.06;
      hill.position.set(x, hillCenterY, 0);
      this.mountainsMid.add(hill);

      if (idx % 2 === 0) {
        const pagoda = this._createPagoda();
        pagoda.scale.setScalar(0.84);
        pagoda.position.set(x - 0.35, summitY, 0);
        this.mountainsMid.add(pagoda);
      } else {
        const torii = this._createToriiGate(1.18);
        torii.position.set(x + 0.2, summitY, 0.15);
        this.mountainsMid.add(torii);
      }

      const pine = this._createPine();
      pine.position.set(x + (idx % 2 === 0 ? 1.45 : -1.45), summitY, 0.35);
      this.mountainsMid.add(pine);
    });
  }

  /**
   * Construye 5 escenografías temáticas distintas para que cada bioma tenga identidad visual propia.
   */
  _buildBiomeSpecificStages() {
    const THREE = this.THREE;

    // 1. VALLE SAKURA: Cerezos en flor monumentales y puente rojo arqueado Taiko-bashi
    const sakuraLayer = new THREE.Group();
    const cherryTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a2c2a, roughness: 0.88 });
    const petalCrownMat = new THREE.MeshStandardMaterial({ color: 0xffadc6, roughness: 0.72, flatShading: true });
    const redLacquerMat = new THREE.MeshStandardMaterial({ color: 0xc1121f, roughness: 0.42 });

    [-28, -9, 11, 30, 49].forEach((bx, idx) => {
      const tree = new THREE.Group();
      tree.position.set(bx, -1.2, (idx % 2) * -2.2);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 4.4, 7), cherryTrunkMat);
      trunk.position.y = 2.1;
      trunk.rotation.z = idx % 2 === 0 ? -0.14 : 0.14;
      tree.add(trunk);

      [
        [0, 4.5, 0, 1.85],
        [-1.3, 4.0, 0.4, 1.35],
        [1.25, 4.1, -0.3, 1.4],
      ].forEach(([cx, cy, cz, cr]) => {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), petalCrownMat);
        crown.position.set(cx, cy, cz);
        crown.scale.set(1.35, 0.76, 1.1);
        tree.add(crown);
      });
      sakuraLayer.add(tree);

      if (idx % 2 === 1) {
        // Puente tradicional japonés arqueado asentado entre la bruma
        const bridge = new THREE.Mesh(
          new THREE.TorusGeometry(4.2, 0.2, 8, 22, Math.PI * 0.72),
          redLacquerMat
        );
        bridge.rotation.z = Math.PI * 0.14;
        bridge.position.set(bx + 9.5, -3.1, -2.5);
        sakuraLayer.add(bridge);
      }
    });
    this.biomeLayers.sakura = sakuraLayer;
    this.biomeStageGroup.add(sakuraLayer);

    // 2. BOSQUE DE BAMBÚ: Cañas gigantes segmentadas con nudos y follaje que se mecen al viento
    const bambooLayer = new THREE.Group();
    bambooLayer.visible = false;
    const stalkMat = new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.42 });
    const nodeRingMat = new THREE.MeshStandardMaterial({ color: 0x74c69d, roughness: 0.5 });
    const bambooLeafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.7, flatShading: true });

    for (let i = 0; i < 24; i++) {
      const stalkGroup = new THREE.Group();
      const bx = -38 + i * 3.6 + (i % 2) * 0.7;
      const bz = (i % 3) * -1.8 + 1.2;
      stalkGroup.position.set(bx, -3.5, bz);

      const h = 11 + (i % 4) * 2.2;
      const r = 0.16 + (i % 3) * 0.04;
      const cane = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 8), stalkMat);
      cane.position.y = h * 0.5;
      stalkGroup.add(cane);

      // Nudos característicos de la caña de bambú
      for (let n = 1; n < 6; n++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.028, 6, 12), nodeRingMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = n * (h / 6);
        stalkGroup.add(ring);

        if (n >= 3) {
          const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35, 5), bambooLeafMat);
          sprig.position.set(n % 2 === 0 ? 0.55 : -0.55, n * (h / 6) + 0.2, 0);
          sprig.rotation.z = n % 2 === 0 ? -1.1 : 1.1;
          sprig.scale.set(0.5, 1, 0.25);
          stalkGroup.add(sprig);
        }
      }

      const baseTilt = ((i % 5) - 2) * 0.035;
      stalkGroup.rotation.z = baseTilt;
      bambooLayer.add(stalkGroup);
      this.swayingBamboos.push({ group: stalkGroup, baseTilt, phase: i * 0.7 });
    }
    this.biomeLayers.bamboo = bambooLayer;
    this.biomeStageGroup.add(bambooLayer);

    // 3. NOCHE SHINOBI: Siluetas de tejados de castillo feudal y ventanas Shōji iluminadas
    const nightLayer = new THREE.Group();
    nightLayer.visible = false;
    const castleWallMat = new THREE.MeshStandardMaterial({ color: 0x0d1b2a, roughness: 0.8 });
    const castleRoofMat = new THREE.MeshStandardMaterial({ color: 0x1b263b, roughness: 0.45 });
    const shojiGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    [-32, -14, 4, 22, 40, 58].forEach((rx, idx) => {
      const keep = new THREE.Group();
      keep.position.set(rx, -2.2, (idx % 2) * -2.0);
      const stories = 2 + (idx % 2);
      for (let s = 0; s < stories; s++) {
        const w = 4.2 - s * 0.85;
        const y = s * 1.9;
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.65, w * 0.7), castleWallMat);
        body.position.y = y + 0.82;
        keep.add(body);

        const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.86, 0.82, 4), castleRoofMat);
        roof.position.y = y + 1.92;
        roof.rotation.y = Math.PI / 4;
        keep.add(roof);

        // Ventanas de papel iluminadas en la noche
        [-0.3, 0.3].forEach((wx) => {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.08), shojiGlowMat);
          win.position.set(wx * w, y + 0.85, w * 0.36);
          keep.add(win);
        });
      }
      nightLayer.add(keep);
    });
    this.biomeLayers.night = nightLayer;
    this.biomeStageGroup.add(nightLayer);

    // 4. SANTUARIO TORII: Corredor sagrado Senbon Torii bermellón con coronas de nieve
    const toriiLayer = new THREE.Group();
    toriiLayer.visible = false;
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });

    for (let i = 0; i < 14; i++) {
      const gate = this._createToriiGate(1.75);
      gate.position.set(-36 + i * 6.4, -1.3 + Math.sin(i * 0.6) * 0.35, -0.5);
      const snowTop = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.09, 0.28), snowCapMat);
      snowTop.position.y = 2.32;
      gate.add(snowTop);
      toriiLayer.add(gate);
    }
    this.biomeLayers.torii = toriiLayer;
    this.biomeStageGroup.add(toriiLayer);

    // 5. PICO DEL DRAGÓN: Pilares imperiales de obsidiana con braseros ardiendo y arcos dracónicos
    const dragonLayer = new THREE.Group();
    dragonLayer.visible = false;
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1a0b2e, roughness: 0.35, metalness: 0.45 });
    const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0x4cc9f0 });

    [-30, -12, 6, 24, 42, 60].forEach((dx, idx) => {
      const obelisk = new THREE.Group();
      obelisk.position.set(dx, -2.5, -1.2);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.68, 6.2, 6), obsidianMat);
      col.position.y = 3.1;
      obelisk.add(col);

      const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), flameCoreMat);
      brazier.position.y = 6.6;
      obelisk.add(brazier);

      if (this.glowTex) {
        const spMat = new THREE.SpriteMaterial({
          map: this.glowTex,
          color: idx % 2 === 0 ? 0x4cc9f0 : 0xf72585,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(spMat);
        sp.scale.set(2.8, 2.8, 1);
        sp.position.y = 6.65;
        obelisk.add(sp);
        this.biomeFlameSprites.push({ sprite: sp, brazier, phase: idx * 1.1 });
      }
      dragonLayer.add(obelisk);
    });
    this.biomeLayers.dragon = dragonLayer;
    this.biomeStageGroup.add(dragonLayer);
  }

  _createToriiGate(scale = 1) {
    const THREE = this.THREE;
    const g = new THREE.Group();
    g.scale.setScalar(scale);
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc1121f, roughness: 0.42 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1c24, roughness: 0.48 });

    [-0.75, 0.75].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.115, 2.2, 8), redMat);
      post.position.set(px, 1.1, 0);
      g.add(post);
    });
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 0.24), darkMat);
    kasagi.position.y = 2.22;
    g.add(kasagi);

    const shimaki = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.14, 0.18), redMat);
    shimaki.position.y = 2.08;
    g.add(shimaki);

    const nuki = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.11, 0.12), redMat);
    nuki.position.y = 1.65;
    g.add(nuki);
    return g;
  }

  _createPagoda() {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d2323, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.36 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8 });
    const windowMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    for (let i = 0; i < 4; i++) {
      const y = i * 1.2;
      const s = 1.95 - i * 0.3;
      const room = new THREE.Mesh(new THREE.BoxGeometry(s * 0.68, 0.75, s * 0.68), woodMat);
      room.position.y = y + 0.38;
      g.add(room);

      const win = new THREE.Mesh(new THREE.BoxGeometry(s * 0.26, 0.26, s * 0.71), windowMat);
      win.position.y = y + 0.4;
      g.add(win);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(s * 1.24, 0.54, 4), roofMat);
      roof.position.y = y + 0.92;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 1.2, 6), goldMat);
    spire.position.y = 5.2;
    g.add(spire);
    return g;
  }

  _createPine() {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1d4e3e, roughness: 0.78, flatShading: true });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 1.85, 6), trunkMat);
    trunk.position.y = 0.9;
    trunk.rotation.z = 0.14;
    g.add(trunk);

    for (let i = 0; i < 3; i++) {
      const pad = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72 - i * 0.13, 0), leafMat);
      pad.position.set(i * 0.16 - 0.08, 1.28 + i * 0.48, 0);
      pad.scale.set(1.35, 0.44, 1.1);
      g.add(pad);
    }
    return g;
  }

  setBiome(biome) {
    if (!biome) return;
    this.targetBiome = biome;
    this.activeBiomeId = biome.id;
    Object.keys(this.biomeLayers).forEach((key) => {
      this.biomeLayers[key].visible = key === biome.id;
    });
  }

  /**
   * Actualiza atmósfera, paralaje, escenografía por bioma y devuelve `{ thunderTriggered }`
   */
  update(dt, cameraX, lights) {
    const THREE = this.THREE;
    this.time += dt;
    this.skyUniforms.uTime.value = this.time;
    let thunderTriggered = false;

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
    this.skyUniforms.uSunColor.value.copy(this.currentColors.sunColor);

    this.starIntensity = THREE.MathUtils.lerp(this.starIntensity, b.starIntensity, lerpRate);
    this.skyUniforms.uStarIntensity.value = this.starIntensity;

    this.sunMat.color.copy(this.currentColors.sunColor);
    this.haloMats.forEach((m) => m.color.copy(this.currentColors.sunColor));
    if (this.sunGlowMat) this.sunGlowMat.color.copy(this.currentColors.sunColor);
    this.farMat.color.copy(this.currentColors.mountainFar);
    this.snowMat.color.copy(this.currentColors.mountainSnow);
    this.midMat.color.copy(this.currentColors.mountainMid);
    this.abyssMat.color.copy(this.currentColors.groundCloud);
    this.abyssDeepMat.color.copy(this.currentColors.mountainMid);

    // Relámpagos dinámicos + rayo 3D visible + disparo de trueno en audio
    if (b.stormChance > 0 && this.lightningFlash <= 0.08 && Math.random() < b.stormChance * dt) {
      this.lightningFlash = 0.92;
      this.lightningBolt.position.x = cameraX + (Math.random() - 0.35) * 28;
      thunderTriggered = true;
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.6);
    this.skyUniforms.uLightning.value = this.lightningFlash;
    this.boltMat.opacity = this.lightningFlash > 0.2 ? this.lightningFlash : 0;

    if (lights) {
      lights.fog.color.lerp(new THREE.Color(b.fog), lerpRate);
      lights.fog.density = THREE.MathUtils.lerp(lights.fog.density, b.fogDensity, lerpRate);
      lights.hemi.color.lerp(new THREE.Color(b.ambientSky), lerpRate);
      lights.hemi.groundColor.lerp(new THREE.Color(b.ambientGround), lerpRate);
      lights.dir.color.lerp(new THREE.Color(b.light), lerpRate);
      lights.rim.color.lerp(new THREE.Color(b.rimLight), lerpRate);
      lights.dir.intensity = 1.9 + this.lightningFlash * 1.45;
    }

    // Paralaje multicapa continuo (con wrap modular para que la escenografía nunca se agote en partidas largas)
    this.skyDome.position.x = cameraX;
    this.celestialGroup.position.x = cameraX * 0.94 + 11;

    const wrapSpan = 96;
    const farParallax = cameraX * 0.84;
    this.mountainsFar.position.x = farParallax + Math.round((cameraX - farParallax) / wrapSpan) * wrapSpan;

    const midParallax = cameraX * 0.68;
    this.mountainsMid.position.x = midParallax + Math.round((cameraX - midParallax) / wrapSpan) * wrapSpan;

    const stageParallax = cameraX * 0.48;
    this.biomeStageGroup.position.x = stageParallax + Math.round((cameraX - stageParallax) / 84) * 84;

    this.abyssGroup.position.x = cameraX;

    // Movimiento orgánico del bosque de bambú y llamas dracónicas
    if (this.activeBiomeId === 'bamboo') {
      for (let i = 0; i < this.swayingBamboos.length; i++) {
        const sb = this.swayingBamboos[i];
        sb.group.rotation.z = sb.baseTilt + Math.sin(this.time * 1.75 + sb.phase) * 0.048;
      }
    } else if (this.activeBiomeId === 'dragon') {
      for (let i = 0; i < this.biomeFlameSprites.length; i++) {
        const fl = this.biomeFlameSprites[i];
        fl.brazier.rotation.y += dt * 3.2;
        const s = 2.5 + Math.sin(this.time * 7 + fl.phase) * 0.45;
        fl.sprite.scale.set(s, s, 1);
      }
    }

    for (let i = 0; i < this.abyssPuffs.length; i++) {
      const p = this.abyssPuffs[i];
      p.mesh.position.y = p.baseY + Math.sin(this.time * 0.95 + p.phase) * 0.3;
    }

    for (let i = 0; i < this.clouds.length; i++) {
      const cl = this.clouds[i];
      cl.position.x += dt * 0.88;
      if (cl.position.x > cameraX + 55) cl.position.x = cameraX - 48;
    }

    return { thunderTriggered };
  }
}

/**
 * Plataforma de Templo v3.0 con texturas procedurales (cedro, tejas Kawara y muros de templo/Ishigaki)
 * + faroles Tōrō con halo cálido real y detalles temáticos del bioma activo.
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
    this.lanternSprites = [];
    this.lanternTimer = Math.random() * 10;

    this.group = new THREE.Group();
    this.group.position.set(x + width * 0.5, 0, 0);

    const depth = PHYSICS.PILLAR_DEPTH;
    const height = PHYSICS.PILLAR_HEIGHT;

    const cedarTex = createCedarWoodTexture(THREE);
    const kawaraTex = createKawaraTileTexture(THREE);
    const wallTex = createTempleWallTexture(THREE, biome.wallStyle || 'timber');

    // 1. Tarima superior de tablones de cedro japonés con veta
    const deckMat = new THREE.MeshStandardMaterial({
      color: this.isPrecision ? 0x3b2f26 : biome.pillarWood,
      map: cedarTex,
      roughness: 0.48,
      metalness: 0.12,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.32, depth), deckMat);
    deck.position.y = -0.16;
    deck.receiveShadow = true;
    deck.castShadow = true;
    this.group.add(deck);

    // Cornisa fina de nieve en Santuario Torii
    if (biome.id === 'torii') {
      const snowTrim = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.08, 0.05, 0.38),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
      );
      snowTrim.position.set(0, 0.015, -depth * 0.5 + 0.2);
      this.group.add(snowTrim);
    }

    // 2. Alero de tejas acanaladas Kawara
    const tileMat = new THREE.MeshStandardMaterial({
      color: biome.pillarTile,
      map: kawaraTex,
      roughness: 0.36,
      metalness: 0.26,
    });
    const eave = new THREE.Mesh(new THREE.BoxGeometry(width + 0.36, 0.3, depth + 0.36), tileMat);
    eave.position.y = -0.47;
    eave.receiveShadow = true;
    this.group.add(eave);

    // 3. Cuello Kumimono con ménsulas japonesas
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x1a1e29, roughness: 0.58 });
    const collar = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, 0.46, depth - 0.06), collarMat);
    collar.position.y = -0.84;
    this.group.add(collar);

    // 4. Fuste arquitectónico texturizado (mampostería Ishigaki o paneles de templo japonés)
    const bodyMat = new THREE.MeshStandardMaterial({
      color: this.isMoving ? 0x126782 : biome.pillarBody,
      map: wallTex,
      roughness: 0.64,
      metalness: 0.16,
    });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, height, depth - 0.22), bodyMat);
    shaft.position.y = -1.05 - height * 0.5;
    shaft.receiveShadow = true;
    shaft.castShadow = true;
    this.group.add(shaft);

    // Vigas esquineras + cuerda Shimenawa sagrada
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.86, roughness: 0.18 });
    [
      [-width * 0.5 - 0.14, -depth * 0.5 - 0.14],
      [width * 0.5 + 0.14, -depth * 0.5 - 0.14],
      [-width * 0.5 - 0.14, depth * 0.5 + 0.14],
      [width * 0.5 + 0.14, depth * 0.5 + 0.14],
    ].forEach(([cx, cz]) => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.27, 4), goldMat);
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

    // Shide de papel blanco colgando de la cuerda Shimenawa
    if (width >= 1.9) {
      [-0.26, 0, 0.26].forEach((sx) => {
        const shide = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.18, 0.02),
          new THREE.MeshBasicMaterial({ color: 0xf8fafc })
        );
        shide.position.set(sx * width, -0.94, depth * 0.5 + 0.02);
        shide.rotation.z = 0.15;
        this.group.add(shide);
      });
    }

    if (this.isMoving) {
      const runeMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
      const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.11, 0.08), runeMat);
      runeStrip.position.set(0, -1.25, depth * 0.5 - 0.07);
      this.group.add(runeStrip);
    }

    // 5. Diana de Aterrizaje Perfecto (Emblema Mon multicapa)
    const emblem = new THREE.Group();
    emblem.position.set(0, 0.013, 0);
    const ringColor = this.isPrecision ? 0x00f5d4 : 0xfacc15;
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(PHYSICS.PERFECT_RADIUS * 0.72, PHYSICS.PERFECT_RADIUS, 28),
      new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide })
    );
    outer.rotation.x = -Math.PI / 2;
    emblem.add(outer);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(PHYSICS.PERFECT_RADIUS * 0.6, 24),
      new THREE.MeshBasicMaterial({
        color: this.isPrecision ? 0xf72585 : 0xe63946,
        side: THREE.DoubleSide,
      })
    );
    core.rotation.x = -Math.PI / 2;
    emblem.add(core);
    this.emblem = emblem;
    this.group.add(emblem);

    // 6. Decoración japonesa trasera con halo real
    if (width >= 2.05) {
      this._addDecoration(biome);
    }

    scene.add(this.group);
  }

  _addDecoration(biome) {
    const THREE = this.THREE;
    const dec = new THREE.Group();
    const offsetX = -this.width * 0.26;
    const offsetZ = -1.55;

    // Farol de piedra Tōrō con núcleo encendido + halo Sprite aditivo
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7c858e, roughness: 0.85 });
    const glowMat = new THREE.MeshBasicMaterial({ color: biome.lanternColor });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.12, 6), stoneMat);
    base.position.set(offsetX, 0.06, offsetZ);
    dec.add(base);

    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.72, 6), stoneMat);
    stand.position.set(offsetX, 0.44, offsetZ);
    dec.add(stand);

    const lampBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), glowMat);
    lampBox.position.set(offsetX, 0.92, offsetZ);
    dec.add(lampBox);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 4), stoneMat);
    cap.position.set(offsetX, 1.15, offsetZ);
    cap.rotation.y = Math.PI / 4;
    dec.add(cap);

    const glowTex = createGlowSpriteTexture(THREE);
    if (glowTex) {
      const spMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: biome.lanternColor,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(spMat);
      halo.position.set(offsetX, 0.92, offsetZ);
      halo.scale.set(1.45, 1.45, 1);
      dec.add(halo);
      this.lanternSprites.push(halo);
    }

    // Adorno secundario temático por bioma en plataformas amplias
    if (this.width >= 2.85) {
      const propX = this.width * 0.23;
      if (biome.id === 'sakura') {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.15, 1.35, 6),
          new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.9 })
        );
        trunk.position.set(propX, 0.67, offsetZ);
        trunk.rotation.z = -0.14;
        dec.add(trunk);

        const blossomMat = new THREE.MeshStandardMaterial({
          color: 0xffb3c6,
          roughness: 0.72,
          flatShading: true,
        });
        [
          [0, 1.45, 0, 0.7],
          [-0.36, 1.3, 0.14, 0.5],
          [0.34, 1.28, -0.1, 0.46],
        ].forEach(([bx, by, bz, br]) => {
          const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), blossomMat);
          crown.position.set(propX + bx, by, offsetZ + bz);
          crown.scale.set(1.2, 0.82, 1.1);
          dec.add(crown);
        });
      } else if (biome.id === 'bamboo') {
        const shootMat = new THREE.MeshStandardMaterial({ color: 0x52b788, roughness: 0.45 });
        [-0.18, 0.08, 0.26].forEach(( dx, k) => {
          const h = 1.4 + k * 0.42;
          const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, h, 7), shootMat);
          cane.position.set(propX + dx, h * 0.5, offsetZ + (k - 1) * 0.12);
          cane.rotation.z = (k - 1) * 0.06;
          dec.add(cane);
        });
      } else if (biome.id === 'night' || biome.id === 'dragon') {
        // Estandarte de guerra Shinobi (Nobori)
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.035, 1.9, 6),
          new THREE.MeshStandardMaterial({ color: 0x1e293b })
        );
        pole.position.set(propX, 0.95, offsetZ);
        dec.add(pole);
        const flag = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.95, 0.03),
          new THREE.MeshStandardMaterial({
            color: biome.id === 'dragon' ? 0x7209b7 : 0x00b4d8,
            emissive: biome.lanternColor,
            emissiveIntensity: 0.22,
          })
        );
        flag.position.set(propX - 0.23, 1.32, offsetZ);
        dec.add(flag);
      }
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
    this.lanternTimer += dt * 5.2;
    for (let i = 0; i < this.lanternSprites.length; i++) {
      const s = 1.38 + Math.sin(this.lanternTimer + i) * 0.12;
      this.lanternSprites[i].scale.set(s, s, 1);
    }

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

/**
 * Puente / Bastón Bō lacado con anillos dorados y vibración elástica al impactar.
 */
export class Stick3D {
  constructor(THREE, scene, startX) {
    this.THREE = THREE;
    this.scene = scene;
    this.startX = startX;
    this.length = 0;
    this.rotation = 0;
    this.isFailed = false;
    this.impactBounceTimer = 0;

    this.group = new THREE.Group();
    this.group.position.set(startX, 0, 0);

    const rodGeom = new THREE.CylinderGeometry(0.088, 0.1, 1, 10);
    rodGeom.translate(0, 0.5, 0);
    this.rodMat = new THREE.MeshStandardMaterial({
      color: 0x9e2a2b,
      emissive: 0xff6b6b,
      emissiveIntensity: 0.1,
      roughness: 0.32,
      metalness: 0.28,
    });
    this.stickMesh = new THREE.Mesh(rodGeom, this.rodMat);
    this.stickMesh.castShadow = true;
    this.group.add(this.stickMesh);

    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.42,
      metalness: 0.88,
      roughness: 0.16,
    });
    this.tip = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), tipMat);
    this.tip.position.y = 0.07;
    this.group.add(this.tip);

    // Anillos intermedios estilo bastón Bō maestro
    this.midRings = [];
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.07, 10), tipMat);
      ring.visible = false;
      this.group.add(ring);
      this.midRings.push(ring);
    }

    const glowTex = createGlowSpriteTexture(THREE);
    if (glowTex) {
      this.tipGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xfacc15,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.tipGlow.scale.set(0.95, 0.95, 1);
      this.tip.add(this.tipGlow);
    }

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
    this.rodMat.emissiveIntensity = furyActive ? 0.72 : Math.min(0.5, 0.1 + this.length * 0.045);

    this.midRings.forEach((ring, idx) => {
      const ratio = (idx + 1) / 3;
      ring.visible = this.length >= 1.8;
      ring.position.y = this.length * ratio;
    });

    if (this.tipGlow) {
      this.tipGlow.material.opacity = 0.65 + Math.sin(this.length * 4) * 0.25;
    }
  }

  rotateDown(dt) {
    if (this.tipGlow) this.tipGlow.material.opacity = 0;
    this.rotation -= dt * 7.4;
    if (this.rotation <= -Math.PI / 2) {
      this.rotation = -Math.PI / 2;
      this.group.rotation.z = this.rotation;
      this.impactBounceTimer = 0.28;
      return true;
    }
    this.group.rotation.z = this.rotation;
    return false;
  }

  updateElasticBounce(dt) {
    if (this.impactBounceTimer > 0) {
      this.impactBounceTimer -= dt;
      const p = Math.max(0, this.impactBounceTimer / 0.28);
      const wave = Math.sin((1 - p) * Math.PI * 3.5) * 0.045 * p;
      this.group.rotation.z = -Math.PI / 2 + wave;
    }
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
 * Obstáculos y enemigos v3.0:
 * - 'oni_orb': Orbe Oni demoníaco con anillo reactivo de proximidad (avisa ventana Issen!)
 * - 'shuriken_trap': soporta modos 'static', 'patrol' (patrulla horizontal) y 'oscillate' (cambio de carril)
 */
export class Obstacle3D {
  constructor(THREE, scene, x, isUnder, kind = 'oni_orb', options = {}) {
    this.THREE = THREE;
    this.scene = scene;
    this.originX = x;
    this.x = x;
    this.isUnder = isUnder;
    this.kind = kind;
    this.behavior = options.behavior || 'static'; // 'static' | 'patrol' | 'oscillate'
    this.patrolMinX = options.minX || x - 0.9;
    this.patrolMaxX = options.maxX || x + 0.9;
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
        emissiveIntensity: 0.78,
        roughness: 0.24,
      });
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.65, roughness: 0.22 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe600 });

      this.core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), coreMat);
      this.group.add(this.core);

      [-1, 1].forEach((s) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.3, 6), hornMat);
        horn.position.set(s * 0.22, 0.33, 0);
        horn.rotation.z = -s * 0.42;
        this.group.add(horn);

        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.048, 0.06), eyeMat);
        eye.position.set(-0.33, 0.05, s * 0.12);
        eye.rotation.y = Math.PI / 2;
        eye.rotation.z = s * 0.25;
        this.group.add(eye);
      });

      this.orbitRingMat = new THREE.MeshBasicMaterial({ color: 0xff4d6d });
      this.orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.032, 8, 24), this.orbitRingMat);
      this.group.add(this.orbitRing);
    } else {
      const isDynamic = this.behavior !== 'static';
      const bladeMat = new THREE.MeshStandardMaterial({
        color: isDynamic ? 0xa5f3fc : 0xe2e8f0,
        emissive: isDynamic ? 0x00b4d8 : 0x000000,
        emissiveIntensity: isDynamic ? 0.35 : 0,
        metalness: 0.92,
        roughness: 0.14,
      });
      const hubMat = new THREE.MeshBasicMaterial({
        color: this.behavior === 'oscillate' ? 0xfacc15 : 0xff2a54,
      });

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

  update(dt, heroX = -999) {
    this.phase += dt * 4.1;
    if (this.kind === 'oni_orb') {
      this.group.position.y = this.baseY + Math.sin(this.phase) * 0.12;
      this.orbitRing.rotation.x += dt * 4.6;
      this.orbitRing.rotation.y += dt * 3.3;

      // Brillo dorado intenso cuando el ninja entra en la ventana crítica Issen
      const dx = this.x - heroX;
      const inIssenZone = dx >= -0.15 && dx <= PHYSICS.ISSEN_RANGE;
      this.orbitRingMat.color.setHex(inIssenZone ? 0xfacc15 : 0xff4d6d);
      const scale = inIssenZone ? 1.16 : 1.0;
      this.orbitRing.scale.setScalar(scale);
    } else if (this.spinner) {
      this.spinner.rotation.z += dt * 12.0;

      if (this.behavior === 'patrol') {
        const mid = (this.patrolMinX + this.patrolMaxX) * 0.5;
        const amp = Math.max(0.25, (this.patrolMaxX - this.patrolMinX) * 0.5);
        this.x = mid + Math.sin(this.phase * 0.58) * amp;
        this.group.position.x = this.x;
      } else if (this.behavior === 'oscillate') {
        const yWave = Math.sin(this.phase * 0.52) * 0.9;
        this.isUnder = yWave < 0;
        this.group.position.y = yWave;
      }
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
        emissiveIntensity: 0.44,
        roughness: 0.18,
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
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.68, roughness: 0.16 })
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
    this.slashes = [];

    const count = 95;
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
      size: 0.5,
      transparent: true,
      opacity: 0.86,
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
      new THREE.RingGeometry(0.25, 0.46, 28),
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

  spawnIssenFlash(x, y, z) {
    const THREE = this.THREE;
    this.spawnBurst(x, y, z, 0xfacc15, 28);
    this.spawnShockwave(x, y, z, 0xffffff);

    // Cruz luminosa cinematográfica de Corte Crítico Issen
    [-0.42, 0.42].forEach((angle, idx) => {
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, idx === 0 ? 0.18 : 0.11),
        new THREE.MeshBasicMaterial({
          color: idx === 0 ? 0xffffff : 0x00f5d4,
          transparent: true,
          opacity: 1,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.position.set(x, y, z + 0.15);
      beam.rotation.z = angle;
      this.scene.add(beam);
      this.slashes.push({ mesh: beam, life: 0.34, maxLife: 0.34 });
    });
  }

  spawnSlicedOni(x, y, z, isIssen = false) {
    const THREE = this.THREE;
    if (isIssen) {
      this.spawnIssenFlash(x, y, z);
    } else {
      this.spawnBurst(x, y, z, 0xf72585, 22);
      this.spawnShockwave(x, y, z, 0x00f5d4);
    }

    [-1, 1].forEach((dir) => {
      const half = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({
          color: 0x7209b7,
          emissive: isIssen ? 0xfacc15 : 0xff4d6d,
          emissiveIntensity: 0.9,
          side: THREE.DoubleSide,
        })
      );
      half.position.set(x, y, z);
      half.rotation.x = dir > 0 ? 0 : Math.PI;
      const vel = new THREE.Vector3(2.4 + Math.random() * 2.2, dir * 4.6, dir * 1.6);
      this.scene.add(half);
      this.effects.push({ mesh: half, vel, life: 0.78, maxLife: 0.78, gravity: 9, spin: dir * 10 });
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

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const p = 1 - Math.max(0, r.life / r.maxLife);
      r.mesh.scale.setScalar(1 + p * 3.8);
      r.mesh.material.opacity = (1 - p) * 0.9;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        this.rings.splice(i, 1);
      }
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      const p = Math.max(0, s.life / s.maxLife);
      s.mesh.scale.set(1 + (1 - p) * 0.5, p, 1);
      s.mesh.material.opacity = p;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.slashes.splice(i, 1);
      }
    }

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
