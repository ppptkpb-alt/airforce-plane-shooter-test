import test from 'node:test';
import assert from 'node:assert/strict';
import { Interpolator } from '../src/core/interpolate.js';

test('วาดระหว่างสอง step แล้วคืนตำแหน่งจริง', () => {
  const it = new Interpolator();
  const o = { x: 10, y: 20 };
  it.snapshot([[o]]);
  o.x = 20;
  o.y = 40;
  it.apply([[o]], 0.5);
  assert.deepEqual([o.x, o.y], [15, 30]);
  it.restore();
  assert.deepEqual([o.x, o.y], [20, 40]);
});

test('ไม่ไล่ภาพเมื่อย้ายตำแหน่งไกล หรือ object เพิ่งเกิด/นำกลับมาใช้', () => {
  const it = new Interpolator();
  const teleported = { x: 0, y: 0 };
  const reused = { x: 0, y: 0 };
  it.snapshot([[teleported, reused]]);
  it.snapshot([[teleported]]);
  teleported.x = 300;
  reused.x = 30;
  it.apply([[teleported, reused]], 0.5);
  assert.equal(teleported.x, 300);
  assert.equal(reused.x, 30);
});
