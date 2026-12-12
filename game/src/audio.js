// WebAudio sounds for Clockwork Foundry: oscillators and generated
// noise only. No audio files, no network, nothing copied.
let foundryAudioCtx = null;
let foundryMuted = false;

export function setFoundryMuted(muted) {
  foundryMuted = muted;
}

export function isFoundryMuted() {
  return foundryMuted;
}

function audioContext() {
  if (foundryAudioCtx) return foundryAudioCtx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  foundryAudioCtx = new Ctor();
  return foundryAudioCtx;
}

function tone(freq, durationMs, type, volume, slideTo) {
  if (foundryMuted) return;
  const ctx = audioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + durationMs / 1000);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000 + 0.02);
}

function hiss(durationMs, volume) {
  if (foundryMuted) return;
  const ctx = audioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const len = Math.floor(ctx.sampleRate * (durationMs / 1000));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2400;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

export function playFoundryStep() {
  tone(190, 70, 'triangle', 0.12, 140);
}

export function playFoundryBump() {
  tone(110, 110, 'square', 0.16, 70);
}

export function playFoundryCog() {
  tone(660, 90, 'sine', 0.18);
  setTimeout(() => tone(880, 110, 'sine', 0.18), 70);
  setTimeout(() => tone(1320, 140, 'sine', 0.14), 150);
}

export function playFoundrySteam() {
  hiss(420, 0.22);
  tone(320, 300, 'sawtooth', 0.05, 180);
}

export function playFoundryGate() {
  tone(240, 160, 'square', 0.1, 480);
  setTimeout(() => tone(480, 120, 'square', 0.08), 110);
}

export function playFoundryWin() {
  const notes = [523, 659, 784, 1046];
  notes.forEach((n, i) => setTimeout(() => tone(n, 220, 'triangle', 0.2), i * 130));
}

export function playFoundryStall() {
  tone(220, 500, 'sawtooth', 0.16, 55);
}
