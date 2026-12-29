/**
 * geometry.js — Primitivas procedurales orgánicas compatibles con Three.js r128
 * (incluye cápsulas sin costura por revolución, Monte Fuji catenario y texturas Canvas suaves)
 */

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
    // Perfil cóncavo volcánico auténtico del Monte Fuji
    const r = topRadius + (baseRadius - topRadius) * Math.pow(1 - t, 1.82);
    points.push(new THREE.Vector2(r, t * height));
  }
  const geom = new THREE.LatheGeometry(points, segments);
  geom.computeVertexNormals();
  return geom;
}

export function createJaggedMountainGeometry(THREE, radius = 12, height = 15, radialSegments = 9, seed = 1) {
  const geom = new THREE.ConeGeometry(radius, height, radialSegments, 4);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < height * 0.44 && y > -height * 0.48) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x);
      const ridge = Math.sin(angle * 3 + seed * 1.7) * 0.16 + Math.cos(angle * 5 - seed) * 0.09;
      pos.setX(i, x * (1 + ridge));
      pos.setZ(i, z * (1 + ridge));
    }
  }
  geom.computeVertexNormals();
  return geom;
}

export function createSoftParticleTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(32, 32, 28, 20, Math.PI / 5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
