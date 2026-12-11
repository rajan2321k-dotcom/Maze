/**
 * Procedural Web Audio Engine
 * Zero external audio assets needed — generates crisp SFX and
 * an atmospheric ambient synth loop directly via Web Audio API.
 */
(function (global) {
  'use strict';

  let ctx = null;
  let musicTimer = null;
  let stepIndex = 0;
  let unlocked = false;

  const MUSIC_SCALE = [130.81, 155.56, 174.61, 196.0, 233.08, 261.63, 311.13, 392.0];
  const BASS_PATTERN = [0, 0, 3, 2, 0, 0, 4, 3];

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    if (unlocked) return;
    const audio = ensureContext();
    if (!audio) return;
    unlocked = true;
    const settings = global.MazeStorage.getState().settings;
    if (settings.musicEnabled) {
      startMusic();
    }
  }

  function isSfxOn() {
    return !!global.MazeStorage.getState().settings.sfxEnabled;
  }

  function isMusicOn() {
    return !!global.MazeStorage.getState().settings.musicEnabled;
  }

  function playTone(freq, duration, type, gainPeak, endFreq) {
    if (!isSfxOn()) return;
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak || 0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playMove() {
    playTone(340, 0.055, 'triangle', 0.045, 440);
  }

  function playWallHit() {
    playTone(110, 0.09, 'sawtooth', 0.05, 58);
  }

  function playCoin() {
    if (!isSfxOn()) return;
    playTone(784, 0.09, 'sine', 0.075, 1046);
    setTimeout(() => playTone(1174, 0.14, 'sine', 0.07, 1568), 55);
  }

  function playHint() {
    if (!isSfxOn()) return;
    playTone(523.25, 0.14, 'sine', 0.06, 659.25);
    setTimeout(() => playTone(659.25, 0.18, 'triangle', 0.055, 783.99), 75);
  }

  function playClick() {
    playTone(520, 0.04, 'sine', 0.035, 620);
  }

  function playTick() {
    playTone(880, 0.045, 'square', 0.03, 660);
  }

  function playVictory() {
    if (!isSfxOn()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => playTone(n, 0.24, 'triangle', 0.085), idx * 95);
    });
  }

  function playGameOver() {
    if (!isSfxOn()) return;
    const notes = [330, 277.18, 220, 164.81];
    notes.forEach((n, idx) => {
      setTimeout(() => playTone(n, 0.22, 'sawtooth', 0.06), idx * 120);
    });
  }

  function playAchievement() {
    if (!isSfxOn()) return;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      setTimeout(() => playTone(n, 0.2, 'sine', 0.07), idx * 80);
    });
  }

  function playMusicStep() {
    if (!isMusicOn() || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Soft bass pulse
    const bassNote = MUSIC_SCALE[BASS_PATTERN[stepIndex % BASS_PATTERN.length]] * 0.5;
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'triangle';
    bassOsc.frequency.setValueAtTime(bassNote, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(0.038, now + 0.03);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    bassOsc.connect(bassGain);
    bassGain.connect(ctx.destination);
    bassOsc.start(now);
    bassOsc.stop(now + 0.44);

    // Gentle arpeggio every second beat
    if (stepIndex % 2 === 0) {
      const arpFreq = MUSIC_SCALE[(stepIndex * 3) % MUSIC_SCALE.length];
      const arpOsc = ctx.createOscillator();
      const arpGain = ctx.createGain();
      arpOsc.type = 'sine';
      arpOsc.frequency.setValueAtTime(arpFreq, now);
      arpGain.gain.setValueAtTime(0.0001, now);
      arpGain.gain.linearRampToValueAtTime(0.018, now + 0.04);
      arpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      arpOsc.connect(arpGain);
      arpGain.connect(ctx.destination);
      arpOsc.start(now);
      arpOsc.stop(now + 0.4);
    }

    stepIndex++;
  }

  function startMusic() {
    if (musicTimer) return;
    const audio = ensureContext();
    if (!audio) return;
    musicTimer = setInterval(playMusicStep, 460);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function syncMusicState() {
    if (isMusicOn() && unlocked) {
      startMusic();
    } else {
      stopMusic();
    }
  }

  global.MazeAudio = {
    unlock,
    playMove,
    playWallHit,
    playCoin,
    playHint,
    playClick,
    playTick,
    playVictory,
    playGameOver,
    playAchievement,
    startMusic,
    stopMusic,
    syncMusicState
  };
})(window);

