import { CONFIG } from '../config.js';
import { loadJson, saveJson } from '../core/storage.js';

const isEntry = (e) => e && Number.isFinite(e.score) && e.score > 0;

// ตารางคะแนนสูงสุดในเครื่องนี้ (localStorage)
export class Scoreboard {
  // legacyHighScore: HI-SCORE จากเวอร์ชันก่อนมีตาราง — ใส่เป็นแถวแรกให้ถ้าตารางยังว่าง
  constructor(legacyHighScore = 0) {
    const saved = loadJson(CONFIG.scoresKey, null);
    this.entries = Array.isArray(saved) ? saved.filter(isEntry) : [];
    if (!Array.isArray(saved) && legacyHighScore > 0) this.entries.push({ score: legacyHighScore });
    this.entries.sort((a, b) => b.score - a.score);
    this.entries.length = Math.min(this.entries.length, CONFIG.scoreboardSize);
    this.last = null; // แถวล่าสุดที่เพิ่ม (ไฮไลต์ในตาราง)
  }

  // คืนอันดับที่ได้ (1 = สูงสุด) หรือ 0 ถ้าไม่ติดตาราง — คะแนนเท่ากัน คนมาก่อนอยู่บน
  add(entry) {
    this.last = null;
    if (!isEntry(entry)) return 0;
    let i = this.entries.findIndex((e) => entry.score > e.score);
    if (i < 0) i = this.entries.length;
    if (i >= CONFIG.scoreboardSize) return 0;
    this.entries.splice(i, 0, entry);
    this.entries.length = Math.min(this.entries.length, CONFIG.scoreboardSize);
    this.last = entry;
    saveJson(CONFIG.scoresKey, this.entries);
    return i + 1;
  }
}
