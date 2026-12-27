import { CONFIG } from '../config.js';
import { loadMuted, saveMuted, loadVolume, saveVolume } from './storage.js';
import { Music } from './music.js';

const VOLUME_KEYS = { music: CONFIG.musicVolumeKey, sfx: CONFIG.sfxVolumeKey };

// เสียงทั้งหมดสังเคราะห์ด้วย Web Audio API (ไม่มีไฟล์เสียง)
// AudioContext ถูกสร้างหลัง user gesture ครั้งแรก (ข้อบังคับของเบราว์เซอร์)

// ระยะห่างขั้นต่ำระหว่างเสียงซ้ำ (วินาที) กันเสียงซ้อนจนแตก
const THROTTLE = {
  shoot: 0.07,
  enemyShoot: 0.08,
  hit: 0.05,
  explosion: 0.04,
  bigExplosion: 0.15,
  powerup: 0.05,
  firework: 0.15,
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = loadMuted();
    this.lastPlayed = {};
    this.volume = {
      music: loadVolume(VOLUME_KEYS.music, CONFIG.audio.defaultMusic),
      sfx: loadVolume(VOLUME_KEYS.sfx, CONFIG.audio.defaultSfx),
    };
    this.music = new Music(this);
    this.musicHeld = false; // เงียบเพลงตอนสลับไปหน้าต่างอื่น จนกว่าจะกด/แตะอีกครั้ง
  }

  unlock() {
    this.musicHeld = false;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : CONFIG.audio.masterVolume;
    // compressor กันเสียงระเบิดหลายลูกพร้อมกันแล้วแตก
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);

    // แยกสาย เพลง / เอฟเฟกต์ เพื่อปรับระดับเสียงอิสระ
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.volume.music * CONFIG.audio.musicBoost;
    this.musicBus.connect(this.master);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.volume.sfx;
    this.sfxBus.connect(this.master);

    // white noise buffer 1 วินาที ใช้ร่วมกันทุกเสียงระเบิด
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  toggleMute() {
    this.muted = !this.muted;
    saveMuted(this.muted);
    if (this.master) this.master.gain.value = this.muted ? 0 : CONFIG.audio.masterVolume;
    return this.muted;
  }

  // kind: 'music' | 'sfx' — ปัดเป็นขั้นละ 10%, คืน true ถ้าค่าเปลี่ยน
  setVolume(kind, value) {
    const v = Math.round(Math.max(0, Math.min(1, value)) * 10) / 10;
    if (v === this.volume[kind]) return false;
    this.volume[kind] = v;
    saveVolume(VOLUME_KEYS[kind], v);
    if (this.ctx) {
      if (kind === 'music') this.musicBus.gain.value = v * CONFIG.audio.musicBoost;
      else this.sfxBus.gain.value = v;
    }
    return true;
  }

  // เรียกทุก step: เล่นเพลงต่อ
  updateMusic(track, transpose) {
    this.music.setTrack(track, transpose);
    if (!this.ctx || this.muted || this.musicHeld || this.volume.music === 0 || this.ctx.state !== 'running') return;
    this.music.update(this.ctx.currentTime);
  }

  play(name) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const gap = THROTTLE[name];
    if (gap && now - (this.lastPlayed[name] || -1) < gap) return;
    this.lastPlayed[name] = now;
    const fn = this[`sfx_${name}`];
    if (fn) fn.call(this, now);
  }

  // ---------------------------------------------------------------- building blocks

  env(t, peak, attack, decay, out = this.sfxBus) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(out);
    return g;
  }

  tone(t, type, f0, f1, dur, peak, attack = 0.005, out = this.sfxBus) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    o.connect(this.env(t, peak, attack, dur, out));
    o.start(t);
    o.stop(t + attack + dur + 0.05);
  }

  noiseBurst(t, dur, peak, filterType, f0, f1, q = 1, out = this.sfxBus) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    src.connect(f);
    f.connect(this.env(t, peak, 0.005, dur, out));
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.1);
  }

  // ---------------------------------------------------------------- sound effects

  sfx_shoot(t) {
    this.tone(t, 'square', 1400, 500, 0.05, 0.05);
    this.noiseBurst(t, 0.04, 0.05, 'highpass', 3000, 1500);
  }

  sfx_enemyShoot(t) {
    this.tone(t, 'triangle', 620, 300, 0.08, 0.05);
  }

  sfx_hit(t) {
    this.noiseBurst(t, 0.04, 0.08, 'bandpass', 2500, 1200, 2);
  }

  sfx_explosion(t) {
    this.noiseBurst(t, 0.45, 0.5, 'lowpass', 1800, 120);
    this.tone(t, 'sine', 140, 40, 0.3, 0.4);
  }

  sfx_bigExplosion(t) {
    this.noiseBurst(t, 1.1, 0.8, 'lowpass', 1200, 60);
    this.tone(t, 'sine', 90, 25, 0.9, 0.7);
    this.noiseBurst(t + 0.15, 0.6, 0.4, 'lowpass', 800, 80);
  }

  sfx_playerHit(t) {
    this.tone(t, 'sawtooth', 300, 70, 0.25, 0.25);
    this.noiseBurst(t, 0.2, 0.3, 'lowpass', 2500, 300);
  }

  sfx_shieldBreak(t) {
    this.tone(t, 'sine', 1600, 300, 0.35, 0.25);
    this.tone(t, 'triangle', 2400, 600, 0.25, 0.15);
    this.noiseBurst(t, 0.25, 0.2, 'highpass', 4000, 1500);
  }

  sfx_powerup(t) {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(t + i * 0.06, 'triangle', f, f, 0.12, 0.18));
    [1047, 1319].forEach((f, i) => this.tone(t + 0.24 + i * 0.05, 'sine', f, f, 0.15, 0.1));
  }

  sfx_bomb(t) {
    this.noiseBurst(t, 1.4, 0.9, 'bandpass', 300, 60, 0.7);
    this.noiseBurst(t, 0.6, 0.5, 'highpass', 6000, 400);
    this.tone(t, 'sine', 70, 20, 1.3, 0.9);
    this.tone(t, 'sawtooth', 200, 30, 0.8, 0.2);
  }

  sfx_bossAlarm(t) {
    for (let i = 0; i < 4; i++) {
      this.tone(t + i * 0.5, 'square', 440, 440, 0.22, 0.12, 0.01);
      this.tone(t + i * 0.5 + 0.25, 'square', 330, 330, 0.22, 0.12, 0.01);
    }
  }

  // เสียงชาร์จเตือนก่อนบอสใช้ท่าใหญ่
  sfx_charge(t) {
    this.tone(t, 'sawtooth', 180, 900, 0.8, 0.12, 0.05);
  }

  sfx_beam(t) {
    this.tone(t, 'sawtooth', 420, 160, 1, 0.2, 0.02);
    this.noiseBurst(t, 1, 0.25, 'bandpass', 2200, 700);
  }

  sfx_stageClear(t) {
    const notes = [523, 659, 784, 659, 784, 1047];
    notes.forEach((f, i) => this.tone(t + i * 0.12, 'triangle', f, f, 0.2, 0.2));
    this.tone(t + notes.length * 0.12, 'triangle', 1047, 1047, 0.6, 0.22);
  }

  // เพลงชัยชนะตอนเริ่มฉากจบ
  sfx_fanfare(t) {
    const notes = [392, 523, 659, 784, 659, 784];
    const lens = [0.14, 0.14, 0.14, 0.32, 0.14, 0.14];
    let at = t;
    notes.forEach((f, i) => {
      this.tone(at, 'triangle', f, f, lens[i] + 0.1, 0.2);
      this.tone(at, 'square', f / 2, f / 2, lens[i] + 0.05, 0.05);
      at += lens[i];
    });
    for (const f of [523, 659, 784, 1047]) this.tone(at, 'triangle', f, f, 1.2, 0.12);
  }

  sfx_firework(t) {
    this.noiseBurst(t, 0.5, 0.3, 'lowpass', 2500, 200);
    this.noiseBurst(t + 0.05, 0.35, 0.08, 'highpass', 6000, 3000);
  }

  sfx_tick(t) {
    this.tone(t, 'square', 990, 990, 0.06, 0.08);
  }

  sfx_gameOver(t) {
    [392, 330, 262, 196].forEach((f, i) => this.tone(t + i * 0.25, 'triangle', f, f * 0.98, 0.35, 0.22));
  }

  sfx_select(t) {
    this.tone(t, 'square', 880, 1320, 0.08, 0.1);
  }

  sfx_pause(t) {
    this.tone(t, 'triangle', 660, 440, 0.12, 0.12);
  }
}
