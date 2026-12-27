import { CONFIG } from '../config.js';
import { STAGES } from '../levels.js';
import { World } from './world.js';
import { WaveManager } from './waves.js';
import { Background } from '../render/background.js';
import { Renderer } from '../render/renderer.js';
import { Hud } from '../ui/hud.js';
import * as Screens from '../ui/screens.js';
import { Audio } from '../core/audio.js';
import { Ending } from '../ui/ending.js';
import { loadChoice, saveChoice } from '../core/storage.js';
import { Scoreboard } from './scoreboard.js';
import { Interpolator } from '../core/interpolate.js';

const SC = CONFIG.stage;
const MENU = CONFIG.menu;
const SCREEN_INPUT_LOCK = 0.8; // กันกดข้ามหน้าจอสรุปโดยไม่ตั้งใจ (เช่น ยังกด Space ค้าง)
const VICTORY_INPUT_LOCK = 2;
const ENDING_SKIP_LOCK = 2;
const TITLE_INPUT_LOCK = 0.5; // กันกดต่อเนื่องจากจอสรุปแล้วเข้าเกมใหม่ทันที
const STAGE_CLEAR_BONUS = 5000;
const CONTINUE_TIME = 10; // นับถอยหลัง 9 → 0
const CONTINUE_INPUT_LOCK = 1;
const ENDING_MUSIC_DELAY = 2.6; // รอ fanfare จบก่อนขึ้นเพลง
const BOSS_PHASES = ['warning', 'boss', 'bossDead'];

// state machine หลัก:
//   title → playing ⇄ paused → stageClear → playing (ด่านถัดไป) … → ending (คัตซีน) → victory → title
//   title ⇄ scores (ตารางคะแนน)
//                           ↘ continue (นับถอยหลัง) → playing (ด่านเดิม/เริ่มที่บอส) | gameOver → title
// หน้าสรุป/คัตซีนข้ามได้ด้วย Enter หรือแตะจอเท่านั้น (Space = ยิง จึงไม่นับ)
// ภายใน playing มี stagePhase: intro → waves → warning → boss → bossDead
export class Game {
  constructor(screen, input) {
    this.screen = screen;
    this.input = input;
    this.audio = new Audio();
    this.world = new World(this.audio);
    this.waves = new WaveManager();
    this.background = new Background();
    this.renderer = new Renderer(screen);
    this.hud = new Hud();

    this.state = 'title';
    this.stateTime = 0;
    this.stageIndex = 0;
    this.stagePhase = 'intro';
    this.phaseTimer = 0;
    this.summary = null;
    this.ending = null;
    this.god = false; // God Mode สำหรับทดสอบด่าน (กด F2 เพื่อเปิด)
    this.continues = 0;
    this.deathPhase = null;
    this.bossCheckpoint = false; // จบ intro แล้วข้ามไปบอสเลย (continue ตอนตายที่บอส)
    this.lastTick = 0;
    this.modeIndex = loadChoice(CONFIG.modeKey, CONFIG.modes, CONFIG.defaultMode);
    this.planeIndex = loadChoice(CONFIG.planeKey, CONFIG.planes, 0);
    this.scoreboard = new Scoreboard(this.world.score.highScore);
    this.interpolator = new Interpolator();
    this.slider = null; // แถบปรับเสียงที่กำลังลาก: 'music' | 'sfx'

    input.onGesture(() => this.audio.unlock());
    // สลับแท็บ/หน้าต่าง → หยุดเกมอัตโนมัติ
    input.onBlurEvent(() => {
      this.audio.musicHeld = true;
      if (this.state === 'playing') this.setState('paused');
    });
  }

  get stage() {
    return STAGES[this.stageIndex];
  }

  get mode() {
    return CONFIG.modes[this.modeIndex];
  }

  get plane() {
    return CONFIG.planes[this.planeIndex];
  }

  // หน้าแรก: ระดับความยาก (← →) เครื่องบิน (↑ ↓) หรือแตะปุ่ม — คืน true ถ้าการแตะครั้งนี้โดนปุ่ม
  updateTitleSelect() {
    const { input } = this;
    const modeTap = MENU.modes.findIndex((r) => input.tapped(r));
    let mode = modeTap >= 0 ? modeTap : this.modeIndex;
    if (input.pressed('left')) mode--;
    if (input.pressed('right')) mode++;
    mode = Math.max(0, Math.min(CONFIG.modes.length - 1, mode));
    if (mode !== this.modeIndex) {
      this.modeIndex = mode;
      saveChoice(CONFIG.modeKey, this.mode);
      this.audio.play('tick');
    }

    const prev = input.tapped(MENU.planePrev);
    const next = input.tapped(MENU.planeNext);
    const turn = (next || input.pressed('down') ? 1 : 0) - (prev || input.pressed('up') ? 1 : 0);
    if (turn) {
      const n = CONFIG.planes.length;
      this.planeIndex = (this.planeIndex + turn + n) % n;
      saveChoice(CONFIG.planeKey, this.plane);
      this.audio.play('tick');
    }
    return modeTap >= 0 || prev || next;
  }

  // บันทึกคะแนนรอบนี้ลงตาราง คืนอันดับ (0 = ไม่ติด / God Mode)
  recordScore(cleared = false) {
    const s = this.world.score;
    s.commit();
    if (s.cheated) return 0;
    return this.scoreboard.add({
      score: s.score,
      stage: this.stageIndex + 1,
      mode: this.world.mode.id,
      plane: this.world.player.plane.id,
      cleared,
      date: Date.now(),
    });
  }

  setState(state) {
    this.state = state;
    this.stateTime = 0;
    this.input.gameButtons = state === 'playing';
    if (state === 'playing') this.input.clearTouchDelta();
  }

  confirmPressed() {
    const i = this.input;
    return i.pressed('confirm') || i.pressed('tap');
  }

  skipPressed() {
    const i = this.input;
    return i.pressed('skip') || i.pressed('tap');
  }

  // ---------------------------------------------------------------- flow

  newGame(stageIndex = 0) {
    this.world.setDifficulty(STAGES[stageIndex].difficulty, this.mode);
    this.world.player.plane = this.plane;
    this.world.newGame();
    this.world.score.cheated = this.god;
    this.continues = 0;
    this.startStage(stageIndex);
    this.audio.play('select');
  }

  startStage(index) {
    this.stageIndex = index;
    const stage = this.stage;
    this.world.clearStage();
    this.world.setDifficulty(stage.difficulty, this.mode);
    this.world.player.respawn(SC.introTime);
    this.background.setTheme(stage.theme);
    this.waves.start(stage);
    this.stagePhase = 'intro';
    this.phaseTimer = SC.introTime;
    this.bossCheckpoint = false;
    this.setState('playing');
  }

  // ข้าม wave ที่เหลือ → WARNING → บอส
  skipToBoss() {
    const w = this.world;
    this.waves.index = this.waves.events.length;
    w.enemies.length = 0;
    w.enemyBullets.clear();
    this.stagePhase = 'warning';
    this.phaseTimer = SC.bossWarningTime;
    this.audio.play('bossAlarm');
  }

  stageCleared() {
    const w = this.world;
    const bonus = w.score.add(STAGE_CLEAR_BONUS * (this.stageIndex + 1));
    const finished = this.stageIndex + 1 >= STAGES.length;
    w.score.commit();
    this.summary = {
      rank: finished ? this.recordScore(true) : 0,
      plane: w.player.plane.id,
      stage: this.stageIndex + 1,
      kills: w.kills,
      bestCombo: w.score.bestCombo,
      bonus,
      score: w.score.score,
      totalKills: w.totalKills,
      highScore: w.score.highScore,
      newHighScore: w.score.newHighScore,
      continues: this.continues,
    };
    if (finished) {
      const p = w.player;
      this.ending = new Ending(this.summary, p.x, p.y, this.audio);
      this.setState('ending');
    } else {
      this.audio.play('stageClear');
      this.setState('stageClear');
    }
  }

  // หมดชีวิต → ถามว่าจะ continue ไหม (คะแนนรอบนี้บันทึกไว้ก่อน)
  gameOver() {
    const w = this.world;
    this.summary = {
      rank: this.recordScore(),
      stage: this.stageIndex + 1,
      score: w.score.score,
      highScore: w.score.highScore,
      newHighScore: w.score.newHighScore,
    };
    this.deathPhase = this.stagePhase;
    this.lastTick = CONTINUE_TIME;
    this.setState('continue');
  }

  // เล่นต่อที่ด่านเดิม: ชีวิตเต็ม คะแนนเริ่มใหม่ ถ้าตายที่บอสจะเริ่มที่บอสเลย
  continueGame() {
    const w = this.world;
    const p = w.player;
    const weapon = p.weaponLevel;
    p.newGame();
    p.weaponLevel = Math.max(2, weapon);
    const cheated = w.score.cheated;
    w.score.reset();
    w.score.cheated = cheated;
    this.continues++;
    this.startStage(this.stageIndex);
    this.bossCheckpoint = BOSS_PHASES.includes(this.deathPhase);
    this.audio.play('select');
  }

  giveUp() {
    this.audio.play('gameOver');
    this.setState('gameOver');
  }

  get continueSecondsLeft() {
    return Math.max(0, Math.ceil(CONTINUE_TIME - 1 - this.stateTime));
  }

  // เพลงที่ควรเล่นตอนนี้ (null = เงียบ ให้เสียงเตือน/jingle เด่น)
  get musicTrack() {
    switch (this.state) {
      case 'title':
      case 'scores':
      case 'victory':
        return 'title';
      case 'ending':
        return this.stateTime > ENDING_MUSIC_DELAY ? 'title' : null;
      case 'playing':
      case 'paused':
        if (this.stagePhase === 'boss') return 'boss';
        return BOSS_PHASES.includes(this.stagePhase) ? null : this.stage.theme;
      default:
        return null;
    }
  }

  // ---------------------------------------------------------------- update

  // ปรับเสียงในจอ Pause: ลากแถบ หรือ ←/→ = เพลง, ↑/↓ = เอฟเฟกต์
  updateVolume() {
    const { input, audio } = this;
    for (const kind of ['music', 'sfx']) if (input.tapped(MENU[kind])) this.slider = kind;
    if (this.slider) {
      const bar = MENU.sliderBar;
      if (audio.setVolume(this.slider, (input.pointerPos.x - bar.x) / bar.w)) audio.play('tick');
      if (!input.pointerHeld) this.slider = null;
    }
    const step = (kind, up, down) => {
      const d = (input.pressed(up) ? 0.1 : 0) - (input.pressed(down) ? 0.1 : 0);
      if (d && audio.setVolume(kind, audio.volume[kind] + d)) audio.play('tick');
    };
    step('music', 'right', 'left');
    step('sfx', 'up', 'down');
  }

  update(dt) {
    const input = this.input;
    this.interpolator.snapshot([...this.world.movers, ...this.background.movers]);
    input.poll();
    this.stateTime += dt;
    this.background.update(dt);
    if (input.pressed('mute')) this.audio.toggleMute();
    this.updateGod();

    switch (this.state) {
      case 'title':
        this.world.time += dt;
        if (input.pressed('scores') || input.tapped(MENU.scores)) {
          this.audio.play('select');
          this.setState('scores');
        } else if (!this.updateTitleSelect() && this.stateTime > TITLE_INPUT_LOCK && this.confirmPressed()) this.newGame();
        break;

      case 'scores':
        this.world.time += dt;
        if (['back', 'quit', 'scores', 'confirm'].some((a) => input.pressed(a)) || input.tapped(MENU.back)) {
          this.audio.play('select');
          this.setState('title');
        }
        break;

      case 'playing':
        if (input.pressed('pause')) {
          this.audio.play('pause');
          this.setState('paused');
          break;
        }
        this.updatePlaying(dt);
        break;

      case 'paused':
        // แตะนอกปุ่มไม่มีผล กันเผลอกลับเข้าเล่นตอนจะกดปุ่มอื่น
        this.updateVolume();
        if (input.tapped(MENU.mute)) this.audio.toggleMute();
        if (input.pressed('quit') || input.tapped(MENU.quit)) {
          this.recordScore();
          this.setState('title');
        } else if (input.pressed('pause') || input.pressed('confirm') || input.tapped(MENU.resume)) {
          this.setState('playing');
        }
        break;

      case 'stageClear':
        this.world.fx.update(dt);
        this.world.time += dt;
        if (this.stateTime > SCREEN_INPUT_LOCK && this.skipPressed()) this.startStage(this.stageIndex + 1);
        break;

      case 'continue': {
        this.world.fx.update(dt);
        const left = this.continueSecondsLeft;
        if (left < this.lastTick) {
          this.lastTick = left;
          this.audio.play('tick');
        }
        const ready = this.stateTime > CONTINUE_INPUT_LOCK;
        const giveUpTapped = input.tapped(MENU.giveUp);
        if (ready && this.skipPressed() && !giveUpTapped) this.continueGame();
        else if ((ready && giveUpTapped) || input.pressed('pause') || input.pressed('quit') || this.stateTime >= CONTINUE_TIME) this.giveUp();
        break;
      }

      case 'ending':
        this.ending.update(dt);
        this.background.speedMul = this.ending.backgroundSpeed();
        if (this.ending.done || (this.stateTime > ENDING_SKIP_LOCK && this.skipPressed())) {
          this.background.speedMul = 1;
          this.ending = null;
          this.setState('victory');
        }
        break;

      case 'gameOver':
      case 'victory': {
        this.world.fx.update(dt);
        this.world.time += dt;
        const lock = this.state === 'victory' ? VICTORY_INPUT_LOCK : SCREEN_INPUT_LOCK;
        if (this.stateTime > lock && this.skipPressed()) {
          this.audio.play('select');
          this.setState('title');
        }
        break;
      }
    }

    const track = this.musicTrack;
    this.audio.updateMusic(track, track === 'boss' ? this.stageIndex : 0); // เพลงบอสคีย์สูงขึ้นทุกด่าน
    input.endStep();
  }

  updatePlaying(dt) {
    const w = this.world;
    w.update(dt, this.input);

    switch (this.stagePhase) {
      case 'intro':
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          if (this.bossCheckpoint) {
            this.bossCheckpoint = false;
            this.skipToBoss();
          } else {
            this.stagePhase = 'waves';
          }
        }
        break;

      case 'waves':
        this.waves.update(dt, w);
        if (this.waves.allSpawned && w.enemies.length === 0) {
          this.stagePhase = 'warning';
          this.phaseTimer = SC.bossWarningTime;
          this.audio.play('bossAlarm');
        }
        break;

      case 'warning':
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          w.spawnBoss(this.stage.boss);
          this.stagePhase = 'boss';
        }
        break;

      case 'boss':
        if (w.bossDefeated) {
          this.stagePhase = 'bossDead';
          this.phaseTimer = SC.clearDelay;
          w.magnet = true;
        }
        break;

      case 'bossDead':
        // ช่วงเก็บไอเทมที่บอสดรอป
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0 && w.player.alive) this.stageCleared();
        break;
    }

    if (w.gameOver) this.gameOver();
  }

  // ---------------------------------------------------------------- god mode

  updateGod() {
    const input = this.input;
    const w = this.world;
    if (input.pressed('god')) {
      this.god = !this.god;
      w.godInvincible = this.god;
      if (this.god) w.score.cheated = true;
      this.audio.play('select');
    }
    if (!this.god) return;

    if (input.pressed('godInvincible')) w.godInvincible = !w.godInvincible;

    // วาร์ปไปด่าน 1–4
    if (['title', 'playing', 'paused'].includes(this.state)) {
      for (let i = 0; i < STAGES.length; i++) {
        if (!input.pressed(`stage${i + 1}`)) continue;
        if (this.state === 'title') this.newGame(i);
        else this.startStage(i);
        return;
      }
    }

    if (this.state !== 'playing') return;
    const p = w.player;

    if (input.pressed('godPower')) {
      p.weaponLevel = CONFIG.weapons.maxLevel;
      p.bombs = CONFIG.player.maxBombs;
      w.fx.floatText(p.x, p.y - 30, 'MAX POWER', '#ffb347');
    }

    if (input.pressed('godBoss') && (this.stagePhase === 'intro' || this.stagePhase === 'waves')) this.skipToBoss();

    // ลด HP บอสลงต่ำกว่าเกณฑ์ phase ถัดไปพอดี (phase สุดท้าย = ฆ่าทิ้ง)
    if (input.pressed('godBossHit') && w.boss?.targetable) {
      const b = w.boss;
      const th = CONFIG.boss.phaseThresholds[b.phase];
      const damage = th === undefined ? b.hp : Math.max(1, b.hp - (th * b.maxHp - 1));
      w.damageBoss(damage, b.x, b.y);
    }

    // ข้ามด่าน (ยกเว้นช่วงบอสตายแล้ว ซึ่งจะผ่านด่านเองอยู่แล้ว)
    if (input.pressed('godNext') && this.stagePhase !== 'bossDead') {
      this.stageCleared();
    }
  }

  // ---------------------------------------------------------------- render

  render(alpha = 1) {
    this.interpolator.apply([...this.world.movers, ...this.background.movers], alpha);
    this.draw();
    this.interpolator.restore();
  }

  draw() {
    const ctx = this.renderer.ctx;
    const touch = this.input.touchMode;
    const t = this.stateTime;
    this.screen.beginFrame();
    this.renderer.clear(this.background);

    if (this.state === 'title') {
      this.background.drawBack(ctx);
      this.background.drawFront(ctx);
      Screens.drawTitle(ctx, this.world.time, this.world.score.highScore, touch, this.modeIndex, this.plane);
      if (this.god) this.hud.drawGod(ctx, this.world, true);
      return;
    }

    if (this.state === 'scores') {
      this.background.drawBack(ctx);
      this.background.drawFront(ctx);
      Screens.drawScores(ctx, this.scoreboard, touch);
      return;
    }

    if (this.state === 'ending') {
      this.background.drawBack(ctx);
      this.background.drawFront(ctx);
      this.ending.draw(ctx, this.stateTime > ENDING_SKIP_LOCK, touch);
      return;
    }

    this.renderer.drawWorld(this.world, this.background);
    this.hud.draw(ctx, this.world, this.stageIndex + 1, touch && this.state === 'playing', this.continues);
    this.hud.drawBossBar(ctx, this.world.boss);
    if (this.god) this.hud.drawGod(ctx, this.world, false);

    if (this.state === 'playing') {
      if (this.stagePhase === 'intro') {
        Screens.drawStageIntro(ctx, this.stageIndex + 1, this.stage.name, 1 - this.phaseTimer / SC.introTime);
      } else if (this.stagePhase === 'warning') {
        Screens.drawBossWarning(ctx, this.world.time, this.stage.boss.name);
      }
      return;
    }

    const ready = this.stateTime > (this.state === 'victory' ? VICTORY_INPUT_LOCK : SCREEN_INPUT_LOCK);
    switch (this.state) {
      case 'paused':
        Screens.drawPause(ctx, this.audio, touch);
        break;
      case 'stageClear':
        Screens.drawStageClear(ctx, t, { ...this.summary, ready }, touch);
        break;
      case 'continue':
        Screens.drawContinue(ctx, t, this.continueSecondsLeft, {
          stage: this.stageIndex + 1,
          atBoss: BOSS_PHASES.includes(this.deathPhase),
          ready: this.stateTime > CONTINUE_INPUT_LOCK,
        }, touch);
        break;
      case 'gameOver':
        Screens.drawGameOver(ctx, t, { ...this.summary, ready }, touch);
        break;
      case 'victory':
        Screens.drawVictory(ctx, t, { ...this.summary, ready }, touch);
        break;
    }
  }
}
