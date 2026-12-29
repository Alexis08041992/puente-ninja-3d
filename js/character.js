/**
 * character.js — Shinobi 3D articulado con rig jerárquico (cadera/rodilla/hombro/codo),
 * física de cinta de 7 nodos, Katana con arco Iaijutsu y estela ribbon 3D.
 */

import { NINJA_SKINS } from './config.js';
import { createCapsuleGeometry } from './geometry.js';

export class NinjaHero3D {
  constructor(THREE, scene, skinKey = 'rojo') {
    this.THREE = THREE;
    this.scene = scene;
    this.mesh = new THREE.Group();

    this.flipPivot = new THREE.Group();
    this.flipPivot.position.y = 0.92;
    this.mesh.add(this.flipPivot);

    this.root = new THREE.Group();
    this.root.position.y = -0.92;
    this.root.rotation.y = Math.PI / 2;
    this.flipPivot.add(this.root);

    const skin = NINJA_SKINS[skinKey] || NINJA_SKINS.rojo;

    // Materiales PBR estilizados
    this.suitMat = new THREE.MeshStandardMaterial({ color: skin.suit, roughness: 0.45, metalness: 0.08 });
    this.armorMat = new THREE.MeshStandardMaterial({ color: skin.armor, roughness: 0.38, metalness: 0.28 });
    this.skinMat = new THREE.MeshStandardMaterial({ color: 0xffd7b5, roughness: 0.55 });
    this.ribbonMat = new THREE.MeshStandardMaterial({
      color: skin.headband,
      roughness: 0.32,
      side: THREE.DoubleSide,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: skin.accent,
      emissive: skin.accent,
      emissiveIntensity: 0.22,
      roughness: 0.35,
    });
    this.eyesMat = new THREE.MeshBasicMaterial({ color: skin.eyes });
    this.goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
    this.bladeMat = new THREE.MeshStandardMaterial({
      color: skin.blade,
      emissive: skin.slashColor,
      emissiveIntensity: 0.18,
      metalness: 0.92,
      roughness: 0.12,
    });

    this._buildRig();
    this._buildSlashArc(skin);
    this._buildTrail(skin);

    this.animTimer = 0;
    this.chargeRatio = 0;
    this.slashTimer = 0;
    this.furyActive = false;
    this.targetFlipAngle = 0;
    this.currentFlipAngle = 0;

    scene.add(this.mesh);
    scene.add(this.trailMesh);
  }

  _buildRig() {
    const THREE = this.THREE;

    // Pelvis / Raíz corporal
    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 0.78;
    this.root.add(this.pelvis);

    const hipMesh = new THREE.Mesh(createCapsuleGeometry(THREE, 0.21, 0.14, 5, 12), this.armorMat);
    hipMesh.castShadow = true;
    this.pelvis.add(hipMesh);

    // Torso articulado con chaleco Haori y faja Obi
    this.torsoPivot = new THREE.Group();
    this.torsoPivot.position.y = 0.08;
    this.pelvis.add(this.torsoPivot);

    const chest = new THREE.Mesh(createCapsuleGeometry(THREE, 0.25, 0.42, 6, 14), this.suitMat);
    chest.position.y = 0.28;
    chest.scale.set(1.08, 1, 0.82);
    chest.castShadow = true;
    this.torsoPivot.add(chest);

    // Pechera de cuero/armadura ligera shinobi
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.36, 8), this.armorMat);
    vest.position.y = 0.31;
    vest.scale.set(1.06, 1, 0.8);
    vest.castShadow = true;
    this.torsoPivot.add(vest);

    // Faja Obi + detalles dorados
    const obi = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.26, 0.13, 12), this.accentMat);
    obi.position.y = 0.09;
    obi.scale.set(1.06, 1, 0.84);
    this.torsoPivot.add(obi);

    // Vaina (Saya) cruzada en la cintura izquierda
    const sayaGroup = new THREE.Group();
    sayaGroup.position.set(-0.24, 0.12, -0.06);
    sayaGroup.rotation.x = -0.52;
    sayaGroup.rotation.z = 0.14;
    const saya = new THREE.Mesh(createCapsuleGeometry(THREE, 0.036, 0.92, 4, 8), this.armorMat);
    sayaGroup.add(saya);
    const sayaRing = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.08, 8), this.goldMat);
    sayaRing.position.y = 0.32;
    sayaGroup.add(sayaRing);
    this.pelvis.add(sayaGroup);

    // Cabeza esculpida con capucha, máscara y cinta física de 7 nodos
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.68;
    this.torsoPivot.add(this.headGroup);

    const skull = new THREE.Mesh(createCapsuleGeometry(THREE, 0.27, 0.14, 7, 16), this.suitMat);
    skull.position.y = 0.22;
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Visor de piel y ojos expresivos
    const visor = new THREE.Mesh(createCapsuleGeometry(THREE, 0.09, 0.24, 5, 10), this.skinMat);
    visor.rotation.z = Math.PI / 2;
    visor.position.set(0, 0.24, 0.2);
    visor.scale.set(1, 1, 0.6);
    this.headGroup.add(visor);

    const eyeGeom = new THREE.BoxGeometry(0.095, 0.042, 0.05);
    this.leftEye = new THREE.Mesh(eyeGeom, this.eyesMat);
    this.leftEye.position.set(-0.095, 0.245, 0.265);
    this.leftEye.rotation.z = -0.12;
    this.headGroup.add(this.leftEye);

    this.rightEye = new THREE.Mesh(eyeGeom, this.eyesMat);
    this.rightEye.position.set(0.095, 0.245, 0.265);
    this.rightEye.rotation.z = 0.12;
    this.headGroup.add(this.rightEye);

    // Máscara inferior biselada
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.18, 10), this.armorMat);
    mask.position.set(0, 0.13, 0.04);
    this.headGroup.add(mask);

    // Placa Hitai-ate metálica en la frente
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.282, 0.282, 0.085, 16), this.ribbonMat);
    band.position.y = 0.31;
    this.headGroup.add(band);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.045), this.goldMat);
    plate.position.set(0, 0.31, 0.27);
    this.headGroup.add(plate);

    // Cinta física articulada en cadena (7 eslabones encadenados)
    this.ribbonJoints = [];
    let parentRibbon = this.headGroup;
    for (let i = 0; i < 7; i++) {
      const joint = new THREE.Group();
      joint.position.set(0, i === 0 ? 0.3 : 0, i === 0 ? -0.27 : -0.14);
      const segWidth = Math.max(0.05, 0.12 - i * 0.009);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(segWidth, 0.028, 0.15), this.ribbonMat);
      seg.position.z = -0.07;
      joint.add(seg);
      parentRibbon.add(joint);
      parentRibbon = joint;
      this.ribbonJoints.push(joint);
    }

    // Hombreras (Sode) y Brazos con Codos articulados
    this.leftArm = this._createLimbArm(-1);
    this.rightArm = this._createLimbArm(1);
    this.torsoPivot.add(this.leftArm.shoulder);
    this.torsoPivot.add(this.rightArm.shoulder);

    // Katana empuñada en la mano derecha
    this.katanaPivot = new THREE.Group();
    this.katanaPivot.position.set(0, -0.25, 0.04);
    this.katanaPivot.rotation.x = Math.PI / 2.2;
    this.rightArm.elbow.add(this.katanaPivot);

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 8), this.armorMat);
    this.katanaPivot.add(hilt);

    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.024, 10), this.goldMat);
    tsuba.position.y = 0.12;
    this.katanaPivot.add(tsuba);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.88, 0.052), this.bladeMat);
    blade.position.y = 0.56;
    blade.castShadow = true;
    this.katanaPivot.add(blade);

    // Piernas con Cadera + Rodilla + Tabi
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
      new THREE.RingGeometry(0.55, 0.76, 24),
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

  _createLimbArm(side) {
    const THREE = this.THREE;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.34, 0.52, 0);

    // Hombrera Sode laminada
    const sode = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.24), this.armorMat);
    sode.position.set(side * 0.04, 0.02, 0);
    sode.rotation.z = -side * 0.32;
    shoulder.add(sode);

    const upper = new THREE.Mesh(createCapsuleGeometry(THREE, 0.075, 0.2, 4, 10), this.suitMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    shoulder.add(elbow);

    // Brazalete Kote
    const forearm = new THREE.Mesh(createCapsuleGeometry(THREE, 0.068, 0.2, 4, 10), this.armorMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), this.skinMat);
    hand.position.y = -0.25;
    elbow.add(hand);

    return { shoulder, elbow };
  }

  _createLimbLeg(side) {
    const THREE = this.THREE;
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, -0.05, 0);

    const thigh = new THREE.Mesh(createCapsuleGeometry(THREE, 0.095, 0.24, 4, 10), this.suitMat);
    thigh.position.y = -0.16;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.33;
    hip.add(knee);

    const shin = new THREE.Mesh(createCapsuleGeometry(THREE, 0.078, 0.24, 4, 10), this.armorMat);
    shin.position.y = -0.16;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.24), this.armorMat);
    foot.position.set(0, -0.34, 0.05);
    foot.castShadow = true;
    knee.add(foot);

    return { hip, knee };
  }

  _buildSlashArc(skin) {
    const THREE = this.THREE;
    const arcGeom = new THREE.RingGeometry(0.62, 1.35, 20, 1, -Math.PI * 0.45, Math.PI * 0.95);
    this.slashMat = new THREE.MeshBasicMaterial({
      color: skin.slashColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    this.slashArc = new THREE.Mesh(arcGeom, this.slashMat);
    this.slashArc.position.set(0.55, 0.95, 0);
    this.slashArc.rotation.y = 0.15;
    this.flipPivot.add(this.slashArc);
  }

  _buildTrail(skin) {
    const THREE = this.THREE;
    this.trailCount = 14;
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
  }

  triggerSlash() {
    this.slashTimer = 0.24;
    this.slashArc.rotation.z = (Math.random() - 0.5) * 0.45;
  }

  setPosition(x, y, z = 0) {
    this.mesh.position.set(x, y, z);
    this.trailHistory = [];
  }

  resetRotation() {
    this.currentFlipAngle = 0;
    this.targetFlipAngle = 0;
    this.flipPivot.rotation.x = 0;
    this.mesh.rotation.set(0, 0, 0);
    this.slashTimer = 0;
    this.slashMat.opacity = 0;
  }

  update(dt, state) {
    const {
      gamePhase,
      isFlipped,
      chargeRatio = 0,
      furyActive = false,
      hasShield = false,
      isInvulnerable = false,
    } = state;

    const THREE = this.THREE;
    const speedFactor = furyActive ? 1.38 : 1.0;
    this.animTimer += dt * 13.5 * speedFactor;

    // 1. Onda cinemática suave en los 7 eslabones de la cinta
    const windStrength = gamePhase === 'walking' ? (furyActive ? 0.36 : 0.26) : 0.12;
    for (let i = 0; i < this.ribbonJoints.length; i++) {
      const j = this.ribbonJoints[i];
      j.rotation.x =
        (gamePhase === 'walking' ? 0.12 : -0.03) +
        Math.sin(this.animTimer * 0.9 - i * 0.75) * windStrength * (0.4 + i * 0.11);
      j.rotation.y = Math.cos(this.animTimer * 0.65 - i * 0.6) * windStrength * 0.45;
    }

    // 2. Posturas articuladas por fase de juego
    if (gamePhase === 'walking') {
      const cycle = this.animTimer * 1.15;
      const stride = Math.sin(cycle);
      const opp = Math.sin(cycle + Math.PI);

      // Inclinación aerodinámica Shinobi hacia adelante
      this.torsoPivot.rotation.x = furyActive ? 0.56 : 0.38;
      this.headGroup.rotation.x = furyActive ? -0.35 : -0.22;
      this.pelvis.position.y = 0.76 + Math.abs(Math.cos(cycle)) * 0.08;

      // Piernas con flexión real de rodilla en el recobro
      this.leftLeg.hip.rotation.x = stride * 0.92;
      this.leftLeg.knee.rotation.x = Math.max(0, -Math.cos(cycle) * 1.15);

      this.rightLeg.hip.rotation.x = opp * 0.92;
      this.rightLeg.knee.rotation.x = Math.max(0, -Math.cos(cycle + Math.PI) * 1.15);

      if (furyActive && this.slashTimer <= 0) {
        // Sprint Shinobi clásico con brazos proyectados hacia atrás
        this.leftArm.shoulder.rotation.x = 1.15 + Math.sin(cycle * 2) * 0.08;
        this.leftArm.elbow.rotation.x = -0.25;
        this.rightArm.shoulder.rotation.x = 1.05 + Math.cos(cycle * 2) * 0.08;
        this.rightArm.elbow.rotation.x = -0.35;
      } else if (this.slashTimer <= 0) {
        // Carrera atlética con katana lista al costado
        this.leftArm.shoulder.rotation.x = opp * 0.85;
        this.leftArm.elbow.rotation.x = -0.55;
        this.rightArm.shoulder.rotation.x = 0.32 + stride * 0.28;
        this.rightArm.elbow.rotation.x = -0.45;
      }
    } else if (gamePhase === 'stretching') {
      // Postura de canalización de energía (se agacha y proyecta chakra)
      const c = Math.min(1, chargeRatio);
      const tremor = Math.sin(this.animTimer * 2.8) * 0.015 * c;
      this.pelvis.position.y = 0.74 - c * 0.14 + tremor;
      this.torsoPivot.rotation.x = 0.24 + c * 0.22;
      this.headGroup.rotation.x = -0.15;

      this.leftLeg.hip.rotation.x = -0.32 - c * 0.28;
      this.leftLeg.knee.rotation.x = 0.55 + c * 0.35;
      this.rightLeg.hip.rotation.x = 0.22;
      this.rightLeg.knee.rotation.x = 0.32 + c * 0.25;

      this.leftArm.shoulder.rotation.x = -1.15 - c * 0.25;
      this.leftArm.elbow.rotation.x = -0.35;
      this.rightArm.shoulder.rotation.x = -0.45;
      this.rightArm.elbow.rotation.x = -0.85;
    } else if (gamePhase === 'falling_hero') {
      this.mesh.rotation.z -= dt * 7.2;
      this.mesh.rotation.x += dt * 3.5;
    } else {
      // Guardia Shinobi viva respirando
      const breath = Math.sin(this.animTimer * 0.24);
      this.pelvis.position.y = 0.76 + breath * 0.025;
      this.torsoPivot.rotation.x = 0.1 + breath * 0.03;
      this.headGroup.rotation.x = -0.05;

      this.leftLeg.hip.rotation.x = -0.14;
      this.leftLeg.knee.rotation.x = 0.22;
      this.rightLeg.hip.rotation.x = 0.12;
      this.rightLeg.knee.rotation.x = 0.16;

      if (this.slashTimer <= 0) {
        this.leftArm.shoulder.rotation.x = 0.18;
        this.leftArm.elbow.rotation.x = -0.48;
        this.rightArm.shoulder.rotation.x = 0.26 + breath * 0.04;
        this.rightArm.elbow.rotation.x = -0.62;
      }
    }

    // 3. Animación de Corte Relámpago Iaijutsu
    if (this.slashTimer > 0) {
      this.slashTimer -= dt;
      const p = Math.max(0, this.slashTimer / 0.24);
      this.rightArm.shoulder.rotation.x = -1.35 + (1 - p) * 2.1;
      this.rightArm.shoulder.rotation.z = -0.45;
      this.rightArm.elbow.rotation.x = -0.2;
      this.torsoPivot.rotation.y = (p - 0.5) * 0.75;

      this.slashMat.opacity = Math.sin(p * Math.PI) * 0.92;
      this.slashArc.scale.setScalar(0.85 + (1 - p) * 0.45);
    } else {
      this.rightArm.shoulder.rotation.z = 0;
      this.torsoPivot.rotation.y = THREE.MathUtils.lerp(this.torsoPivot.rotation.y, 0, dt * 12);
      this.slashMat.opacity = 0;
    }

    // 4. Inversión acrobática arriba / abajo
    this.targetFlipAngle = isFlipped ? Math.PI : 0;
    this.currentFlipAngle = THREE.MathUtils.lerp(this.currentFlipAngle, this.targetFlipAngle, dt * 18);
    this.flipPivot.rotation.x = this.currentFlipAngle;

    // 5. Auras de Escudo y Furia Shinobi
    if (hasShield || isInvulnerable) {
      this.shieldMesh.material.opacity = 0.36 + Math.sin(this.animTimer * 0.9) * 0.15;
      this.shieldMesh.rotation.y += dt * 2.6;
      this.shieldMesh.material.color.setHex(isInvulnerable ? 0xfacc15 : 0x00f5d4);
    } else {
      this.shieldMesh.material.opacity = 0;
    }

    if (furyActive) {
      this.furyRing.material.opacity = 0.65 + Math.sin(this.animTimer * 1.4) * 0.25;
      this.furyRing.rotation.z += dt * 4.5;
      this.bladeMat.emissiveIntensity = 0.95;
    } else {
      this.furyRing.material.opacity = 0;
      this.bladeMat.emissiveIntensity = 0.18;
    }

    // 6. Actualizar Ribbon Trail 3D
    this._updateTrail(gamePhase === 'walking' || this.slashTimer > 0, isFlipped, furyActive);
  }

  _updateTrail(active, isFlipped, furyActive) {
    if (!active) {
      this.trailMat.opacity = Math.max(0, this.trailMat.opacity - 0.08);
      if (this.trailMat.opacity <= 0.01) this.trailHistory = [];
      return;
    }

    const yCenter = this.mesh.position.y + (isFlipped ? -0.85 : 0.95);
    const halfH = furyActive ? 0.42 : 0.24;
    this.trailHistory.unshift({
      x: this.mesh.position.x - 0.18,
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
    this.trailMat.opacity = furyActive ? 0.58 : 0.32;
  }

  destroy() {
    this.scene.remove(this.mesh);
    this.scene.remove(this.trailMesh);
  }
}
