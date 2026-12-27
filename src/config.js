// ค่าบาลานซ์ทั้งหมดของเกมรวมไว้ที่นี่ — ปรับตัวเลขได้โดยไม่ต้องแตะโค้ดส่วนอื่น
// หน่วย: ระยะทาง = pixel (บนจอตรรกะ 480x720), เวลา = วินาที, ความเร็ว = pixel/วินาที, มุม = radian

export const CONFIG = {
  // ขนาดจอตรรกะ (logical resolution) — canvas จริงจะถูก scale ตามจอ
  width: 480,
  height: 720,
  fixedStep: 1 / 60,
  maxFrameTime: 0.25,
  maxPixelRatio: 2,

  // ระดับความยาก: คูณทับ difficulty ของด่าน (damage = ดาเมจที่ผู้เล่นรับ, score = ตัวคูณคะแนน)
  modes: [
    { id: 'easy', label: 'ง่าย', color: '#7dffa0', hp: 0.8, bossHp: 0.8, fireRate: 0.7, bulletSpeed: 0.85, damage: 0.75, score: 0.7 },
    { id: 'normal', label: 'ปกติ', color: '#ffcf6b', hp: 1, bossHp: 1, fireRate: 1, bulletSpeed: 1, damage: 1, score: 1 },
    { id: 'hard', label: 'ยาก', color: '#ff7a7a', hp: 1.25, bossHp: 1.25, fireRate: 1.25, bulletSpeed: 1.15, damage: 1.25, score: 1.5 },
  ],
  defaultMode: 1,

  // เครื่องบินให้เลือก: speed/fireRate/damage เป็นตัวคูณจากค่าใน player/weapons
  planes: [
    { id: 'falcon', label: 'อินทรี', desc: 'สมดุลทุกด้าน', speed: 1, maxHp: 100, fireRate: 1, damage: 1, startBombs: 2 },
    { id: 'swift', label: 'นางแอ่น', desc: 'เร็ว ยิงรัว แต่เกราะบาง', speed: 1.22, maxHp: 75, fireRate: 1.15, damage: 1, startBombs: 2 },
    { id: 'titan', label: 'กระทิง', desc: 'เกราะหนา ยิงแรง แต่ช้า', speed: 0.82, maxHp: 140, fireRate: 0.9, damage: 1.2, startBombs: 3 },
  ],
  scoreboardSize: 10,

  player: {
    speed: 300,
    hitRadius: 6, // hitbox เล็กกว่าตัวเครื่อง (สไตล์ shmup)
    pickupRadius: 28,
    lives: 3,
    invulnTime: 2, // อมตะหลังโดนยิง
    respawnInvulnTime: 3,
    blinkInterval: 0.08,
    maxBombs: 6,
    startX: 240,
    startY: 620,
    margin: 18,
    touchSensitivity: 1.25,
    bankSpeed: 8, // ความเร็วการเอียงปีกเมื่อเลี้ยว
  },

  weapons: {
    maxLevel: 5,
    fireInterval: 0.1,
    bulletSpeed: 820,
    bulletDamage: 10,
    bulletRadius: 4,
    doubleOffset: 9, // ระยะห่างกระสุนคู่
    spread3Angle: 0.16,
    spread5Angle: 0.13,
    missileInterval: 0.5,
    missileSpeed: 440,
    missileTurnRate: 7,
    missileDamage: 22,
    missileLifetime: 2.5,
    missileRadius: 5,
    levelsLostOnDeath: 1,
  },

  bomb: {
    damage: 150,
    invulnTime: 1.5,
    flashTime: 0.6,
    shake: 18,
    bossDamageRatio: 0.4, // บอสโดนระเบิดลดดาเมจ
  },

  damage: {
    enemyBullet: 20,
    contact: 30, // ชนเครื่องบินศัตรู
    kamikaze: 40,
    boss: 45, // ชนบอส
  },

  enemyBullet: {
    radius: 5,
    bigRadius: 8,
  },

  enemies: {
    fighter: {
      hp: 20,
      speed: 170,
      radius: 18,
      score: 100,
      fireInterval: 1.5,
      firstShotDelay: 0.6,
      bulletSpeed: 230,
      dropChance: 0.08,
    },
    zigzag: {
      hp: 16,
      speed: 125,
      radius: 16,
      amplitude: 90,
      frequency: 2.2,
      score: 150,
      fireInterval: 2.0,
      firstShotDelay: 0.9,
      bulletSpeed: 200,
      dropChance: 0.1,
    },
    bomber: {
      heavy: true, // ชนแล้วไม่ตายทันที
      hp: 180,
      speed: 50,
      radius: 40,
      score: 700,
      fireInterval: 2.1,
      firstShotDelay: 1.2,
      bulletSpeed: 160,
      spreadCount: 7,
      spreadArc: 1.3,
      dropChance: 0.7,
    },
    kamikaze: {
      hp: 12,
      speed: 120,
      dashSpeed: 400,
      radius: 15,
      score: 220,
      lockDelay: 0.7, // บินลงมาก่อน แล้วล็อคเป้าพุ่ง
      turnRate: 2.2,
      dropChance: 0.08,
    },
    // บินเข้ามาลอยลำยิงชุด แล้วถอยขึ้น
    gunship: {
      heavy: true,
      hp: 70,
      speed: 110,
      radius: 22,
      amplitude: 60,
      frequency: 1.4,
      hoverY: 150,
      hoverTime: 6,
      score: 400,
      fireInterval: 1.8,
      firstShotDelay: 1.2,
      bulletSpeed: 210,
      burstCount: 3,
      burstGap: 0.13,
      dropChance: 0.25,
    },
    // ทุ่นลอย ไม่ยิง แต่ถูกทำลายแล้วแตกเป็นวงกระสุน
    mine: {
      hp: 30,
      speed: 60,
      radius: 16,
      score: 250,
      ringCount: 8,
      ringSpeed: 115,
      dropChance: 0.06,
    },
  },

  boss: {
    radius: 72,
    entrySpeed: 70,
    targetY: 150,
    sweepSpeed: 0.6, // ความถี่การส่ายซ้ายขวา
    sweepRange: 140,
    phaseThresholds: [0.66, 0.33], // เปลี่ยน phase เมื่อ HP เหลือ <66% และ <33%
    phaseTransitionTime: 1.2, // หยุดยิงชั่วครู่ตอนเปลี่ยน phase
    // ค่า base ของ pattern — คูณด้วย difficulty ของแต่ละด่าน
    spread: { interval: 1.0, count: 11, arc: 1.6, speed: 190 },
    spiral: { interval: 0.075, arms: 3, rotSpeed: 2.4, speed: 165 },
    aimed: { burstInterval: 1.2, burstCount: 5, burstGap: 0.09, speed: 300, fan: 3, fanAngle: 0.14 },
    ringInPhase3: { interval: 2.2, count: 18, speed: 140 },
    // เฉพาะบอส variant 3: ม่านกระสุนเต็มแถวมีช่องลอด (phase 0) และเรียก kamikaze คุ้มกัน (phase 2)
    curtain: { interval: 2.6, count: 15, gap: 3, speed: 120, gapJitter: 2 },
    escorts: { interval: 6, firstDelay: 1.5 },
    // ท่าเฉพาะตัว: บอส 1 ปูพรมระเบิด, บอส 2 ดิ่งพุ่งชน, บอส 3 ลำแสงคู่ (phases = phase ที่ใช้ท่า)
    carpet: { phases: [0, 2], interval: 3.2, count: 8, gap: 0.1, width: 190, speed: 150 },
    dive: { phases: [1, 2], interval: 6, warn: 0.9, duration: 1.7, depth: 430, shedGap: 0.16, shedSpeed: 120 },
    beam: { phases: [0, 2], interval: 5, warn: 1, duration: 1.1, offsetX: 78, halfWidth: 13, damage: 35 },
    dropsOnDeath: 4,
  },

  powerups: {
    radius: 14,
    fallSpeed: 70,
    swayAmp: 26,
    swayFreq: 2,
    lifetime: 14,
    magnetSpeed: 420,
    weights: { P: 4, S: 2, B: 2, H: 3 },
    healAmount: 35,
    maxedBonusScore: 1000,
  },

  combo: {
    window: 1.6, // ต้องยิงศัตรูตัวถัดไปภายในเวลานี้เพื่อรักษาคอมโบ
    killsPerLevel: 5,
    maxMultiplier: 8,
  },

  fx: {
    maxShake: 22,
    shakeDecay: 40,
    hitFlashTime: 0.07,
    muzzleFlashTime: 0.05,
    explosionSmall: 22,
    explosionLarge: 60,
    damageFlashTime: 0.25,
  },

  pools: {
    playerBullets: 200,
    enemyBullets: 600,
    particles: 900,
  },

  background: {
    seaSpeed: 35,
    islandSpeed: 55,
    cloudLowSpeed: 110,
    cloudHighSpeed: 200,
  },

  stage: {
    introTime: 2.5,
    bossWarningTime: 3,
    clearDelay: 2.5, // หน่วงก่อนขึ้น Stage Clear หลังบอสตาย
  },

  // ปุ่มบนจอสำหรับ touch (พิกัดตรรกะ)
  touch: {
    bombButton: { x: 420, y: 650, r: 36 },
    pauseButton: { x: 450, y: 92, r: 20 },
  },

  // ปุ่มเมนูที่แตะ/คลิกได้ (พิกัดตรรกะ, x/y = มุมซ้ายบน)
  menu: {
    resume: { x: 100, y: 270, w: 280, h: 46 },
    music: { x: 100, y: 328, w: 280, h: 46 },
    sfx: { x: 100, y: 386, w: 280, h: 46 },
    mute: { x: 100, y: 444, w: 280, h: 46 },
    quit: { x: 100, y: 502, w: 280, h: 46 },
    // ปุ่มเลือกระดับความยากในหน้าแรก (ลำดับเดียวกับ modes)
    modes: [
      { x: 84, y: 408, w: 104, h: 34 },
      { x: 188, y: 408, w: 104, h: 34 },
      { x: 292, y: 408, w: 104, h: 34 },
    ],
    planePrev: { x: 50, y: 236, w: 70, h: 70 },
    planeNext: { x: 360, y: 236, w: 70, h: 70 },
    scores: { x: 100, y: 660, w: 280, h: 40 },
    back: { x: 140, y: 620, w: 200, h: 46 },
    sliderBar: { x: 215, w: 110 }, // ช่วงแถบเลื่อนใน music/sfx
    giveUp: { x: 140, y: 540, w: 200, h: 46 },
  },

  audio: {
    masterVolume: 0.35,
    defaultMusic: 0.6, // ค่าเริ่มต้นของแถบปรับเสียง (0–1)
    defaultSfx: 1,
    musicBoost: 1.8, // ชดเชยเพลงที่สังเคราะห์มาเบากว่าเอฟเฟกต์
  },

  storageKey: 'airforce-shooter-highscore',
  scoresKey: 'airforce-shooter-scores',
  planeKey: 'airforce-shooter-plane',
  modeKey: 'airforce-shooter-mode',
  mutedKey: 'airforce-shooter-muted',
  musicVolumeKey: 'airforce-shooter-music-volume',
  sfxVolumeKey: 'airforce-shooter-sfx-volume',
};
