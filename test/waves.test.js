import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { STAGES } from '../src/levels.js';
import { WaveManager } from '../src/game/waves.js';

function run(stage) {
  const spawned = [];
  const world = {
    spawnEnemy(type, x, y, opts) {
      const e = { type, x, y, opts };
      spawned.push(e);
      return e;
    },
  };
  const waves = new WaveManager();
  waves.start(stage);
  for (let i = 0; i < 200 * 60 && !waves.allSpawned; i++) waves.update(1 / 60, world);
  assert.ok(waves.allSpawned);
  return spawned;
}

for (const stage of STAGES) {
  test(`${stage.name}: ปล่อยศัตรูและไอเทมครบทุก wave`, () => {
    const spawned = run(stage);
    assert.equal(spawned.length, stage.waves.reduce((sum, w) => sum + (w.n || 1), 0));
    assert.equal(spawned.filter((e) => e.forcedDrop).length, stage.waves.filter((w) => w.drop).length);
    for (const e of spawned) {
      assert.ok(CONFIG.enemies[e.type], `ไม่รู้จักศัตรู ${e.type}`);
      assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y));
    }
  });
}
