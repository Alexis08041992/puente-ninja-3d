/**
 * geometry.js — Primitivas procedurales orgánicas y texturas Canvas de 0 KB compatibles con Three.js r128:
 * - Cápsulas sin costura, Monte Fuji catenario, cumbres con meseta de apoyo real
 * - Sombrero Ronin Kasa y Katana curva japonesa con punta Kissaki
 * - Texturas procedurales de tablones de cedro, muros de templo/castillo Ishigaki, tejas Kawara y halos de luz
 */

const textureCache = new Map();

export function createCapsuleGeometry(THREE, radius = 0.2, length = 0.5, capSegments = 6, radialSegments = 14) {
  const points = [];
  const half = length * 0.5;

  for (let i = 0; i <= capSegments; i++) {
    const theta = -Math.PI / 2 + (i / capSegments) * (Math.PI / 2);
    points.push(new THREE.Vector2(Math.cos(theta) * radius, -half + Math.sin(theta) * radius));
  }
  for (let i = 0; i <= capSegments; i++) {
    const theta = (i / capSegments) * (Math.PI / 2);
    points.push(new THREE.Vector2(Math.cos(theta) * radius, half + Math.sin(theta) * radius));
  }

  const geom = new THREE.LatheGeometry(points, radialSegments);
  geom.computeVertexNormals();
  return geom;
}

export function createFujiGeometry(THREE, baseRadius = 22, topRadius = 3.2, height = 19, segments = 28) {
  const points = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = topRadius + (baseRadius - topRadius) * Math.pow(1 - t, 1.82);
    points.push(new THREE.Vector2(r, t * height));
  }
  const geom = new THREE.LatheGeometry(points, segments);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Montaña fractal con opción de meseta superior plana (plateauRatio > 0)
 * para que pagodas, Torii y pinos apoyen firmes sin quedar flotando en pendientes.
 */
export function createJaggedMountainGeometry(
  THREE,
  radius = 12,
  height = 15,
  radialSegments = 11,
  seed = 1,
  plateauRatio = 0
) {
  const topR = plateauRatio > 0 ? radius * plateauRatio : 0.05;
  const geom = new THREE.CylinderGeometry(topR, radius, height, radialSegments, 5);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < height * 0.43 && y > -height * 0.48) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x);
      const ridge =
        Math.sin(angle * 3 + seed * 1.7) * 0.16 +
        Math.cos(angle * 5 - seed) * 0.09 +
        Math.sin(y * 0.6 + seed) * 0.05;
      pos.setX(i, x * (1 + ridge));
      pos.setZ(i, z * (1 + ridge));
    }
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Sombrero cónico curvado tradicional japonés (Ronin Kasa / Sugegasa)
 */
export function createKasaHatGeometry(THREE, radius = 0.56, height = 0.24, segments = 20) {
  const points = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = 0.02 + radius * Math.pow(t, 1.12);
    const y = height * (1 - Math.pow(t, 0.82));
    points.push(new THREE.Vector2(r, y));
  }
  const geom = new THREE.LatheGeometry(points, segments);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Hoja de Katana japonesa con curvatura Sori y punta Kissaki biselada
 */
export function createCurvedKatanaGeometry(THREE, length = 0.96) {
  const segs = 8;
  const geom = new THREE.BoxGeometry(0.018, length, 0.055, 1, segs, 1);
  geom.translate(0, length * 0.5, 0);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / length));
    // Curvatura Sori progresiva hacia atrás y afinado de punta Kissaki
    const curveZ = -Math.pow(t, 2.1) * 0.085;
    const z = pos.getZ(i);
    const taper = t > 0.82 ? 1 - ((t - 0.82) / 0.18) * 0.72 : 1;
    pos.setZ(i, z * taper + curveZ);
  }
  geom.computeVertexNormals();
  return geom;
}

export function createSoftParticleTexture(THREE) {
  if (typeof document === 'undefined') return null;
  if (textureCache.has('particle')) return textureCache.get('particle');
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.78)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(32, 32, 28, 19, Math.PI / 5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  textureCache.set('particle', tex);
  return tex;
}

export function createGlowSpriteTexture(THREE) {
  if (typeof document === 'undefined') return null;
  if (textureCache.has('glow')) return textureCache.get('glow');
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.26, 'rgba(255, 245, 215, 0.68)');
  grad.addColorStop(0.62, 'rgba(255, 220, 160, 0.2)');
  grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  textureCache.set('glow', tex);
  return tex;
}

/**
 * Textura de tablones de cedro japonés pulido con vetas y herrajes (base gris cálida multiplicable por color)
 */
export function createCedarWoodTexture(THREE) {
  if (typeof document === 'undefined') return null;
  if (textureCache.has('cedar')) return textureCache.get('cedar');
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#e5d5c3';
  ctx.fillRect(0, 0, 256, 256);

  const planks = 6;
  const ph = 256 / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y0, 256, ph);

    // Vetas suaves longitudinales
    ctx.strokeStyle = 'rgba(95, 62, 36, 0.16)';
    ctx.lineWidth = 1.4;
    for (let g = 0; g < 5; g++) {
      ctx.beginPath();
      const gy = y0 + 6 + g * 7.5;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + ((p + g) % 2 ? 3 : -3), 170, gy - 2, 256, gy + 1);
      ctx.stroke();
    }

    // Junta entre tablones
    ctx.fillStyle = 'rgba(52, 33, 18, 0.42)';
    ctx.fillRect(0, y0, 256, 2);

    // Remaches tradicionales en los extremos
    ctx.fillStyle = 'rgba(70, 48, 28, 0.48)';
    [12, 244].forEach((nx) => {
      ctx.beginPath();
      ctx.arc(nx, y0 + ph * 0.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  textureCache.set('cedar', tex);
  return tex;
}

/**
 * Textura arquitectónica japonesa para el fuste de los pilares:
 * entramado de vigas de templo + mampostería Ishigaki sutil para eliminar el aspecto de caja plana
 */
export function createTempleWallTexture(THREE, style = 'timber') {
  if (typeof document === 'undefined') return null;
  const key = `wall_${style}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Fondo neutro luminoso para teñir limpiamente con material.color del bioma
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#efefef');
  grad.addColorStop(0.45, '#d5d5d5');
  grad.addColorStop(1, '#7a7a7a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  if (style === 'stone' || style === 'obsidian') {
    // Mampostería de castillo japonés Ishigaki
    const rows = 14;
    const rh = 512 / rows;
    ctx.strokeStyle = 'rgba(20, 24, 34, 0.42)';
    ctx.lineWidth = 2.5;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const cols = 3 + (r % 2);
      const cw = 256 / cols;
      const offset = (r % 2) * (cw * 0.45);
      for (let k = -1; k <= cols; k++) {
        const x = k * cw + offset;
        ctx.fillStyle = (r + k) % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
        ctx.strokeRect(x, y, cw, rh);
      }
    }
  } else {
    // Paneles arquitectónicos japoneses con vigas horizontales Nuki y montantes Hashira
    ctx.fillStyle = 'rgba(25, 18, 16, 0.34)';
    [0, 240].forEach((vx) => ctx.fillRect(vx, 0, 16, 512));
    ctx.fillRect(121, 0, 14, 512);

    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = 'rgba(22, 16, 14, 0.38)';
      ctx.fillRect(0, y, 256, 10);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(18, y + 14, 98, 42);
      ctx.fillRect(140, y + 14, 98, 42);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Textura acanalada para aleros de tejas japonesas Kawara
 */
export function createKawaraTileTexture(THREE) {
  if (typeof document === 'undefined') return null;
  if (textureCache.has('kawara')) return textureCache.get('kawara');
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4d8e0';
  ctx.fillRect(0, 0, 256, 64);

  for (let x = 0; x < 256; x += 16) {
    const g = ctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 16, 64);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0, 48, 256, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  textureCache.set('kawara', tex);
  return tex;
}
