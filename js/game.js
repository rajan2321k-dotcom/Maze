/**
 * Core Game Engine & Loop Controller
 * Manages player movement, buffered input, touch/swipe controls,
 * collision feedback, timers, hints, coins, victory animation, and achievements.
 */
(function (global) {
  'use strict';

  const DIR = global.MazeEngine.DIR;
  const DX = global.MazeEngine.DX;
  const DY = global.MazeEngine.DY;

  const KEY_TO_DIR = {
    ArrowUp: DIR.N,
    KeyW: DIR.N,
    ArrowRight: DIR.E,
    KeyD: DIR.E,
    ArrowDown: DIR.S,
    KeyS: DIR.S,
    ArrowLeft: DIR.W,
    KeyA: DIR.W
  };

  const NAME_TO_DIR = {
    up: DIR.N,
    right: DIR.E,
    down: DIR.S,
    left: DIR.W
  };

  function createGame(callbacks) {
    const canvas = document.getElementById('maze-canvas');
    const stageEl = document.getElementById('canvas-stage');
    const renderer = global.MazeRenderer.createRenderer(canvas, stageEl);

    let active = false;
    let paused = false;
    let finished = false;
    let rafId = null;
    let lastTimestamp = 0;
    let elapsedAnim = 0;

    let config = null;
    let maze = null;

    // Player logical & visual coordinates
    let cellC = 0;
    let cellR = 0;
    let fromC = 0;
    let fromR = 0;
    let toC = 0;
    let toR = 0;
    let moving = false;
    let moveProgress = 0;
    let moveDuration = 0.095;

    // Input state
    let heldDirs = [];
    let bufferedDir = null;
    let dpadHeldDir = null;
    let lastWallBumpAt = 0;

    // Run metrics
    let timerStarted = false;
    let elapsedTime = 0;
    let remainingTime = 0;
    let lastTickSec = -1;
    let moves = 0;
    let runCoins = 0;
    let hintsUsed = 0;
    let hintPath = null;
    let hintExpireAt = 0;

    // Endless mode tracking
    let endlessStreak = 0;

    // Visual FX
    let trail = [];
    let particles = [];
    let popups = [];
    let shakeTime = 0;

    function getMoveDurationForSize(cols) {
      if (cols >= 29) return 0.072;
      if (cols >= 21) return 0.084;
      if (cols >= 15) return 0.095;
      return 0.105;
    }

    function startLevel(levelConfig) {
      config = levelConfig;
      if (config.mode !== 'endless' || config.endlessStreak === 0) {
        endlessStreak = 0;
      }

      maze = global.MazeEngine.generateMaze({
        cols: config.cols,
        rows: config.rows,
        algorithm: config.algorithm,
        seed: config.seed,
        coinCount: config.coinCount
      });

      resetRunState();
      renderer.resize(maze.cols, maze.rows);

      active = true;
      paused = false;
      finished = false;

      if (!rafId) {
        lastTimestamp = performance.now();
        rafId = requestAnimationFrame(loop);
      }
      callbacks.onHudUpdate(getHudSnapshot());
    }

    function resetRunState() {
      cellC = maze.start.c;
      cellR = maze.start.r;
      fromC = cellC;
      fromR = cellR;
      toC = cellC;
      toR = cellR;
      moving = false;
      moveProgress = 0;
      moveDuration = getMoveDurationForSize(maze.cols);

      heldDirs = [];
      bufferedDir = null;
      dpadHeldDir = null;

      // Reset coins on maze for restarts
      for (let i = 0; i < maze.coins.length; i++) {
        maze.coins[i].collected = false;
      }

      moves = 0;
      runCoins = 0;
      hintsUsed = 0;
      hintPath = null;
      hintExpireAt = 0;

      elapsedTime = 0;
      remainingTime = config.timeLimit || 0;
      lastTickSec = Math.ceil(remainingTime);
      // Timed modes start counting immediately; relaxed modes start on first move
      timerStarted = config.timeLimit > 0;

      trail = [{ x: cellC, y: cellR }];
      particles = [];
      popups = [];
      shakeTime = 0;
      finished = false;
      paused = false;
    }

    function restart() {
      if (!maze || !config) return;
      resetRunState();
      active = true;
      callbacks.onHudUpdate(getHudSnapshot());
    }

    function stop() {
      active = false;
      paused = false;
      heldDirs = [];
      bufferedDir = null;
      dpadHeldDir = null;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function pause() {
      if (!active || finished || paused) return;
      paused = true;
      heldDirs = [];
      dpadHeldDir = null;
      callbacks.onPauseChange(true);
    }

    function resume() {
      if (!active || finished || !paused) return;
      paused = false;
      lastTimestamp = performance.now();
      callbacks.onPauseChange(false);
    }

    function togglePause() {
      if (paused) resume();
      else pause();
    }

    function getActiveDirection() {
      if (dpadHeldDir) return dpadHeldDir;
      if (heldDirs.length > 0) return heldDirs[heldDirs.length - 1];
      return null;
    }

    function spawnParticles(cx, cy, color, count, speedScale) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (1.2 + Math.random() * 2.8) * (speedScale || 1);
        particles.push({
          x: cx + 0.5,
          y: cy + 0.5,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2 + Math.random() * 2.6,
          color,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7
        });
      }
    }

    function spawnPopup(cx, cy, text, color) {
      popups.push({
        x: cx + 0.5,
        y: cy + 0.2,
        vy: -1.1,
        text,
        color,
        life: 0.85,
        maxLife: 0.85
      });
    }

    function tryMove(dirBit, isUserTap) {
      if (!active || paused || finished) return false;

      if (moving) {
        if (isUserTap) bufferedDir = dirBit;
        return false;
      }

      if (global.MazeEngine.canMove(maze, cellC, cellR, dirBit)) {
        if (!timerStarted) timerStarted = true;
        fromC = cellC;
        fromR = cellR;
        toC = cellC + DX[dirBit];
        toR = cellR + DY[dirBit];
        moving = true;
        moveProgress = 0;
        moves++;
        global.MazeStorage.getState().stats.totalMoves++;
        global.MazeAudio.playMove();
        callbacks.onHudUpdate(getHudSnapshot());
        return true;
      } else {
        // Wall collision feedback
        const now = performance.now();
        if (now - lastWallBumpAt > 200) {
          lastWallBumpAt = now;
          shakeTime = 0.12;
          global.MazeAudio.playWallHit();
          spawnParticles(
            cellC + DX[dirBit] * 0.38,
            cellR + DY[dirBit] * 0.38,
            config.theme.wall,
            6,
            0.75
          );
        }
        return false;
      }
    }

    function onArriveAtCell(c, r) {
      cellC = c;
      cellR = r;
      moving = false;
      moveProgress = 0;

      trail.push({ x: c, y: r });
      if (trail.length > 14) trail.shift();

      // Check coin pickup
      for (let i = 0; i < maze.coins.length; i++) {
        const coin = maze.coins[i];
        if (!coin.collected && coin.c === c && coin.r === r) {
          coin.collected = true;
          runCoins += 10;
          global.MazeAudio.playCoin();
          spawnParticles(c, r, '#fbbf24', 12, 1.1);
          spawnPopup(c, r, '+10', '#fbbf24');
          callbacks.onHudUpdate(getHudSnapshot());
        }
      }

      // Check exit reached
      if (c === maze.end.c && r === maze.end.r) {
        handleVictory();
        return;
      }

      // Execute buffered turn or held direction smoothly
      if (bufferedDir) {
        const nextDir = bufferedDir;
        bufferedDir = null;
        if (tryMove(nextDir, false)) return;
      }

      const held = getActiveDirection();
      if (held) {
        tryMove(held, false);
      }
    }

    function triggerHint() {
      if (!active || paused || finished) return;
      const store = global.MazeStorage;
      const hintCost = hintsUsed === 0 ? 0 : 15;

      if (hintCost > 0) {
        if (!store.spendCoins(hintCost)) {
          callbacks.onToast('Not enough coins for another hint (15 coins needed).');
          return;
        }
      }

      hintsUsed++;
      hintPath = global.MazeEngine.findShortestPath(maze, cellC, cellR, maze.end.c, maze.end.r);
      hintExpireAt = elapsedAnim + 4.5;
      global.MazeAudio.playHint();
      spawnPopup(cellC, cellR, 'HINT', '#fbbf24');
      callbacks.onHudUpdate(getHudSnapshot());
    }

    function calculateStars(movesMade, shortest, timeSec) {
      if (movesMade <= Math.ceil(shortest * 1.25) && timeSec <= Math.max(12, shortest * 0.45)) {
        return 3;
      }
      if (movesMade <= Math.ceil(shortest * 1.75)) {
        return 2;
      }
      return 1;
    }

    function handleVictory() {
      finished = true;
      moving = false;
      global.MazeAudio.playVictory();

      // Fireworks burst on exit
      const colors = ['#00f0ff', '#ff2e93', '#fbbf24', '#10b981', '#ffffff'];
      for (let i = 0; i < 48; i++) {
        spawnParticles(maze.end.c, maze.end.r, colors[i % colors.length], 1, 1.8);
      }

      const store = global.MazeStorage;
      const state = store.getState();

      const stars = calculateStars(moves, maze.shortestSteps, elapsedTime);
      let totalReward = config.rewardCoins + runCoins + stars * 5;

      if (config.mode === 'time') {
        const timeBonus = Math.max(0, Math.floor(remainingTime) * 3);
        totalReward += timeBonus;
        state.stats.timeChallengesWon++;
        if (state.stats.bestTimeChallengeSec === null || elapsedTime < state.stats.bestTimeChallengeSec) {
          state.stats.bestTimeChallengeSec = Number(elapsedTime.toFixed(2));
        }
      }

      if (config.mode === 'endless') {
        endlessStreak++;
        if (endlessStreak > state.stats.endlessBestStreak) {
          state.stats.endlessBestStreak = endlessStreak;
        }
      }

      if (config.mode === 'campaign') {
        store.recordLevelResult(config.levelNum, stars, Number(elapsedTime.toFixed(2)), moves);
      }

      if (config.mode === 'daily') {
        const today = config.dateKey;
        if (state.daily.lastCompletedDate !== today) {
          // Check consecutive day streak
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
          if (state.daily.lastCompletedDate === yKey) {
            state.daily.streak += 1;
          } else {
            state.daily.streak = 1;
          }
          state.daily.lastCompletedDate = today;
          state.stats.dailyCompletedCount++;
        }
        if (state.daily.bestTimeToday === null || elapsedTime < state.daily.bestTimeToday) {
          state.daily.bestTimeToday = Number(elapsedTime.toFixed(2));
        }
      }

      state.stats.mazesCleared++;
      if (hintsUsed === 0) state.stats.noHintClears++;
      if (stars === 3) state.stats.threeStarClears++;

      store.addCoins(totalReward);
      store.saveState();

      const newAchievements = checkAchievements();

      setTimeout(() => {
        if (!active) return;
        callbacks.onVictory({
          config,
          stars,
          time: elapsedTime,
          moves,
          coinsEarned: totalReward,
          endlessStreak,
          newAchievements
        });
      }, 550);
    }

    function handleGameOver() {
      finished = true;
      moving = false;
      global.MazeAudio.playGameOver();

      // Still keep any coins physically picked up inside the maze
      if (runCoins > 0) {
        global.MazeStorage.addCoins(runCoins);
      }

      callbacks.onGameOver({
        config,
        moves,
        coinsFound: runCoins,
        endlessStreak
      });
    }

    function checkAchievements() {
      const store = global.MazeStorage;
      const state = store.getState();
      const unlockedSet = new Set(state.achievements);
      const newlyUnlocked = [];

      const threeStarLevels = Object.values(state.levelResults).filter((r) => r.stars === 3).length;

      const checks = {
        'first-escape': state.stats.mazesCleared >= 1,
        'level-10': state.unlockedLevel >= 10,
        'level-25': state.unlockedLevel >= 25,
        'level-50': !!state.levelResults['50'],
        'level-100': !!state.levelResults['100'],
        'three-star-10': threeStarLevels >= 10,
        'no-hint-5': state.stats.noHintClears >= 5,
        'time-win': state.stats.timeChallengesWon >= 1,
        'endless-5': state.stats.endlessBestStreak >= 5,
        'endless-10': state.stats.endlessBestStreak >= 10,
        'daily-win': state.stats.dailyCompletedCount >= 1,
        'rich-runner': state.totalCoinsEarned >= 500
      };

      global.MazeLevels.ACHIEVEMENTS.forEach((ach) => {
        if (!unlockedSet.has(ach.id) && checks[ach.id]) {
          state.achievements.push(ach.id);
          store.addCoins(ach.reward);
          newlyUnlocked.push(ach);
        }
      });

      if (newlyUnlocked.length > 0) {
        store.saveState();
        global.MazeAudio.playAchievement();
      }
      return newlyUnlocked;
    }

    function update(dt) {
      elapsedAnim += dt;

      if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - dt);
      }

      if (hintPath && elapsedAnim > hintExpireAt) {
        hintPath = null;
      }

      // Update particles & popups even during victory celebration
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y += pop.vy * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      if (paused || finished) return;

      // Timers
      if (timerStarted) {
        elapsedTime += dt;
        if (config.timeLimit > 0) {
          remainingTime = Math.max(0, config.timeLimit - elapsedTime);
          const ceilSec = Math.ceil(remainingTime);
          if (ceilSec <= 10 && ceilSec > 0 && ceilSec !== lastTickSec) {
            lastTickSec = ceilSec;
            global.MazeAudio.playTick();
          }
          if (remainingTime <= 0) {
            handleGameOver();
            return;
          }
        }
      }

      // Smooth player cell interpolation
      if (moving) {
        moveProgress += dt / moveDuration;
        if (moveProgress >= 1) {
          onArriveAtCell(toC, toR);
        }
      } else {
        const held = getActiveDirection();
        if (held) {
          tryMove(held, false);
        }
      }
    }

    function loop(timestamp) {
      if (!active) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastTimestamp) / 1000));
      lastTimestamp = timestamp;

      update(dt);

      const t = moving ? moveProgress : 0;
      const visX = moving ? fromC + (toC - fromC) * t : cellC;
      const visY = moving ? fromR + (toR - fromR) * t : cellR;
      const state = global.MazeStorage.getState();

      renderer.render({
        maze,
        config,
        playerPos: { x: visX, y: visY },
        trail,
        hintPath,
        particles,
        popups,
        shakeTime,
        elapsedAnim,
        skin: global.MazeLevels.getSkinById(state.equippedSkin),
        isLightTheme: state.settings.theme === 'light'
      });

      callbacks.onHudUpdate(getHudSnapshot());
      rafId = requestAnimationFrame(loop);
    }

    function getHudSnapshot() {
      const displayTime = config && config.timeLimit > 0 ? remainingTime : elapsedTime;
      return {
        config,
        time: displayTime,
        isCountdown: !!(config && config.timeLimit > 0),
        moves,
        runCoins,
        parMoves: maze ? maze.shortestSteps : 0,
        hintCost: hintsUsed === 0 ? 0 : 15,
        endlessStreak
      };
    }

    // Keyboard Controls
    function handleKeyDown(e) {
      if (!active) return;
      global.MazeAudio.unlock();

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!finished) {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (paused || finished) return;

      if (e.code === 'KeyH') {
        e.preventDefault();
        triggerHint();
        return;
      }
      if (e.code === 'KeyR') {
        e.preventDefault();
        restart();
        return;
      }

      const dirBit = KEY_TO_DIR[e.code];
      if (dirBit) {
        e.preventDefault();
        if (!heldDirs.includes(dirBit)) {
          heldDirs.push(dirBit);
        }
        tryMove(dirBit, true);
      }
    }

    function handleKeyUp(e) {
      const dirBit = KEY_TO_DIR[e.code];
      if (dirBit) {
        heldDirs = heldDirs.filter((d) => d !== dirBit);
      }
    }

    // Touch Swipe Gestures on Canvas
    let swipeStart = null;
    function setupPointerControls() {
      canvas.addEventListener('pointerdown', (e) => {
        if (!active || paused || finished) return;
        global.MazeAudio.unlock();
        swipeStart = { x: e.clientX, y: e.clientY };
      });

      canvas.addEventListener('pointermove', (e) => {
        if (!swipeStart || !active || paused || finished) return;
        const dx = e.clientX - swipeStart.x;
        const dy = e.clientY - swipeStart.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= 22) {
          const dirBit = Math.abs(dx) > Math.abs(dy)
            ? (dx > 0 ? DIR.E : DIR.W)
            : (dy > 0 ? DIR.S : DIR.N);
          tryMove(dirBit, true);
          swipeStart = { x: e.clientX, y: e.clientY };
        }
      });

      const endSwipe = () => { swipeStart = null; };
      canvas.addEventListener('pointerup', endSwipe);
      canvas.addEventListener('pointercancel', endSwipe);

      // On-Screen D-Pad
      const dpadBtns = document.querySelectorAll('.dpad-btn');
      dpadBtns.forEach((btn) => {
        const dirBit = NAME_TO_DIR[btn.dataset.dir];
        const press = (e) => {
          e.preventDefault();
          global.MazeAudio.unlock();
          btn.classList.add('active');
          dpadHeldDir = dirBit;
          tryMove(dirBit, true);
        };
        const release = (e) => {
          e.preventDefault();
          btn.classList.remove('active');
          if (dpadHeldDir === dirBit) {
            dpadHeldDir = null;
          }
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointerleave', release);
        btn.addEventListener('pointercancel', release);
      });
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('resize', () => {
      if (active && maze) {
        renderer.resize(maze.cols, maze.rows);
      }
    });
    setupPointerControls();

    return {
      startLevel,
      restart,
      stop,
      pause,
      resume,
      triggerHint,
      getEndlessStreak: () => endlessStreak,
      incrementAndNextEndless: () => {
        const nextConfig = global.MazeLevels.getQuickModeConfig('endless', endlessStreak);
        startLevel(nextConfig);
      }
    };
  }

  global.MazeGame = { createGame };
})(window);
