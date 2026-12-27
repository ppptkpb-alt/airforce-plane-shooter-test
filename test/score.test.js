import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { Score } from '../src/game/score.js';

test('ตัวคูณเพิ่มตามคอมโบและไม่เกินเพดาน', () => {
  const s = new Score();
  for (let i = 0; i < CONFIG.combo.killsPerLevel - 1; i++) assert.equal(s.addKill(100), 100);
  assert.equal(s.addKill(100), 200);
  for (let i = 0; i < 100; i++) s.addKill(100);
  assert.equal(s.multiplier, CONFIG.combo.maxMultiplier);
});

test('คอมโบหมดเมื่อขาดช่วง', () => {
  const s = new Score();
  s.addKill(100);
  s.update(CONFIG.combo.window - 0.1);
  assert.equal(s.combo, 1);
  s.update(0.2);
  assert.equal(s.combo, 0);
});

test('God Mode ไม่ทำให้ high score เปลี่ยน', () => {
  const s = new Score();
  const before = s.highScore;
  s.cheated = true;
  s.add(before + 1000);
  assert.equal(s.highScore, before);
  assert.equal(s.newHighScore, false);
});
