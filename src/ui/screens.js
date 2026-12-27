import { CONFIG } from '../config.js';
import { drawPlayer } from '../render/sprites.js';
import { text, pad, FONT } from './hud.js';

const W = CONFIG.width;
const H = CONFIG.height;

function dim(ctx, alpha = 0.6) {
  ctx.fillStyle = `rgba(2,8,20,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(18,40,70,0.92)');
  g.addColorStop(1, 'rgba(6,16,34,0.92)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function button(ctx, r, label, color = '#ffffff') {
  panel(ctx, r.x, r.y, r.w, r.h);
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2, 15, color, 'center');
}

function slider(ctx, r, label, value) {
  const bar = CONFIG.menu.sliderBar;
  const y = r.y + r.h / 2;
  panel(ctx, r.x, r.y, r.w, r.h);
  text(ctx, label, r.x + 14, y, 13, '#ffffff');
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(bar.x, y - 3, bar.w, 6);
  ctx.fillStyle = '#ffcf6b';
  ctx.fillRect(bar.x, y - 3, bar.w * value, 6);
  ctx.beginPath();
  ctx.arc(bar.x + bar.w * value, y, 9, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `${Math.round(value * 100)}%`, r.x + r.w - 10, y, 11, '#cfe6ff', 'right');
}

// ปุ่มลูกศรเปลี่ยนเครื่องบิน (dir -1 = ซ้าย, 1 = ขวา)
function arrow(ctx, r, dir) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(6,16,34,0.6)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + dir * 9, cy);
  ctx.lineTo(cx - dir * 6, cy - 10);
  ctx.lineTo(cx - dir * 6, cy + 10);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

// อันดับในตารางคะแนนของรอบนี้
function rankLine(ctx, rank, y) {
  if (rank > 0) text(ctx, `ติดอันดับ ${rank} ในตารางคะแนน`, W / 2, y, 14, '#7dffa0', 'center');
}

// หัวข้อใหญ่สีโลหะ
export function bigTitle(ctx, str, y, size, c0 = '#ffffff', c1 = '#8fb8de') {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size / 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(str, W / 2, y);
  const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  g.addColorStop(0, c0);
  g.addColorStop(0.55, c1);
  g.addColorStop(1, c0);
  ctx.fillStyle = g;
  ctx.fillText(str, W / 2, y);
}

function blink(t, rate = 2.5) {
  return Math.sin(t * rate * Math.PI) > -0.3;
}

function continuePrompt(ctx, t, y, label) {
  if (blink(t)) text(ctx, label, W / 2, y, 15, '#ffe36b', 'center');
}

export function drawTitle(ctx, t, highScore, touch, modeIndex, plane) {
  dim(ctx, 0.35);

  // เครื่องบินลำใหญ่ลอยเด่นกลางจอ
  ctx.save();
  ctx.translate(W / 2, 270 + Math.sin(t * 1.6) * 5);
  ctx.scale(2.2, 2.2);
  drawPlayer(ctx, 0, 0, Math.sin(t * 0.8) * 0.25, t, false, false, plane.id);
  ctx.restore();
  arrow(ctx, CONFIG.menu.planePrev, -1);
  arrow(ctx, CONFIG.menu.planeNext, 1);
  text(ctx, plane.label, W / 2, 364, 17, '#ffffff', 'center');
  text(ctx, `${plane.desc} · HP ${plane.maxHp} · ระเบิด ${plane.startBombs}`, W / 2, 387, 12, '#cfe6ff', 'center', '600');

  bigTitle(ctx, 'AIRFORCE', 88, 56);
  bigTitle(ctx, 'STRIKE', 138, 48, '#ffe9a8', '#ff9a3a');
  text(ctx, 'ปฏิบัติการเหยี่ยวเหล็ก — เกมยิงเครื่องบินกองทัพอากาศ', W / 2, 175, 13, '#cfe6ff', 'center', '600');

  CONFIG.modes.forEach((m, i) => {
    const r = CONFIG.menu.modes[i];
    const on = i === modeIndex;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(r.x + 4, r.y, r.w - 8, r.h, 10);
    ctx.fillStyle = on ? 'rgba(30,60,100,0.95)' : 'rgba(6,16,34,0.6)';
    ctx.fill();
    ctx.strokeStyle = on ? m.color : 'rgba(140,200,255,0.3)';
    ctx.lineWidth = on ? 2.5 : 1;
    ctx.stroke();
    ctx.restore();
    text(ctx, `${m.label} x${m.score}`, r.x + r.w / 2, r.y + r.h / 2, 14, on ? m.color : '#8fa6bd', 'center');
  });

  continuePrompt(ctx, t, 462, touch ? 'แตะจอเพื่อเริ่มเกม' : 'กด ENTER / SPACE เพื่อเริ่มเกม');

  panel(ctx, 60, 480, W - 120, 170);
  const rows = [
    ['← →  /  ↑ ↓', 'เลือกระดับ (ตัวคูณคะแนน) / เครื่องบิน'],
    ['WASD / ลูกศร', 'บิน 8 ทิศ'],
    ['SPACE (กดค้าง)', 'ยิง'],
    ['B', 'ระเบิดพิเศษ (ล้างกระสุนทั้งจอ)'],
    ['P / ESC', 'หยุดชั่วคราว'],
    ['M', 'เปิด/ปิดเสียง'],
    ['มือถือ', 'ลากนิ้วเพื่อบิน • ยิงอัตโนมัติ'],
    ['จอยเกม', 'A ยิง • B ระเบิด • START เริ่ม/หยุด'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 497 + i * 19.5;
    text(ctx, k, 160, y, 12, '#ffcf6b', 'right');
    text(ctx, v, 175, y, 12, '#e6f2ff', 'left', '600');
  });

  button(ctx, CONFIG.menu.scores, `HI-SCORE  ${pad(highScore)}  ·  อันดับ${touch ? '' : ' (T)'}`, '#ffcf6b');
}

const labelOf = (list, id) => list.find((o) => o.id === id)?.label ?? '–';

export function drawScores(ctx, board, touch) {
  dim(ctx, 0.55);
  bigTitle(ctx, 'TOP 10', 80, 50, '#fff6c0', '#ffcf6b');
  panel(ctx, 20, 130, W - 40, 460);
  const cols = [[52, 'right'], [150, 'right'], [172, 'left'], [250, 'left'], [310, 'left'], [W - 36, 'right']];
  const row = (cells, y, size, color) => cells.forEach((c, i) => text(ctx, c, cols[i][0], y, size, color, cols[i][1], i === 1 ? 'bold' : '600'));
  row(['#', 'คะแนน', 'ด่าน', 'ระดับ', 'เครื่องบิน', 'วันที่'], 155, 12, '#9fc6e8');
  board.entries.forEach((e, i) => {
    const date = e.date ? new Date(e.date).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '–';
    const stage = e.stage ? `${e.stage}${e.cleared ? ' จบเกม' : ''}` : '–';
    const color = e === board.last ? '#7dffa0' : i === 0 ? '#ffcf6b' : '#ffffff';
    row([`${i + 1}`, pad(e.score), stage, labelOf(CONFIG.modes, e.mode), labelOf(CONFIG.planes, e.plane), date], 192 + i * 40, 13, color);
  });
  if (board.entries.length === 0) text(ctx, 'ยังไม่มีคะแนน — ออกบินครั้งแรกกันเลย', W / 2, 350, 15, '#cfe6ff', 'center');
  button(ctx, CONFIG.menu.back, touch ? 'กลับ' : 'กลับ  (ESC)');
}

export function drawStageIntro(ctx, number, name, progress) {
  // ป้ายชื่อด่าน: fade in → ค้าง → fade out
  const a = progress < 0.2 ? progress / 0.2 : progress > 0.8 ? (1 - progress) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, a);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, H / 2 - 60, W, 120);
  ctx.fillStyle = 'rgba(255,207,107,0.9)';
  ctx.fillRect(0, H / 2 - 60, W, 2);
  ctx.fillRect(0, H / 2 + 58, W, 2);
  bigTitle(ctx, `STAGE ${number}`, H / 2 - 18, 44, '#ffffff', '#ffcf6b');
  text(ctx, name, W / 2, H / 2 + 30, 18, '#cfe6ff', 'center');
  ctx.restore();
}

export function drawBossWarning(ctx, t, bossName) {
  const on = Math.floor(t * 4) % 2 === 0;
  ctx.save();
  ctx.fillStyle = `rgba(255,0,0,${0.12 + Math.sin(t * 8) * 0.06})`;
  ctx.fillRect(0, 0, W, H);

  // แถบลายเตือนเลื่อน
  const y0 = H / 2 - 70;
  const y1 = H / 2 + 50;
  for (const y of [y0, y1]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, W, 20);
    ctx.clip();
    ctx.fillStyle = '#1a0000';
    ctx.fillRect(0, y, W, 20);
    ctx.fillStyle = '#ff2a2a';
    const off = (t * 80) % 40;
    for (let x = -40 + off; x < W + 40; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 20, y);
      ctx.lineTo(x, y + 20);
      ctx.lineTo(x - 20, y + 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  if (on) bigTitle(ctx, 'WARNING', H / 2 - 10, 54, '#ffffff', '#ff3a3a');
  text(ctx, `${bossName} APPROACHING`, W / 2, H / 2 + 32, 15, '#ffd0d0', 'center');
  ctx.restore();
}

export function drawPause(ctx, audio, touch) {
  dim(ctx, 0.6);
  bigTitle(ctx, 'PAUSED', 215, 52);
  const key = (k) => (touch ? '' : `  (${k})`);
  button(ctx, CONFIG.menu.resume, `เล่นต่อ${key('P / ESC')}`, '#ffe36b');
  slider(ctx, CONFIG.menu.music, `เพลง${key('← →')}`, audio.volume.music);
  slider(ctx, CONFIG.menu.sfx, `เอฟเฟกต์${key('↑ ↓')}`, audio.volume.sfx);
  button(ctx, CONFIG.menu.mute, `เสียง: ${audio.muted ? 'ปิด' : 'เปิด'}${key('M')}`);
  button(ctx, CONFIG.menu.quit, `กลับหน้าแรก${key('Q')}`);
}

function statRows(ctx, rows, y0) {
  rows.forEach(([label, value, color], i) => {
    const y = y0 + i * 32;
    text(ctx, label, 100, y, 15, '#9fc6e8', 'left');
    text(ctx, value, W - 100, y, 18, color || '#ffffff', 'right');
  });
}

export function drawStageClear(ctx, t, info, touch) {
  dim(ctx, 0.5);
  bigTitle(ctx, `STAGE ${info.stage}`, 190, 46, '#ffffff', '#ffcf6b');
  bigTitle(ctx, 'CLEAR!', 245, 56, '#fff6c0', '#ffb347');
  panel(ctx, 70, 290, W - 140, 190);
  statRows(ctx, [
    ['ศัตรูที่ทำลาย', `${info.kills}`],
    ['คอมโบสูงสุด', `${info.bestCombo}`],
    ['โบนัสด่าน', `+${info.bonus}`, '#7cff8a'],
    ['คะแนนรวม', pad(info.score), '#ffcf6b'],
  ], 325);
  if (info.ready) continuePrompt(ctx, t, 530, touch ? 'แตะจอเพื่อไปด่านถัดไป' : 'กด ENTER เพื่อไปด่านถัดไป');
}

export function drawContinue(ctx, t, secondsLeft, info, touch) {
  dim(ctx, 0.6);
  bigTitle(ctx, 'CONTINUE?', 190, 50, '#ffffff', '#ff8a5a');
  // ตัวเลขนับถอยหลัง เด้งขึ้นทุกวินาที
  const scale = 1 + Math.max(0, 0.25 - (t % 1)) * 1.6;
  bigTitle(ctx, String(secondsLeft), 300, 110 * scale, '#fff6c0', secondsLeft <= 3 ? '#ff5a5a' : '#ffcf6b');
  text(ctx, `ด่าน ${info.stage} — ${info.atBoss ? 'เริ่มที่บอส' : 'เริ่มต้นด่าน'}`, W / 2, 400, 16, '#cfe6ff', 'center');
  text(ctx, 'ชีวิตเต็ม · คะแนนเริ่มใหม่ที่ 0', W / 2, 428, 13, '#9fc6e8', 'center', '600');
  if (info.ready) {
    continuePrompt(ctx, t, 480, touch ? 'แตะจอเพื่อเล่นต่อ' : 'กด ENTER เพื่อเล่นต่อ');
    button(ctx, CONFIG.menu.giveUp, touch ? 'ยอมแพ้' : 'ยอมแพ้  (ESC)', '#ff9a9a');
  }
}

export function drawGameOver(ctx, t, info, touch) {
  dim(ctx, 0.65);
  bigTitle(ctx, 'GAME OVER', 210, 54, '#ffffff', '#ff5a5a');
  panel(ctx, 70, 270, W - 140, 160);
  statRows(ctx, [
    ['ด่านที่ไปถึง', `${info.stage}`],
    ['คะแนน', pad(info.score), '#ffffff'],
    ['HI-SCORE', pad(info.highScore), '#ffcf6b'],
  ], 310);
  if (info.newHighScore && blink(t, 4)) text(ctx, 'NEW HIGH SCORE!', W / 2, 460, 22, '#ffe36b', 'center');
  rankLine(ctx, info.rank, 487);
  if (info.ready) continuePrompt(ctx, t, 520, touch ? 'แตะจอเพื่อกลับหน้าแรก' : 'กด ENTER เพื่อกลับหน้าแรก');
}

export function drawVictory(ctx, t, info, touch) {
  dim(ctx, 0.55);
  bigTitle(ctx, 'MISSION', 170, 54, '#fff6c0', '#ffcf6b');
  bigTitle(ctx, 'COMPLETE', 228, 54, '#fff6c0', '#ffcf6b');
  text(ctx, 'ภารกิจสำเร็จ! น่านฟ้าปลอดภัยแล้ว', W / 2, 272, 15, '#cfe6ff', 'center');
  panel(ctx, 70, 300, W - 140, 160);
  statRows(ctx, [
    ['ศัตรูที่ทำลายทั้งหมด', `${info.totalKills}`],
    ['คะแนนสุดท้าย', pad(info.score), '#ffffff'],
    ['HI-SCORE', pad(info.highScore), '#ffcf6b'],
  ], 340);
  if (info.continues > 0) text(ctx, `CONTINUE ที่ใช้ ${info.continues} ครั้ง`, W / 2, 445, 12, '#ff9a9a', 'center', '600');
  if (info.newHighScore && blink(t, 4)) text(ctx, 'NEW HIGH SCORE!', W / 2, 485, 22, '#ffe36b', 'center');
  rankLine(ctx, info.rank, 512);
  if (info.ready) continuePrompt(ctx, t, 545, touch ? 'แตะจอเพื่อกลับหน้าแรก' : 'กด ENTER เพื่อกลับหน้าแรก');
}
