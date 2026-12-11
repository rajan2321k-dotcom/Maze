/**
 * UI Controller
 * Manages navigation between Home, Level Select (100 levels), and Gameplay,
 * plus Shop, Achievements, Leaderboard, Profile, Theme, Audio & Modal flows.
 */
(function (global) {
  'use strict';

  function formatTime(sec) {
    const s = Math.max(0, sec);
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    const whole = Math.floor(rem);
    const tenths = Math.floor((rem - whole) * 10);
    return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
  }

  function initUI() {
    const store = global.MazeStorage;
    const levelsApi = global.MazeLevels;
    const audio = global.MazeAudio;

    let currentLevelFilter = 'all';
    let currentLbTab = 'campaign';
    let lastPlayedConfig = null;

    const screens = {
      home: document.getElementById('home-screen'),
      levels: document.getElementById('levels-screen'),
      game: document.getElementById('game-screen')
    };

    const toastContainer = document.getElementById('toast-container');

    function showToast(msg) {
      const el = document.createElement('div');
      el.className = 'toast';
      el.textContent = msg;
      toastContainer.appendChild(el);
      setTimeout(() => {
        el.remove();
      }, 3400);
    }

    function openModal(id) {
      const m = document.getElementById(id);
      if (m) m.classList.remove('hidden');
    }

    function closeModal(id) {
      const m = document.getElementById(id);
      if (m) m.classList.add('hidden');
    }

    function closeAllModals() {
      document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
    }

    function showScreen(name) {
      if (name !== 'game') {
        game.stop();
      }
      Object.keys(screens).forEach((k) => {
        screens[k].classList.toggle('active', k === name);
      });
      refreshHeaderAndHome();
      if (name === 'levels') renderLevelsGrid();
    }

    // Theme & Audio UI Sync
    function applyTheme() {
      const theme = store.getState().settings.theme;
      document.documentElement.setAttribute('data-theme', theme);
      const themeIcon = document.getElementById('icon-theme');
      if (theme === 'light') {
        themeIcon.innerHTML = '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>';
      } else {
        themeIcon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
      }
    }

    function applyAudioIcons() {
      const s = store.getState().settings;
      document.getElementById('btn-music-toggle').classList.toggle('muted', !s.musicEnabled);
      document.getElementById('btn-sfx-toggle').classList.toggle('muted', !s.sfxEnabled);
    }

    function refreshHeaderAndHome() {
      const state = store.getState();
      document.getElementById('hud-player-name').textContent = state.playerName || 'Runner';
      document.getElementById('hud-total-coins').textContent = String(state.coins);
      document.getElementById('hud-total-stars').textContent = `${store.getTotalStars()} / 300`;

      const nextLvl = Math.min(100, state.unlockedLevel || 1);
      document.getElementById('play-now-label').textContent = `PLAY LEVEL ${nextLvl}`;

      // Daily Banner
      const dailyCfg = levelsApi.getDailyChallengeConfig();
      const doneToday = state.daily.lastCompletedDate === dailyCfg.dateKey;
      document.getElementById('daily-date-label').textContent = dailyCfg.dateKey;
      document.getElementById('daily-title').textContent = dailyCfg.title;
      document.getElementById('daily-meta').textContent =
        `${dailyCfg.cols}×${dailyCfg.rows} ${dailyCfg.algorithm.toUpperCase()} • Time Limit ${dailyCfg.timeLimit}s • Reward: +${dailyCfg.rewardCoins} Coins`;
      document.getElementById('daily-streak-count').textContent = String(state.daily.streak || 0);
      document.getElementById('daily-btn-text').textContent = doneToday ? 'REPLAY DAILY ✓' : 'PLAY DAILY';

      // Home mode records
      const bestTime = state.stats.bestTimeChallengeSec;
      document.getElementById('home-best-time').textContent =
        bestTime != null ? `Best: ${bestTime.toFixed(1)}s` : '45s Limit';
      document.getElementById('home-best-streak').textContent =
        `Best Streak: ${state.stats.endlessBestStreak || 0}`;
    }

    function renderLevelsGrid() {
      const grid = document.getElementById('levels-grid');
      const state = store.getState();
      const unlocked = state.unlockedLevel || 1;
      const frag = document.createDocumentFragment();

      for (let i = 1; i <= 100; i++) {
        const cfg = levelsApi.getCampaignLevelConfig(i);
        if (currentLevelFilter !== 'all' && cfg.tier !== currentLevelFilter) continue;

        const res = state.levelResults[String(i)];
        const isLocked = i > unlocked;
        const stars = res ? res.stars : 0;

        const tile = document.createElement('button');
        tile.className = 'level-tile';
        if (isLocked) tile.classList.add('locked');
        if (i === unlocked) tile.classList.add('current-target');

        const starsHtml = [1, 2, 3]
          .map((s) => `<span class="${s <= stars ? 'filled' : ''}">★</span>`)
          .join('');

        tile.innerHTML = `
          <span class="level-num">${isLocked ? '🔒' : i}</span>
          <span class="level-tier-tag tier-${cfg.tier}">${cfg.tier}</span>
          <div class="level-stars">${starsHtml}</div>
          <span class="level-time-mini">${res ? `${res.bestTime.toFixed(1)}s` : `${cfg.cols}×${cfg.rows}`}</span>
        `;

        if (!isLocked) {
          tile.addEventListener('click', () => {
            audio.unlock();
            audio.playClick();
            launchGame(cfg);
          });
        }
        frag.appendChild(tile);
      }

      grid.innerHTML = '';
      grid.appendChild(frag);
    }

    function renderShop() {
      const state = store.getState();
      const wrap = document.getElementById('shop-grid');
      wrap.innerHTML = '';

      levelsApi.SKINS.forEach((skin) => {
        const owned = state.unlockedSkins.includes(skin.id);
        const equipped = state.equippedSkin === skin.id;

        const card = document.createElement('div');
        card.className = `skin-card${equipped ? ' equipped' : ''}`;
        card.innerHTML = `
          <div class="skin-preview">
            <div class="skin-orb" style="background:${skin.core}; box-shadow: 0 0 18px ${skin.glow};"></div>
          </div>
          <div class="skin-name">${skin.name}</div>
          <div class="skin-desc">${skin.desc}</div>
        `;

        const btn = document.createElement('button');
        if (equipped) {
          btn.className = 'btn btn-secondary btn-sm';
          btn.textContent = 'Equipped ✓';
          btn.disabled = true;
        } else if (owned) {
          btn.className = 'btn btn-primary btn-sm';
          btn.textContent = 'Equip Skin';
          btn.addEventListener('click', () => {
            audio.playClick();
            state.equippedSkin = skin.id;
            store.saveState();
            renderShop();
            showToast(`Equipped ${skin.name}!`);
          });
        } else {
          btn.className = 'btn btn-accent btn-sm';
          btn.textContent = `Unlock • ${skin.price} Coins`;
          btn.addEventListener('click', () => {
            if (!store.spendCoins(skin.price)) {
              audio.playWallHit();
              showToast(`Need ${skin.price - state.coins} more coins!`);
              return;
            }
            audio.playCoin();
            state.unlockedSkins.push(skin.id);
            state.equippedSkin = skin.id;
            store.saveState();
            refreshHeaderAndHome();
            renderShop();
            showToast(`Unlocked & equipped ${skin.name}!`);
          });
        }
        card.appendChild(btn);
        wrap.appendChild(card);
      });
    }

    function renderAchievements() {
      const state = store.getState();
      const unlockedSet = new Set(state.achievements);
      const wrap = document.getElementById('achievements-list');
      document.getElementById('achievements-summary').textContent =
        `${unlockedSet.size} / ${levelsApi.ACHIEVEMENTS.length} Unlocked`;

      wrap.innerHTML = '';
      levelsApi.ACHIEVEMENTS.forEach((ach) => {
        const isUnlocked = unlockedSet.has(ach.id);
        const item = document.createElement('div');
        item.className = `ach-card${isUnlocked ? ' unlocked' : ''}`;
        item.innerHTML = `
          <div class="ach-icon">${isUnlocked ? ach.icon : '🔒'}</div>
          <div class="ach-info">
            <div class="ach-title">${ach.title}</div>
            <div class="ach-desc">${ach.desc}</div>
            <div class="ach-reward">${isUnlocked ? 'UNLOCKED ✓' : `Reward: +${ach.reward} Coins`}</div>
          </div>
        `;
        wrap.appendChild(item);
      });
    }

    function renderLeaderboard() {
      const entries = store.buildLeaderboard(currentLbTab);
      const wrap = document.getElementById('leaderboard-table-wrap');

      let colLabel = 'Stars';
      if (currentLbTab === 'endless') colLabel = 'Best Streak';
      if (currentLbTab === 'time') colLabel = 'Best Clear';

      const rowsHtml = entries.map((entry, idx) => {
        let val = `${entry.stars} ★`;
        if (currentLbTab === 'endless') val = `${entry.endless} mazes`;
        if (currentLbTab === 'time') val = entry.timeBest != null ? `${entry.timeBest.toFixed(1)}s` : '--';
        return `
          <tr class="${entry.isPlayer ? 'lb-row-me' : ''}">
            <td>#${idx + 1}</td>
            <td>${entry.name}${entry.isPlayer ? ' (You)' : ''}</td>
            <td>${val}</td>
            <td>${entry.score.toLocaleString()}</td>
          </tr>
        `;
      }).join('');

      wrap.innerHTML = `
        <table class="lb-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Runner</th>
              <th>${colLabel}</th>
              <th>Total Score</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;
    }

    function launchGame(config) {
      closeAllModals();
      lastPlayedConfig = config;
      showScreen('game');
      document.getElementById('game-mode-badge').textContent = config.badge;
      document.getElementById('game-level-title').textContent = config.title;
      game.startLevel(config);
    }

    // Game instance & callbacks
    const game = global.MazeGame.createGame({
      onHudUpdate(snap) {
        if (!snap.config) return;
        const timerBox = document.getElementById('metric-timer-box');
        document.getElementById('metric-timer-label').textContent = snap.isCountdown ? 'LEFT' : 'TIME';
        document.getElementById('hud-timer').textContent = formatTime(snap.time);
        timerBox.classList.toggle('urgent', snap.isCountdown && snap.time <= 10);

        document.getElementById('hud-moves').textContent = String(snap.moves);
        document.getElementById('hud-run-coins').textContent = String(snap.runCoins);
        document.getElementById('hud-par').textContent = `${snap.parMoves}m`;
        document.getElementById('hint-cost-badge').textContent = snap.hintCost === 0 ? 'FREE' : `${snap.hintCost}`;
      },
      onPauseChange(isPaused) {
        if (isPaused) openModal('pause-modal');
        else closeModal('pause-modal');
      },
      onToast(msg) {
        showToast(msg);
      },
      onVictory(result) {
        refreshHeaderAndHome();
        const starEls = document.querySelectorAll('#victory-stars .v-star');
        starEls.forEach((el, idx) => {
          el.classList.toggle('earned', idx < result.stars);
        });

        document.getElementById('victory-title').textContent =
          result.config.mode === 'endless' ? `WAVE ${result.endlessStreak} CLEARED!` : 'MAZE CLEARED!';
        document.getElementById('victory-subtitle').textContent = result.config.title;
        document.getElementById('v-time').textContent = formatTime(result.time);
        document.getElementById('v-moves').textContent = String(result.moves);
        document.getElementById('v-coins').textContent = `+${result.coinsEarned}`;

        const nextBtn = document.getElementById('btn-v-next');
        if (result.config.mode === 'campaign' && result.config.levelNum < 100) {
          nextBtn.classList.remove('hidden');
          nextBtn.textContent = `Level ${result.config.levelNum + 1} →`;
        } else if (result.config.mode === 'endless') {
          nextBtn.classList.remove('hidden');
          nextBtn.textContent = `Next Wave (${result.endlessStreak + 1}) →`;
        } else if (['easy', 'medium', 'hard', 'expert', 'time'].includes(result.config.mode)) {
          nextBtn.classList.remove('hidden');
          nextBtn.textContent = 'New Random Maze →';
        } else {
          nextBtn.classList.add('hidden');
        }

        openModal('victory-modal');

        if (result.newAchievements && result.newAchievements.length > 0) {
          result.newAchievements.forEach((ach) => {
            showToast(`🏆 Achievement Unlocked: ${ach.title} (+${ach.reward} Coins)`);
          });
        }
      },
      onGameOver(result) {
        refreshHeaderAndHome();
        document.getElementById('go-moves').textContent = String(result.moves);
        document.getElementById('go-coins').textContent = `+${result.coinsFound}`;
        document.getElementById('go-streak').textContent = String(result.endlessStreak || 0);
        openModal('gameover-modal');
      }
    });

    // ==================== Event Wiring ====================

    // Unlock audio on first interaction anywhere
    const unlockOnce = () => {
      audio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce);
    window.addEventListener('keydown', unlockOnce);

    // Header Actions
    document.getElementById('btn-logo-home').addEventListener('click', () => {
      audio.playClick();
      closeAllModals();
      showScreen('home');
    });

    document.getElementById('btn-profile-pill').addEventListener('click', () => {
      audio.playClick();
      document.getElementById('player-name-input').value = store.getState().playerName || 'Runner';
      openModal('profile-modal');
    });

    document.getElementById('btn-save-profile').addEventListener('click', () => {
      const val = document.getElementById('player-name-input').value.trim();
      store.getState().playerName = val || 'Runner';
      store.saveState();
      refreshHeaderAndHome();
      closeModal('profile-modal');
      showToast('Callsign updated!');
    });

    document.getElementById('btn-reset-progress').addEventListener('click', () => {
      if (confirm('Reset all coins, levels, skins, and achievements?')) {
        store.resetAll();
        applyTheme();
        applyAudioIcons();
        audio.syncMusicState();
        refreshHeaderAndHome();
        closeModal('profile-modal');
        showScreen('home');
        showToast('Save data reset.');
      }
    });

    document.getElementById('btn-shop').addEventListener('click', () => {
      audio.playClick();
      renderShop();
      openModal('shop-modal');
    });

    document.getElementById('btn-achievements').addEventListener('click', () => {
      audio.playClick();
      renderAchievements();
      openModal('achievements-modal');
    });

    document.getElementById('btn-leaderboard').addEventListener('click', () => {
      audio.playClick();
      renderLeaderboard();
      openModal('leaderboard-modal');
    });

    document.getElementById('btn-howto').addEventListener('click', () => {
      audio.playClick();
      openModal('howto-modal');
    });

    document.getElementById('btn-music-toggle').addEventListener('click', () => {
      const s = store.getState().settings;
      s.musicEnabled = !s.musicEnabled;
      store.saveState();
      applyAudioIcons();
      audio.syncMusicState();
      showToast(s.musicEnabled ? 'Music Enabled' : 'Music Muted');
    });

    document.getElementById('btn-sfx-toggle').addEventListener('click', () => {
      const s = store.getState().settings;
      s.sfxEnabled = !s.sfxEnabled;
      store.saveState();
      applyAudioIcons();
      if (s.sfxEnabled) audio.playClick();
      showToast(s.sfxEnabled ? 'Sound Effects On' : 'Sound Effects Muted');
    });

    document.getElementById('btn-theme-toggle').addEventListener('click', () => {
      const s = store.getState().settings;
      s.theme = s.theme === 'dark' ? 'light' : 'dark';
      store.saveState();
      applyTheme();
      audio.playClick();
    });

    // Home CTA & Mode Cards
    document.getElementById('btn-play-now').addEventListener('click', () => {
      audio.playClick();
      const lvl = Math.min(100, store.getState().unlockedLevel || 1);
      launchGame(levelsApi.getCampaignLevelConfig(lvl));
    });

    document.getElementById('btn-open-levels').addEventListener('click', () => {
      audio.playClick();
      showScreen('levels');
    });

    document.getElementById('btn-play-daily').addEventListener('click', () => {
      audio.playClick();
      launchGame(levelsApi.getDailyChallengeConfig());
    });

    document.querySelectorAll('.mode-card').forEach((card) => {
      card.addEventListener('click', () => {
        audio.playClick();
        const mode = card.dataset.mode;
        launchGame(levelsApi.getQuickModeConfig(mode, 0));
      });
    });

    // Levels Screen
    document.getElementById('btn-levels-back').addEventListener('click', () => {
      audio.playClick();
      showScreen('home');
    });

    document.querySelectorAll('.level-filters .filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        audio.playClick();
        document.querySelectorAll('.level-filters .filter-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        currentLevelFilter = chip.dataset.filter;
        renderLevelsGrid();
      });
    });

    // Leaderboard Tabs
    document.querySelectorAll('.lb-tabs .filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        audio.playClick();
        document.querySelectorAll('.lb-tabs .filter-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        currentLbTab = chip.dataset.lb;
        renderLeaderboard();
      });
    });

    // Gameplay HUD Buttons
    document.getElementById('btn-game-exit').addEventListener('click', () => {
      audio.playClick();
      showScreen('home');
    });

    document.getElementById('btn-hint').addEventListener('click', () => {
      game.triggerHint();
      refreshHeaderAndHome();
    });

    document.getElementById('btn-restart').addEventListener('click', () => {
      audio.playClick();
      game.restart();
    });

    document.getElementById('btn-pause').addEventListener('click', () => {
      audio.playClick();
      game.pause();
    });

    // Pause Modal
    document.getElementById('btn-resume').addEventListener('click', () => {
      audio.playClick();
      game.resume();
    });

    document.getElementById('btn-pause-restart').addEventListener('click', () => {
      audio.playClick();
      closeModal('pause-modal');
      game.restart();
    });

    document.getElementById('btn-pause-quit').addEventListener('click', () => {
      audio.playClick();
      closeModal('pause-modal');
      showScreen('home');
    });

    // Victory Modal
    document.getElementById('btn-v-next').addEventListener('click', () => {
      audio.playClick();
      closeModal('victory-modal');
      if (!lastPlayedConfig) return;

      if (lastPlayedConfig.mode === 'campaign') {
        const nextNum = Math.min(100, lastPlayedConfig.levelNum + 1);
        launchGame(levelsApi.getCampaignLevelConfig(nextNum));
      } else if (lastPlayedConfig.mode === 'endless') {
        lastPlayedConfig = levelsApi.getQuickModeConfig('endless', game.getEndlessStreak());
        document.getElementById('game-mode-badge').textContent = lastPlayedConfig.badge;
        document.getElementById('game-level-title').textContent = lastPlayedConfig.title;
        game.startLevel(lastPlayedConfig);
      } else {
        launchGame(levelsApi.getQuickModeConfig(lastPlayedConfig.mode, 0));
      }
    });

    document.getElementById('btn-v-replay').addEventListener('click', () => {
      audio.playClick();
      closeModal('victory-modal');
      game.restart();
    });

    document.getElementById('btn-v-menu').addEventListener('click', () => {
      audio.playClick();
      closeModal('victory-modal');
      showScreen('home');
    });

    // Game Over Modal
    document.getElementById('btn-go-retry').addEventListener('click', () => {
      audio.playClick();
      closeModal('gameover-modal');
      if (lastPlayedConfig && lastPlayedConfig.mode === 'time') {
        launchGame(levelsApi.getQuickModeConfig('time', 0));
      } else {
        game.restart();
      }
    });

    document.getElementById('btn-go-menu').addEventListener('click', () => {
      audio.playClick();
      closeModal('gameover-modal');
      showScreen('home');
    });

    // Generic modal close buttons & backdrop click
    document.querySelectorAll('.btn-close-modal').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playClick();
        closeModal(btn.dataset.close);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop && !['pause-modal', 'victory-modal', 'gameover-modal'].includes(backdrop.id)) {
          closeModal(backdrop.id);
        }
      });
    });

    // Initial render
    applyTheme();
    applyAudioIcons();
    refreshHeaderAndHome();
  }

  global.MazeUI = { initUI };
})(window);

