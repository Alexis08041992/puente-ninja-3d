/**
 * main.js — Orquestador principal de Desafío del Puente Ninja 3D v3.0 (Edición Maestro Shinobi)
 */

import { BIOMES, NINJA_SKINS, PHYSICS } from './config.js';
import { NinjaHero3D } from './character.js';
import {
  ScenicEnvironment3D,
  Platform3D,
  Stick3D,
  Obstacle3D,
  Collectible3D,
  VFXSystem,
} from './world.js';
import { ShinobiAudioEngine } from './audio.js';
import {
  evaluateStickLanding,
  computeLandingPoints,
  updateFuryMeter,
  evaluateObstacleInteraction,
  evaluateUnderWallWarning,
  getDojoRank,
  tryUnlockSkin,
  createMission,
  advanceMission,
} from './gameplay.js';

const HIGH_SCORE_KEY = 'ninjaBridgeHighScore';
const CHERRY_BANK_KEY = 'ninjaBridgeCherryBank';
const UNLOCKED_SKINS_KEY = 'ninjaBridgeUnlockedSkins';
const SELECTED_SKIN_KEY = 'ninjaBridgeSelectedSkin';

function readIntStorage(key, fallback = 0) {
  try {
    return parseInt(window.localStorage.getItem(key) || String(fallback), 10) || fallback;
  } catch (_) {
    return fallback;
  }
}

function writeStorage(key, val) {
  try {
    window.localStorage.setItem(key, String(val));
  } catch (_) {}
}

function readUnlockedSkins() {
  try {
    const raw = window.localStorage.getItem(UNLOCKED_SKINS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function persistUnlockedSkins(list) {
  try {
    window.localStorage.setItem(UNLOCKED_SKINS_KEY, JSON.stringify(list));
  } catch (_) {}
}

window.addEventListener('DOMContentLoaded', () => {
  const THREE = window.THREE;
  if (!THREE) return;

  // --- Referencias DOM ---
  const container = document.getElementById('game-container');
  const canvas = document.getElementById('game-canvas');
  const issenFlashEl = document.getElementById('issen-flash');
  const scoreEl = document.getElementById('score');
  const comboEl = document.getElementById('combo-text');
  const perfectEl = document.getElementById('perfect-text');
  const substitutionEl = document.getElementById('substitution-text');
  const wallWarningEl = document.getElementById('wall-warning-pill');
  const powerupToast = document.getElementById('powerup-notification');
  const activePowerupBar = document.getElementById('active-powerup-bar');
  const activePowerupIcon = document.getElementById('active-powerup-icon');
  const activePowerupName = document.getElementById('active-powerup-name');
  const activePowerupFill = document.getElementById('active-powerup-timer-fill');
  const instructionsEl = document.getElementById('instructions');
  const progressFill = document.getElementById('progress-fill');
  const progressText = document.getElementById('progress-target-text');
  const levelUpBanner = document.getElementById('level-up-banner');
  const biomeAnnounce = document.getElementById('new-biome-announcement');
  const levelNumEl = document.getElementById('level-number');
  const biomeNameEl = document.getElementById('biome-name');
  const gemsEl = document.getElementById('gems-count');

  const furyWrap = document.getElementById('fury-bar-wrap');
  const furyFill = document.getElementById('fury-fill');
  const furyLabel = document.getElementById('fury-label');
  const missionChip = document.getElementById('mission-chip');
  const missionText = document.getElementById('mission-text');
  const slashButton = document.getElementById('slash-button');
  const slashStateLabel = document.getElementById('slash-state-label');
  const slashSubLabel = document.getElementById('slash-sub-label');
  let shownIdleSlashHint = false;

  const startScreen = document.getElementById('start-screen');
  const gameOverScreen = document.getElementById('game-over-screen');
  const startButton = document.getElementById('start-button');
  const restartButton = document.getElementById('restart-button');
  const dojoMenuButton = document.getElementById('dojo-menu-button');
  const muteButton = document.getElementById('mute-button');
  const musicButton = document.getElementById('music-button');
  const iconUnmuted = document.getElementById('icon-unmuted');
  const iconMuted = document.getElementById('icon-muted');
  const fullscreenButton = document.getElementById('fullscreen-button');

  const dojoRankIconEl = document.getElementById('dojo-rank-icon');
  const dojoRankNameEl = document.getElementById('dojo-rank-name');
  const cherryBankEl = document.getElementById('cherry-bank-count');
  const skinClanSubtitle = document.getElementById('skin-clan-subtitle');
  const gameoverRankBadge = document.getElementById('gameover-rank-badge');
  const gameoverBankTotal = document.getElementById('gameover-bank-total');

  const finalScoreEl = document.getElementById('final-score');
  const highScoreEl = document.getElementById('high-score');
  const finalLevelEl = document.getElementById('final-level');
  const finalGemsEl = document.getElementById('final-gems');
  const finalPerfectsEl = document.getElementById('final-perfects');
  const finalSlashesEl = document.getElementById('final-slashes');
  const newHighScoreEl = document.getElementById('new-high-score-text');
  const skinButtons = document.querySelectorAll('.skin-btn');
  const lifeHearts = [
    document.getElementById('life-1'),
    document.getElementById('life-2'),
    document.getElementById('life-3'),
  ];

  const isMobile = window.matchMedia('(pointer: coarse)').matches;
  const audio = new ShinobiAudioEngine();

  // --- Estado persistente del Dojo ---
  let highScore = readIntStorage(HIGH_SCORE_KEY, 0);
  let cherryBank = readIntStorage(CHERRY_BANK_KEY, 0);
  let unlockedSkins = readUnlockedSkins();
  let selectedSkin = 'rojo';
  try {
    const savedSkin = window.localStorage.getItem(SELECTED_SKIN_KEY);
    if (savedSkin && NINJA_SKINS[savedSkin]) {
      const cost = NINJA_SKINS[savedSkin].cost || 0;
      if (cost === 0 || unlockedSkins.includes(savedSkin)) selectedSkin = savedSkin;
    }
  } catch (_) {}

  // --- Estado de partida ---
  let gamePhase = 'start';
  let score = 0;
  let level = 1;
  let levelProgress = 0;
  let levelTarget = 6;
  let gemsCollected = 0;
  let perfectCount = 0;
  let slashesCount = 0;
  let issenCount = 0;
  let crossingsCount = 0;
  let comboStreak = 0;
  let lives = 3;
  let stepToggle = false;

  let isPressing = false;
  let isFlipped = false;
  let isCoyoteLanding = false;
  let coyoteVaultTriggered = false;
  let slashWindowTimer = 0;
  let hitStopTimer = 0;
  let isInvulnerable = false;
  let invulnerableTimer = 0;

  let furyMeter = 0;
  let furyActive = false;
  let furyTimeLeft = 0;

  let activePowerup = null;
  let powerupTimeLeft = 0;
  const powerupDuration = 10;
  let toastTimeout = null;

  let currentMission = createMission(0);
  let missionCounter = 0;

  // --- Escena 3D ---
  let scene, camera, renderer, lights;
  let scenicEnv, vfx, hero, currentStick, laserGuideLine;
  let platforms = [];
  let collectibles = [];
  let obstacles = [];
  let screenShake = 0;
  const shakeOffset = new THREE.Vector3();

  function currentBiome() {
    return BIOMES[(level - 1) % BIOMES.length];
  }

  function syncDojoUI() {
    const { current, next } = getDojoRank(highScore);
    if (dojoRankIconEl) dojoRankIconEl.textContent = current.badge;
    if (dojoRankNameEl) {
      dojoRankNameEl.textContent = next
        ? `${current.title} · Próx: ${next.minScore} pts`
        : `${current.title} (Máx)`;
    }
    if (cherryBankEl) cherryBankEl.textContent = String(cherryBank);

    const activeSkinObj = NINJA_SKINS[selectedSkin] || NINJA_SKINS.rojo;
    if (skinClanSubtitle) {
      skinClanSubtitle.textContent = `${activeSkinObj.name} · ${activeSkinObj.clan}`;
    }

    skinButtons.forEach((btn) => {
      const key = btn.dataset.skin;
      const skin = NINJA_SKINS[key];
      if (!skin) return;
      const isUnlocked = (skin.cost || 0) === 0 || unlockedSkins.includes(key);
      btn.classList.toggle('active', key === selectedSkin);
      btn.classList.toggle('locked', !isUnlocked);
      btn.classList.toggle('can-afford', !isUnlocked && cherryBank >= skin.cost);

      const costLabel = btn.querySelector(`[data-cost-label="${key}"]`);
      if (costLabel) {
        costLabel.textContent = isUnlocked ? (key === 'relampago' ? 'Trueno' : 'Cuernos') : `🔒 ${skin.cost} 🍒`;
      }
    });
  }

  function init3D() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const b = BIOMES[0];

    scene = new THREE.Scene();
    const fog = new THREE.FogExp2(b.fog, b.fogDensity);
    scene.fog = fog;

    camera = new THREE.PerspectiveCamera(45, w / h, 0.5, 420);
    updateCameraFraming();

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    const hemi = new THREE.HemisphereLight(b.ambientSky, b.ambientGround, 1.15);
    scene.add(hemi);

    const dir = new THREE.DirectionalLight(b.light, 1.9);
    dir.position.set(10, 22, 15);
    dir.castShadow = true;
    const shadowRes = isMobile ? 512 : 1024;
    dir.shadow.mapSize.set(shadowRes, shadowRes);
    dir.shadow.camera.near = 4;
    dir.shadow.camera.far = 68;
    dir.shadow.camera.left = -16;
    dir.shadow.camera.right = 16;
    dir.shadow.camera.top = 16;
    dir.shadow.camera.bottom = -16;
    dir.shadow.bias = -0.0008;
    scene.add(dir);

    const rim = new THREE.DirectionalLight(b.rimLight, 0.95);
    rim.position.set(-12, 10, -14);
    scene.add(rim);

    lights = { fog, hemi, dir, rim };

    scenicEnv = new ScenicEnvironment3D(THREE, scene);
    vfx = new VFXSystem(THREE, scene);
    createLaserGuide();
    setupPreviewScene();
    syncDojoUI();
  }

  function updateCameraFraming() {
    if (!camera) return;
    const aspect = camera.aspect;
    if (aspect < 0.95) {
      const targetHFOV = 64 * (Math.PI / 180);
      const vFOV = 2 * Math.atan(Math.tan(targetHFOV / 2) / aspect) * (180 / Math.PI);
      camera.fov = Math.min(Math.max(vFOV, 52), 75);
    } else {
      camera.fov = 44;
    }
    camera.updateProjectionMatrix();
  }

  function createLaserGuide() {
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0),
    ]);
    const mat = new THREE.LineDashedMaterial({
      color: 0x00f5d4,
      dashSize: 0.25,
      gapSize: 0.14,
      transparent: true,
      opacity: 0.9,
    });
    laserGuideLine = new THREE.Line(geom, mat);
    laserGuideLine.computeLineDistances();
    laserGuideLine.visible = false;
    scene.add(laserGuideLine);
  }

  function updateLaserGuide() {
    if ((activePowerup !== 'laser' && !furyActive) || gamePhase !== 'stretching' || !platforms[0]) {
      laserGuideLine.visible = false;
      return;
    }
    const startX = platforms[0].rightEdgeX;
    const endX = startX + currentStick.length;
    const arr = laserGuideLine.geometry.attributes.position.array;
    arr[0] = startX;
    arr[1] = 0.04;
    arr[2] = 0;
    arr[3] = endX;
    arr[4] = 0.04;
    arr[5] = 0;
    laserGuideLine.geometry.attributes.position.needsUpdate = true;
    laserGuideLine.computeLineDistances();
    laserGuideLine.visible = true;
  }

  function setupPreviewScene() {
    const b = BIOMES[0];
    const p1 = new Platform3D(THREE, scene, -1.6, 3.4, b);
    const p2 = new Platform3D(THREE, scene, 4.1, 2.8, b);
    platforms.push(p1, p2);

    hero = new NinjaHero3D(THREE, scene, selectedSkin);
    hero.setPosition(p1.rightEdgeX - 0.65, 0, 0);
    currentStick = new Stick3D(THREE, scene, p1.rightEdgeX);

    camera.position.set(1.8, 5.8, 15.2);
    camera.lookAt(2.4, 0.9, 0);
  }

  // --- HUD y Feedback ---
  function triggerHaptic(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
  }

  function triggerIssenScreenFlash() {
    if (!issenFlashEl) return;
    issenFlashEl.classList.remove('active');
    void issenFlashEl.offsetWidth;
    issenFlashEl.classList.add('active');
  }

  function clearTopAlerts(exceptEl) {
    [levelUpBanner, perfectEl, powerupToast, substitutionEl].forEach((el) => {
      if (!el || el === exceptEl) return;
      el.classList.remove('active', 'animate');
    });
  }

  function showToast(icon, text) {
    clearTimeout(toastTimeout);
    if (!levelUpBanner.classList.contains('active')) {
      clearTopAlerts(powerupToast);
      powerupToast.innerHTML = `<span>${icon}</span><span>${text}</span>`;
      powerupToast.classList.add('active');
      toastTimeout = setTimeout(() => powerupToast.classList.remove('active'), 2100);
    }
  }

  function showFloatingBanner(text, colorHex = '#facc15') {
    if (levelUpBanner.classList.contains('active')) return;
    clearTopAlerts(perfectEl);
    perfectEl.textContent = text;
    perfectEl.style.color = colorHex;
    perfectEl.classList.remove('animate');
    void perfectEl.offsetWidth;
    perfectEl.classList.add('animate');
  }

  function hasOniThreatAhead() {
    return obstacles.some(
      (o) => !o.resolved && o.kind === 'oni_orb' && (!hero || (o.x >= hero.mesh.position.x - 0.5 && o.x <= hero.mesh.position.x + 4.2))
    );
  }

  function syncSlashButtonHUD() {
    if (!slashButton) return;
    if (gamePhase === 'start' || gamePhase === 'gameover') {
      slashButton.className = '';
      return;
    }

    const hasOniAhead = obstacles.some(
      (o) => !o.resolved && o.kind === 'oni_orb' && (!hero || o.x >= hero.mesh.position.x - 0.5)
    );
    const inIssenZone = obstacles.some(
      (o) =>
        !o.resolved &&
        o.kind === 'oni_orb' &&
        hero &&
        o.x - hero.mesh.position.x >= -0.2 &&
        o.x - hero.mesh.position.x <= PHYSICS.ISSEN_RANGE
    );
    const isCrossing = gamePhase === 'walking';

    slashButton.classList.add('in-game');
    slashButton.classList.toggle('is-ready', isCrossing);
    slashButton.classList.toggle('has-target', isCrossing && hasOniAhead);

    if (slashStateLabel && slashSubLabel) {
      if (isCrossing && inIssenZone) {
        slashStateLabel.textContent = '¡ISSEN!';
        slashSubLabel.textContent = 'Crítico x2';
      } else if (isCrossing && hasOniAhead) {
        slashStateLabel.textContent = '¡CORTAR!';
        slashSubLabel.textContent = 'Orbe Oni';
      } else if (isCrossing) {
        slashStateLabel.textContent = 'CORTE';
        slashSubLabel.textContent = 'Activa';
      } else if (hasOniAhead) {
        slashStateLabel.textContent = 'KATANA';
        slashSubLabel.textContent = 'Oni al cruzar';
      } else {
        slashStateLabel.textContent = 'KATANA';
        slashSubLabel.textContent = isMobile ? 'Al cruzar' : 'D / Shift';
      }
    }
  }

  function updateLivesHUD() {
    for (let i = 0; i < 3; i++) {
      if (i < lives) {
        lifeHearts[i].classList.add('active');
        lifeHearts[i].classList.remove('lost', 'broken');
      } else {
        lifeHearts[i].classList.remove('active');
        lifeHearts[i].classList.add('lost');
      }
    }
  }

  function updateFuryHUD() {
    if (!furyFill) return;
    const pct = furyActive ? (furyTimeLeft / PHYSICS.FURY_DURATION) * 100 : furyMeter;
    furyFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    furyWrap.classList.toggle('is-fury', furyActive);
    furyLabel.textContent = furyActive ? '🔥 FURIA SHINOBI x2' : `Chakra ${Math.round(furyMeter)}%`;
  }

  function addFury(gain) {
    if (furyActive) return;
    const res = updateFuryMeter(furyMeter, gain);
    furyMeter = res.fury;
    if (res.readyToTrigger) {
      furyActive = true;
      furyTimeLeft = PHYSICS.FURY_DURATION;
      furyMeter = 0;
      audio.setIntensity('fury');
      audio.play('fury');
      showToast('🔥', '¡FURIA SHINOBI: Velocidad, Auto-Corte y Puntos x2!');
      vfx.spawnShockwave(hero.mesh.position.x, 0.1, 0, 0xfacc15);
      screenShake = 12;
      triggerHaptic([35, 25, 55]);
    }
    updateFuryHUD();
  }

  function updateMissionHUD() {
    if (!missionText || !currentMission) return;
    missionText.textContent = `🎯 ${currentMission.label} (${currentMission.progress}/${currentMission.target}) · +${currentMission.reward}`;
  }

  function notifyMissionEvent(type, val = 1) {
    const res = advanceMission(currentMission, type, val);
    updateMissionHUD();
    if (res.completedNow) {
      audio.play('mission');
      missionChip.classList.add('completed');
      showToast('🏆', `¡Misión cumplida! +${res.reward} puntos`);
      addScore(res.reward, false);
      setTimeout(() => {
        missionChip.classList.remove('completed');
        missionCounter++;
        currentMission = createMission(missionCounter);
        updateMissionHUD();
      }, 1300);
    }
  }

  function addScore(pts, countTowardLevel = true) {
    score += pts;
    scoreEl.textContent = String(score);
    scoreEl.classList.add('bump');
    setTimeout(() => scoreEl.classList.remove('bump'), 160);

    if (countTowardLevel) {
      levelProgress += pts;
      checkLevelProgress();
    }
  }

  function checkLevelProgress() {
    const pct = Math.min(100, (levelProgress / levelTarget) * 100);
    progressFill.style.width = `${pct}%`;
    progressText.textContent = `${levelProgress} / ${levelTarget} · Nivel ${level + 1}`;
    if (levelProgress >= levelTarget) {
      level++;
      levelProgress = 0;
      levelTarget = Math.round(7 + level * 3.2);
      const b = currentBiome();
      levelNumEl.textContent = `Nivel ${level}`;
      biomeNameEl.textContent = b.name;
      biomeAnnounce.textContent = `${b.name} · ${b.subtitle}`;
      clearTopAlerts(levelUpBanner);
      levelUpBanner.classList.add('active');
      setTimeout(() => levelUpBanner.classList.remove('active'), 1950);

      scenicEnv.setBiome(b);
      vfx.setBiomeColor(b.particleColor);
      audio.setBiome(b);
      audio.play('levelup');
      checkLevelProgress();
    }
  }

  // --- Generación Procedural de Plataformas, Ítems y Amenazas Dinámicas v3.0 ---
  function spawnNextSegment() {
    const prev = platforms[platforms.length - 1];
    const b = currentBiome();

    const minGap = Math.max(2.0, 2.5 - level * 0.05);
    const maxGap = Math.min(8.5, 4.6 + level * 0.38);
    const gap = minGap + Math.random() * (maxGap - minGap);

    const isPrecision = level >= 2 && crossingsCount > 2 && Math.random() < 0.22;
    const minW = isPrecision ? 1.25 : Math.max(1.45, 2.35 - level * 0.06);
    const maxW = isPrecision ? 1.65 : Math.max(2.4, 3.85 - level * 0.12);
    const width = minW + Math.random() * (maxW - minW);

    const isMoving = !isPrecision && level >= 2 && Math.random() < Math.min(0.55, 0.22 + level * 0.06);
    const moveAmp = Math.min(1.5, 0.75 + level * 0.1);
    const moveSpeed = Math.min(2.6, 1.45 + level * 0.12);

    const nextX = prev.rightEdgeX + gap;
    const nextP = new Platform3D(THREE, scene, nextX, width, b, {
      isMoving,
      isPrecision,
      moveAmp,
      moveSpeed,
    });
    platforms.push(nextP);

    if (gap >= 2.35) {
      const midX = prev.rightEdgeX + gap * 0.52;
      const spawnThreat = crossingsCount >= 1 && gap >= 2.85 && Math.random() < Math.min(0.8, 0.46 + level * 0.06);

      if (spawnThreat) {
        // Dúo táctico en puentes largos de niveles altos (esquive + corte en la misma carrera)
        const allowDuo = level >= 3 && gap >= 5.3 && Math.random() < 0.36;

        if (allowDuo) {
          const firstX = prev.rightEdgeX + gap * 0.33;
          const secondX = prev.rightEdgeX + gap * 0.7;
          const trapUnder = Math.random() < 0.5;
          obstacles.push(new Obstacle3D(THREE, scene, firstX, trapUnder, 'shuriken_trap', { behavior: 'static' }));
          obstacles.push(new Obstacle3D(THREE, scene, secondX, !trapUnder, 'oni_orb'));
          collectibles.push(new Collectible3D(THREE, scene, prev.rightEdgeX + gap * 0.51, !trapUnder, 'cherry'));
        } else {
          const kind = level >= 2 && Math.random() < 0.4 ? 'shuriken_trap' : 'oni_orb';
          const threatUnder = kind === 'shuriken_trap' ? Math.random() < 0.48 : Math.random() < 0.32;
          let behavior = 'static';
          if (kind === 'shuriken_trap' && level >= 2 && gap >= 3.6) {
            if (level >= 3 && Math.random() < 0.38) behavior = 'oscillate';
            else if (Math.random() < 0.58) behavior = 'patrol';
          }

          obstacles.push(
            new Obstacle3D(THREE, scene, midX, threatUnder, kind, {
              behavior,
              minX: prev.rightEdgeX + 0.85,
              maxX: nextX - 0.85,
            })
          );

          if (gap >= 4.1) {
            const itemX = prev.rightEdgeX + gap * 0.26;
            collectibles.push(new Collectible3D(THREE, scene, itemX, !threatUnder, pickItemType()));
          }
        }
      } else {
        const isUnder = Math.random() < 0.52;
        collectibles.push(new Collectible3D(THREE, scene, midX, isUnder, pickItemType()));
      }
    }
  }

  function pickItemType() {
    if (Math.random() > 0.8) {
      const pool = ['shield', 'magnet', 'laser', 'double'];
      if (lives < 3) pool.push('heart');
      return pool[Math.floor(Math.random() * pool.length)];
    }
    return 'cherry';
  }

  function activatePowerup(type) {
    if (type === 'heart') {
      if (lives < 3) {
        lives++;
        updateLivesHUD();
        showToast('🍶', '¡Elixir Shinobi: +1 Vida!');
      } else {
        addScore(4);
        showToast('🍶', '¡Salud completa! +4 Puntos');
      }
      audio.play('perfect');
      return;
    }

    activePowerup = type;
    powerupTimeLeft = powerupDuration;
    const meta = {
      shield: ['🦊', 'Máscara Kitsune (Escudo)'],
      magnet: ['💠', 'Imán Espiritual'],
      laser: ['👁️', 'Visión Ojo de Halcón'],
      double: ['📜', 'Pergamino Imperial (x2)'],
    }[type] || ['⚡', 'Artefacto Shinobi'];

    activePowerupIcon.textContent = meta[0];
    activePowerupName.textContent = meta[1];
    activePowerupBar.style.display = 'flex';
    showToast(meta[0], `¡${meta[1]}!`);
    audio.play('gem');
  }

  function deactivatePowerup() {
    activePowerup = null;
    activePowerupBar.style.display = 'none';
    laserGuideLine.visible = false;
  }

  // --- Acción de Corte con Katana (Iaijutsu / Issen) ---
  function triggerKatanaSlash() {
    audio.init();
    if (gamePhase === 'walking') {
      slashWindowTimer = 0.28;
      hero.triggerSlash(false);
      audio.play('slash');
      triggerHaptic(15);
    } else if (gamePhase === 'waiting') {
      hero.triggerSlash(false);
      audio.play('slash');
      triggerHaptic(10);
      if (!shownIdleSlashHint) {
        shownIdleSlashHint = true;
        showToast('⚔️', 'Cortá justo antes de chocar con un Oni para lograr ¡ISSEN!');
      }
    }
  }

  function handleLandingEvaluation() {
    const p0 = platforms[0];
    const p1 = platforms[1];
    p1.lockMovement();

    const evalRes = evaluateStickLanding({
      stickStartX: currentStick.startX,
      stickLength: currentStick.length,
      platformX: p1.x,
      platformWidth: p1.width,
      furyActive,
      isPrecisionPillar: p1.isPrecision,
      allowCoyoteSave: true,
    });

    audio.play('land');
    screenShake = evalRes.isPerfect ? 13 : 5;
    isCoyoteLanding = Boolean(evalRes.isCoyoteSave);
    coyoteVaultTriggered = false;

    if (evalRes.isPerfect) {
      comboStreak++;
      perfectCount++;
      hero.triggerCelebration();
      audio.play('perfect');
      if (comboStreak > 1) {
        audio.play('combo', comboStreak);
        comboEl.textContent = `Combo x${comboStreak}`;
        comboEl.classList.add('active');
        setTimeout(() => comboEl.classList.remove('active'), 1100);
      }

      const pts = computeLandingPoints({
        isPerfect: true,
        comboStreak,
        isMovingPillar: p1.isMoving,
        isPrecisionPillar: p1.isPrecision,
        doublePowerup: activePowerup === 'double',
        furyActive,
      });

      showFloatingBanner(
        p1.isPrecision ? `¡PRECISIÓN MAESTRA! +${pts}` : `¡PERFECTO! +${pts}`,
        p1.isPrecision ? '#00f5d4' : '#facc15'
      );
      vfx.spawnShockwave(p1.perfectCenterX, 0.02, 0, p1.isPrecision ? 0x00f5d4 : 0xfacc15);
      vfx.spawnBurst(p1.perfectCenterX, 0.18, 0, 0xfacc15, 20);
      addScore(pts);
      addFury(36);
      notifyMissionEvent('perfect', 1);
      notifyMissionEvent('combo', comboStreak);
    } else {
      comboStreak = 0;
    }

    currentStick.isFailed = !evalRes.isSuccess;
    gamePhase = 'walking';
    if (!furyActive) audio.setIntensity('action');
    syncSlashButtonHUD();
    p0.lockMovement();
  }

  function triggerDamageOrFall() {
    if (wallWarningEl) wallWarningEl.classList.remove('active');
    syncSlashButtonHUD();
    if (isInvulnerable) return;

    if (activePowerup === 'shield') {
      deactivatePowerup();
      showToast('🦊', '¡La Máscara Kitsune bloqueó el golpe!');
      audio.play('perfect');
      vfx.spawnShockwave(hero.mesh.position.x, 0.5, 0, 0x00f5d4);
      recoverHeroToStartPlatform();
      return;
    }

    gamePhase = 'falling_hero';
    if (lives > 1) {
      lives--;
      updateLivesHUD();
      if (lifeHearts[lives]) lifeHearts[lives].classList.add('broken');
      audio.play('kawarimi');
      screenShake = 15;
      triggerHaptic([60, 40, 80]);

      vfx.spawnKawarimi(hero.mesh.position.x, hero.mesh.position.y, 0);
      hero.mesh.visible = false;

      clearTopAlerts(substitutionEl);
      substitutionEl.textContent = `¡SUSTITUCIÓN KAWARIMI! 🪵 (${lives} ${lives === 1 ? 'vida' : 'vidas'})`;
      substitutionEl.classList.remove('animate');
      void substitutionEl.offsetWidth;
      substitutionEl.classList.add('animate');

      gamePhase = 'respawning';
      setTimeout(recoverHeroToStartPlatform, 540);
    } else {
      lives = 0;
      updateLivesHUD();
      audio.play('kawarimi');
      audio.setIntensity('calm');
      setTimeout(showGameOver, 650);
    }
  }

  function recoverHeroToStartPlatform() {
    isFlipped = false;
    isCoyoteLanding = false;
    coyoteVaultTriggered = false;
    slashWindowTimer = 0;
    if (wallWarningEl) wallWarningEl.classList.remove('active');
    hero.resetRotation();
    const p0 = platforms[0];
    hero.setPosition(p0.rightEdgeX - 0.65, 0, 0);
    hero.mesh.visible = true;
    vfx.spawnBurst(hero.mesh.position.x, 0.6, 0, 0xf8fafc, 12);

    isInvulnerable = true;
    invulnerableTimer = 2.2;

    if (currentStick) currentStick.destroy();
    currentStick = new Stick3D(THREE, scene, p0.rightEdgeX);
    if (platforms[1]) platforms[1].locked = false;

    gamePhase = 'waiting';
    if (!furyActive) audio.setIntensity('calm');
    syncSlashButtonHUD();
    instructionsEl.style.display = crossingsCount === 0 ? 'flex' : 'none';
  }

  function showGameOver() {
    gamePhase = 'gameover';
    if (wallWarningEl) wallWarningEl.classList.remove('active');
    syncSlashButtonHUD();

    finalScoreEl.textContent = String(score);
    finalLevelEl.textContent = String(level);
    finalGemsEl.textContent = String(gemsCollected);
    finalPerfectsEl.textContent = String(perfectCount);
    if (finalSlashesEl) {
      finalSlashesEl.textContent = issenCount > 0 ? `${slashesCount} (${issenCount}⚡)` : String(slashesCount);
    }

    let isRecord = false;
    if (score > highScore) {
      highScore = score;
      writeStorage(HIGH_SCORE_KEY, highScore);
      isRecord = true;
    }

    const { current } = getDojoRank(highScore);
    if (gameoverRankBadge) {
      gameoverRankBadge.textContent = `${current.badge} Rango ${current.title} · Crónica Finalizada`;
    }
    if (gameoverBankTotal) {
      gameoverBankTotal.textContent = `${cherryBank} 🍒`;
    }

    highScoreEl.textContent = String(highScore);
    newHighScoreEl.style.display = isRecord ? 'block' : 'none';
    syncDojoUI();
    gameOverScreen.classList.add('active');
  }

  // --- Bucle Principal de Simulación ---
  let lastTime = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = Math.min((now - lastTime) / 1000, 0.08);
    lastTime = now;

    if (hitStopTimer > 0) {
      hitStopTimer -= rawDt;
      renderer.render(scene, camera);
      return;
    }
    const dt = rawDt;

    if (gamePhase === 'start') {
      hero.update(dt, { gamePhase: 'start', isFlipped: false });
      const envRes = scenicEnv.update(dt, 0, lights);
      if (envRes && envRes.thunderTriggered) audio.play('thunder');
      vfx.update(dt, 0);
      renderer.render(scene, camera);
      return;
    }

    if (screenShake > 0) {
      screenShake *= 0.87;
      shakeOffset.set((Math.random() - 0.5) * screenShake * 0.038, (Math.random() - 0.5) * screenShake * 0.038, 0);
      if (screenShake < 0.1) screenShake = 0;
    } else {
      shakeOffset.set(0, 0, 0);
    }

    if (furyActive) {
      furyTimeLeft -= dt;
      updateFuryHUD();
      if (furyTimeLeft <= 0) {
        furyActive = false;
        furyTimeLeft = 0;
        audio.setIntensity(gamePhase === 'walking' ? 'action' : 'calm');
        updateFuryHUD();
      }
    }

    if (activePowerup && activePowerup !== 'shield') {
      powerupTimeLeft -= dt;
      activePowerupFill.style.width = `${Math.max(0, (powerupTimeLeft / powerupDuration) * 100)}%`;
      if (powerupTimeLeft <= 0) deactivatePowerup();
    }

    if (slashWindowTimer > 0) slashWindowTimer -= dt;
    if (isInvulnerable) {
      invulnerableTimer -= dt;
      if (invulnerableTimer <= 0) isInvulnerable = false;
    }

    if (platforms[0]) platforms[0].update(dt, -9999);
    if (platforms[1]) platforms[1].update(dt, platforms[0].rightEdgeX + 1.45);
    if (currentStick) currentStick.updateElasticBounce(dt);

    if (gamePhase === 'stretching') {
      currentStick.setStartX(platforms[0].rightEdgeX);
      currentStick.grow(dt, furyActive);
      audio.play('stretch_pitch', currentStick.length);
      updateLaserGuide();
    } else if (gamePhase === 'turning_stick') {
      if (currentStick.rotateDown(dt)) {
        handleLandingEvaluation();
      }
    } else if (gamePhase === 'walking') {
      const p1 = platforms[1];
      const destX = p1.rightEdgeX - 0.65;
      const stickEndX = currentStick.startX + currentStick.length;
      const walkSpeed = furyActive ? PHYSICS.HERO_FURY_SPEED : PHYSICS.HERO_WALK_SPEED;

      hero.mesh.position.x += walkSpeed * dt;

      // Alerta temprana si viene colgado boca abajo cerca del muro destino
      if (wallWarningEl) {
        const warn = !currentStick.isFailed && evaluateUnderWallWarning({
          heroX: hero.mesh.position.x,
          isFlipped,
          nextPlatformX: p1.x,
        });
        wallWarningEl.classList.toggle('active', warn);
      }

      // Salvada acrobática al borde cuando el bastón quedó a milímetros
      if (isCoyoteLanding && !coyoteVaultTriggered && !isFlipped && hero.mesh.position.x >= stickEndX - 0.12) {
        coyoteVaultTriggered = true;
        hero.triggerCelebration();
        audio.play('coyote_save');
        vfx.spawnBurst(p1.x, 0.25, 0, 0x38bdf8, 12);
        showFloatingBanner('🤸 ¡SALVADA ACROBÁTICA!', '#38bdf8');
      }

      // 1. Interacción con Obstáculos / Corte Iaijutsu & Issen
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        const res = evaluateObstacleInteraction({
          heroX: hero.mesh.position.x,
          isFlipped,
          slashActive: slashWindowTimer > 0,
          furyActive,
          obstacle: obs,
        });

        if (res.action === 'slashed') {
          obs.resolved = true;
          slashesCount++;
          if (res.isIssen) {
            issenCount++;
            hero.triggerSlash(true);
            hero.triggerCelebration();
            audio.play('issen');
            triggerIssenScreenFlash();
            vfx.spawnSlicedOni(obs.group.position.x, obs.group.position.y, 0, true);
            hitStopTimer = PHYSICS.HITSTOP_ISSEN;
            screenShake = 16;
            triggerHaptic([25, 18, 45]);
            showFloatingBanner(`⚡ ¡CORTE ISSEN! +${res.bonusPoints}`, '#facc15');
            notifyMissionEvent('issen', 1);
          } else {
            if (furyActive && slashWindowTimer <= 0) hero.triggerSlash(false);
            audio.play('oni_cut');
            vfx.spawnSlicedOni(obs.group.position.x, obs.group.position.y, 0, false);
            hitStopTimer = PHYSICS.HITSTOP_DURATION;
            screenShake = 11;
            showFloatingBanner(`⚔️ ¡CORTE IAIJUTSU! +${res.bonusPoints}`, '#00f5d4');
          }

          addScore(res.bonusPoints);
          addFury(res.furyGain);
          notifyMissionEvent('slash', 1);
          obs.destroy();
          obstacles.splice(i, 1);
        } else if (res.action === 'dodged') {
          obs.dodgedCounted = true;
          addFury(res.furyGain);
          notifyMissionEvent('dodge', 1);
        } else if (res.action === 'hit') {
          obs.resolved = true;
          vfx.spawnBurst(obs.group.position.x, obs.group.position.y, 0, 0xff2a54, 18);
          obs.destroy();
          obstacles.splice(i, 1);
          triggerDamageOrFall();
          break;
        }
      }

      // 2. Recolección de Cerezas (guardadas en tiempo real en el Arca del Dojo) y Artefactos
      if (gamePhase === 'walking') {
        for (let i = collectibles.length - 1; i >= 0; i--) {
          const item = collectibles[i];
          const dx = Math.abs(hero.mesh.position.x - item.group.position.x);
          const dist = hero.mesh.position.distanceTo(item.group.position);
          const magnetHit = activePowerup === 'magnet' && dist < 1.9;
          const sameLane = Boolean(item.isUnder) === Boolean(isFlipped);

          if ((magnetHit || sameLane) && (dx < 0.95 || dist < 1.45)) {
            if (item.type === 'cherry') {
              gemsCollected++;
              cherryBank++;
              writeStorage(CHERRY_BANK_KEY, cherryBank);
              gemsEl.textContent = String(gemsCollected);
              addScore(furyActive ? 2 : 1);
              addFury(12);
              audio.play('gem');
              notifyMissionEvent('cherry', 1);
            } else {
              activatePowerup(item.type);
            }
            vfx.spawnBurst(item.group.position.x, item.group.position.y, 0, 0xff70a6, 14);
            item.destroy();
            collectibles.splice(i, 1);
          }
        }
      }

      // 3. Llegada a destino o caída
      if (gamePhase === 'walking') {
        if (currentStick.isFailed) {
          if (hero.mesh.position.x >= stickEndX) {
            hero.mesh.position.x = stickEndX;
            triggerDamageOrFall();
          }
        } else if (isFlipped && hero.mesh.position.x >= p1.x - 0.18) {
          triggerDamageOrFall();
        } else if (hero.mesh.position.x >= destX) {
          if (wallWarningEl) wallWarningEl.classList.remove('active');
          hero.mesh.position.x = destX;
          isFlipped = false;
          isCoyoteLanding = false;
          hero.resetRotation();
          crossingsCount++;

          // Polvo sutil de frenado en la plataforma destino
          vfx.spawnBurst(destX - 0.1, 0.08, 0, currentBiome().particleColor, 6);

          const basePts = computeLandingPoints({
            isPerfect: false,
            comboStreak: 0,
            isMovingPillar: p1.isMoving,
            doublePowerup: activePowerup === 'double',
            furyActive,
          });
          addScore(basePts);
          if (p1.isMoving) notifyMissionEvent('moving', 1);

          collectibles = collectibles.filter((it) => {
            if (it.group.position.x < destX - 1) {
              it.destroy();
              return false;
            }
            return true;
          });
          obstacles = obstacles.filter((ob) => {
            if (ob.group.position.x < destX - 1) {
              ob.destroy();
              return false;
            }
            return true;
          });

          platforms[0].destroy();
          platforms.shift();
          spawnNextSegment();

          currentStick.destroy();
          currentStick = new Stick3D(THREE, scene, platforms[0].rightEdgeX);

          gamePhase = 'waiting';
          if (!furyActive) audio.setIntensity('calm');
          syncSlashButtonHUD();
        }
      }
    } else if (gamePhase === 'falling_hero') {
      hero.mesh.position.y -= 24 * dt;
      if (currentStick) currentStick.fallOver(dt);
    }

    syncSlashButtonHUD();

    // Actualizar entidades visuales y pasos de audio
    const chargeRatio = gamePhase === 'stretching' ? Math.min(1, currentStick.length / 7.5) : 0;
    const heroRes = hero.update(dt, {
      gamePhase,
      isFlipped,
      chargeRatio,
      furyActive,
      hasShield: activePowerup === 'shield',
      isInvulnerable,
      threatAhead: hasOniThreatAhead(),
    });
    if (heroRes && heroRes.footstepTriggered && gamePhase === 'walking') {
      stepToggle = !stepToggle;
      audio.play('step', stepToggle ? 1 : 0);
    }

    collectibles.forEach((it) => it.update(dt, hero.mesh.position, activePowerup === 'magnet'));
    obstacles.forEach((ob) => ob.update(dt, hero.mesh.position.x));
    vfx.update(dt, hero.mesh.position.x);

    // Cámara Cinematográfica Adaptativa
    const isPortrait = camera.aspect < 0.95;
    const leadX = isPortrait ? 1.15 : 2.55;
    const targetCamX = hero.mesh.position.x + leadX;
    const targetCamY = isPortrait ? 5.9 : 6.2;
    const targetCamZ = isPortrait ? 15.8 : 15.6;
    const lookAhead = isPortrait ? 0.45 : 1.35;

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX + shakeOffset.x, dt * 5.2);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY + shakeOffset.y, dt * 4.2);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, dt * 4.2);
    camera.lookAt(camera.position.x + lookAhead, 0.95, 0);

    lights.dir.position.x = camera.position.x + 9;
    lights.dir.target.position.x = camera.position.x;
    lights.dir.target.updateMatrixWorld();

    const envRes = scenicEnv.update(dt, camera.position.x, lights);
    if (envRes && envRes.thunderTriggered) audio.play('thunder');

    renderer.render(scene, camera);
  }

  // --- Controles (Táctil + Mouse + Teclado) ---
  function onPrimaryPress(e) {
    if (e && e.cancelable) e.preventDefault();
    audio.init();

    if (gamePhase === 'waiting') {
      isPressing = true;
      gamePhase = 'stretching';
      audio.play('stretch_start');
      instructionsEl.style.display = 'none';
    } else if (gamePhase === 'walking') {
      isFlipped = !isFlipped;
      audio.play('flip');
      triggerHaptic(10);
    }
  }

  function onPrimaryRelease(e) {
    if (e && e.cancelable) e.preventDefault();
    if (!isPressing) return;
    isPressing = false;

    if (gamePhase === 'stretching') {
      audio.play('stretch_stop');
      laserGuideLine.visible = false;
      gamePhase = 'turning_stick';
    }
  }

  function startNewGame() {
    audio.init();
    startScreen.classList.add('hidden');
    gameOverScreen.classList.remove('active');

    if (hero) hero.destroy();
    platforms.forEach((p) => p.destroy());
    platforms = [];
    collectibles.forEach((c) => c.destroy());
    collectibles = [];
    obstacles.forEach((o) => o.destroy());
    obstacles = [];
    if (currentStick) currentStick.destroy();

    score = 0;
    level = 1;
    levelProgress = 0;
    levelTarget = 6;
    gemsCollected = 0;
    perfectCount = 0;
    slashesCount = 0;
    issenCount = 0;
    crossingsCount = 0;
    comboStreak = 0;
    lives = 3;
    isFlipped = false;
    isCoyoteLanding = false;
    coyoteVaultTriggered = false;
    isInvulnerable = false;
    furyMeter = 0;
    furyActive = false;
    furyTimeLeft = 0;
    shownIdleSlashHint = false;
    missionCounter = 0;
    currentMission = createMission(0);
    deactivatePowerup();
    if (wallWarningEl) wallWarningEl.classList.remove('active');

    scoreEl.textContent = '0';
    gemsEl.textContent = '0';
    levelNumEl.textContent = 'Nivel 1';
    biomeNameEl.textContent = BIOMES[0].name;
    updateLivesHUD();
    updateFuryHUD();
    updateMissionHUD();
    checkLevelProgress();

    scenicEnv.setBiome(BIOMES[0]);
    vfx.setBiomeColor(BIOMES[0].particleColor);
    audio.setBiome(BIOMES[0]);
    audio.setIntensity('calm');

    const p0 = new Platform3D(THREE, scene, -1.6, 3.4, BIOMES[0]);
    platforms.push(p0);
    spawnNextSegment();

    hero = new NinjaHero3D(THREE, scene, selectedSkin);
    hero.setPosition(p0.rightEdgeX - 0.65, 0, 0);
    currentStick = new Stick3D(THREE, scene, p0.rightEdgeX);

    gamePhase = 'waiting';
    syncSlashButtonHUD();
    instructionsEl.style.display = 'flex';
  }

  function openDojoFromGameOver() {
    gameOverScreen.classList.remove('active');
    startScreen.classList.remove('hidden');
    gamePhase = 'start';
    syncSlashButtonHUD();
    syncDojoUI();

    if (hero) hero.destroy();
    platforms.forEach((p) => p.destroy());
    platforms = [];
    collectibles.forEach((c) => c.destroy());
    collectibles = [];
    obstacles.forEach((o) => o.destroy());
    obstacles = [];
    if (currentStick) currentStick.destroy();

    scenicEnv.setBiome(BIOMES[0]);
    setupPreviewScene();
  }

  function setupInputs() {
    container.addEventListener('pointerdown', (e) => {
      if (
        e.target.closest(
          '#start-screen, #game-over-screen, #mute-button, #music-button, #fullscreen-button, #slash-button, .skin-btn'
        )
      ) {
        return;
      }
      onPrimaryPress(e);
    });

    window.addEventListener('pointerup', onPrimaryRelease);
    window.addEventListener('pointercancel', onPrimaryRelease);

    let lastSlashInputAt = 0;
    const handleSlashBtn = (e) => {
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      if (now - lastSlashInputAt < 140) return;
      lastSlashInputAt = now;
      triggerKatanaSlash();
    };
    slashButton.addEventListener('pointerdown', handleSlashBtn);
    slashButton.addEventListener('mousedown', (e) => e.stopPropagation());
    slashButton.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    slashButton.addEventListener('click', handleSlashBtn);
    slashButton.addEventListener('pointerup', (e) => e.stopPropagation());

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Space') {
        if (gamePhase === 'start' || gamePhase === 'gameover') startNewGame();
        else onPrimaryPress(e);
      } else if (e.code === 'ArrowDown' && gamePhase === 'walking') {
        isFlipped = !isFlipped;
        audio.play('flip');
      } else if (
        (e.code === 'KeyD' || e.code === 'KeyE' || e.code === 'ArrowRight' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') &&
        (gamePhase === 'walking' || gamePhase === 'waiting')
      ) {
        triggerKatanaSlash();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleSfx();
      } else if (e.key === 'b' || e.key === 'B') {
        toggleMusic();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') onPrimaryRelease(e);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (isPressing) onPrimaryRelease(null);
        else audio.stopStretch();
      }
    });

    window.addEventListener('blur', () => {
      if (isPressing) onPrimaryRelease(null);
    });
  }

  function toggleSfx() {
    const muted = audio.toggleSfxMute();
    iconUnmuted.style.display = muted ? 'none' : 'block';
    iconMuted.style.display = muted ? 'block' : 'none';
  }

  function toggleMusic() {
    const muted = audio.toggleMusicMute();
    musicButton.classList.toggle('is-muted', muted);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      if (container.requestFullscreen) container.requestFullscreen();
      else if (container.webkitRequestFullscreen) container.webkitRequestFullscreen();
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }

  skinButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.init();
      const key = btn.dataset.skin;
      const res = tryUnlockSkin(key, cherryBank, unlockedSkins);
      if (!res.ok) {
        // Previsualiza brevemente cómo luce en 3D aunque esté bloqueada y avisa cuántas cerezas faltan
        if (hero) hero.updateSkin(key);
        if (skinClanSubtitle && NINJA_SKINS[key]) {
          skinClanSubtitle.textContent = `🔒 Faltan ${res.needed} 🍒 para desbloquear ${NINJA_SKINS[key].name}`;
        }
        triggerHaptic(20);
        return;
      }

      if (!res.alreadyUnlocked) {
        cherryBank = res.remainingBank;
        unlockedSkins = res.unlocked;
        writeStorage(CHERRY_BANK_KEY, cherryBank);
        persistUnlockedSkins(unlockedSkins);
        audio.play('unlock');
        triggerHaptic([25, 20, 45]);
      } else {
        audio.play('gem');
      }

      selectedSkin = key;
      writeStorage(SELECTED_SKIN_KEY, selectedSkin);
      if (hero) {
        hero.updateSkin(selectedSkin);
        hero.triggerSlash(false);
      }
      syncDojoUI();
    });
  });

  startButton.addEventListener('click', (e) => {
    e.stopPropagation();
    if (hero) hero.updateSkin(selectedSkin);
    startNewGame();
  });
  restartButton.addEventListener('click', (e) => {
    e.stopPropagation();
    startNewGame();
  });
  if (dojoMenuButton) {
    dojoMenuButton.addEventListener('click', (e) => {
      e.stopPropagation();
      openDojoFromGameOver();
    });
  }
  muteButton.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSfx();
  });
  musicButton.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.init();
    toggleMusic();
  });
  fullscreenButton.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFullscreen();
  });

  function syncResize() {
    const h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    if (h > 120) {
      document.documentElement.style.setProperty('--app-height', `${Math.round(h)}px`);
    } else {
      document.documentElement.style.removeProperty('--app-height');
    }
    if (!renderer || !camera) return;
    const cw = container.clientWidth || window.innerWidth || 470;
    const ch = container.clientHeight || (h > 120 ? h : 760);
    camera.aspect = cw / ch;
    updateCameraFraming();
    renderer.setSize(cw, ch);
  }

  init3D();
  setupInputs();
  syncResize();
  window.addEventListener('resize', syncResize);
  window.addEventListener('orientationchange', () => setTimeout(syncResize, 220));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', syncResize);
  requestAnimationFrame(animate);
});
