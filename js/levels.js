/**
 * 100 Campaign Levels, Mode Presets, Daily Challenge, Skins & Achievements Catalog
 */
(function (global) {
  'use strict';

  const MAZE_THEMES = [
    { id: 'cyber', name: 'Cyber Cyan', wall: '#00f0ff', wallGlow: 'rgba(0, 240, 255, 0.45)', floor: '#0a1224', lightWall: '#0284c7', lightFloor: '#e2ecf8' },
    { id: 'emerald', name: 'Emerald Matrix', wall: '#10b981', wallGlow: 'rgba(16, 185, 129, 0.45)', floor: '#071714', lightWall: '#059669', lightFloor: '#e0f5ec' },
    { id: 'synth', name: 'Synthwave Amber', wall: '#f59e0b', wallGlow: 'rgba(245, 158, 11, 0.45)', floor: '#181108', lightWall: '#d97706', lightFloor: '#fef3dc' },
    { id: 'crimson', name: 'Crimson Core', wall: '#f43f5e', wallGlow: 'rgba(244, 63, 94, 0.45)', floor: '#1a0a12', lightWall: '#e11d48', lightFloor: '#fde8ee' },
    { id: 'violet', name: 'Violet Void', wall: '#a855f7', wallGlow: 'rgba(168, 85, 247, 0.45)', floor: '#120b20', lightWall: '#7c3aed', lightFloor: '#f0e7fe' },
    { id: 'quantum', name: 'Quantum Gold', wall: '#38bdf8', wallGlow: 'rgba(56, 189, 248, 0.45)', floor: '#0b1426', lightWall: '#0369a1', lightFloor: '#e0f2fe' }
  ];

  const ALGORITHMS = ['backtracker', 'prims', 'huntAndKill', 'braided'];

  const SKINS = [
    {
      id: 'cyan-pulse',
      name: 'Cyan Pulse',
      desc: 'Standard-issue neon cyber orb with electric trail.',
      price: 0,
      core: '#00f0ff',
      glow: 'rgba(0, 240, 255, 0.75)',
      trail: 'rgba(0, 240, 255, 0.45)'
    },
    {
      id: 'emerald-phantom',
      name: 'Emerald Phantom',
      desc: 'Bio-luminescent runner tuned for precision speed.',
      price: 120,
      core: '#10b981',
      glow: 'rgba(16, 185, 129, 0.75)',
      trail: 'rgba(52, 211, 153, 0.45)'
    },
    {
      id: 'solar-flare',
      name: 'Solar Flare',
      desc: 'Blazing amber-gold core with fiery plasma trail.',
      price: 220,
      core: '#fbbf24',
      glow: 'rgba(251, 191, 36, 0.8)',
      trail: 'rgba(245, 158, 11, 0.5)'
    },
    {
      id: 'plasma-magenta',
      name: 'Plasma Rose',
      desc: 'High-voltage magenta runner from the Synth sector.',
      price: 350,
      core: '#ff2e93',
      glow: 'rgba(255, 46, 147, 0.8)',
      trail: 'rgba(255, 46, 147, 0.48)'
    },
    {
      id: 'void-violet',
      name: 'Void Prism',
      desc: 'Quantum violet sphere forged in deep labyrinths.',
      price: 500,
      core: '#c084fc',
      glow: 'rgba(192, 132, 252, 0.85)',
      trail: 'rgba(139, 92, 246, 0.5)'
    },
    {
      id: 'apex-white',
      name: 'Apex Nova',
      desc: 'Pure radiant nova core for true maze grandmasters.',
      price: 800,
      core: '#ffffff',
      glow: 'rgba(56, 189, 248, 0.95)',
      trail: 'rgba(186, 230, 253, 0.65)'
    }
  ];

  const ACHIEVEMENTS = [
    { id: 'first-escape', title: 'First Escape', desc: 'Complete your very first maze.', icon: '🚀', reward: 30 },
    { id: 'level-10', title: 'Sector Explorer', desc: 'Reach Campaign Level 10.', icon: '🧭', reward: 60 },
    { id: 'level-25', title: 'Grid Tactician', desc: 'Reach Campaign Level 25.', icon: '⚡', reward: 120 },
    { id: 'level-50', title: 'Halfway Legend', desc: 'Complete Campaign Level 50.', icon: '🛡️', reward: 250 },
    { id: 'level-100', title: 'Grandmaster of 100', desc: 'Conquer all 100 Campaign Levels.', icon: '👑', reward: 600 },
    { id: 'three-star-10', title: 'Perfectionist', desc: 'Earn 3 stars on 10 Campaign levels.', icon: '⭐', reward: 100 },
    { id: 'no-hint-5', title: 'Pure Instinct', desc: 'Clear 5 mazes without using any Hints.', icon: '🧠', reward: 80 },
    { id: 'time-win', title: 'Beat the Clock', desc: 'Win a Time Challenge run.', icon: '⏱️', reward: 75 },
    { id: 'endless-5', title: 'Infinite Runner', desc: 'Reach a 5-maze streak in Endless Mode.', icon: '♾️', reward: 100 },
    { id: 'endless-10', title: 'Labyrinth Machine', desc: 'Reach a 10-maze streak in Endless Mode.', icon: '🔥', reward: 220 },
    { id: 'daily-win', title: 'Daily Challenger', desc: 'Complete a Daily Challenge maze.', icon: '📅', reward: 90 },
    { id: 'rich-runner', title: 'Coin Collector', desc: 'Accumulate 500 total coins earned.', icon: '🪙', reward: 100 }
  ];

  function getCampaignLevelConfig(levelNum) {
    const n = Math.max(1, Math.min(100, levelNum));
    let tier = 'easy';
    let size = 9;
    let rewardCoins = 20;
    let fogRadius = 0;

    if (n <= 20) {
      tier = 'easy';
      // 9x9 -> 13x13
      size = 9 + Math.floor((n - 1) / 5) * 2;
      rewardCoins = 20 + Math.floor(n / 2) * 2;
    } else if (n <= 45) {
      tier = 'medium';
      // 15x15 -> 19x19
      size = 15 + Math.floor((n - 21) / 9) * 2;
      rewardCoins = 42 + Math.floor((n - 20) / 2) * 3;
    } else if (n <= 75) {
      tier = 'hard';
      // 21x21 -> 27x27
      size = 21 + Math.floor((n - 46) / 8) * 2;
      rewardCoins = 80 + (n - 45) * 2;
    } else {
      tier = 'expert';
      // 29x29 -> 35x35
      size = 29 + Math.floor((n - 76) / 7) * 2;
      rewardCoins = 140 + (n - 75) * 4;
      // Milestone boss levels feature Neon Torchlight fog-of-war
      if (n % 5 === 0) {
        fogRadius = 5;
      }
    }

    const theme = MAZE_THEMES[(n - 1) % MAZE_THEMES.length];
    const algorithm = ALGORITHMS[(n - 1 + Math.floor(n / 7)) % ALGORITHMS.length];
    const coinCount = Math.min(14, 3 + Math.floor(size / 3));

    return {
      mode: 'campaign',
      levelNum: n,
      tier,
      cols: size,
      rows: size,
      algorithm,
      theme,
      seed: `CAMPAIGN_LVL_${n}_V1`,
      coinCount,
      rewardCoins,
      timeLimit: 0,
      fogRadius,
      title: `${theme.name} • ${size}×${size}`,
      badge: `LEVEL ${n}`
    };
  }

  function getQuickModeConfig(mode, endlessStreak) {
    const randSeed = `${mode}_${Date.now()}_${Math.floor(Math.random() * 999999)}`;
    const themePool = MAZE_THEMES;

    if (mode === 'easy') {
      return {
        mode: 'easy',
        tier: 'easy',
        cols: 11,
        rows: 11,
        algorithm: 'backtracker',
        theme: themePool[0],
        seed: randSeed,
        coinCount: 5,
        rewardCoins: 25,
        timeLimit: 0,
        fogRadius: 0,
        title: 'Beginner Maze • 11×11',
        badge: 'EASY MODE'
      };
    }

    if (mode === 'medium') {
      return {
        mode: 'medium',
        tier: 'medium',
        cols: 17,
        rows: 17,
        algorithm: 'braided',
        theme: themePool[1],
        seed: randSeed,
        coinCount: 7,
        rewardCoins: 45,
        timeLimit: 0,
        fogRadius: 0,
        title: 'Tactical Grid • 17×17',
        badge: 'MEDIUM MODE'
      };
    }

    if (mode === 'hard') {
      return {
        mode: 'hard',
        tier: 'hard',
        cols: 23,
        rows: 23,
        algorithm: 'huntAndKill',
        theme: themePool[2],
        seed: randSeed,
        coinCount: 9,
        rewardCoins: 75,
        timeLimit: 0,
        fogRadius: 0,
        title: 'Complex Circuit • 23×23',
        badge: 'HARD MODE'
      };
    }

    if (mode === 'expert') {
      return {
        mode: 'expert',
        tier: 'expert',
        cols: 31,
        rows: 31,
        algorithm: 'prims',
        theme: themePool[3],
        seed: randSeed,
        coinCount: 12,
        rewardCoins: 120,
        timeLimit: 0,
        fogRadius: 5,
        title: 'Abyssal Core • 31×31 (Torchlight)',
        badge: 'EXPERT MODE'
      };
    }

    if (mode === 'time') {
      return {
        mode: 'time',
        tier: 'hard',
        cols: 19,
        rows: 19,
        algorithm: 'backtracker',
        theme: themePool[3],
        seed: randSeed,
        coinCount: 8,
        rewardCoins: 90,
        timeLimit: 45,
        fogRadius: 0,
        title: 'Beat the Clock • 19×19',
        badge: 'TIME CHALLENGE'
      };
    }

    // Endless Maze: scales size & algorithm with streak
    const streak = endlessStreak || 0;
    const size = Math.min(35, 11 + streak * 2);
    const algo = ALGORITHMS[streak % ALGORITHMS.length];
    const theme = themePool[streak % themePool.length];
    return {
      mode: 'endless',
      tier: size >= 27 ? 'expert' : size >= 21 ? 'hard' : size >= 15 ? 'medium' : 'easy',
      cols: size,
      rows: size,
      algorithm: algo,
      theme,
      seed: randSeed,
      coinCount: Math.min(15, 4 + streak),
      rewardCoins: 35 + streak * 15,
      timeLimit: 0,
      fogRadius: streak >= 8 ? 6 : 0,
      endlessStreak: streak,
      title: `Wave ${streak + 1} • ${size}×${size}`,
      badge: `ENDLESS STREAK ${streak}`
    };
  }

  function getDailyChallengeConfig() {
    const dateKey = global.MazeRNG.getTodayKey();
    const rng = global.MazeRNG.createRng(`DAILY_${dateKey}`);
    const theme = rng.pick(MAZE_THEMES);
    const algorithm = rng.pick(ALGORITHMS);
    const size = 21;
    return {
      mode: 'daily',
      tier: 'hard',
      dateKey,
      cols: size,
      rows: size,
      algorithm,
      theme,
      seed: `DAILY_MAZE_${dateKey}`,
      coinCount: 10,
      rewardCoins: 120,
      timeLimit: 90,
      fogRadius: 0,
      title: `Daily ${theme.name} • ${size}×${size}`,
      badge: `DAILY • ${dateKey}`
    };
  }

  function getSkinById(id) {
    return SKINS.find((s) => s.id === id) || SKINS[0];
  }

  global.MazeLevels = {
    MAZE_THEMES,
    SKINS,
    ACHIEVEMENTS,
    getCampaignLevelConfig,
    getQuickModeConfig,
    getDailyChallengeConfig,
    getSkinById
  };
})(window);

