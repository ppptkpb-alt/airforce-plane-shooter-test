import { CONFIG } from '../config.js';

// high score ใน localStorage (ห่อ try/catch เผื่อ private mode / storage ถูกบล็อก)
export function loadHighScore() {
  try {
    return parseInt(localStorage.getItem(CONFIG.storageKey), 10) || 0;
  } catch {
    return 0;
  }
}

// ระดับความยากที่เลือกไว้ (index ใน CONFIG.modes)
export function loadMode() {
  try {
    const i = CONFIG.modes.findIndex((m) => m.id === localStorage.getItem(CONFIG.modeKey));
    return i >= 0 ? i : CONFIG.defaultMode;
  } catch {
    return CONFIG.defaultMode;
  }
}

export function saveMode(index) {
  try {
    localStorage.setItem(CONFIG.modeKey, CONFIG.modes[index].id);
  } catch {
    // storage ใช้ไม่ได้ — ข้ามไป
  }
}

// ระดับเสียง 0–1
export function loadVolume(key, fallback) {
  try {
    const v = parseFloat(localStorage.getItem(key));
    return v >= 0 && v <= 1 ? v : fallback;
  } catch {
    return fallback;
  }
}

export function saveVolume(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // storage ใช้ไม่ได้ — ข้ามไป
  }
}

export function loadMuted() {
  try {
    return localStorage.getItem(CONFIG.mutedKey) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted) {
  try {
    localStorage.setItem(CONFIG.mutedKey, muted ? '1' : '0');
  } catch {
    // storage ใช้ไม่ได้ — ข้ามไป
  }
}

export function saveHighScore(score) {
  try {
    localStorage.setItem(CONFIG.storageKey, String(score));
  } catch {
    // storage ใช้ไม่ได้ — ข้ามไป
  }
}
