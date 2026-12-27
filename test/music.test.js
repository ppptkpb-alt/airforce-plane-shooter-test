import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/levels.js';
import { TRACKS, Music, compileTrack, noteToMidi } from '../src/core/music.js';

test('ชื่อโน้ตแปลงเป็น MIDI ถูกต้อง', () => {
  assert.equal(noteToMidi('A4'), 69);
  assert.equal(noteToMidi('C#5'), 73);
  assert.throws(() => noteToMidi('H2'));
});

test('ทุกด่านมีเพลง และทุกเพลงมีจำนวนห้อง/ช่องครบ', () => {
  for (const s of STAGES) assert.ok(TRACKS[s.theme], s.theme);
  for (const [name, def] of Object.entries(TRACKS)) {
    const t = compileTrack(def);
    assert.equal(t.lead.length, t.chords.length, name);
    for (const bar of t.lead) assert.equal(bar.length, 8, name);
    for (const part of ['bass', 'kick', 'snare', 'hat']) assert.equal(def[part].length, 16, `${name} ${part}`);
  }
});

test('ตั้งเวลาโน้ตไม่ซ้ำ ไม่ย้อนหลัง และเล่นต่อได้หลังหยุดไปนาน', () => {
  const times = [];
  const audio = { musicBus: {}, tone: (t) => times.push(t), noiseBurst: (t) => times.push(t) };
  const m = new Music(audio);
  m.setTrack('boss');
  for (let now = 0; now < 2; now += 1 / 60) m.update(now);
  const count = times.length;
  assert.ok(count > 0);
  m.update(60);
  assert.ok(times.length - count < 20, 'ต้องไม่เร่งเล่นโน้ตที่ค้าง');
  assert.ok(times.slice(count).every((t) => t >= 60));
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});
