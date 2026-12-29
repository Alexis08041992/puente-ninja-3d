/**
 * gameplay.js — Motor lógico puro y determinista de mecánicas v2.0
 * (Aterrizajes, pilares móviles, Furia Shinobi, corte Iaijutsu y misiones dinámicas;
 * desacoplado del DOM/WebGL para permitir pruebas unitarias directas en Node.js).
 */

import { PHYSICS, MISSION_TEMPLATES } from './config.js';

export function evaluateStickLanding({
  stickStartX,
  stickLength,
  platformX,
  platformWidth,
  furyActive = false,
  isPrecisionPillar = false,
}) {
  const stickEndX = stickStartX + stickLength;
  const rightEdgeX = platformX + platformWidth;
  const centerX = platformX + platformWidth * 0.5;
  const baseRadius = furyActive ? PHYSICS.PERFECT_RADIUS_FURY : PHYSICS.PERFECT_RADIUS;
  const effectiveRadius = isPrecisionPillar ? baseRadius * 0.85 : baseRadius;

  const isSuccess = stickEndX >= platformX && stickEndX <= rightEdgeX;
  const distToCenter = Math.abs(stickEndX - centerX);
  const isPerfect = isSuccess && distToCenter <= effectiveRadius;

  return {
    stickEndX,
    centerX,
    distToCenter,
    isSuccess,
    isPerfect,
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
 * - oni_orb: se destruye si el jugador ejecutó corte (slashActive) o está en Modo Furia;
 *            si choca en el mismo carril (arriba/abajo) sin cortar, daña al ninja.
 * - shuriken_trap: debe esquivarse en el carril opuesto; en Modo Furia también se destruye.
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

  // Ventana adelantada de corte con Katana (Iaijutsu)
  if (obstacle.kind === 'oni_orb') {
    if ((slashActive || furyActive) && sameLane && dx >= -0.55 && dx <= PHYSICS.SLASH_RANGE) {
      return { action: 'slashed', bonusPoints: furyActive ? 6 : 3, furyGain: 34 };
    }
    if (sameLane && absDx <= 0.46) {
      return { action: 'hit' };
    }
  } else if (obstacle.kind === 'shuriken_trap') {
    if (furyActive && sameLane && absDx <= 1.25) {
      return { action: 'slashed', bonusPoints: 4, furyGain: 0 };
    }
    if (sameLane && absDx <= 0.48) {
      return { action: 'hit' };
    }
    if (!sameLane && dx < -0.55 && !obstacle.dodgedCounted) {
      return { action: 'dodged', furyGain: 12 };
    }
  }

  return { action: 'none' };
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
