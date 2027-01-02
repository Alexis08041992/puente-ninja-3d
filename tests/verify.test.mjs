import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BIOMES, NINJA_SKINS, DOJO_RANKS, PHYSICS } from '../js/config.js';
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
} from '../js/gameplay.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('Local vendor engines and modular ES architecture exist without external script CDNs', () => {
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/gi)].map((m) => m[1]);
  assert.deepEqual(scripts, ['vendor/three.min.js', 'vendor/Tone.js', 'js/main.js']);

  const expectedModules = [
    'js/config.js',
    'js/geometry.js',
    'js/character.js',
    'js/world.js',
    'js/audio.js',
    'js/gameplay.js',
    'js/main.js',
  ];
  for (const rel of ['vendor/three.min.js', 'vendor/Tone.js', ...expectedModules]) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing required file: ${rel}`);
  }
  assert.equal(BIOMES.length, 5);
  assert.ok(BIOMES.every((b) => b.themeProp && b.wallStyle && Array.isArray(b.bassNotes)));
  assert.equal(Object.keys(NINJA_SKINS).length, 6);
  assert.ok(DOJO_RANKS.length >= 6);
});

test('evaluateStickLanding detects normal hits, perfect center landings, Fury window and Coyote Save', () => {
  const miss = evaluateStickLanding({
    stickStartX: 2,
    stickLength: 1.5,
    platformX: 4,
    platformWidth: 2,
  });
  assert.equal(miss.isSuccess, false);
  assert.equal(miss.isPerfect, false);

  // Near-miss within COYOTE_SAVE_MARGIN (0.30m) fails normally, succeeds with allowCoyoteSave
  const shortWithoutCoyote = evaluateStickLanding({
    stickStartX: 2,
    stickLength: 1.82,
    platformX: 4,
    platformWidth: 2,
    allowCoyoteSave: false,
  });
  const shortWithCoyote = evaluateStickLanding({
    stickStartX: 2,
    stickLength: 1.82,
    platformX: 4,
    platformWidth: 2,
    allowCoyoteSave: true,
  });
  assert.equal(shortWithoutCoyote.isSuccess, false);
  assert.equal(shortWithCoyote.isSuccess, true);
  assert.equal(shortWithCoyote.isCoyoteSave, true);
  assert.equal(shortWithCoyote.isPerfect, false);

  const exactCenter = evaluateStickLanding({
    stickStartX: 2,
    stickLength: 3.0,
    platformX: 4,
    platformWidth: 2,
  });
  assert.equal(exactCenter.isSuccess, true);
  assert.equal(exactCenter.isPerfect, true);

  const edgeOffset = 3.0 + 0.72;
  const normalAttempt = evaluateStickLanding({
    stickStartX: 2,
    stickLength: edgeOffset,
    platformX: 4,
    platformWidth: 2,
    furyActive: false,
  });
  const furyAttempt = evaluateStickLanding({
    stickStartX: 2,
    stickLength: edgeOffset,
    platformX: 4,
    platformWidth: 2,
    furyActive: true,
  });
  assert.equal(normalAttempt.isPerfect, false);
  assert.equal(furyAttempt.isPerfect, true);
});

test('evaluateObstacleInteraction handles normal Iaijutsu cuts, Critical Issen parries, collisions and dodges', () => {
  const oni = { kind: 'oni_orb', x: 5.0, isUnder: false, resolved: false };

  // Standard early Iaijutsu cut (dx = 1.4 > ISSEN_RANGE)
  const earlyCut = evaluateObstacleInteraction({
    heroX: 3.6,
    isFlipped: false,
    slashActive: true,
    furyActive: false,
    obstacle: oni,
  });
  assert.equal(earlyCut.action, 'slashed');
  assert.equal(earlyCut.isIssen, false);
  assert.equal(earlyCut.bonusPoints, 3);

  // Critical close-range Issen cut (dx = 0.55 <= ISSEN_RANGE)
  const issenCut = evaluateObstacleInteraction({
    heroX: 4.45,
    isFlipped: false,
    slashActive: true,
    furyActive: false,
    obstacle: oni,
  });
  assert.equal(issenCut.action, 'slashed');
  assert.equal(issenCut.isIssen, true);
  assert.equal(issenCut.bonusPoints, 7);
  assert.ok(issenCut.furyGain >= 50);

  const crash = evaluateObstacleInteraction({
    heroX: 4.85,
    isFlipped: false,
    slashActive: false,
    furyActive: false,
    obstacle: oni,
  });
  assert.equal(crash.action, 'hit');

  const trap = { kind: 'shuriken_trap', x: 6.0, isUnder: false, resolved: false, dodgedCounted: false };
  const dodge = evaluateObstacleInteraction({
    heroX: 6.8,
    isFlipped: true,
    slashActive: false,
    furyActive: false,
    obstacle: trap,
  });
  assert.equal(dodge.action, 'dodged');
  assert.ok(dodge.furyGain > 0);
});

test('Under-wall warning, Dojo rank progression and cherry armor unlocking behave deterministically', () => {
  assert.equal(evaluateUnderWallWarning({ heroX: 3.0, isFlipped: true, nextPlatformX: 4.2 }), true);
  assert.equal(evaluateUnderWallWarning({ heroX: 1.0, isFlipped: true, nextPlatformX: 4.2 }), false);
  assert.equal(evaluateUnderWallWarning({ heroX: 3.0, isFlipped: false, nextPlatformX: 4.2 }), false);

  assert.equal(getDojoRank(0).current.title, 'Genin');
  assert.equal(getDojoRank(250).current.title, 'Leyenda Shinobi');
  assert.equal(getDojoRank(250).next, null);

  const denied = tryUnlockSkin('relampago', 10, []);
  assert.equal(denied.ok, false);
  assert.equal(denied.needed, 10);

  const unlocked = tryUnlockSkin('relampago', 30, []);
  assert.equal(unlocked.ok, true);
  assert.equal(unlocked.alreadyUnlocked, false);
  assert.equal(unlocked.remainingBank, 10);
  assert.deepEqual(unlocked.unlocked, ['relampago']);
});

test('Fury meter, scoring multipliers and dynamic missions progress deterministically', () => {
  assert.deepEqual(updateFuryMeter(70, 36), { fury: 100, readyToTrigger: true });

  const pts = computeLandingPoints({
    isPerfect: true,
    comboStreak: 2,
    isMovingPillar: true,
    isPrecisionPillar: true,
    furyActive: true,
  });
  assert.ok(pts >= 20);

  const m = createMission(1); // slash mission (target 2)
  assert.equal(m.type, 'slash');
  assert.equal(advanceMission(m, 'slash', 1).completedNow, false);
  const done = advanceMission(m, 'slash', 1);
  assert.equal(done.completedNow, true);
  assert.equal(done.reward, m.reward);

  const issenMission = createMission(5);
  assert.equal(issenMission.type, 'issen');
  assert.equal(advanceMission(issenMission, 'issen', 1).completedNow, true);
});

test('HUD v3.0 contract includes Dojo status, Issen flash, Wall warning, Fury meter, Mission chip and Katana button', () => {
  const requiredIds = [
    'game-container',
    'game-canvas',
    'issen-flash',
    'wall-warning-pill',
    'dojo-rank-name',
    'cherry-bank-count',
    'fullscreen-button',
    'music-button',
    'mute-button',
    'mission-chip',
    'fury-bar-wrap',
    'slash-button',
    'lives-container',
    'score',
    'final-slashes',
  ];
  for (const id of requiredIds) {
    assert.match(html, new RegExp(`id="${id}"`), `Missing HUD v3.0 element #${id}`);
  }
});

test('The title, description and start screen reflect the package release', () => {
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const current = 'v' + version.split('.').slice(0, 2).join('.');
  for (const element of [/<title>(.*?)<\/title>/, /<meta name="description" content="([^"]+)"/, /<span class="eyebrow">(.*?)<\/span>/]) {
    assert.ok(html.match(element)?.[1].includes(current), `Missing ${current} in ${element}`);
  }
});
