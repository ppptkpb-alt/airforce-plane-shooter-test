import { CONFIG } from '../config.js';
import { Gamepads } from './gamepad.js';

// แผนที่ action → ปุ่มคีย์บอร์ด (event.code)
const BINDINGS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  fire: ['Space'],
  bomb: ['KeyB'],
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter', 'Space'], // ใช้เฉพาะหน้า title
  skip: ['Enter'], // หน้าสรุป/คัตซีน — ไม่รวม Space เพราะผู้เล่นมักกดยิงค้างอยู่
  mute: ['KeyM'],
  quit: ['KeyQ'],
  scores: ['KeyT'],
  back: ['Escape'],
  // God Mode (ทดสอบด่าน) — ปุ่มอื่นนอกจาก god ทำงานเฉพาะตอนเปิดโหมดแล้ว
  god: ['F2', 'Backquote'], // ` มักถูก Windows ใช้เป็นปุ่มสลับภาษาไทย/อังกฤษ → F2 เป็นปุ่มหลัก
  godInvincible: ['KeyI'],
  godNext: ['KeyN'],
  godBoss: ['KeyK'],
  godBossHit: ['KeyJ'],
  godPower: ['KeyU'],
  stage1: ['Digit1'],
  stage2: ['Digit2'],
  stage3: ['Digit3'],
  stage4: ['Digit4'],
};

const CODE_TO_ACTIONS = new Map();
for (const [action, codes] of Object.entries(BINDINGS)) {
  for (const code of codes) {
    if (!CODE_TO_ACTIONS.has(code)) CODE_TO_ACTIONS.set(code, []);
    CODE_TO_ACTIONS.get(code).push(action);
  }
}

function inCircle(p, c) {
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return dx * dx + dy * dy <= c.r * c.r;
}

function inRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

// รวม input จากคีย์บอร์ด, touch และจอยเกม
// - held: กดค้างอยู่ / pressed: เพิ่งกดใน step นี้ (ล้างด้วย endStep())
// - touch: ลากนิ้วแบบ relative → สะสมเป็น delta ให้ผู้เล่นใช้
export class Input {
  constructor(screen) {
    this.screen = screen;
    this.heldCodes = new Set();
    this.pressedActions = new Set();
    this.touchMode = false; // เปิดเมื่อมีการแตะจอครั้งแรก (แสดงปุ่ม + ยิงอัตโนมัติ)
    this.dragPointerId = null;
    this.dragLast = { x: 0, y: 0 };
    this.touchDelta = { x: 0, y: 0 };
    this.tapPos = { x: 0, y: 0 }; // ตำแหน่งแตะ/คลิกล่าสุด (พิกัดตรรกะ)
    this.heldPointerId = null; // นิ้ว/เมาส์ที่กดค้างอยู่ (ใช้ลากแถบปรับเสียง)
    this.pointerPos = { x: 0, y: 0 };
    this.gameButtons = false; // ปุ่ม BOMB/pause บนจอทำงานเฉพาะตอนเล่น (Game เป็นคนตั้ง)
    this.pads = new Gamepads();
    this.gestureListeners = [];
    this.blurListeners = [];

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.heldCodes.delete(e.code));
    window.addEventListener('blur', () => this.onBlur());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.onBlur();
    });

    // จอยหลุดระหว่างเล่น → หยุดเกม
    window.addEventListener('gamepaddisconnected', () => {
      if (this.gameButtons) this.pressedActions.add('pause');
    });

    const canvas = screen.canvas;
    canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
    canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
    canvas.addEventListener('pointercancel', (e) => this.onPointerUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // callback เมื่อผู้ใช้มีปฏิสัมพันธ์ครั้งแรก (ใช้ปลดล็อก AudioContext)
  onGesture(fn) {
    this.gestureListeners.push(fn);
  }

  onBlurEvent(fn) {
    this.blurListeners.push(fn);
  }

  emitGesture() {
    for (const fn of this.gestureListeners) fn();
  }

  onKeyDown(e) {
    const actions = CODE_TO_ACTIONS.get(e.code);
    if (actions) {
      e.preventDefault();
      this.touchMode = false; // กลับมาใช้คีย์บอร์ด → เลิกยิงอัตโนมัติ
      if (!e.repeat) for (const a of actions) this.pressedActions.add(a);
    }
    this.heldCodes.add(e.code);
    this.emitGesture();
  }

  onBlur() {
    this.heldCodes.clear();
    this.dragPointerId = null;
    this.heldPointerId = null;
    for (const fn of this.blurListeners) fn();
  }

  onPointerDown(e) {
    e.preventDefault();
    this.emitGesture();
    const p = this.screen.toLogical(e.clientX, e.clientY);
    this.pressedActions.add('tap');
    this.tapPos = p;
    this.pointerPos = p;
    this.heldPointerId = e.pointerId;

    if (e.pointerType === 'mouse') return; // เมาส์ใช้แค่คลิกเมนู
    this.touchMode = true;

    if (this.gameButtons && inCircle(p, CONFIG.touch.bombButton)) {
      this.pressedActions.add('bomb');
      return;
    }
    if (this.gameButtons && inCircle(p, CONFIG.touch.pauseButton)) {
      this.pressedActions.add('pause');
      return;
    }
    if (this.dragPointerId === null) {
      this.dragPointerId = e.pointerId;
      this.dragLast.x = e.clientX;
      this.dragLast.y = e.clientY;
      this.screen.canvas.setPointerCapture?.(e.pointerId);
    }
  }

  onPointerMove(e) {
    if (e.pointerId === this.heldPointerId) this.pointerPos = this.screen.toLogical(e.clientX, e.clientY);
    if (e.pointerId !== this.dragPointerId) return;
    e.preventDefault();
    const d = this.screen.toLogicalDelta(e.clientX - this.dragLast.x, e.clientY - this.dragLast.y);
    this.touchDelta.x += d.x;
    this.touchDelta.y += d.y;
    this.dragLast.x = e.clientX;
    this.dragLast.y = e.clientY;
  }

  onPointerUp(e) {
    if (e.pointerId === this.heldPointerId) this.heldPointerId = null;
    if (e.pointerId === this.dragPointerId) this.dragPointerId = null;
  }

  // อ่านจอยเกม — เรียกต้นทุก step (ไม่อ่านตอนหน้าต่างไม่ได้โฟกัส)
  poll() {
    const focused = document.hasFocus?.() ?? true;
    const pads = (focused && globalThis.navigator?.getGamepads?.()) || [];
    const used = this.pads.poll(pads, this.gameButtons, (a) => {
      this.pressedActions.add(a);
      this.emitGesture();
    });
    if (used) this.touchMode = false;
  }

  // ทิศการบิน: ก้านจอย (analog) หรือปุ่มทิศ ความยาวไม่เกิน 1
  moveVector(out) {
    const axis = this.pads.axis;
    if (axis.x !== 0 || axis.y !== 0) {
      out.x = axis.x;
      out.y = axis.y;
      return out;
    }
    out.x = (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
    out.y = (this.down('down') ? 1 : 0) - (this.down('up') ? 1 : 0);
    if (out.x !== 0 && out.y !== 0) {
      out.x *= Math.SQRT1_2;
      out.y *= Math.SQRT1_2;
    }
    return out;
  }

  down(action) {
    if (this.pads.held.has(action)) return true;
    const codes = BINDINGS[action];
    if (!codes) return false;
    for (const c of codes) if (this.heldCodes.has(c)) return true;
    return false;
  }

  pressed(action) {
    return this.pressedActions.has(action);
  }

  // เพิ่งแตะ/คลิกในกรอบปุ่มเมนู
  tapped(rect) {
    return this.pressed('tap') && inRect(this.tapPos, rect);
  }

  get pointerHeld() {
    return this.heldPointerId !== null;
  }

  get touching() {
    return this.dragPointerId !== null;
  }

  // คืนค่าระยะลากนิ้วที่สะสมไว้ แล้วรีเซ็ต
  consumeTouchDelta(out) {
    out.x = this.touchDelta.x;
    out.y = this.touchDelta.y;
    this.touchDelta.x = 0;
    this.touchDelta.y = 0;
    return out;
  }

  // ทิ้งระยะลากที่ค้างอยู่ กันเครื่องกระโดดเมื่อกลับเข้าเล่น
  clearTouchDelta() {
    this.touchDelta.x = 0;
    this.touchDelta.y = 0;
  }

  endStep() {
    this.pressedActions.clear();
  }
}
