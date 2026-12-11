/**
 * LocalStorage Persistence Layer
 * Automatically saves player progress, coins, skins, achievements,
 * daily challenge streaks, endless/time records, and theme/audio settings.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'aether_maze_save_v1';

  const DEFAULT_RIVALS = [
    { name: 'VortexZero', stars: 268, score: 18420, endless: 19, timeBest: 14.2 },
    { name: 'NeonPulse', stars: 215, score: 14900, endless: 15, timeBest: 16.8 },
    { name: 'SynthRunner', stars: 164, score: 11250, endless: 12, timeBest: 19.4 },
    { name: 'CyberFox', stars: 112, score: 7850, endless: 9, timeBest: 22.1 },
    { name: 'ByteWalker', stars: 65, score: 4200, endless: 6, timeBest: 26.5 },
    { name: 'PixelSpark', stars: 28, score: 1850, endless: 4, timeBest: 31.0 }
  ];

  function createDefaultState() {
    return {
      playerName: 'Runner',
      coins: 100,
      totalCoinsEarned: 100,
      unlockedLevel: 1,
      levelResults: {}, // { "1": { stars: 3, bestTime: 6.4, bestMoves: 18 } }
      unlockedSkins: ['cyan-pulse'],
      equippedSkin: 'cyan-pulse',
      achievements: [], // array of unlocked achievement IDs
      stats: {
        mazesCleared: 0,
        noHintClears: 0,
        threeStarClears: 0,
        timeChallengesWon: 0,
        bestTimeChallengeSec: null,
        endlessBestStreak: 0,
        totalMoves: 0,
        dailyCompletedCount: 0
      },
      daily: {
        lastCompletedDate: null,
        streak: 0,
        bestTimeToday: null
      },
      settings: {
        theme: 'dark',
        musicEnabled: true,
        sfxEnabled: true
      }
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const def = createDefaultState();
      return {
        ...def,
        ...parsed,
        stats: { ...def.stats, ...(parsed.stats || {}) },
        daily: { ...def.daily, ...(parsed.daily || {}) },
        settings: { ...def.settings, ...(parsed.settings || {}) }
      };
    } catch (err) {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      // Ignore storage quota / private mode failures gracefully
    }
  }

  function getState() {
    return state;
  }

  function resetAll() {
    state = createDefaultState();
    saveState();
    return state;
  }

  function getTotalStars() {
    let total = 0;
    const res = state.levelResults || {};
    for (const key in res) {
      if (Object.prototype.hasOwnProperty.call(res, key)) {
        total += res[key].stars || 0;
      }
    }
    return total;
  }

  function addCoins(amount) {
    if (amount <= 0) return;
    state.coins += amount;
    state.totalCoinsEarned += amount;
    saveState();
  }

  function spendCoins(amount) {
    if (state.coins < amount) return false;
    state.coins -= amount;
    saveState();
    return true;
  }

  function recordLevelResult(levelNum, stars, timeSec, moves) {
    const key = String(levelNum);
    const prev = state.levelResults[key];
    if (!prev) {
      state.levelResults[key] = { stars, bestTime: timeSec, bestMoves: moves };
    } else {
      state.levelResults[key] = {
        stars: Math.max(prev.stars, stars),
        bestTime: Math.min(prev.bestTime, timeSec),
        bestMoves: Math.min(prev.bestMoves, moves)
      };
    }
    if (levelNum >= state.unlockedLevel && levelNum < 100) {
      state.unlockedLevel = levelNum + 1;
    }
    saveState();
  }

  function buildLeaderboard(category) {
    const myStars = getTotalStars();
    const myScore = myStars * 60 + state.stats.mazesCleared * 45 + state.totalCoinsEarned;
    const myEntry = {
      name: state.playerName || 'Runner',
      isPlayer: true,
      stars: myStars,
      score: myScore,
      endless: state.stats.endlessBestStreak || 0,
      timeBest: state.stats.bestTimeChallengeSec
    };

    const list = DEFAULT_RIVALS.map((r) => ({ ...r, isPlayer: false })).concat([myEntry]);

    if (category === 'campaign') {
      list.sort((a, b) => b.stars - a.stars || b.score - a.score);
    } else if (category === 'endless') {
      list.sort((a, b) => b.endless - a.endless || b.score - a.score);
    } else {
      list.sort((a, b) => {
        const ta = a.timeBest == null ? 9999 : a.timeBest;
        const tb = b.timeBest == null ? 9999 : b.timeBest;
        return ta - tb;
      });
    }
    return list;
  }

  global.MazeStorage = {
    getState,
    saveState,
    resetAll,
    getTotalStars,
    addCoins,
    spendCoins,
    recordLevelResult,
    buildLeaderboard
  };
})(window);

