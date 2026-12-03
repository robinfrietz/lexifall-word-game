// All canvas drawing: tiles, HUD, title / pause / game-over screens.
import {
  COLS, ROWS, CANVAS_W, CANVAS_H, CELL, WELL_X, WELL_Y, SIDE_X,
  LETTER_COLORS, WILD_COLOR, BOMB_COLOR, GOLD_COLOR,
} from './config.js';
import { dropRow } from './board.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tileColor(tile) {
  if (!tile) return '#222';
  if (tile.kind === 'wild') return WILD_COLOR;
  if (tile.kind === 'bomb') return BOMB_COLOR;
  if (tile.kind === 'gold') return GOLD_COLOR;
  return LETTER_COLORS[tile.letter] || '#888';
}

// Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour by amt in [-1, 1].
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r = Math.round(r + (255 - r) * amt);
    g = Math.round(g + (255 - g) * amt);
    b = Math.round(b + (255 - b) * amt);
  } else {
    r = Math.round(r * (1 + amt));
    g = Math.round(g * (1 + amt));
    b = Math.round(b * (1 + amt));
  }
  return `rgb(${r},${g},${b})`;
}

function drawTile(ctx, x, y, size, tile, opts) {
  const o = opts || {};
  const scale = o.scale || 1;
  const s = size * scale;
  const dx = x + (size - s) / 2;
  const dy = y + (size - s) / 2;
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  const base = tileColor(tile);
  const tx = dx + 2;
  const ty = dy + 2;
  const ts = s - 4;
  // soft drop shadow so tiles lift off the well
  roundRect(ctx, tx, ty + 3, ts, ts, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  // premium bevel: vertical gradient (light top → base → dark bottom)
  const grad = ctx.createLinearGradient(0, ty, 0, ty + ts);
  grad.addColorStop(0, shade(base, 0.32));
  grad.addColorStop(0.45, base);
  grad.addColorStop(1, shade(base, -0.22));
  roundRect(ctx, tx, ty, ts, ts, 9);
  ctx.fillStyle = grad;
  ctx.fill();
  // glossy top highlight
  ctx.save();
  roundRect(ctx, tx + 3, ty + 3, ts - 6, ts * 0.42, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();
  ctx.restore();
  // inner rim light (top/left) + outline for a raised, tactile look
  roundRect(ctx, tx + 1, ty + 1, ts - 2, ts - 2, 8);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  roundRect(ctx, tx, ty, ts, ts, 9);
  ctx.lineWidth = o.highlight ? 4 : 2;
  ctx.strokeStyle = o.highlight ? '#ffffff' : 'rgba(0,0,0,0.35)';
  ctx.stroke();
  const dark = tile.kind === 'gold' || tile.kind === 'wild';
  ctx.fillStyle = dark ? '#1a1a2e' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(s * 0.52)}px system-ui, sans-serif`;
  let label = tile.letter || '';
  if (tile.kind === 'wild') label = '★';
  if (tile.kind === 'bomb') label = '✹';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = dark ? 0 : 3;
  ctx.fillText(label, x + size / 2, y + size / 2 - 2);
  ctx.shadowBlur = 0;
  if (tile.kind !== 'bomb') {
    ctx.font = `700 ${Math.round(s * 0.24)}px system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(String(tile.value || 0), x + size - 7, y + size - 9);
  }
  ctx.restore();
}

function drawButton(ctx, b) {
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fillStyle = b.primary ? '#ffd23f' : '#2c3468';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = b.primary ? '#fff3b0' : '#5a67a8';
  ctx.stroke();
  ctx.fillStyle = b.primary ? '#1a1a2e' : '#eef1ff';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
}

export function getButtons(state) {
  const cx = CANVAS_W / 2;
  if (state.screen === 'title') {
    return [{ id: 'start', label: '▶  START', x: cx - 110, y: 640, w: 220, h: 56, primary: true }];
  }
  if (state.screen === 'paused') {
    return [
      { id: 'resume', label: 'RESUME', x: cx - 110, y: 400, w: 220, h: 52, primary: true },
      { id: 'restart', label: 'RESTART', x: cx - 110, y: 466, w: 220, h: 52 },
    ];
  }
  if (state.screen === 'over') {
    return [{ id: 'restart', label: '↻  PLAY AGAIN', x: cx - 120, y: 660, w: 240, h: 56, primary: true }];
  }
  return [{ id: 'pause', label: '❚❚', x: CANVAS_W - 64, y: 14, w: 48, h: 40 }];
}

function panel(ctx, x, y, w, h, title) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(28,34,68,0.92)';
  ctx.fill();
  ctx.strokeStyle = '#3a4270';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = '#9aa3c7';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, x + 12, y + 10);
  }
}

function drawWell(ctx, state, t) {
  const wellW = COLS * CELL;
  const wellH = ROWS * CELL;
  roundRect(ctx, WELL_X - 6, WELL_Y - 6, wellW + 12, wellH + 12, 14);
  ctx.fillStyle = '#151a36';
  ctx.fill();
  ctx.strokeStyle = '#3a4270';
  ctx.lineWidth = 2;
  ctx.stroke();
  // grid dots
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.fillRect(WELL_X + c * CELL + 3, WELL_Y + r * CELL + 3, CELL - 6, CELL - 6);
    }
  }
  const hl = new Set((state.highlight || []).map(({ r, c }) => r + ',' + c));
  const pulse = 1 + Math.sin(t / 90) * 0.06;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = state.grid && state.grid[r][c];
      if (!tile) continue;
      const isHl = hl.has(r + ',' + c);
      drawTile(ctx, WELL_X + c * CELL, WELL_Y + r * CELL, CELL, tile, {
        highlight: isHl,
        scale: isHl ? pulse : 1,
      });
    }
  }
  // ghost + falling
  if (state.falling && state.screen === 'playing') {
    const f = state.falling;
    const land = dropRow(state.grid, f.col);
    if (land > f.row) {
      drawTile(ctx, WELL_X + f.col * CELL, WELL_Y + land * CELL, CELL, f.tile, { alpha: 0.25 });
    }
    drawTile(ctx, WELL_X + f.col * CELL, WELL_Y + f.row * CELL, CELL, f.tile, {});
  }
}

function drawHud(ctx, state) {
  const x = SIDE_X;
  const w = CANVAS_W - x - 16;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  panel(ctx, x, WELL_Y, w, 150, 'SCORE');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(String(state.score || 0), x + 12, WELL_Y + 30);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('BEST  ' + String(state.best || 0), x + 12, WELL_Y + 76);
  ctx.fillStyle = '#eef1ff';
  ctx.fillText('LEVEL  ' + String(state.level || 1), x + 12, WELL_Y + 100);
  ctx.fillText('WORDS  ' + String(state.wordsFound || 0), x + 12, WELL_Y + 122);

  panel(ctx, x, WELL_Y + 166, w, 110, 'NEXT');
  if (state.nextTile) {
    drawTile(ctx, x + w / 2 - 28, WELL_Y + 196, 56, state.nextTile, {});
  }

  panel(ctx, x, WELL_Y + 292, w, 110, 'LAST WORD');
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  if (state.lastWord) {
    ctx.fillText(state.lastWord.word, x + 12, WELL_Y + 322);
    ctx.fillStyle = '#06d6a0';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('+' + state.lastWord.score, x + 12, WELL_Y + 350);
  } else {
    ctx.fillStyle = '#9aa3c7';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('—', x + 12, WELL_Y + 322);
  }

  if ((state.combo || 1) > 1) {
    panel(ctx, x, WELL_Y + 418, w, 64, 'COMBO');
    ctx.fillStyle = '#ffbe0b';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText('×' + state.combo, x + 12, WELL_Y + 444);
  }

  // recent words mini list
  const recent = (state.foundWords || []).slice(-6);
  if (recent.length) {
    panel(ctx, x, WELL_Y + 498, w, 132, 'WORDS FOUND');
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillStyle = '#eef1ff';
    recent.forEach((word, i) => {
      ctx.fillText(word, x + 12, WELL_Y + 524 + i * 17);
    });
  }
}

function drawTitle(ctx, state, t) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('LEXI', CANVAS_W / 2 - 88, 110);
  ctx.fillStyle = '#ffd23f';
  ctx.textAlign = 'left';
  ctx.fillText('FALL', CANVAS_W / 2 + 8, 110);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('Stack letters. Spell words. Chain combos!', CANVAS_W / 2, 152);

  const lines = [
    'HOW TO PLAY',
    'Letters fall one by one into the well.',
    'Move with ← →, soft drop with ↓, hard drop with SPACE.',
    'Form English words of 3+ letters — across or down.',
    'Words clear, tiles fall, chains multiply your score!',
    '',
    'TWISTS',
    '★ WILD — counts as any letter',
    '✹ BOMB — landing it blasts its whole row',
    'GOLD tile — any word using it scores ×2',
    'CHAIN — words formed by falling tiles score ×2, ×3…',
    'LONG WORD — words of 6+ letters score +50% bonus!',
    '',
    'Level up every 10 words — letters fall faster!',
    'Game over when the well fills to the top.',
    '',
    'Controls: Arrows · Space drop · P pause · Enter start',
  ];
  ctx.font = '600 16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    const y = 196 + i * 26;
    if (line === 'HOW TO PLAY' || line === 'TWISTS') {
      ctx.fillStyle = '#ffd23f';
      ctx.font = '900 18px system-ui, sans-serif';
    } else {
      ctx.fillStyle = '#eef1ff';
      ctx.font = '600 16px system-ui, sans-serif';
    }
    ctx.fillText(line, CANVAS_W / 2, y);
  });
  for (const b of getButtons(state)) drawButton(ctx, b);
  // decorative falling letters
  const deco = ['L', 'E', 'X', 'I', 'F', 'A', 'L', 'L'];
  deco.forEach((ch, i) => {
    const x = 70 + i * 72;
    const y = 730 + Math.sin(t / 400 + i) * 8;
    drawTile(ctx, x, y, 44, { letter: ch, kind: 'letter', value: 1 }, { alpha: 0.9 });
  });
}

function drawOverlay(ctx, state) {
  // Deep dim so the HUD / well behind never competes with overlay text.
  ctx.fillStyle = 'rgba(3,5,14,0.86)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.screen === 'paused') {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', CANVAS_W / 2, 320);
    for (const b of getButtons(state)) drawButton(ctx, b);
    return;
  }
  // game over — solid card that fully covers the HUD behind it
  const px = CANVAS_W / 2 - 268;
  const py = 96;
  const pw = 536;
  const ph = 540;
  roundRect(ctx, px, py + 6, pw, ph, 20);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  roundRect(ctx, px, py, pw, ph, 20);
  ctx.fillStyle = 'rgba(13,17,38,0.97)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#3a4270';
  ctx.stroke();
  ctx.fillStyle = '#ff5d8f';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('GAME OVER', CANVAS_W / 2, py + 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE  ' + (state.score || 0), CANVAS_W / 2, py + 106);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('BEST  ' + (state.best || 0) + '   ·   LEVEL ' + (state.level || 1) + '   ·   WORDS ' + (state.wordsFound || 0), CANVAS_W / 2, py + 140);
  if (state.bestWord) {
    ctx.fillStyle = '#06d6a0';
    ctx.fillText('BEST WORD: ' + state.bestWord.word + '  (+' + state.bestWord.score + ')', CANVAS_W / 2, py + 172);
  }
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('WORDS YOU FOUND', CANVAS_W / 2, py + 212);
  ctx.fillStyle = '#eef1ff';
  ctx.font = '700 16px system-ui, sans-serif';
  const words = (state.foundWords || []).slice(-14);
  words.forEach((w, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    ctx.fillText(w, CANVAS_W / 2 + (col === 0 ? -110 : 110), py + 240 + row * 24);
  });
  if (!words.length) {
    ctx.fillStyle = '#9aa3c7';
    ctx.fillText('No words this time — try again!', CANVAS_W / 2, py + 240);
  }
  for (const b of getButtons(state)) drawButton(ctx, b);
}

export function draw(ctx, state) {
  const t = state.time || 0;
  ctx.save();
  // background
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#0b0e1a');
  grad.addColorStop(1, '#141b3d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  if (state.shake && state.shake > 0) {
    const m = Math.min(10, state.shake / 30);
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  if (state.screen === 'title') {
    drawTitle(ctx, state, t);
    ctx.restore();
    return;
  }
  drawWell(ctx, state, t);
  drawHud(ctx, state);
  // pause button during play
  if (state.screen === 'playing') {
    for (const b of getButtons(state)) drawButton(ctx, b);
  }
  // popups
  for (const p of state.popups || []) {
    const life = 1 - p.age / p.ttl;
    ctx.save();
    ctx.globalAlpha = Math.max(0, life);
    ctx.fillStyle = p.color || '#ffffff';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, p.x, p.y - p.age * 0.04);
    ctx.restore();
  }
  if (state.screen === 'paused' || state.screen === 'over') {
    drawOverlay(ctx, state);
  }
  ctx.restore();
}
