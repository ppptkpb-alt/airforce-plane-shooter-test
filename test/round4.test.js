import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeScreen } from './helpers.js';
import { CONFIG } from '../src/config.js';

// localStorage จำลอง (ต้องตั้งก่อนสร้าง Game)
const store = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
});
let pads = [];
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });

const { Input } = await import('../src/core/input.js');
const { Game } = await import('../src/game/game.js');
const { Player } = await import('../src/entities/player.js');
const { Scoreboard } = await import('../src/game/scoreboard.js');
const DT = CONFIG.fixedStep;

function makeGame() {
  const screen = fakeScreen();
  const input = new Input(screen);
  return { game: new Game(screen, input), input };
}

const pad = (buttons = [], axes = [0, 0]) => ({
  connected: true,
  mapping: 'standard',
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i) })),
});

function run(game, seconds) {
  for (let i = 0; i < seconds * 60; i++) game.update(DT);
}

test('ตารางคะแนน: เรียงลำดับ จำกัด 10 แถว และโหลดกลับได้', () => {
  store.clear();
  const b = new Scoreboard();
  for (let i = 1; i <= 12; i++) b.add({ score: i * 100 });
  assert.equal(b.entries.length, CONFIG.scoreboardSize);
  assert.equal(b.entries[0].score, 1200);
  assert.equal(b.add({ score: 50 }), 0);
  assert.equal(b.add({ score: 0 }), 0);
  assert.equal(b.add({ score: 1200 }), 2);
  assert.deepEqual(new Scoreboard().entries, b.entries);
});

test('ตารางคะแนน: รับ HI-SCORE เดิม และทนข้อมูลเสีย', () => {
  store.clear();
  assert.deepEqual(new Scoreboard(5000).entries, [{ score: 5000 }]);
  store.set(CONFIG.scoresKey, '{พัง');
  assert.deepEqual(new Scoreboard().entries, []);
  store.set(CONFIG.scoresKey, '[null,{"score":"x"},{"score":10}]');
  assert.deepEqual(new Scoreboard().entries, [{ score: 10 }]);
});

test('บันทึกคะแนนหนึ่งครั้งต่อรอบ และไม่บันทึกเมื่อใช้ God Mode', () => {
  store.clear();
  const { game } = makeGame();
  const die = () => {
    game.world.player.lives = 1;
    game.world.player.shield = false;
    game.world.killPlayer();
    run(game, 1.7);
  };
  game.newGame();
  game.world.score.add(1000);
  die();
  assert.equal(game.state, 'continue');
  assert.equal(game.summary.rank, 1);
  run(game, 11);
  assert.equal(game.state, 'gameOver');
  assert.equal(game.scoreboard.entries.length, 1);
  game.newGame();
  game.world.score.cheated = true;
  game.world.score.add(9000);
  die();
  assert.equal(game.scoreboard.entries.length, 1);
});

test('เครื่องบินแต่ละลำต่างกันจริง และ Continue ยังใช้ลำเดิม', () => {
  const stats = CONFIG.planes.map((plane) => {
    const p = new Player();
    p.plane = plane;
    p.newGame();
    const input = { moveVector: (o) => Object.assign(o, { x: 1, y: 0 }), consumeTouchDelta: (o) => Object.assign(o, { x: 0, y: 0 }), down: () => false };
    const x = p.x;
    p.update(DT, input, {});
    return { hp: p.hp, bombs: p.bombs, dx: p.x - x };
  });
  assert.deepEqual(stats.map((s) => s.hp), [100, 75, 140]);
  assert.deepEqual(stats.map((s) => s.bombs), [2, 2, 3]);
  assert.ok(stats[1].dx > stats[0].dx && stats[0].dx > stats[2].dx);

  const { game } = makeGame();
  game.planeIndex = 2;
  game.newGame();
  game.continueGame();
  assert.equal(game.world.player.plane.id, 'titan');
  assert.equal(game.world.player.hp, 140);
});

test('จอย: เริ่มเกม บิน ยิง หยุด และเล่นต่อ', () => {
  const { game, input } = makeGame();
  run(game, 0.6);
  const press = (...b) => {
    pads = [pad(b)];
    game.update(DT);
    pads = [pad()];
    game.update(DT);
  };
  press(9);
  assert.equal(game.state, 'playing');
  const p = game.world.player;
  const x = p.x;
  pads = [pad([0], [1, 0])];
  run(game, 0.2);
  assert.ok(p.x > x + 40);
  assert.ok(game.world.playerBullets.count > 0);
  press(1);
  assert.equal(p.bombs, p.plane.startBombs - 1);
  press(9);
  assert.equal(game.state, 'paused');
  pads = [pad([9])];
  run(game, 0.5); // กดค้างไม่สลับไปมา
  assert.equal(game.state, 'playing');
  pads = [pad([], [0.1, 0.1])];
  const y = p.y;
  run(game, 0.2);
  assert.equal(p.y, y, 'deadzone');
  window.dispatchEvent(new Event('gamepaddisconnected'));
  pads = [];
  game.update(DT);
  assert.equal(game.state, 'paused');
  assert.equal(input.touchMode, false);
});

test('จอย: START ช่วงต้นจอ Continue ไม่ทำให้ยอมแพ้', () => {
  const { game } = makeGame();
  game.newGame();
  game.gameOver();
  pads = [pad([9])];
  game.update(DT);
  assert.equal(game.state, 'continue');
  pads = [pad()];
  run(game, 1.2);
  pads = [pad([9])];
  game.update(DT);
  assert.equal(game.state, 'playing');
  pads = [];
});
