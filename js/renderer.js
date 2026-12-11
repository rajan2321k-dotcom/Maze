/**
 * High-DPI Canvas Renderer
 * Draws themed neon mazes, animated start/exit portals, coins, BFS hint path,
 * smooth player orb + trail, particle effects, floating popups, and optional Torchlight fog.
 */
(function (global) {
  'use strict';

  const DIR = global.MazeEngine.DIR;

  function createRenderer(canvas, stageEl) {
    const ctx = canvas.getContext('2d');
    let cellSize = 28;
    let cssSize = 480;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize(cols, rows) {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const stageRect = stageEl.getBoundingClientRect();
      const availW = Math.max(260, stageRect.width - 28);
      const availH = Math.max(260, window.innerHeight - 280);
      const maxBoard = Math.min(availW, availH, 680);
      const gridMax = Math.max(cols, rows);
      cellSize = Math.max(10, Math.floor(maxBoard / gridMax));
      cssSize = cellSize * gridMax;

      canvas.style.width = `${cols * cellSize}px`;
      canvas.style.height = `${rows * cellSize}px`;
      canvas.width = Math.floor(cols * cellSize * dpr);
      canvas.height = Math.floor(rows * cellSize * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function render(state) {
      const {
        maze,
        config,
        playerPos,
        trail,
        hintPath,
        particles,
        popups,
        shakeTime,
        elapsedAnim,
        skin,
        isLightTheme
      } = state;

      if (!maze) return;
      const { cols, rows, grid, start, end, coins } = maze;
      const width = cols * cellSize;
      const height = rows * cellSize;
      const theme = config.theme;

      ctx.save();
      ctx.clearRect(0, 0, width, height);

      // Micro screen shake on wall impact
      if (shakeTime > 0) {
        const mag = Math.min(4, shakeTime * 22);
        const sx = (Math.random() - 0.5) * mag;
        const sy = (Math.random() - 0.5) * mag;
        ctx.translate(sx, sy);
      }

      // Floor fill
      ctx.fillStyle = isLightTheme ? theme.lightFloor : theme.floor;
      ctx.fillRect(0, 0, width, height);

      // Subtle inner cell grid dots/lines
      ctx.strokeStyle = isLightTheme ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = 1;
      for (let c = 1; c < cols; c++) {
        const x = c * cellSize;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let r = 1; r < rows; r++) {
        const y = r * cellSize;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Start Pad
      const sx = (start.c + 0.5) * cellSize;
      const sy = (start.r + 0.5) * cellSize;
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
      ctx.beginPath();
      ctx.arc(sx, sy, cellSize * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Animated Exit Vortex Portal
      const ex = (end.c + 0.5) * cellSize;
      const ey = (end.r + 0.5) * cellSize;
      const pulse = 1 + Math.sin(elapsedAnim * 4.5) * 0.12;
      ctx.save();
      const grad = ctx.createRadialGradient(ex, ey, 2, ex, ey, cellSize * 0.45 * pulse);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, '#ff2e93');
      grad.addColorStop(1, 'rgba(255, 46, 147, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ex, ey, cellSize * 0.46 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Rotating ring on exit
      ctx.translate(ex, ey);
      ctx.rotate(elapsedAnim * 2.2);
      ctx.strokeStyle = '#ff6ec7';
      ctx.lineWidth = Math.max(1.5, cellSize * 0.08);
      ctx.setLineDash([cellSize * 0.18, cellSize * 0.12]);
      ctx.beginPath();
      ctx.arc(0, 0, cellSize * 0.31, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Hint Path Breadcrumbs
      if (hintPath && hintPath.length > 1) {
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = Math.max(2, cellSize * 0.16);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = 0.65 + Math.sin(elapsedAnim * 6) * 0.2;
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        for (let i = 0; i < hintPath.length; i++) {
          const px = (hintPath[i].c + 0.5) * cellSize;
          const py = (hintPath[i].r + 0.5) * cellSize;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Collectible Coins
      for (let i = 0; i < coins.length; i++) {
        const coin = coins[i];
        if (coin.collected) continue;
        const cx = (coin.c + 0.5) * cellSize;
        const cy = (coin.r + 0.5) * cellSize + Math.sin(elapsedAnim * 4 + i) * (cellSize * 0.05);
        const r = Math.max(3, cellSize * 0.21);

        ctx.save();
        ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Smooth Player Trail
      if (trail.length > 1) {
        ctx.save();
        for (let i = 0; i < trail.length; i++) {
          const pt = trail[i];
          const alpha = ((i + 1) / trail.length) * 0.48;
          ctx.fillStyle = skin.trail;
          ctx.globalAlpha = alpha;
          const rad = cellSize * 0.24 * ((i + 1) / trail.length);
          ctx.beginPath();
          ctx.arc((pt.x + 0.5) * cellSize, (pt.y + 0.5) * cellSize, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Maze Walls
      ctx.save();
      const wallColor = isLightTheme ? theme.lightWall : theme.wall;
      ctx.strokeStyle = wallColor;
      ctx.lineWidth = Math.max(2, cellSize * 0.13);
      ctx.lineCap = 'round';
      if (!isLightTheme) {
        ctx.shadowColor = theme.wallGlow;
        ctx.shadowBlur = cellSize >= 18 ? 7 : 3;
      }

      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const walls = grid[r * cols + c];
          const x = c * cellSize;
          const y = r * cellSize;

          // Draw N and W walls for every cell, plus S on bottom row and E on right col
          if (walls & DIR.N) {
            ctx.moveTo(x, y);
            ctx.lineTo(x + cellSize, y);
          }
          if (walls & DIR.W) {
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + cellSize);
          }
          if (r === rows - 1 && (walls & DIR.S)) {
            ctx.moveTo(x, y + cellSize);
            ctx.lineTo(x + cellSize, y + cellSize);
          }
          if (c === cols - 1 && (walls & DIR.E)) {
            ctx.moveTo(x + cellSize, y);
            ctx.lineTo(x + cellSize, y + cellSize);
          }
        }
      }
      ctx.stroke();
      ctx.restore();

      // Player Orb
      const px = (playerPos.x + 0.5) * cellSize;
      const py = (playerPos.y + 0.5) * cellSize;
      const playerR = Math.max(4, cellSize * 0.31);

      ctx.save();
      ctx.shadowColor = skin.glow;
      ctx.shadowBlur = 14;
      ctx.fillStyle = skin.core;
      ctx.beginPath();
      ctx.arc(px, py, playerR, 0, Math.PI * 2);
      ctx.fill();

      // Inner bright core highlight
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(px - playerR * 0.22, py - playerR * 0.22, playerR * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Fog of War (Neon Torchlight) on Expert / Boss Mazes
      if (config.fogRadius && config.fogRadius > 0) {
        const visRadius = config.fogRadius * cellSize;
        ctx.save();
        const fogGrad = ctx.createRadialGradient(px, py, visRadius * 0.35, px, py, visRadius);
        if (isLightTheme) {
          fogGrad.addColorStop(0, 'rgba(226, 236, 248, 0)');
          fogGrad.addColorStop(0.7, 'rgba(203, 213, 225, 0.75)');
          fogGrad.addColorStop(1, 'rgba(148, 163, 184, 0.96)');
        } else {
          fogGrad.addColorStop(0, 'rgba(5, 8, 18, 0)');
          fogGrad.addColorStop(0.7, 'rgba(5, 8, 18, 0.82)');
          fogGrad.addColorStop(1, 'rgba(5, 8, 18, 0.97)');
        }
        ctx.fillStyle = fogGrad;
        ctx.fillRect(0, 0, width, height);

        // Subtle exit beacon shimmer even through fog so players have a directional sense
        const beaconGrad = ctx.createRadialGradient(ex, ey, 1, ex, ey, cellSize * 1.4);
        beaconGrad.addColorStop(0, 'rgba(255, 46, 147, 0.45)');
        beaconGrad.addColorStop(1, 'rgba(255, 46, 147, 0)');
        ctx.fillStyle = beaconGrad;
        ctx.beginPath();
        ctx.arc(ex, ey, cellSize * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * cellSize, p.y * cellSize, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating Popups
      for (let i = 0; i < popups.length; i++) {
        const pop = popups[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = `700 ${Math.max(11, Math.floor(cellSize * 0.45))}px Orbitron, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x * cellSize, pop.y * cellSize);
        ctx.restore();
      }

      ctx.restore();
    }

    function getCellSize() {
      return cellSize;
    }

    return {
      resize,
      render,
      getCellSize
    };
  }

  global.MazeRenderer = { createRenderer };
})(window);

