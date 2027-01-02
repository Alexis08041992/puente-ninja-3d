/**
 * gameplay.js — Motor lógico puro y determinista de mecánicas v3.0:
 * - Aterrizajes normales, Perfectos, Furia y Salvada Acrobática al límite (Coyote Save)
 * - Combate Iaijutsu + Corte Crítico Issen (parry de último instante con doble premio)
 * - Amenazas dinámicas por carril, alerta temprana de impacto bajo puente y progresión del Dojo
 * - Desacoplado del DOM/WebGL para ejecución directa de pruebas unitarias en Node.js
 */

import { PHYSICS, MISSION_TEMPLATES, DOJO_RANKS, NINJA_SKINS } from './config.js';

export function evaluateStickLanding({
  stickStartX,
  stickLength,
  platformX,
  platformWidth,
  furyActive = false,
  isPrecisionPillar = false,
  allowCoyoteSave = false,
}) {
  const stickEndX = stickStartX + stickLength;
  const rightEdgeX = platformX + platformWidth;
  const centerX = platformX + platformWidth * 0.5;
  const baseRadius = furyActive ? PHYSICS.PERFECT_RADIUS_FURY : PHYSICS.PERFECT_RADIUS;
  const effectiveRadius = isPrecisionPillar ? baseRadius * 0.85 : baseRadius;

  const directHit = stickEndX >= platformX && stickEndX <= rightEdgeX;
  const shortGap = platformX - stickEndX;
  const isCoyoteSave =
    !directHit && allowCoyoteSave && shortGap > 0 && shortGap <= PHYSICS.COYOTE_SAVE_MARGIN;

  const isSuccess = directHit || isCoyoteSave;
  const distToCenter = Math.abs(stickEndX - centerX);
  const isPerfect = directHit && distToCenter <= effectiveRadius;

  return {
    stickEndX,
    centerX,
    distToCenter,
    isSuccess,
    isPerfect,
    isCoyoteSave,
  };
}

export function computeLandingPoints({
  isPerfect,
  comboStreak,
  isMovingPillar = false,
  isPrecisionPillar = false,
  doublePowerup = false,
  furyActive = false,
}) {
  let pts = 1;
  if (isPerfect) {
    pts = 2 + Math.min(comboStreak, 5) * 2;
  }
  if (isMovingPillar) pts += 2;
  if (isPrecisionPillar && isPerfect) pts += 3;

  let mult = 1;
  if (doublePowerup) mult *= 2;
  if (furyActive) mult *= 2;

  return pts * mult;
}

export function updateFuryMeter(currentFury, deltaGain) {
  const next = Math.max(0, Math.min(100, currentFury + deltaGain));
  return {
    fury: next,
    readyToTrigger: next >= 100,
  };
}

/**
 * Evalúa la interacción entre el ninja y un obstáculo en el puente:
 * - oni_orb: se destruye con Katana; si se corta dentro de ISSEN_RANGE (< 0.92 m) sin auto-Furia,
 *            otorga un Corte Crítico ISSEN con bonificación superior y +55% de Chakra.
 * - shuriken_trap (estático, patrullero u oscilante): se esquiva en el carril opuesto o se destruye en Furia.
 */
export function evaluateObstacleInteraction({
  heroX,
  isFlipped,
  slashActive,
  furyActive,
  obstacle,
}) {
  if (obstacle.resolved) return { action: 'none' };

  const dx = obstacle.x - heroX;
  const absDx = Math.abs(dx);
  const sameLane = Boolean(obstacle.isUnder) === Boolean(isFlipped);

  if (obstacle.kind === 'oni_orb') {
    if ((slashActive || furyActive) && sameLane && dx >= -0.55 && dx <= PHYSICS.SLASH_RANGE) {
      const isIssen = !furyActive && slashActive && dx >= -0.25 && dx <= PHYSICS.ISSEN_RANGE;
      return {
        action: 'slashed',
        isIssen,
        bonusPoints: isIssen ? 7 : furyActive ? 6 : 3,
        furyGain: isIssen ? 55 : 34,
      };
    }
    if (sameLane && absDx <= 0.46) {
      return { action: 'hit' };
    }
  } else if (obstacle.kind === 'shuriken_trap') {
    if (furyActive && sameLane && absDx <= 1.25) {
      return { action: 'slashed', isIssen: false, bonusPoints: 4, furyGain: 0 };
    }
    if (sameLane && absDx <= 0.48) {
      return { action: 'hit' };
    }
    if (!sameLane && dx < -0.55 && !obstacle.dodgedCounted) {
      return { action: 'dodged', furyGain: 14 };
    }
  }

  return { action: 'none' };
}

/**
 * Detecta si el jugador corre boca abajo cerca del muro del siguiente pilar para avisarle a tiempo.
 */
export function evaluateUnderWallWarning({ heroX, isFlipped, nextPlatformX }) {
  if (!isFlipped) return false;
  const remaining = nextPlatformX - heroX;
  return remaining > 0.18 && remaining <= PHYSICS.UNDER_WALL_WARN_DIST;
}

/**
 * Calcula el rango actual del Dojo Shinobi según el mejor puntaje histórico.
 */
export function getDojoRank(highScore = 0) {
  let current = DOJO_RANKS[0];
  let next = null;
  for (let i = 0; i < DOJO_RANKS.length; i++) {
    if (highScore >= DOJO_RANKS[i].minScore) {
      current = DOJO_RANKS[i];
      next = DOJO_RANKS[i + 1] || null;
    }
  }
  return { current, next };
}

export function tryUnlockSkin(skinKey, cherryBank, unlockedList = []) {
  const skin = NINJA_SKINS[skinKey];
  if (!skin) return { ok: false, reason: 'invalid', remainingBank: cherryBank, unlocked: unlockedList };
  const cost = skin.cost || 0;
  if (cost === 0 || unlockedList.includes(skinKey)) {
    return { ok: true, alreadyUnlocked: true, remainingBank: cherryBank, unlocked: unlockedList };
  }
  if (cherryBank < cost) {
    return { ok: false, reason: 'insufficient', needed: cost - cherryBank, remainingBank: cherryBank, unlocked: unlockedList };
  }
  return {
    ok: true,
    alreadyUnlocked: false,
    remainingBank: cherryBank - cost,
    unlocked: [...unlockedList, skinKey],
  };
}

export function createMission(index = 0) {
  const tpl = MISSION_TEMPLATES[index % MISSION_TEMPLATES.length];
  return {
    index,
    type: tpl.type,
    target: tpl.target,
    progress: 0,
    reward: tpl.reward,
    label: tpl.label,
    completed: false,
  };
}

export function advanceMission(mission, eventType, value = 1) {
  if (!mission || mission.completed) return { completedNow: false, mission };

  if (eventType === 'combo' && mission.type === 'combo') {
    mission.progress = Math.max(mission.progress, value);
  } else if (mission.type === eventType) {
    mission.progress = Math.min(mission.target, mission.progress + value);
  } else {
    return { completedNow: false, mission };
  }

  if (mission.progress >= mission.target) {
    mission.progress = mission.target;
    mission.completed = true;
    return { completedNow: true, reward: mission.reward, mission };
  }
  return { completedNow: false, mission };
}
