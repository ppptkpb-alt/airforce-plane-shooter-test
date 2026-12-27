// ภาพลื่นบนจอรีเฟรชสูง: เกมอัปเดต 60 ครั้ง/วินาที แต่จอ 120/144Hz วาดถี่กว่านั้น
// จึงวาดที่ตำแหน่งระหว่าง step ก่อนหน้ากับ step ล่าสุด แล้วคืนค่าจริงหลังวาดเสร็จ (กฎเกมไม่กระทบ)
const MAX_JUMP = 60; // ขยับเกินนี้ใน step เดียว = ย้ายตำแหน่ง (เกิดใหม่/วนขอบจอ) → ไม่ต้องไล่ภาพ

export class Interpolator {
  constructor() {
    this.step = 0;
    this.moved = [];
  }

  // เรียกก่อนอัปเดตทุก step: จำตำแหน่งก่อนหน้า
  snapshot(groups) {
    this.step++;
    for (const group of groups) {
      for (const o of group) {
        o.prevX = o.x;
        o.prevY = o.y;
        o.prevStep = this.step; // object ที่เพิ่งเกิด (หรือดึงจาก pool) จะไม่มีเลขนี้ → วาดตำแหน่งจริง
      }
    }
  }

  apply(groups, alpha) {
    for (const group of groups) {
      for (const o of group) {
        if (o.prevStep !== this.step) continue;
        const dx = o.x - o.prevX;
        const dy = o.y - o.prevY;
        if ((dx === 0 && dy === 0) || Math.abs(dx) > MAX_JUMP || Math.abs(dy) > MAX_JUMP) continue;
        o.realX = o.x;
        o.realY = o.y;
        o.x = o.prevX + dx * alpha;
        o.y = o.prevY + dy * alpha;
        this.moved.push(o);
      }
    }
  }

  restore() {
    for (const o of this.moved) {
      o.x = o.realX;
      o.y = o.realY;
    }
    this.moved.length = 0;
  }
}
