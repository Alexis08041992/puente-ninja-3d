/**
 * character.js — Shinobi 3D v3.0:
 * - Silueta expresiva de perfil (capucha esculpida, bufanda Erimaki, nudo trasero y cinta de 7 nodos,
 *   faldón Kusazuri articulado, guantes Tekkō, calzado Tabi y sombra de contacto)
 * - Iaijutsu auténtico: la Katana curva reposa envainada en la Saya y solo se desenfunda al atacar
 *   o en Furia Shinobi, cerrando con destello metálico de envainado (Nōtō)
 * - Accesorios 3D exclusivos por clan (bufanda doble, espadas gemelas, cresta Sakura, sombrero Ronin Kasa y cuernos Oni)
 * - Canalización visual de Chakra en las manos al estirar el bastón y voltereta acrobática
 */

import { NINJA_SKINS } from './config.js';
import {
  createCapsuleGeometry,
  createCurvedKatanaGeometry,
  createKasaHatGeometry,
  createGlowSpriteTexture,
} from './geometry.js';

export class NinjaHero3D {
  constructor(THREE, scene, skinKey = 'rojo') {
    this.THREE = THREE;
    this.scene = scene;
    this.skinKey = skinKey;
    this.mesh = new THREE.Group();

    // Sombra de contacto suave sobre la tarima/puente
    this.contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.36, 18),
      new THREE.MeshBasicMaterial({
        color: 0x050814,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.015;
    this.mesh.add(this.contactShadow);

    this.flipPivot = new THREE.Group();
    this.flipPivot.position.y = 0.92;
    this.mesh.add(this.flipPivot);

    // Pivote secundario para saltos mortales / salvadas acrobáticas
    this.acrobatPivot = new THREE.Group();
    this.flipPivot.add(this.acrobatPivot);

    this.root = new THREE.Group();
    this.root.position.y = -0.92;
    this.root.rotation.y = Math.PI / 2;
    this.acrobatPivot.add(this.root);

    const skin = NINJA_SKINS[skinKey] || NINJA_SKINS.rojo;

    // Materiales PBR estilizados
    this.suitMat = new THREE.MeshStandardMaterial({ color: skin.suit, roughness: 0.44, metalness: 0.1 });
    this.armorMat = new THREE.MeshStandardMaterial({ color: skin.armor, roughness: 0.34, metalness: 0.34 });
    this.skinMat = new THREE.MeshStandardMaterial({ color: 0xffd7b5, roughness: 0.52 });
    this.ribbonMat = new THREE.MeshStandardMaterial({
      color: skin.headband,
      roughness: 0.32,
      side: THREE.DoubleSide,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: skin.accent,
      emissive: skin.accent,
      emissiveIntensity: 0.25,
      roughness: 0.32,
    });
    this.eyesMat = new THREE.MeshBasicMaterial({ color: skin.eyes });
    this.goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.18 });
    this.bladeMat = new THREE.MeshStandardMaterial({
      color: skin.blade,
      emissive: skin.slashColor,
      emissiveIntensity: 0.24,
      metalness: 0.94,
      roughness: 0.1,
    });

    this.glowTex = createGlowSpriteTexture(THREE);

    this._buildRig();
    this._buildAccessories(skin);
    this._buildSlashArc(skin);
    this._buildTrail(skin);

    this.animTimer = 0;
    this.slashTimer = 0;
    this.notoSparkTimer = 0;
    this.sommersaultTimer = 0;
    this.isIssenSlash = false;
    this.targetFlipAngle = 0;
    this.currentFlipAngle = 0;
    this.stepPhasePrev = 0;

    scene.add(this.mesh);
    scene.add(this.trailMesh);
  }

  _buildRig() {
    const THREE = this.THREE;

    // Pelvis / Raíz corporal
    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 0.78;
    this.root.add(this.pelvis);

    const hipMesh = new THREE.Mesh(createCapsuleGeometry(THREE, 0.2, 0.14, 5, 12), this.armorMat);
    hipMesh.castShadow = true;
    this.pelvis.add(hipMesh);

    // Faldón Kusazuri / Hakama dividido (se mueve al correr)
    this.frontFlap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.06), this.armorMat);
    this.frontFlap.position.set(0, -0.1, 0.19);
    this.frontFlap.rotation.x = -0.18;
    this.pelvis.add(this.frontFlap);

    this.backFlap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.06), this.armorMat);
    this.backFlap.position.set(0, -0.11, -0.19);
    this.backFlap.rotation.x = 0.2;
    this.pelvis.add(this.backFlap);

    [-1, 1].forEach((s) => {
      const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.28), this.accentMat);
      tasset.position.set(s * 0.22, -0.09, 0);
      tasset.rotation.z = -s * 0.16;
      this.pelvis.add(tasset);
    });

    // Torso articulado con chaleco Shinobi cruzado y faja Obi
    this.torsoPivot = new THREE.Group();
    this.torsoPivot.position.y = 0.08;
    this.pelvis.add(this.torsoPivot);

    const chest = new THREE.Mesh(createCapsuleGeometry(THREE, 0.24, 0.42, 6, 14), this.suitMat);
    chest.position.y = 0.28;
    chest.scale.set(1.08, 1, 0.84);
    chest.castShadow = true;
    this.torsoPivot.add(chest);

    // Pechera laminada + solapas cruzadas en V
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.235, 0.36, 10), this.armorMat);
    vest.position.y = 0.31;
    vest.scale.set(1.06, 1, 0.82);
    vest.castShadow = true;
    this.torsoPivot.add(vest);

    [-1, 1].forEach((s) => {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.04), this.accentMat);
      lapel.position.set(s * 0.08, 0.32, 0.2);
      lapel.rotation.z = -s * 0.32;
      this.torsoPivot.add(lapel);
    });

    // Faja Obi con hebilla dorada
    const obi = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.26, 0.13, 12), this.accentMat);
    obi.position.y = 0.09;
    obi.scale.set(1.07, 1, 0.85);
    this.torsoPivot.add(obi);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.05), this.goldMat);
    buckle.position.set(0, 0.09, 0.22);
    this.torsoPivot.add(buckle);

    // Cuello / Bufanda envolvente Erimaki (elimina el corte rígido torso-cabeza)
    const collarScarf = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.075, 8, 16), this.accentMat);
    collarScarf.rotation.x = Math.PI / 2;
    collarScarf.position.set(0, 0.54, 0.01);
    this.torsoPivot.add(collarScarf);

    // Contenedor de accesorios traseros en el torso (espadas cruzadas, lazos, etc.)
    this.backAccessoryAnchor = new THREE.Group();
    this.torsoPivot.add(this.backAccessoryAnchor);

    // Vaina (Saya) en la cintura izquierda + empuñadura envainada (Iaijutsu real)
    this.sayaGroup = new THREE.Group();
    this.sayaGroup.position.set(-0.24, 0.12, 0.02);
    // Inclinada con la boca hacia adelante (+Z en espacio local del personaje)
    this.sayaGroup.rotation.x = Math.PI * 0.36;
    this.sayaGroup.rotation.z = 0.14;

    const saya = new THREE.Mesh(createCapsuleGeometry(THREE, 0.036, 0.9, 4, 8), this.armorMat);
    this.sayaGroup.add(saya);

    const sayaMouth = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.046, 0.07, 10), this.goldMat);
    sayaMouth.position.y = 0.45;
    this.sayaGroup.add(sayaMouth);

    // Empuñadura visible cuando la katana está envainada
    this.sheathedHilt = new THREE.Group();
    this.sheathedHilt.position.y = 0.49;
    const shTsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.024, 12), this.goldMat);
    this.sheathedHilt.add(shTsuba);
    const shTsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.24, 8), this.accentMat);
    shTsuka.position.y = 0.13;
    this.sheathedHilt.add(shTsuka);
    const shKashira = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), this.goldMat);
    shKashira.position.y = 0.25;
    this.sheathedHilt.add(shKashira);
    this.sayaGroup.add(this.sheathedHilt);

    // Destello Nōtō en la boca de la vaina al envainar
    if (this.glowTex) {
      this.notoSpriteMat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.notoSprite = new THREE.Sprite(this.notoSpriteMat);
      this.notoSprite.scale.set(0.65, 0.65, 1);
      this.notoSprite.position.set(0, 0.48, 0);
      this.sayaGroup.add(this.notoSprite);
    }

    this.pelvis.add(this.sayaGroup);

    // Cabeza esculpida con capucha, ceño, ojos legibles de perfil y nudo trasero
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.66;
    this.torsoPivot.add(this.headGroup);

    const skull = new THREE.Mesh(createCapsuleGeometry(THREE, 0.26, 0.13, 7, 16), this.suitMat);
    skull.position.y = 0.22;
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Pliegue superior de capucha Shinobi para romper la esfera lisa
    const hoodCrest = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 6), this.suitMat);
    hoodCrest.position.set(0, 0.44, -0.06);
    hoodCrest.rotation.x = -0.55;
    this.headGroup.add(hoodCrest);

    // Abertura facial y ojos expresivos angulados para verse nítidos desde cámara lateral
    const visor = new THREE.Mesh(createCapsuleGeometry(THREE, 0.088, 0.25, 5, 10), this.skinMat);
    visor.rotation.z = Math.PI / 2;
    visor.position.set(0, 0.24, 0.19);
    visor.scale.set(1.06, 1, 0.68);
    this.headGroup.add(visor);

    const eyeGeom = new THREE.BoxGeometry(0.11, 0.044, 0.065);
    this.leftEye = new THREE.Mesh(eyeGeom, this.eyesMat);
    this.leftEye.position.set(-0.11, 0.248, 0.248);
    this.leftEye.rotation.set(0, -0.28, -0.14);
    this.headGroup.add(this.leftEye);

    this.rightEye = new THREE.Mesh(eyeGeom, this.eyesMat);
    this.rightEye.position.set(0.11, 0.248, 0.248);
    this.rightEye.rotation.set(0, 0.28, 0.14);
    this.headGroup.add(this.rightEye);

    // Máscara facial facetada Mempō
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.19, 0.19, 8), this.armorMat);
    mask.position.set(0, 0.13, 0.045);
    mask.rotation.y = Math.PI / 8;
    this.headGroup.add(mask);

    // Banda frontal Hitai-ate + placa grabada + NUDO TRASERO real
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.274, 0.274, 0.082, 16), this.ribbonMat);
    band.position.y = 0.31;
    this.headGroup.add(band);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.078, 0.048), this.goldMat);
    plate.position.set(0, 0.31, 0.262);
    this.headGroup.add(plate);

    const knot = new THREE.Mesh(new THREE.DodecahedronGeometry(0.072, 0), this.ribbonMat);
    knot.position.set(0, 0.3, -0.265);
    this.headGroup.add(knot);

    // Anclaje de accesorios de cabeza (sombrero Kasa, cuernos Oni, cresta Sakura)
    this.headAccessoryAnchor = new THREE.Group();
    this.headGroup.add(this.headAccessoryAnchor);

    // Cinta física articulada en cadena de 7 nodos saliendo del nudo
    this.ribbonJoints = [];
    let parentRibbon = this.headGroup;
    for (let i = 0; i < 7; i++) {
      const joint = new THREE.Group();
      joint.position.set(0, i === 0 ? 0.3 : 0, i === 0 ? -0.29 : -0.145);
      const segWidth = Math.max(0.048, 0.125 - i * 0.009);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(segWidth, 0.028, 0.155), this.ribbonMat);
      seg.position.z = -0.072;
      joint.add(seg);
      parentRibbon.add(joint);
      parentRibbon = joint;
      this.ribbonJoints.push(joint);
    }

    // Brazos articulados con hombreras Sode y guantes Tekkō
    this.leftArm = this._createLimbArm(-1);
    this.rightArm = this._createLimbArm(1);
    this.torsoPivot.add(this.leftArm.shoulder);
    this.torsoPivot.add(this.rightArm.shoulder);

    // Katana curva desenfundada en la mano derecha (oculta mientras está envainada!)
    this.katanaPivot = new THREE.Group();
    this.katanaPivot.position.set(0, -0.25, 0.04);
    this.katanaPivot.rotation.x = Math.PI / 2.15;
    this.rightArm.elbow.add(this.katanaPivot);

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 8), this.accentMat);
    this.katanaPivot.add(hilt);

    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.024, 12), this.goldMat);
    tsuba.position.y = 0.12;
    this.katanaPivot.add(tsuba);

    const blade = new THREE.Mesh(createCurvedKatanaGeometry(THREE, 0.96), this.bladeMat);
    blade.position.y = 0.13;
    blade.castShadow = true;
    this.katanaPivot.add(blade);
    this.katanaPivot.visible = false;

    // Esfera de canalización de Chakra entre las manos al estirar el bastón Bō
    this.chakraGroup = new THREE.Group();
    this.chakraGroup.position.set(0, 0.42, 0.56);
    this.chakraGroup.visible = false;
    const chakraCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 1),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4, wireframe: true })
    );
    this.chakraGroup.add(chakraCore);
    this.chakraCore = chakraCore;
    if (this.glowTex) {
      this.chakraSpriteMat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xfacc15,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(this.chakraSpriteMat);
      sp.scale.set(0.68, 0.68, 1);
      this.chakraGroup.add(sp);
    }
    this.torsoPivot.add(this.chakraGroup);

    // Piernas con Cadera + Rodilla + Vendas Kyahan + Tabi
    this.leftLeg = this._createLimbLeg(-1);
    this.rightLeg = this._createLimbLeg(1);
    this.pelvis.add(this.leftLeg.hip);
    this.pelvis.add(this.rightLeg.hip);

    // Aura de Escudo Kitsune y Halo de Furia Shinobi
    this.shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.18, 1),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0, wireframe: true })
    );
    this.shieldMesh.position.y = 0.95;
    this.root.add(this.shieldMesh);

    this.furyRing = new THREE.Mesh(
      new THREE.RingGeometry(0.54, 0.78, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    this.furyRing.rotation.x = -Math.PI / 2;
    this.furyRing.position.y = 0.03;
    this.root.add(this.furyRing);
  }

  _buildAccessories(skin) {
    const THREE = this.THREE;
    while (this.headAccessoryAnchor.children.length > 0) {
      this.headAccessoryAnchor.remove(this.headAccessoryAnchor.children[0]);
    }
    while (this.backAccessoryAnchor.children.length > 0) {
      this.backAccessoryAnchor.remove(this.backAccessoryAnchor.children[0]);
    }

    const type = skin.accessory || 'scarf';

    if (type === 'ronin_kasa' || type === 'thunder_kasa') {
      const kasaMat = new THREE.MeshStandardMaterial({
        color: type === 'thunder_kasa' ? 0x0f172a : 0x1c1917,
        roughness: 0.35,
        metalness: 0.42,
        side: THREE.DoubleSide,
      });
      const hat = new THREE.Mesh(createKasaHatGeometry(THREE, 0.56, 0.23, 22), kasaMat);
      hat.position.set(0, 0.38, -0.01);
      hat.rotation.x = -0.06;
      hat.castShadow = true;
      this.headAccessoryAnchor.add(hat);

      const rimRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.016, 6, 24),
        type === 'thunder_kasa' ? this.accentMat : this.goldMat
      );
      rimRing.rotation.x = Math.PI / 2;
      hat.add(rimRing);

      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.09, 8), this.goldMat);
      finial.position.y = 0.25;
      hat.add(finial);
    } else if (type === 'oni_horns') {
      [-1, 1].forEach((s) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 7), this.goldMat);
        horn.position.set(s * 0.14, 0.46, 0.21);
        horn.rotation.x = 0.42;
        horn.rotation.z = -s * 0.38;
        this.headAccessoryAnchor.add(horn);
      });
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), this.accentMat);
      crest.position.set(0, 0.38, 0.27);
      this.headAccessoryAnchor.add(crest);
    } else if (type === 'sakura_crest') {
      const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), this.goldMat);
      crown.position.set(0, 0.39, 0.26);
      this.headAccessoryAnchor.add(crown);

      [-1, 1].forEach((s) => {
        const petalWing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.08), this.accentMat);
        petalWing.position.set(s * 0.28, 0.35, 0.04);
        petalWing.rotation.z = -s * 0.45;
        this.headAccessoryAnchor.add(petalWing);
      });
    } else if (type === 'twin_blades') {
      [-1, 1].forEach((s) => {
        const scabbard = new THREE.Mesh(createCapsuleGeometry(THREE, 0.03, 0.68, 4, 8), this.armorMat);
        scabbard.position.set(0, 0.34, -0.21);
        scabbard.rotation.z = s * 0.58;
        this.backAccessoryAnchor.add(scabbard);

        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 6), this.accentMat);
        handle.position.y = 0.42;
        scabbard.add(handle);
      });
    } else if (type === 'scarf') {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.04), this.accentMat);
      tail.position.set(0.08, 0.34, -0.22);
      tail.rotation.x = 0.28;
      tail.rotation.z = 0.16;
      this.backAccessoryAnchor.add(tail);
    }
  }

  _createLimbArm(side) {
    const THREE = this.THREE;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.34, 0.52, 0);

    // Hombrera Sode en doble placa
    const sode = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.24), this.armorMat);
    sode.position.set(side * 0.04, 0.02, 0);
    sode.rotation.z = -side * 0.32;
    shoulder.add(sode);

    const sodeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.03, 0.245), this.goldMat);
    sodeTrim.position.set(side * 0.045, -0.04, 0);
    sodeTrim.rotation.z = -side * 0.32;
    shoulder.add(sodeTrim);

    const upper = new THREE.Mesh(createCapsuleGeometry(THREE, 0.074, 0.2, 4, 10), this.suitMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    shoulder.add(elbow);

    // Brazalete Kote + placa protectora Tekkō
    const forearm = new THREE.Mesh(createCapsuleGeometry(THREE, 0.068, 0.2, 4, 10), this.armorMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    elbow.add(forearm);

    const guardPlate = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.08), this.accentMat);
    guardPlate.position.set(side * 0.06, -0.12, 0.02);
    elbow.add(guardPlate);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.066, 8, 8), this.armorMat);
    glove.position.y = -0.25;
    elbow.add(glove);

    return { shoulder, elbow };
  }

  _createLimbLeg(side) {
    const THREE = this.THREE;
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, -0.05, 0);

    const thigh = new THREE.Mesh(createCapsuleGeometry(THREE, 0.096, 0.24, 4, 10), this.suitMat);
    thigh.position.y = -0.16;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.33;
    hip.add(knee);

    const shin = new THREE.Mesh(createCapsuleGeometry(THREE, 0.076, 0.24, 4, 10), this.armorMat);
    shin.position.y = -0.16;
    shin.castShadow = true;
    knee.add(shin);

    // Venda Shinobi Kyahan en pantorrilla
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.076, 0.09, 10), this.ribbonMat);
    wrap.position.y = -0.17;
    knee.add(wrap);

    // Calzado Tabi esculpido con suela clara
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.335, 0.055);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.075, 0.24), this.armorMat);
    boot.castShadow = true;
    footGroup.add(boot);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.245), this.ribbonMat);
    sole.position.y = -0.038;
    footGroup.add(sole);
    knee.add(footGroup);

    return { hip, knee };
  }

  _buildSlashArc(skin) {
    const THREE = this.THREE;
    this.slashGroup = new THREE.Group();
    this.slashGroup.position.set(0.62, 0.96, 0);

    const outerGeom = new THREE.RingGeometry(0.58, 1.48, 24, 1, -Math.PI * 0.48, Math.PI * 1.02);
    this.slashMat = new THREE.MeshBasicMaterial({
      color: skin.slashColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    this.slashArc = new THREE.Mesh(outerGeom, this.slashMat);
    this.slashGroup.add(this.slashArc);

    const innerGeom = new THREE.RingGeometry(1.18, 1.46, 24, 1, -Math.PI * 0.46, Math.PI * 0.98);
    this.slashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    this.slashCore = new THREE.Mesh(innerGeom, this.slashCoreMat);
    this.slashCore.position.z = 0.01;
    this.slashGroup.add(this.slashCore);

    this.flipPivot.add(this.slashGroup);
  }

  _buildTrail(skin) {
    const THREE = this.THREE;
    this.trailCount = 16;
    this.trailHistory = [];
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(this.trailCount * 2 * 3);
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const indices = [];
    for (let i = 0; i < this.trailCount - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    geom.setIndex(indices);

    this.trailMat = new THREE.MeshBasicMaterial({
      color: skin.trailHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.trailMesh = new THREE.Mesh(geom, this.trailMat);
    this.trailMesh.frustumCulled = false;
  }

  updateSkin(skinKey) {
    this.skinKey = skinKey;
    const skin = NINJA_SKINS[skinKey] || NINJA_SKINS.rojo;
    this.suitMat.color.setHex(skin.suit);
    this.armorMat.color.setHex(skin.armor);
    this.ribbonMat.color.setHex(skin.headband);
    this.eyesMat.color.setHex(skin.eyes);
    this.accentMat.color.setHex(skin.accent);
    this.accentMat.emissive.setHex(skin.accent);
    this.bladeMat.color.setHex(skin.blade);
    this.bladeMat.emissive.setHex(skin.slashColor);
    this.slashMat.color.setHex(skin.slashColor);
    this.trailMat.color.setHex(skin.trailHex);
    this._buildAccessories(skin);
  }

  triggerSlash(isIssen = false) {
    this.slashTimer = isIssen ? 0.3 : 0.25;
    this.isIssenSlash = isIssen;
    this.notoSparkTimer = 0.16;
    this.slashGroup.rotation.z = (Math.random() - 0.5) * 0.42;
  }

  triggerCelebration() {
    this.sommersaultTimer = 0.44;
  }

  setPosition(x, y, z = 0) {
    this.mesh.position.set(x, y, z);
    this.trailHistory = [];
  }

  resetRotation() {
    this.currentFlipAngle = 0;
    this.targetFlipAngle = 0;
    this.flipPivot.rotation.x = 0;
    this.acrobatPivot.rotation.set(0, 0, 0);
    this.acrobatPivot.position.set(0, 0, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.slashTimer = 0;
    this.sommersaultTimer = 0;
    this.slashMat.opacity = 0;
    this.slashCoreMat.opacity = 0;
  }

  /**
   * Actualiza el rig y devuelve `{ footstepTriggered: boolean }` para sincronizar pasos de audio
   */
  update(dt, state) {
    const {
      gamePhase,
      isFlipped,
      chargeRatio = 0,
      furyActive = false,
      hasShield = false,
      isInvulnerable = false,
      threatAhead = false,
    } = state;

    const THREE = this.THREE;
    const speedFactor = furyActive ? 1.4 : 1.0;
    this.animTimer += dt * 13.8 * speedFactor;
    let footstepTriggered = false;

    // Sombra de contacto visible solo sobre superficie y no invertido ni cayendo
    this.contactShadow.visible = !isFlipped && gamePhase !== 'falling_hero' && gamePhase !== 'respawning';

    // 1. Estado Iaijutsu: Katana envainada vs. desenfundada
    const bladeDrawn = this.slashTimer > 0 || furyActive || (gamePhase === 'walking' && threatAhead);
    this.katanaPivot.visible = bladeDrawn;
    this.sheathedHilt.visible = !bladeDrawn;

    // 2. Onda cinemática en los 7 eslabones de la cinta
    const windStrength = gamePhase === 'walking' ? (furyActive ? 0.4 : 0.28) : 0.13;
    for (let i = 0; i < this.ribbonJoints.length; i++) {
      const j = this.ribbonJoints[i];
      j.rotation.x =
        (gamePhase === 'walking' ? 0.15 : -0.02) +
        Math.sin(this.animTimer * 0.92 - i * 0.72) * windStrength * (0.42 + i * 0.11);
      j.rotation.y = Math.cos(this.animTimer * 0.68 - i * 0.58) * windStrength * 0.46;
    }

    // 3. Posturas articuladas por fase de juego
    this.chakraGroup.visible = gamePhase === 'stretching';

    if (gamePhase === 'walking') {
      const cycle = this.animTimer * 1.16;
      const stride = Math.sin(cycle);
      const opp = Math.sin(cycle + Math.PI);

      // Detectar cruce por cero de zancada para disparar paso sobre madera
      const stepPhase = Math.floor(cycle / Math.PI);
      if (stepPhase !== this.stepPhasePrev) {
        this.stepPhasePrev = stepPhase;
        footstepTriggered = true;
      }

      this.torsoPivot.rotation.x = furyActive ? 0.58 : 0.4;
      this.headGroup.rotation.x = furyActive ? -0.36 : -0.24;
      this.pelvis.position.y = 0.76 + Math.abs(Math.cos(cycle)) * 0.085;

      this.frontFlap.rotation.x = -0.28 - Math.abs(stride) * 0.22;
      this.backFlap.rotation.x = 0.32 + Math.abs(opp) * 0.25;

      this.leftLeg.hip.rotation.x = stride * 0.94;
      this.leftLeg.knee.rotation.x = Math.max(0, -Math.cos(cycle) * 1.18);

      this.rightLeg.hip.rotation.x = opp * 0.94;
      this.rightLeg.knee.rotation.x = Math.max(0, -Math.cos(cycle + Math.PI) * 1.18);

      if (furyActive && this.slashTimer <= 0) {
        // Sprint Shinobi clásico aerodinámico
        this.leftArm.shoulder.rotation.set(1.18 + Math.sin(cycle * 2) * 0.08, 0, -0.14);
        this.leftArm.elbow.rotation.x = -0.22;
        this.rightArm.shoulder.rotation.set(1.08 + Math.cos(cycle * 2) * 0.08, 0, 0.14);
        this.rightArm.elbow.rotation.x = -0.32;
      } else if (this.slashTimer <= 0) {
        if (threatAhead) {
          // Postura Iaijutsu lista para cortar al acercarse a un Orbe Oni
          this.leftArm.shoulder.rotation.set(0.32, 0.18, 0);
          this.leftArm.elbow.rotation.x = -0.75;
          this.rightArm.shoulder.rotation.set(-0.35, -0.25, 0.18);
          this.rightArm.elbow.rotation.x = -0.82;
        } else {
          // Mano derecha cerca de la Saya lista para desenfundar
          this.leftArm.shoulder.rotation.set(opp * 0.78, 0, 0);
          this.leftArm.elbow.rotation.x = -0.56;
          this.rightArm.shoulder.rotation.set(0.22, 0.28, -0.12);
          this.rightArm.elbow.rotation.x = -0.76;
        }
      }
    } else if (gamePhase === 'stretching') {
      // Postura Kuji-in proyectando energía de Chakra hacia el bastón Bō
      const c = Math.min(1, chargeRatio);
      const tremor = Math.sin(this.animTimer * 2.9) * 0.016 * c;
      this.pelvis.position.y = 0.73 - c * 0.15 + tremor;
      this.torsoPivot.rotation.x = 0.22 + c * 0.22;
      this.headGroup.rotation.x = -0.16;

      this.leftLeg.hip.rotation.x = -0.34 - c * 0.28;
      this.leftLeg.knee.rotation.x = 0.56 + c * 0.34;
      this.rightLeg.hip.rotation.x = 0.24;
      this.rightLeg.knee.rotation.x = 0.32 + c * 0.24;

      // Ambos brazos proyectados al frente sosteniendo el foco de Chakra
      this.leftArm.shoulder.rotation.set(-1.18 - c * 0.18, 0.32, 0);
      this.leftArm.elbow.rotation.x = -0.38;
      this.rightArm.shoulder.rotation.set(-1.18 - c * 0.18, -0.32, 0);
      this.rightArm.elbow.rotation.x = -0.38;

      this.chakraCore.rotation.y += dt * 7;
      this.chakraCore.rotation.x += dt * 5;
      const pulse = 0.8 + c * 0.65 + Math.sin(this.animTimer * 2.2) * 0.14;
      this.chakraGroup.scale.setScalar(pulse);
    } else if (gamePhase === 'falling_hero') {
      this.mesh.rotation.z -= dt * 7.2;
      this.mesh.rotation.x += dt * 3.5;
    } else {
      // Guardia Iaijutsu respirando: mano izquierda sostiene la Saya, derecha sobre la empuñadura
      const breath = Math.sin(this.animTimer * 0.24);
      this.pelvis.position.y = 0.76 + breath * 0.025;
      this.torsoPivot.rotation.x = 0.08 + breath * 0.025;
      this.headGroup.rotation.x = -0.04;
      this.frontFlap.rotation.x = -0.18;
      this.backFlap.rotation.x = 0.2;

      this.leftLeg.hip.rotation.x = -0.14;
      this.leftLeg.knee.rotation.x = 0.22;
      this.rightLeg.hip.rotation.x = 0.12;
      this.rightLeg.knee.rotation.x = 0.16;

      if (this.slashTimer <= 0) {
        this.leftArm.shoulder.rotation.set(0.24, 0.12, 0.1);
        this.leftArm.elbow.rotation.x = -0.58;
        this.rightArm.shoulder.rotation.set(0.18 + breath * 0.03, 0.34, -0.16);
        this.rightArm.elbow.rotation.x = -0.82;
      }
    }

    // 4. Animación de Corte Relámpago Iaijutsu + Chispazo Nōtō al envainar
    if (this.slashTimer > 0) {
      this.slashTimer -= dt;
      const dur = this.isIssenSlash ? 0.3 : 0.25;
      const p = Math.max(0, this.slashTimer / dur);
      this.rightArm.shoulder.rotation.set(-1.45 + (1 - p) * 2.25, -0.2, -0.48);
      this.rightArm.elbow.rotation.x = -0.18;
      this.torsoPivot.rotation.y = (p - 0.5) * 0.88;

      const arcAlpha = Math.sin(p * Math.PI);
      this.slashMat.opacity = arcAlpha * (this.isIssenSlash ? 1.0 : 0.92);
      this.slashCoreMat.opacity = arcAlpha * (this.isIssenSlash ? 0.95 : 0.65);
      const arcScale = (this.isIssenSlash ? 1.12 : 0.86) + (1 - p) * 0.48;
      this.slashGroup.scale.setScalar(arcScale);
    } else {
      this.torsoPivot.rotation.y = THREE.MathUtils.lerp(this.torsoPivot.rotation.y, 0, dt * 13);
      this.slashMat.opacity = 0;
      this.slashCoreMat.opacity = 0;

      // Destello breve en la vaina justo al terminar de envainar
      if (this.notoSparkTimer > 0 && this.notoSpriteMat) {
        this.notoSparkTimer -= dt;
        this.notoSpriteMat.opacity = Math.sin((this.notoSparkTimer / 0.16) * Math.PI) * 0.95;
      } else if (this.notoSpriteMat) {
        this.notoSpriteMat.opacity = 0;
      }
    }

    // 5. Voltereta acrobática (Perfecto / Salvada al borde)
    if (this.sommersaultTimer > 0) {
      this.sommersaultTimer -= dt;
      const t = 1 - Math.max(0, this.sommersaultTimer / 0.44);
      this.acrobatPivot.rotation.z = -t * Math.PI * 2;
      this.acrobatPivot.position.y = Math.sin(t * Math.PI) * 0.68;
    } else {
      this.acrobatPivot.rotation.z = 0;
      this.acrobatPivot.position.y = 0;
    }

    // 6. Inversión acrobática arriba / abajo
    this.targetFlipAngle = isFlipped ? Math.PI : 0;
    this.currentFlipAngle = THREE.MathUtils.lerp(this.currentFlipAngle, this.targetFlipAngle, dt * 18);
    this.flipPivot.rotation.x = this.currentFlipAngle;

    // 7. Auras de Escudo y Furia Shinobi
    if (hasShield || isInvulnerable) {
      this.shieldMesh.material.opacity = 0.36 + Math.sin(this.animTimer * 0.9) * 0.15;
      this.shieldMesh.rotation.y += dt * 2.6;
      this.shieldMesh.material.color.setHex(isInvulnerable ? 0xfacc15 : 0x00f5d4);
    } else {
      this.shieldMesh.material.opacity = 0;
    }

    if (furyActive) {
      this.furyRing.material.opacity = 0.68 + Math.sin(this.animTimer * 1.4) * 0.25;
      this.furyRing.rotation.z += dt * 4.8;
      this.bladeMat.emissiveIntensity = 0.98;
    } else {
      this.furyRing.material.opacity = 0;
      this.bladeMat.emissiveIntensity = 0.24;
    }

    // 8. Actualizar Ribbon Trail 3D
    this._updateTrail(gamePhase === 'walking' || this.slashTimer > 0, isFlipped, furyActive);

    return { footstepTriggered };
  }

  _updateTrail(active, isFlipped, furyActive) {
    if (!active) {
      this.trailMat.opacity = Math.max(0, this.trailMat.opacity - 0.08);
      if (this.trailMat.opacity <= 0.01) this.trailHistory = [];
      return;
    }

    const yCenter = this.mesh.position.y + (isFlipped ? -0.85 : 0.95) + this.acrobatPivot.position.y;
    const halfH = furyActive || this.slashTimer > 0 ? 0.44 : 0.25;
    this.trailHistory.unshift({
      x: this.mesh.position.x - 0.16,
      yTop: yCenter + halfH,
      yBot: yCenter - halfH,
      z: this.mesh.position.z - 0.05,
    });
    if (this.trailHistory.length > this.trailCount) {
      this.trailHistory.pop();
    }

    if (this.trailHistory.length < 2) return;
    const pos = this.trailMesh.geometry.attributes.position.array;
    for (let i = 0; i < this.trailCount; i++) {
      const sample = this.trailHistory[Math.min(i, this.trailHistory.length - 1)];
      const taper = 1 - i / this.trailCount;
      const midY = (sample.yTop + sample.yBot) * 0.5;
      const h = (sample.yTop - sample.yBot) * 0.5 * taper;

      const idx = i * 6;
      pos[idx] = sample.x;
      pos[idx + 1] = midY + h;
      pos[idx + 2] = sample.z;

      pos[idx + 3] = sample.x;
      pos[idx + 4] = midY - h;
      pos[idx + 5] = sample.z;
    }
    this.trailMesh.geometry.attributes.position.needsUpdate = true;
    this.trailMat.opacity = furyActive ? 0.62 : 0.35;
  }

  destroy() {
    this.scene.remove(this.mesh);
    this.scene.remove(this.trailMesh);
  }
}
