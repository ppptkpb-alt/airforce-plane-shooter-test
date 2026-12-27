// เพลงประกอบ: โน้ตเป็นข้อมูลล้วน สังเคราะห์เสียงผ่าน Audio (ไม่มีไฟล์เสียง)
// lead:   1 ห้อง = 8 โน้ต (เขบ็ต 1 ชั้น), '.' = เงียบ, คั่นห้องด้วย '|'
// chords: 1 คอร์ดต่อห้อง — ใช้สร้างเบสและ arpeggio
// กลอง/เบส: 16 ช่องต่อห้อง, 'x' = ตี
const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LOOKAHEAD = 0.25; // ตั้งเวลาโน้ตล่วงหน้า (วินาที) กันเพลงสะดุดเวลาเฟรมตก

export const TRACKS = {
  title: {
    bpm: 96,
    chords: 'C G Am F C G F G',
    lead: 'E5 . G5 . C6 . B5 . | D5 . G5 . B5 . . . | C5 . E5 . A5 . G5 . | F5 . A5 . G5 . . . | E5 . G5 . C6 . D6 . | B5 . G5 . D5 . . . | A5 . G5 . F5 . E5 . | D5 . . . G5 . . .',
    bass: 'x.......x.......',
    kick: 'x...............',
    snare: '................',
    hat: '....x.......x...',
  },
  tropical: {
    bpm: 138,
    chords: 'C G Am F C G F C',
    lead: 'G5 . C6 G5 E5 . G5 . | D5 . G5 . B5 A5 G5 . | A5 . C6 A5 E5 . A5 . | A5 G5 F5 . C5 . . . | G5 . C6 D6 E6 . C6 . | B5 . D6 . B5 A5 G5 . | A5 . F5 A5 C6 . D6 . | C6 . G5 . C6 . . .',
    bass: 'x..x..x.x..x..x.',
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
  },
  sunset: {
    bpm: 132,
    chords: 'Am F C G Am F G Am',
    lead: 'A5 . E5 . A5 B5 C6 . | A5 . F5 . C6 . A5 . | G5 . E5 . G5 A5 C6 . | B5 . G5 . D5 . . . | E6 . D6 C6 A5 . E5 . | F5 . A5 . C6 . D6 . | D6 . B5 . G5 . B5 . | A5 . E5 . A5 . . .',
    bass: 'x.x...x.x.x...x.',
    kick: 'x.....x.x.......',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
  },
  night: {
    bpm: 144,
    chords: 'Dm A# Gm A Dm A# A Dm',
    lead: 'D5 . . F5 . . A5 . | A#5 . . A5 . . F5 . | G5 . . A#5 . . D6 . | C#6 . A5 . E5 . . . | D6 . . C6 . . A5 . | F5 . A#5 . D6 . . . | E6 . C#6 . A5 . E5 . | D5 . A5 . D6 . . .',
    bass: 'x.xxx.xxx.xxx.xx',
    kick: 'x...x...x...x...',
    snare: '....x.......x..x',
    hat: '..x...x...x...x.',
  },
  arctic: {
    bpm: 152,
    chords: 'Em C Am B Em C B Em',
    lead: 'E5 G5 B5 . E6 . B5 . | C6 . G5 . E5 G5 C6 . | A5 . C6 . E6 . C6 . | D#6 . B5 . F#5 . . . | G6 . F#6 E6 B5 . G5 . | E6 . C6 . G5 . C6 . | B5 . D#6 . F#6 . D#6 . | E6 . B5 . E5 . . .',
    bass: 'x.xxx.xxx.xxx.xx',
    kick: 'x..xx...x..xx...',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
  },
  boss: {
    bpm: 164,
    chords: 'Cm Cm C# C# Cm Cm G# G',
    lead: 'C5 . C5 D#5 . C5 F#5 . | F5 . D#5 . C5 . . . | C#5 . C#5 F5 . C#5 G#5 . | G5 . F5 . C#5 . . . | C6 . G5 . D#5 . G5 . | F#5 . F5 . D#5 . C5 . | G#5 . C6 . D#6 . C6 . | B5 . D6 . G5 . B5 .',
    bass: 'xxx.xxx.xxx.xxxx',
    kick: 'x...x...x...x.x.',
    snare: '....x.......x..x',
    hat: 'x.x.x.x.x.x.x.x.',
  },
};

export function noteToMidi(name) {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  if (!m) throw new Error(`โน้ตไม่ถูกต้อง: ${name}`);
  return 12 * (Number(m[3]) + 1) + SEMITONE[m[1]] + (m[2] ? 1 : 0);
}

const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);

// แปลงข้อความเป็นข้อมูลพร้อมเล่น
export function compileTrack(def) {
  const chords = def.chords.split(' ').map((c) => {
    const minor = c.endsWith('m');
    const root = noteToMidi(`${minor ? c.slice(0, -1) : c}2`);
    return { root, tones: [0, minor ? 3 : 4, 7, 12].map((n) => root + 24 + n) };
  });
  const lead = def.lead.split('|').map((bar) => bar.trim().split(/\s+/).map((n) => (n === '.' ? null : noteToMidi(n))));
  return { ...def, chords, lead, stepTime: 60 / def.bpm / 4, length: chords.length * 16 };
}

const COMPILED = Object.fromEntries(Object.entries(TRACKS).map(([k, v]) => [k, compileTrack(v)]));

export class Music {
  constructor(audio) {
    this.audio = audio;
    this.name = null;
    this.transpose = 0;
    this.step = 0;
    this.nextTime = 0;
  }

  // เปลี่ยนเพลง (null = เงียบ) — เรียกซ้ำด้วยเพลงเดิมได้ ไม่เริ่มใหม่
  setTrack(name, transpose = 0) {
    if (name === this.name && transpose === this.transpose) return;
    this.name = name;
    this.transpose = transpose;
    this.step = 0;
    this.nextTime = 0;
  }

  // เรียกทุก step ของเกม: ตั้งเวลาโน้ตที่จะถึงภายใน LOOKAHEAD
  update(now) {
    const track = COMPILED[this.name];
    if (!track) return;
    if (this.nextTime < now) this.nextTime = now + 0.05; // เริ่มเพลง หรือกลับมาหลังหยุดไป
    while (this.nextTime < now + LOOKAHEAD) {
      this.playStep(track, this.nextTime);
      this.nextTime += track.stepTime;
      this.step = (this.step + 1) % track.length;
    }
  }

  playStep(track, t) {
    const a = this.audio;
    const out = a.musicBus;
    const bar = Math.floor(this.step / 16);
    const i = this.step % 16;
    const chord = track.chords[bar];
    const tr = this.transpose;
    const len = track.stepTime;

    if (i % 2 === 0) {
      const note = track.lead[bar][i / 2];
      if (note !== null) a.tone(t, 'square', freq(note + tr), freq(note + tr), len * 3.5, 0.07, 0.008, out);
      const arp = chord.tones[(i / 2) % chord.tones.length] + tr;
      a.tone(t, 'triangle', freq(arp), freq(arp), len * 1.8, 0.06, 0.005, out);
    }
    if (track.bass[i] === 'x') a.tone(t, 'triangle', freq(chord.root + tr), freq(chord.root + tr), len * 2, 0.26, 0.005, out);
    if (track.kick[i] === 'x') a.tone(t, 'sine', 130, 42, 0.13, 0.4, 0.003, out);
    if (track.snare[i] === 'x') a.noiseBurst(t, 0.12, 0.14, 'highpass', 1800, 900, 1, out);
    if (track.hat[i] === 'x') a.noiseBurst(t, 0.035, 0.05, 'highpass', 7000, 6000, 1, out);
  }
}
