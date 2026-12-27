import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';

globalThis.window = new EventTarget();
globalThis.document = new EventTarget();
const { Input } = await import('../src/core/input.js');
const { Player } = await import('../src/entities/player.js');

function makeInput() {
  return new Input({
    canvas: new EventTarget(),
    toLogical: (x, y) => ({ x, y }),
    toLogicalDelta: (x, y) => ({ x, y }),
  });
}

const pointer = (x, y, pointerType = 'touch') => ({ clientX: x, clientY: y, pointerId: 1, pointerType, preventDefault() {} });
const key = (code) => ({ code, repeat: false, preventDefault() {} });

test('ลากนิ้วตอนตายไม่ทำให้เครื่องกระโดดหลังเกิดใหม่', () => {
  const input = makeInput();
  const p = new Player();
  p.alive = false;
  input.onPointerDown(pointer(200, 300));
  input.onPointerMove(pointer(100, 200));
  p.update(1 / 60, input, {}, false);
  p.respawn(1);
  p.update(1 / 60, input, {}, false);
  assert.equal(p.x, CONFIG.player.startX);
  assert.equal(p.y, CONFIG.player.startY);
});

test('ลากนิ้วตอนเล่นยังบังคับเครื่องได้', () => {
  const input = makeInput();
  const p = new Player();
  input.onPointerDown(pointer(200, 300));
  input.onPointerMove(pointer(180, 300));
  p.update(1 / 60, input, {}, false);
  assert.equal(p.x, CONFIG.player.startX - 20 * CONFIG.player.touchSensitivity);
});

test('กดคีย์บอร์ดแล้วออกจากโหมด touch', () => {
  const input = makeInput();
  input.onPointerDown(pointer(200, 300));
  assert.equal(input.touchMode, true);
  input.onKeyDown(key('ArrowLeft'));
  assert.equal(input.touchMode, false);
});

test('ปุ่ม BOMB/pause บนจอทำงานเฉพาะตอนเล่น', () => {
  const input = makeInput();
  const { bombButton: b, pauseButton: pb } = CONFIG.touch;
  input.onPointerDown(pointer(pb.x, pb.y));
  assert.equal(input.pressed('pause'), false);
  input.endStep();
  input.gameButtons = true;
  input.onPointerDown(pointer(pb.x, pb.y));
  input.onPointerDown(pointer(b.x, b.y));
  assert.equal(input.pressed('pause'), true);
  assert.equal(input.pressed('bomb'), true);
});

test('tapped ตรวจกรอบปุ่ม ทั้งแตะและคลิกเมาส์', () => {
  const input = makeInput();
  const r = CONFIG.menu.quit;
  input.onPointerDown(pointer(r.x + 5, r.y + 5, 'mouse'));
  assert.equal(input.tapped(r), true);
  assert.equal(input.tapped(CONFIG.menu.resume), false);
  input.endStep();
  assert.equal(input.tapped(r), false);
});
