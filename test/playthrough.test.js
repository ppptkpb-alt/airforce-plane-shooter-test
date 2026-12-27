import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeScreen } from './helpers.js';
import { CONFIG } from '../src/config.js';

const { Input } = await import('../src/core/input.js');
const { Game } = await import('../src/game/game.js');

// บอทอมตะบินส่ายยิงไปเรื่อยๆ: ทุกด่านต้องเล่นจบได้และวาดได้โดยไม่ error
CONFIG.modes.forEach((mode, index) => {
  test(`เล่นจบทั้ง 4 ด่าน ระดับ${mode.label}`, () => {
    const screen = fakeScreen();
    const input = new Input(screen);
    const game = new Game(screen, input);
    game.modeIndex = index;
    game.newGame();
    game.world.godInvincible = true;
    const p = game.world.player;
    let steps = 0;
    while (game.state !== 'victory' && steps < 60 * 60 * 15) {
      input.heldCodes.clear();
      input.heldCodes.add('Space');
      input.heldCodes.add(Math.floor(steps / 80) % 2 ? 'KeyA' : 'KeyD');
      if (game.state === 'stageClear') input.pressedActions.add('skip');
      game.update(CONFIG.fixedStep);
      if (steps % 30 === 0) game.render(0.5);
      steps++;
    }
    assert.equal(game.state, 'victory');
    assert.equal(game.stageIndex, 3);
    assert.ok(Number.isInteger(game.world.score.score) && game.world.score.score > 0);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    console.log(`${mode.id}: ${(steps / 3600).toFixed(1)} นาที, คะแนน ${game.world.score.score}`);
  });
});
