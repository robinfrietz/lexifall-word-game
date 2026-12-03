// Keyboard, mouse and on-screen touch input.
import { CANVAS_W, CANVAS_H } from './config.js';

export function attachInput({ canvas, onAction, getButtons, onButton }) {
  const cleanups = [];

  function onKeyDown(e) {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') { e.preventDefault(); onAction('left'); }
    else if (code === 'ArrowRight' || code === 'KeyD') { e.preventDefault(); onAction('right'); }
    else if (code === 'ArrowDown' || code === 'KeyS') { e.preventDefault(); if (!e.repeat) onAction('down-on'); }
    else if (code === 'Space') { e.preventDefault(); if (!e.repeat) onAction('drop'); }
    else if (code === 'KeyP' || code === 'Escape') { onAction('pause'); }
    else if (code === 'Enter') { onAction('start'); }
  }
  function onKeyUp(e) {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') onAction('down-off');
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  cleanups.push(() => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  });

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX !== undefined ? e.clientX : (e.touches && e.touches[0] && e.touches[0].clientX);
    const clientY = e.clientY !== undefined ? e.clientY : (e.touches && e.touches[0] && e.touches[0].clientY);
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }
  function onCanvasClick(e) {
    const p = canvasPos(e);
    const buttons = getButtons ? getButtons() : [];
    for (const b of buttons) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (onButton) onButton(b.id);
        return;
      }
    }
  }
  canvas.addEventListener('pointerdown', onCanvasClick);
  cleanups.push(() => canvas.removeEventListener('pointerdown', onCanvasClick));

  function bindButton(id, downAction, upAction) {
    const el = document.getElementById(id);
    if (!el) return;
    const down = (e) => { e.preventDefault(); onAction(downAction); };
    const up = (e) => { e.preventDefault(); if (upAction) onAction(upAction); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
    cleanups.push(() => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointerleave', up);
      el.removeEventListener('pointercancel', up);
    });
  }
  bindButton('btnLeft', 'left');
  bindButton('btnRight', 'right');
  bindButton('btnDown', 'down-on', 'down-off');
  bindButton('btnDrop', 'drop');

  return function detach() {
    for (const fn of cleanups) fn();
  };
}
