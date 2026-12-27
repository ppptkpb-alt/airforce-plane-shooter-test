import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers.js';
import { CONFIG } from '../src/config.js';
import { STAGES } from '../src/levels.js';

const { World } = await import('../src/game/world.js');
const DT = 1 / 60;
const [EASY, NORMAL, HARD] = CONFIG.modes;

function bossFight(stageIndex, hpRatio = 1) {
  const w = new World(null);
  w.setDifficulty(STAGES[stageIndex].difficulty, NORMAL);
  w.godInvincible = true;
  const b = w.spawnBoss(STAGES[stageIndex].boss);
  b.y = CONFIG.boss.targetY - 1;
  b.hp = b.maxHp * hpRatio;
  return { w, b };
}

test('ระดับความยากคูณ HP บอส ดาเมจ และคะแนน', () => {
  const results = CONFIG.modes.map((mode) => {
    const w = new World(null);
    w.setDifficulty(STAGES[0].difficulty, mode);
    w.player.invuln = 0;
    w.hurtPlayer(20);
    return { boss: w.spawnBoss(STAGES[0].boss).maxHp, hp: w.player.hp, score: w.score.addKill(100) };
  });
  assert.deepEqual(results, [
    { boss: 2600 * EASY.bossHp, hp: 85, score: 70 },
    { boss: 2600, hp: 80, score: 100 },
    { boss: 2600 * HARD.bossHp, hp: 75, score: 150 },
  ]);
});

test('mine แตกเป็นวงกระสุนเมื่อถูกยิง แต่ไม่แตกเมื่อใช้ระเบิดพิเศษ', () => {
  const w = new World(null);
  const shot = w.spawnEnemy('mine', 200, 200);
  w.damageEnemy(shot, 999, 200, 200);
  assert.equal(w.enemyBullets.count, CONFIG.enemies.mine.ringCount);
  w.enemyBullets.clear();
  w.spawnEnemy('mine', 200, 200);
  w.useBomb();
  assert.equal(w.enemyBullets.active.filter((b) => b.alive).length, 0);
});

test('gunship ลอยลำ ยิง แล้วออกจากจอเอง', () => {
  const w = new World(null);
  const g = w.spawnEnemy('gunship', 240, -32);
  let shots = 0;
  let maxY = 0;
  for (let i = 0; i < 60 * 15 && g.alive; i++) {
    g.update(DT, w);
    maxY = Math.max(maxY, g.y);
    shots = Math.max(shots, w.enemyBullets.count);
  }
  assert.equal(g.alive, false);
  assert.ok(shots >= 3);
  assert.ok(maxY < CONFIG.enemies.gunship.hoverY + 5);
});

test('บอส 2: เตือนก่อนดิ่ง ดิ่งถึงแนวผู้เล่น แล้วกลับที่เดิม', () => {
  const { w, b } = bossFight(1, 0.6);
  let warned = 0;
  let lowest = 0;
  let finished = false;
  for (let i = 0; i < 60 * 10 && !finished; i++) {
    const wasDiving = b.diving;
    b.update(DT, w);
    if (b.diveWarn > 0) warned += DT;
    if (b.diving) assert.ok(warned >= CONFIG.boss.dive.warn - 0.05);
    lowest = Math.max(lowest, b.y);
    finished = wasDiving && !b.diving;
  }
  assert.ok(finished);
  assert.ok(lowest > 550);
  b.update(DT, w);
  assert.ok(b.y < CONFIG.boss.targetY + 20);
});

test('บอส 3: ลำแสงโดนเฉพาะแนวปีก ช่องกลางปลอดภัย', () => {
  const { w, b } = bossFight(2);
  for (let i = 0; i < 60 * 10 && b.beamActive <= 0; i++) {
    b.update(DT, w);
    if (b.beamWarn > 0) assert.equal(b.beamHits(b.x + 78, 600, 6), false);
  }
  assert.ok(b.beamActive > 0);
  assert.equal(b.beamHits(b.x + 78, 600, 6), true);
  assert.equal(b.beamHits(b.x - 78, 600, 6), true);
  assert.equal(b.beamHits(b.x, 600, 6), false);
  assert.equal(b.beamHits(b.x + 78, b.y - 50, 6), false);
});

test('บอสไม่กระโดดตำแหน่งตอนเปลี่ยน phase', () => {
  for (let s = 0; s < STAGES.length; s++) {
    const { w, b } = bossFight(s);
    for (let i = 0; i < 60 * 20; i++) {
      const x = b.x;
      if (i === 400) b.hp = b.maxHp * 0.5;
      if (i === 800) b.hp = b.maxHp * 0.2;
      b.update(DT, w);
      assert.ok(Math.abs(b.x - x) < 5, `บอส ${s + 1} step ${i}`);
    }
  }
});
