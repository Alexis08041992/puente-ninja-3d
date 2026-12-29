import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('Three.js and Tone.js engines are bundled locally without external script CDNs', () => {
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/gi)].map((m) => m[1]);
  assert.deepEqual(scripts, ['vendor/three.min.js', 'vendor/Tone.js', 'js/script.js']);

  for (const rel of scripts) {
    const full = path.join(root, rel);
    assert.ok(fs.existsSync(full), `Missing local script bundle: ${rel}`);
    assert.ok(fs.statSync(full).size > 10_000, `Unexpectedly small bundle: ${rel}`);
  }
});

test('Game engine script parses cleanly and defines biomes, skins and HUD bindings', () => {
  const code = fs.readFileSync(path.join(root, 'js', 'script.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(code, { filename: 'script.js' }));
  assert.match(code, /const\s+NINJA_SKINS\s*=/);
  assert.match(code, /const\s+BIOMES\s*=/);
});

test('HTML HUD contract and local SVG assets exist', () => {
  const requiredIds = [
    'game-container',
    'game-canvas',
    'fullscreen-button',
    'mute-button',
    'game-hud',
    'lives-container',
    'gems-count',
    'level-number',
    'biome-name',
    'score',
  ];
  for (const id of requiredIds) {
    assert.match(html, new RegExp(`id="${id}"`), `Missing required HUD element #${id}`);
  }
  assert.ok(fs.existsSync(path.join(root, 'assets', 'images', 'ninjarojo.svg')));
});
