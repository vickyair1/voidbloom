// VOID BLOOM sound: every effect and the music loop are synthesised live with WebAudio — the game
// ships no audio files. A master gain keeps the mix tame; M mutes. Nothing here runs until the
// first user gesture creates the context, as browsers require.

import { MUTE_KEY } from './config.js';

export const SOUND = {
  SHOOT: 'shoot',
  HIT: 'hit',
  EXPLODE: 'explode',
  BIG_EXPLODE: 'bigExplode',
  SEED: 'seed',
  POWERUP: 'powerup',
  DASH: 'dash',
  HURT: 'hurt',
  GRAZE: 'graze',
  WAVE: 'wave',
  BOSS: 'boss',
  OVER: 'over',
  START: 'start',
  ORB: 'orb',
  MILESTONE: 'milestone',
};

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = readMuted();
  let musicTimer = 0;
  let musicStep = 0;
  let musicOn = false;
  const lastPlay = new Map();

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.16;
    musicGain.connect(master);
    return true;
  }

  function tone(freqFrom, freqTo, seconds, type, volume, when = 0, dest = master) {
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqFrom), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(dest);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq, when = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(t0);
  }

  /** Play a named effect; repeats inside 30 ms are dropped so dense fire stays clean. */
  function play(name) {
    if (!ensure()) return;
    const now = performance.now();
    if (now - (lastPlay.get(name) ?? -1000) < 30) return;
    lastPlay.set(name, now);
    switch (name) {
      case SOUND.SHOOT:
        tone(880, 320, 0.09, 'square', 0.05);
        break;
      case SOUND.HIT:
        tone(300, 140, 0.06, 'triangle', 0.1);
        break;
      case SOUND.EXPLODE:
        noise(0.22, 0.22, 1400);
        tone(220, 40, 0.22, 'sawtooth', 0.12);
        break;
      case SOUND.BIG_EXPLODE:
        noise(0.6, 0.35, 900);
        tone(160, 30, 0.6, 'sawtooth', 0.2);
        tone(80, 24, 0.7, 'square', 0.14, 0.05);
        break;
      case SOUND.SEED:
        tone(1320, 1980, 0.07, 'sine', 0.07);
        break;
      case SOUND.POWERUP:
        tone(660, 660, 0.08, 'square', 0.09);
        tone(990, 990, 0.08, 'square', 0.09, 0.08);
        tone(1320, 1320, 0.14, 'square', 0.1, 0.16);
        break;
      case SOUND.DASH:
        noise(0.14, 0.12, 2600);
        tone(500, 1100, 0.12, 'sine', 0.06);
        break;
      case SOUND.HURT:
        tone(340, 60, 0.35, 'sawtooth', 0.22);
        noise(0.3, 0.2, 1000);
        break;
      case SOUND.GRAZE:
        tone(1560, 2340, 0.05, 'sine', 0.05);
        break;
      case SOUND.WAVE:
        tone(440, 440, 0.1, 'square', 0.1);
        tone(660, 660, 0.16, 'square', 0.1, 0.1);
        break;
      case SOUND.BOSS:
        tone(110, 110, 0.22, 'sawtooth', 0.16);
        tone(110, 110, 0.22, 'sawtooth', 0.16, 0.26);
        tone(165, 82, 0.5, 'sawtooth', 0.18, 0.52);
        break;
      case SOUND.OVER:
        tone(523, 523, 0.18, 'triangle', 0.14);
        tone(392, 392, 0.18, 'triangle', 0.14, 0.2);
        tone(330, 330, 0.18, 'triangle', 0.14, 0.4);
        tone(262, 196, 0.5, 'triangle', 0.16, 0.6);
        break;
      case SOUND.START:
        tone(523, 523, 0.09, 'square', 0.1);
        tone(784, 784, 0.09, 'square', 0.1, 0.09);
        tone(1046, 1046, 0.2, 'square', 0.11, 0.18);
        break;
      case SOUND.ORB:
        tone(240, 180, 0.12, 'sine', 0.05);
        break;
      case SOUND.MILESTONE:
        // A rising bloom arpeggio for a combo milestone (×4, ×6, ×8).
        tone(784, 784, 0.09, 'triangle', 0.12);
        tone(1046, 1046, 0.09, 'triangle', 0.12, 0.07);
        tone(1318, 1318, 0.09, 'triangle', 0.12, 0.14);
        tone(1568, 2093, 0.22, 'sine', 0.13, 0.21);
        break;
      default:
        break;
    }
  }

  // A slow minor-key bass pulse under the action: two bars of eighth notes, looped by step().
  const BASS = [55, 0, 55, 0, 65.4, 0, 55, 0, 49, 0, 49, 0, 73.4, 0, 82.4, 0];
  function stepMusic(dt) {
    if (!musicOn || !ctx) return;
    musicTimer -= dt;
    if (musicTimer > 0) return;
    musicTimer = 0.21;
    const note = BASS[musicStep % BASS.length];
    musicStep += 1;
    if (note > 0) tone(note, note, 0.2, 'triangle', 0.5, 0, musicGain);
    if (musicStep % 8 === 4) tone(note > 0 ? note * 4 : 220, note > 0 ? note * 4 : 220, 0.3, 'sine', 0.12, 0, musicGain);
  }

  function setMusic(on) {
    musicOn = on;
    if (on) ensure();
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    try {
      window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Storage can be off; the mute then lasts this visit only.
    }
    return muted;
  }

  return { play, stepMusic, setMusic, toggleMute, ensure, isMuted: () => muted };
}
