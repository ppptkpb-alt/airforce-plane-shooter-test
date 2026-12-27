// จอยเกม (standard mapping: Xbox / PlayStation / จอยทั่วไป) → action ของเกม
const DEADZONE = 0.22;
const MENU_THRESHOLD = 0.6; // ดันก้านแรงแค่ไหนจึงนับเป็นการกดทิศในเมนู

// ปุ่ม → action แยกตามว่ากำลังเล่นหรืออยู่ในเมนู
const PLAY_BUTTONS = { 0: ['fire'], 7: ['fire'], 1: ['bomb'], 2: ['bomb'], 9: ['pause'] };
const MENU_BUTTONS = { 0: ['confirm'], 1: ['back'], 3: ['scores'], 8: ['quit'], 9: ['confirm', 'skip'] };
const DPAD = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };

export class Gamepads {
  constructor() {
    this.axis = { x: 0, y: 0 }; // ก้านซ้ายหลังตัด deadzone (ขนาด 0–1)
    this.held = new Set();
    this.heldButtons = new Set();
  }

  // อ่านจอยหนึ่งครั้งต่อ step; onPress(action) เมื่อเพิ่งกด — คืน true ถ้ามีการใช้จอย
  poll(pads, playing, onPress) {
    const pad = [...pads].find((p) => p && p.connected && p.mapping === 'standard');
    this.axis.x = 0;
    this.axis.y = 0;
    this.held.clear();
    if (!pad) {
      this.heldButtons.clear();
      return false;
    }

    const [ax = 0, ay = 0] = pad.axes;
    const len = Math.hypot(ax, ay);
    if (len > DEADZONE) {
      const k = Math.min(1, (len - DEADZONE) / (1 - DEADZONE)) / len;
      this.axis.x = ax * k;
      this.axis.y = ay * k;
    }

    const now = new Set();
    pad.buttons.forEach((b, i) => b.pressed && now.add(i));
    // ก้านซ้ายใช้แทน D-pad ได้ในเมนู
    if (!playing) {
      if (ay < -MENU_THRESHOLD) now.add(12);
      if (ay > MENU_THRESHOLD) now.add(13);
      if (ax < -MENU_THRESHOLD) now.add(14);
      if (ax > MENU_THRESHOLD) now.add(15);
    }

    const map = playing ? PLAY_BUTTONS : MENU_BUTTONS;
    for (const i of now) {
      const actions = DPAD[i] ? [DPAD[i]] : map[i] || [];
      for (const a of actions) {
        this.held.add(a);
        if (!this.heldButtons.has(i)) onPress(a);
      }
    }
    this.heldButtons = now;
    return now.size > 0 || len > DEADZONE;
  }
}
