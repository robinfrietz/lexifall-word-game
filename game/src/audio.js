// Tiny WebAudio sound effects: placement blips, a rising arpeggio per combo
// step, and a game-over sting. No audio assets; everything is synthesized.

export function createSound() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, durMs, type, gain, delayMs) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    const start = ac.currentTime + (delayMs || 0) / 1000;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.05, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + durMs / 1000);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(start);
    osc.stop(start + durMs / 1000 + 0.02);
  }

  return {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() { ensureContext(); },
    move() { tone(240, 40, 'square', 0.02, 0); },
    place() { tone(180, 70, 'triangle', 0.06, 0); },
    clear(comboStep) {
      const base = 440 * Math.pow(1.12, Math.min(comboStep, 8));
      tone(base, 90, 'square', 0.05, 0);
      tone(base * 1.26, 90, 'square', 0.05, 70);
      tone(base * 1.5, 130, 'square', 0.06, 140);
    },
    bomb() { tone(90, 260, 'sawtooth', 0.09, 0); tone(60, 300, 'triangle', 0.08, 30); },
    levelUp() {
      tone(523, 90, 'square', 0.05, 0);
      tone(659, 90, 'square', 0.05, 90);
      tone(784, 160, 'square', 0.06, 180);
    },
    gameOver() {
      tone(392, 160, 'triangle', 0.06, 0);
      tone(330, 160, 'triangle', 0.06, 160);
      tone(262, 320, 'triangle', 0.07, 320);
    },
  };
}
