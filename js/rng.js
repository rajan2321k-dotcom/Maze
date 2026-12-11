/**
 * Deterministic PRNG & Seed Utilities
 * Uses Mulberry32 + FNV-1a string hashing so Campaign levels (1-100)
 * and Daily Challenges are reproducible across devices, while Endless/Quick modes
 * can generate fresh random seeds.
 */
(function (global) {
  'use strict';

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seedInput) {
    let seed = typeof seedInput === 'number'
      ? (seedInput >>> 0)
      : hashString(String(seedInput));
    if (seed === 0) seed = 0x6d2b79f5;

    function next() {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    function int(min, max) {
      return Math.floor(next() * (max - min + 1)) + min;
    }

    function pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    }

    function shuffle(arr) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }

    return { next, int, pick, shuffle };
  }

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  global.MazeRNG = {
    hashString,
    createRng,
    getTodayKey
  };
})(window);

