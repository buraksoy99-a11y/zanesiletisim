import {CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter} from 'three';
import {bounds, height as mapHeight, land} from './map-data';

export const SW = 768, SH = 1656;
const RED = '#e60000', INK = '#230815', ICE = '#edf0f3', GOLD = '#ffc24b';
const Z_PATH = 'M11 16Q11 13 14 13L50 13Q53 13 53 16L53 19.6Q53 22 51.08 23.44L30.92 38.56Q29 40 31.4 40L50 40Q53 40 53 43L53 48Q53 51 50 51L14 51Q11 51 11 48L11 44.4Q11 42 12.92 40.56L33.08 25.44Q35 24 32.6 24L14 24Q11 24 11 21Z';
// Safari ignores the stretch keyword in canvas fonts, so the wide cut is its own family.
const font = (weight, size, stretch) => `${weight} ${size}px ${stretch ? '"Zanes Sans Wide"' : '"Zanes Sans"'}, sans-serif`;

export const project = store => ({
  x:(store.lng - bounds.west) / (bounds.east - bounds.west) * 1000,
  y:(bounds.north - store.lat) / (bounds.north - bounds.south) * mapHeight,
});

let landPath;
function getLand() {
  if (landPath) return landPath;
  landPath = new Path2D();
  for (const p of land) {
    landPath.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) landPath.lineTo(p[i], p[i + 1]);
    landPath.closePath();
  }
  return landPath;
}

export function makeScreen(anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = SW; canvas.height = SH;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.minFilter = LinearMipmapLinearFilter;
  return {canvas, texture, ctx:canvas.getContext('2d')};
}

function rounded(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

function zTile(ctx, x, y, size, tile = RED, letter = '#fff') {
  ctx.save();
  ctx.translate(x, y); ctx.scale(size / 64, size / 64);
  ctx.fillStyle = tile; rounded(ctx, 0, 0, 64, 64, 17); ctx.fill();
  ctx.fillStyle = letter; ctx.fill(new Path2D(Z_PATH));
  ctx.restore();
}

function wrap(ctx, text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = (lines[lines.length - 1] + ' ' + word).trim();
    if (ctx.measureText(next).width > width && lines[lines.length - 1]) lines.push(word); else lines[lines.length - 1] = next;
  }
  return lines;
}

function drawMap(ctx, {x, y, zoom}, water, ground, centerY = SH / 2) {
  ctx.fillStyle = water; ctx.fillRect(0, 0, SW, SH);
  ctx.save();
  ctx.translate(SW / 2, centerY); ctx.scale(zoom, zoom); ctx.translate(-x, -y);
  ctx.fillStyle = ground; ctx.strokeStyle = ground; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.fill(getLand()); ctx.stroke(getLand());
  // Land continues past the data bounds.
  ctx.fillRect(-600, -900, 1290, 902); ctx.fillRect(-600, -10, 602, 840); ctx.fillRect(998, 34, 800, 1500);
  ctx.restore();
}

const statusBar = (ctx, color, time, bars = 4) => {
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  if (time) { ctx.font = font(650, 36); ctx.fillText(time, 66, 86); }
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = i < bars ? 1 : .3;
    rounded(ctx, 610 + i * 15, 82 - (12 + i * 7), 10, 12 + i * 7 + 3, 3); ctx.fill();
  }
  ctx.globalAlpha = .4; rounded(ctx, 678, 56, 46, 26, 8); ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke();
  ctx.globalAlpha = 1; rounded(ctx, 683, 61, 30, 16, 4); ctx.fill();
};

const punchHole = ctx => { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(SW / 2, 70, 21, 0, 7); ctx.fill(); };
const homeBar = (ctx, color) => { ctx.fillStyle = color; rounded(ctx, SW / 2 - 124, SH - 34, 248, 9, 5); ctx.fill(); };

export const duotones = {
  gumus:[RED, INK], gece:['#de3a20', '#7a0009'], bogaz:['#2d8ba0', '#0a3d4d'], kum:['#f9dfa6', '#e39b2e'],
};
const lockInk = tone => tone === 'kum' ? INK : '#fff';

export function wallpaper(ctx, tone) {
  drawMap(ctx, {x:545, y:470, zoom:2.35}, ...duotones[tone]);
  punchHole(ctx); homeBar(ctx, lockInk(tone));
}

export function lock(ctx, {time, date, summary, tone}) {
  drawMap(ctx, {x:545, y:470, zoom:2.35}, ...duotones[tone || 'gumus']);
  if (time) {
    statusBar(ctx, lockInk(tone), null);
    ctx.textAlign = 'center'; ctx.fillStyle = lockInk(tone);
    ctx.font = font(560, 46); ctx.fillText(date, SW / 2, 236);
    ctx.font = font(780, 214, 'expanded'); ctx.letterSpacing = '-8px'; ctx.fillText(time, SW / 2 - 4, 426); ctx.letterSpacing = '0px';
    ctx.font = font(480, 37);
    const lines = wrap(ctx, summary, 500), h = 124 + lines.length * 48;
    ctx.fillStyle = 'rgba(255,255,255,.95)'; rounded(ctx, 40, SH - 120 - h, SW - 80, h, 48); ctx.fill();
    zTile(ctx, 74, SH - 120 - h + 38, 84);
    ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.font = font(720, 37); ctx.fillText('Zanes İletişim', 186, SH - 120 - h + 72);
    ctx.font = font(480, 37); lines.forEach((line, i) => ctx.fillText(line, 186, SH - 120 - h + 122 + i * 48));
  }
  punchHole(ctx); homeBar(ctx, lockInk(tone));
}

export function line(ctx, {progress, time}) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, SW, SH);
  statusBar(ctx, INK, time, Math.round(progress * 4));
  const base = 640, filled = progress * 4;
  for (let i = 0; i < 4; i++) {
    const h = 110 + i * 92, x = 96 + i * 150, part = Math.min(1, Math.max(0, filled - i));
    ctx.fillStyle = '#e4e2e8'; rounded(ctx, x, base - h, 112, h, 26); ctx.fill();
    if (part > .02) { ctx.fillStyle = RED; rounded(ctx, x, base - h * part, 112, h * part, 26); ctx.fill(); }
  }
  ctx.textAlign = 'left'; ctx.fillStyle = INK;
  ctx.font = font(800, 80, 'expanded'); ctx.letterSpacing = '-3px';
  ctx.fillText(progress > .95 ? 'Hattınız' : 'Hat', 92, 800); ctx.fillText(progress > .95 ? 'hazır.' : 'açılıyor', 92, 884); ctx.letterSpacing = '0px';
  ['Yeni hat', 'Numara taşıma', 'Tarife yenileme', 'Ev interneti', 'Fatura işlemleri'].forEach((label, i) => {
    const y = 1024 + i * 104;
    ctx.fillStyle = '#e4e2e8'; ctx.fillRect(92, y - 66, SW - 184, 3);
    ctx.fillStyle = INK; ctx.font = font(600, 45); ctx.fillText(label, 92, y + 14);
  });
  punchHole(ctx); homeBar(ctx, INK);
}

export function map(ctx, {camera, stores, selectedId, nearestId, status, time, distance}) {
  const sheet = selectedId ? 1 : 0, centerY = sheet ? 610 : 800;
  drawMap(ctx, camera, RED, '#f6f4f7', centerY);
  const at = store => { const p = project(store); return [SW / 2 + (p.x - camera.x) * camera.zoom, centerY + (p.y - camera.y) * camera.zoom]; };
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.fillStyle = '#7f7080'; ctx.font = font(700, 40, 'expanded');
  for (const [text, lng, lat] of [['Avrupa', 28.984, 41.106], ['Anadolu', 29.079, 41.043], ['Beşiktaş', 29.007, 41.047], ['Levent', 29.017, 41.087], ['Acıbadem', 29.046, 41.0085], ['Suadiye', 29.088, 40.9665], ['İstinye', 29.047, 41.1155]]) {
    const wide = text === 'Avrupa' || text === 'Anadolu', near = camera.zoom > 3;
    if (wide === near) continue;
    ctx.globalAlpha = near ? Math.min(1, camera.zoom - 3) : Math.max(0, Math.min(1, 3 - camera.zoom)); const [x, y] = at({lng, lat});
    if (!selectedId || (y > 190 && y < 1060)) ctx.fillText(text, x, y);
  }
  ctx.globalAlpha = 1;
  const ordered = stores.map((store, i) => ({store, n:i + 1})).sort((a, b) => (a.store.id === selectedId) - (b.store.id === selectedId));
  // Neighbouring branches almost touch in the overview, so spread those pins along the avenue.
  const nudge = {mecidiyekoy:[22, -20], cevahir:[-26, 26], ozdilekpark:[18, -8]};
  for (const {store, n} of ordered) {
    let [x, y] = at(store);
    const on = store.id === selectedId, r = on ? 58 : 38;
    if (!selectedId && nudge[store.id]) { x += nudge[store.id][0]; y += nudge[store.id][1]; }
    if (selectedId && !on) {
      // Keep a neighbour visible instead of hiding it under the selected pin.
      const [sx, sy] = at(stores.find(s => s.id === selectedId)), d = Math.hypot(x - sx, y - sy), room = 116;
      if (d < room) { x = sx + (x - sx) / d * room; y = sy + (y - sy) / d * room; }
    }
    if (selectedId && !on && (y < 190 || y > 1060)) continue;
    ctx.fillStyle = on ? RED : INK;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = on ? 12 : 7;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = font(760, on ? 58 : 40); ctx.fillText(n, x, y + 3);
  }
  ctx.textBaseline = 'alphabetic';
  const top = ctx.createLinearGradient(0, 0, 0, 170);
  top.addColorStop(0, 'rgba(246,244,247,1)'); top.addColorStop(1, 'rgba(246,244,247,0)');
  ctx.fillStyle = top; ctx.fillRect(0, 0, SW, 170);
  statusBar(ctx, INK, time);
  const store = stores.find(s => s.id === selectedId);
  if (store) {
    ctx.fillStyle = '#fff'; rounded(ctx, 28, 1118, SW - 56, SH - 1118 - 62, 56); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = INK;
    let size = 78; do { ctx.font = font(800, size, 'expanded'); size -= 2; } while (ctx.measureText(store.short).width > SW - 176);
    ctx.fillText(store.short, 84, 1228);
    ctx.font = font(640, 42); ctx.fillStyle = status?.open ? '#0a7a3f' : '#6d5a66';
    ctx.fillText(status ? status.text : `${store.open} – ${store.close}`, 84, 1300);
    ctx.font = font(480, 38); ctx.fillStyle = '#6d5a66';
    ctx.fillText(distance ? `Size en yakın, yaklaşık ${distance}` : `Her gün ${store.open} – ${store.close}`, 84, 1358);
    ctx.fillStyle = RED; rounded(ctx, 84, 1408, SW - 168, 112, 34); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = font(700, 44); ctx.textAlign = 'center';
    ctx.fillText('Yol tarifi', SW / 2, 1480);
  }
  punchHole(ctx); homeBar(ctx, INK);
}

const moods = [['#5c5560', '#fff'], ['#8a0c1a', '#fff'], [GOLD, INK], [RED, '#fff'], [RED, '#fff']];
export function rate(ctx, {level, label, sent, time}) {
  const active = Math.round(level), [bg, fg] = active ? moods[active - 1] : [INK, '#fff'];
  ctx.fillStyle = bg; ctx.fillRect(0, 0, SW, SH);
  statusBar(ctx, fg, time, Math.max(0, active - 1));
  if (sent) {
    ctx.strokeStyle = fg; ctx.lineWidth = 62; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(196, 780); ctx.lineTo(332, 916); ctx.lineTo(580, 640); ctx.stroke();
  } else for (let i = 0; i < 5; i++) {
    const h = 190 + i * 168, x = 84 + i * 124, part = Math.min(1, Math.max(0, level - i));
    ctx.fillStyle = fg; ctx.globalAlpha = .2; rounded(ctx, x, 1230 - h, 100, h, 28); ctx.fill(); ctx.globalAlpha = 1;
    if (part > .02) { rounded(ctx, x, 1230 - h * part, 100, h * part, 28); ctx.fill(); }
  }
  ctx.fillStyle = fg; ctx.textAlign = 'center';
  let size = 104; do { ctx.font = font(820, size, 'expanded'); size -= 2; } while (ctx.measureText(label).width > SW - 120);
  ctx.fillText(label, SW / 2, 1420);
  punchHole(ctx); homeBar(ctx, fg);
}

export function call(ctx, {phone, pulse, time}) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, SW, SH);
  statusBar(ctx, '#fff', time);
  for (let i = 0; i < 3; i++) {
    const t = (pulse + i / 3) % 1;
    ctx.strokeStyle = RED; ctx.globalAlpha = pulse ? (1 - t) * .9 : .5 - i * .14; ctx.lineWidth = 9;
    const grow = pulse ? t * 190 : 46 + i * 58;
    rounded(ctx, SW / 2 - 130 - grow, 560 - 130 - grow, 260 + grow * 2, 260 + grow * 2, 70 + grow * .8); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  zTile(ctx, SW / 2 - 130, 430, 260);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = font(780, 64, 'expanded'); ctx.fillText('Zanes İletişim', SW / 2, 960);
  ctx.font = font(520, 50); ctx.fillText(phone, SW / 2, 1040);
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = font(480, 42); ctx.fillText('aranıyor…', SW / 2, 1108);
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(SW / 2, 1290, 84, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(SW / 2, 1296); ctx.rotate(Math.PI * .75); ctx.scale(3.4, 3.4); ctx.translate(-12, -12);
  ctx.fillStyle = '#fff'; ctx.fill(new Path2D('m7 3 3 5-2.5 2a15 15 0 0 0 6.5 6.5l2-2.5 5 3v2a2 2 0 0 1-2.2 2A19.5 19.5 0 0 1 3 5.2 2 2 0 0 1 5 3Z')); ctx.restore();
  punchHole(ctx);
}

// SIM card in its credit-card carrier.
export function simTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 646;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = RED; ctx.fillRect(0, 0, 1024, 646);
  ctx.save(); ctx.translate(-120, -560); ctx.scale(1.35, 1.35); ctx.fillStyle = '#c40004'; ctx.fill(getLand()); ctx.restore();
  const outline = (x, y, w, h, cut) => { ctx.beginPath(); ctx.moveTo(x + 18, y); ctx.lineTo(x + w - cut, y); ctx.lineTo(x + w, y + cut); ctx.lineTo(x + w, y + h - 18); ctx.quadraticCurveTo(x + w, y + h, x + w - 18, y + h); ctx.lineTo(x + 18, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - 18); ctx.lineTo(x, y + 18); ctx.quadraticCurveTo(x, y, x + 18, y); ctx.closePath(); };
  outline(84, 170, 330, 270, 56); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = GOLD; rounded(ctx, 138, 212, 212, 186, 34); ctx.fill();
  ctx.strokeStyle = '#a86f10'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(138, 274); ctx.lineTo(206, 274); ctx.moveTo(138, 336); ctx.lineTo(206, 336); ctx.moveTo(282, 274); ctx.lineTo(350, 274); ctx.moveTo(282, 336); ctx.lineTo(350, 336); ctx.stroke();
  rounded(ctx, 206, 250, 76, 110, 22); ctx.stroke(); ctx.beginPath(); ctx.moveTo(244, 212); ctx.lineTo(244, 250); ctx.moveTo(244, 360); ctx.lineTo(244, 398); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = font(820, 92, 'expanded'); ctx.fillText('SIM kart', 480, 566);
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8;
  return texture;
}

// Soft wall shadow. shadowBlur instead of ctx.filter, which Safari lacks.
export function shadowTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 400;
  const ctx = canvas.getContext('2d');
  ctx.shadowColor = '#000'; ctx.shadowBlur = 46; ctx.shadowOffsetX = 1000;
  ctx.fillStyle = '#000'; rounded(ctx, -1000 + 64, 64, 128, 272, 24); ctx.fill();
  return new CanvasTexture(canvas);
}

export function backMark() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d'); ctx.scale(4, 4); ctx.fillStyle = '#fff'; ctx.fill(new Path2D(Z_PATH));
  return new CanvasTexture(canvas);
}
