import { CONFIG } from '../config.js';
import { text } from './hud.js';

const WINDOW_MS = 1000;

// ตัววัด FPS: เปิดด้วย ?fps ท้าย URL (ใช้บนมือถือได้)
// สรุปทุก 1 วินาที: จำนวนเฟรม, เฟรมที่ช้าที่สุด, เวลาที่โค้ดใช้ต่อเฟรม
export class FpsMeter {
  constructor() {
    this.frames = 0;
    this.elapsed = 0;
    this.worst = 0;
    this.work = 0;
    this.label = 'FPS …';
  }

  add(frameMs, workMs) {
    this.frames++;
    this.elapsed += frameMs;
    this.worst = Math.max(this.worst, frameMs);
    this.work += workMs;
    if (this.elapsed < WINDOW_MS) return;
    const fps = Math.round((this.frames * 1000) / this.elapsed);
    this.label = `FPS ${fps} · ช้าสุด ${this.worst.toFixed(0)}ms · โค้ด ${(this.work / this.frames).toFixed(1)}ms`;
    this.frames = this.elapsed = this.worst = this.work = 0;
  }

  draw(ctx) {
    text(ctx, this.label, CONFIG.width / 2, CONFIG.height - 8, 10, '#7dffa0', 'center');
  }
}
