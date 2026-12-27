import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { handleCollisions } from '../src/game/collision.js';

function makeWorld(over = {}) {
  const calls = { enemy: [], player: [], boss: [], pickup: [] };
  return {
    calls,
    player: { x: 100, y: 100, r: CONFIG.player.hitRadius, alive: true, invulnerable: false },
    enemies: [],
    boss: null,
    powerups: [],
    playerBullets: { active: [] },
    enemyBullets: { active: [] },
    damageEnemy: (e, d) => calls.enemy.push([e, d]),
    damageBoss: (d) => calls.boss.push(d),
    hurtPlayer: (d) => calls.player.push(d),
    collectPowerup: (p) => calls.pickup.push(p),
    ...over,
  };
}

const bullet = (x, y) => ({ x, y, r: 5, damage: 20, alive: true });

test('กระสุนหนึ่งนัดโดนศัตรูได้ลำเดียว', () => {
  const b = bullet(300, 300);
  const enemy = () => ({ x: 300, y: 300, r: 18, hp: 20, alive: true, type: 'fighter' });
  const w = makeWorld({ playerBullets: { active: [b] }, enemies: [enemy(), enemy()] });
  handleCollisions(w);
  assert.equal(w.calls.enemy.length, 1);
  assert.equal(b.alive, false);
});

test('กระสุนศัตรูโดนผู้เล่นได้นัดเดียวต่อ step และพลาดเมื่ออยู่ไกล', () => {
  const far = bullet(140, 100);
  const w = makeWorld({ enemyBullets: { active: [far, bullet(100, 100), bullet(100, 100)] } });
  handleCollisions(w);
  assert.deepEqual(w.calls.player, [20]);
  assert.equal(far.alive, true);
});

test('ช่วงอมตะไม่โดนดาเมจแต่เก็บไอเทมได้', () => {
  const w = makeWorld({
    enemyBullets: { active: [bullet(100, 100)] },
    powerups: [{ x: 100, y: 100, r: 14, alive: true }],
  });
  w.player.invulnerable = true;
  handleCollisions(w);
  assert.equal(w.calls.player.length, 0);
  assert.equal(w.calls.pickup.length, 1);
});

test('kamikaze ชนแรงกว่าศัตรูทั่วไป', () => {
  for (const [type, dmg] of [['kamikaze', CONFIG.damage.kamikaze], ['fighter', CONFIG.damage.contact]]) {
    const w = makeWorld({ enemies: [{ x: 100, y: 100, r: 15, hp: 12, alive: true, type }] });
    handleCollisions(w);
    assert.deepEqual(w.calls.player, [dmg]);
  }
});
