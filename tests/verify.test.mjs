import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BIOMES, NINJA_SKINS, PHYSICS } from '../js/config.js';
import {
  evaluateStickLanding,
  computeLandingPoints,
  updateFuryMeter,
  evaluateObstacleInteraction,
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
  assert.ok(Object.keys(NINJA_SKINS).length >= 4);
});

test('evaluateStickLanding detects normal hits, perfect center landings and Fury expanded window', () => {
  const miss = evaluateStickLanding({
    stickStartX: 2,
    stickLength: 1.5,
    platformX: 4,
    platformWidth: 2,
  });
  assert.equal(miss.isSuccess, false);
  assert.equal(miss.isPerfect, false);

  const exactCenter = evaluateStickLanding({
    stickStartX: 2,
    stickLength: 3.0,
    platformX: 4,
    platformWidth: 2,
  });
  assert.equal(exactCenter.isSuccess, true);
  assert.equal(exactCenter.isPerfect, true);

  // Offset 0.72 falls outside standard radius (0.56) but inside Fury radius (0.88)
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

test('evaluateObstacleInteraction handles Katana Iaijutsu cuts, collisions and opposite-lane dodges', () => {
  const oni = { kind: 'oni_orb', x: 5.0, isUnder: false, resolved: false };

  const cut = evaluateObstacleInteraction({
    heroX: 3.8,
    isFlipped: false,
    slashActive: true,
    furyActive: false,
    obstacle: oni,
  });
  assert.equal(cut.action, 'slashed');
  assert.ok(cut.bonusPoints >= 3);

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

  let m = createMission(1); // slash mission (target 2)
  assert.equal(m.type, 'slash');
  let step1 = advanceMission(m, 'slash', 1);
  assert.equal(step1.completedNow, false);
  let step2 = advanceMission(m, 'slash', 1);
  assert.equal(step2.completedNow, true);
  assert.equal(step2.reward, m.reward);
});

test('HUD v2.1 contract includes Fury meter, Mission chip, Music control and Katana Slash button', () => {
  const requiredIds = [
    'game-container',
    'game-canvas',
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
    assert.match(html, new RegExp(`id="${id}"`), `Missing HUD v2.1 element #${id}`);
  }
});

test('The title, description and start screen reflect the package release', () => {
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const current = 'v' + version.split('.').slice(0, 2).join('.');
  for (const element of [/<title>(.*?)<\/title>/, /<meta name="description" content="([^"]+)"/, /<span class="eyebrow">(.*?)<\/span>/]) {
    assert.ok(html.match(element)?.[1].includes(current), `Missing ${current} in ${element}`);
  }
});
