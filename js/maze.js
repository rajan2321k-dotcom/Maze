/**
 * Maze Generator & BFS Solver Engine
 * Supports 4 distinct algorithms (Recursive Backtracker, Randomized Prim's,
 * Hunt-and-Kill, and Braided Multi-Path) with guaranteed solvability.
 */
(function (global) {
  'use strict';

  const DIR = {
    N: 1,
    E: 2,
    S: 4,
    W: 8
  };

  const DX = { 1: 0, 2: 1, 4: 0, 8: -1 };
  const DY = { 1: -1, 2: 0, 4: 1, 8: 0 };
  const OPP = { 1: 4, 2: 8, 4: 1, 8: 2 };
  const ALL_DIRS = [DIR.N, DIR.E, DIR.S, DIR.W];

  function createEmptyGrid(cols, rows) {
    // 15 = all 4 walls intact (N|E|S|W)
    const grid = new Uint8Array(cols * rows);
    grid.fill(15);
    return grid;
  }

  function idx(c, r, cols) {
    return r * cols + c;
  }

  function carve(grid, cols, c1, r1, c2, r2, dir) {
    grid[idx(c1, r1, cols)] &= ~dir;
    grid[idx(c2, r2, cols)] &= ~OPP[dir];
  }

  function inBounds(c, r, cols, rows) {
    return c >= 0 && c < cols && r >= 0 && r < rows;
  }

  // 1. Iterative Recursive Backtracker
  function generateBacktracker(cols, rows, rng) {
    const grid = createEmptyGrid(cols, rows);
    const visited = new Uint8Array(cols * rows);
    const stack = [[0, 0]];
    visited[0] = 1;

    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const c = top[0];
      const r = top[1];

      const neighbors = [];
      for (let i = 0; i < 4; i++) {
        const d = ALL_DIRS[i];
        const nc = c + DX[d];
        const nr = r + DY[d];
        if (inBounds(nc, nr, cols, rows) && !visited[idx(nc, nr, cols)]) {
          neighbors.push([nc, nr, d]);
        }
      }

      if (neighbors.length === 0) {
        stack.pop();
      } else {
        const choice = rng.pick(neighbors);
        carve(grid, cols, c, r, choice[0], choice[1], choice[2]);
        visited[idx(choice[0], choice[1], cols)] = 1;
        stack.push([choice[0], choice[1]]);
      }
    }
    return grid;
  }

  // 2. Randomized Prim's Algorithm
  function generatePrims(cols, rows, rng) {
    const grid = createEmptyGrid(cols, rows);
    const inMaze = new Uint8Array(cols * rows);
    const frontier = [];

    function addFrontier(c, r) {
      for (let i = 0; i < 4; i++) {
        const d = ALL_DIRS[i];
        const nc = c + DX[d];
        const nr = r + DY[d];
        if (inBounds(nc, nr, cols, rows) && !inMaze[idx(nc, nr, cols)]) {
          frontier.push([c, r, nc, nr, d]);
        }
      }
    }

    const sc = rng.int(0, cols - 1);
    const sr = rng.int(0, rows - 1);
    inMaze[idx(sc, sr, cols)] = 1;
    addFrontier(sc, sr);

    while (frontier.length > 0) {
      const fIdx = rng.int(0, frontier.length - 1);
      const edge = frontier[fIdx];
      frontier[fIdx] = frontier[frontier.length - 1];
      frontier.pop();

      const nc = edge[2];
      const nr = edge[3];
      if (!inMaze[idx(nc, nr, cols)]) {
        carve(grid, cols, edge[0], edge[1], nc, nr, edge[4]);
        inMaze[idx(nc, nr, cols)] = 1;
        addFrontier(nc, nr);
      }
    }
    return grid;
  }

  // 3. Hunt-and-Kill Algorithm
  function generateHuntAndKill(cols, rows, rng) {
    const grid = createEmptyGrid(cols, rows);
    const visited = new Uint8Array(cols * rows);

    let c = 0;
    let r = 0;
    visited[0] = 1;
    let remaining = cols * rows - 1;

    while (remaining > 0) {
      const unvisitedNeighbors = [];
      for (let i = 0; i < 4; i++) {
        const d = ALL_DIRS[i];
        const nc = c + DX[d];
        const nr = r + DY[d];
        if (inBounds(nc, nr, cols, rows) && !visited[idx(nc, nr, cols)]) {
          unvisitedNeighbors.push([nc, nr, d]);
        }
      }

      if (unvisitedNeighbors.length > 0) {
        const nextCell = rng.pick(unvisitedNeighbors);
        carve(grid, cols, c, r, nextCell[0], nextCell[1], nextCell[2]);
        c = nextCell[0];
        r = nextCell[1];
        visited[idx(c, r, cols)] = 1;
        remaining--;
      } else {
        // Hunt phase: scan for first unvisited cell adjacent to a visited cell
        let found = false;
        for (let hr = 0; hr < rows && !found; hr++) {
          for (let hc = 0; hc < cols && !found; hc++) {
            if (visited[idx(hc, hr, cols)]) continue;
            const adjVisited = [];
            for (let i = 0; i < 4; i++) {
              const d = ALL_DIRS[i];
              const nc = hc + DX[d];
              const nr = hr + DY[d];
              if (inBounds(nc, nr, cols, rows) && visited[idx(nc, nr, cols)]) {
                adjVisited.push([nc, nr, d]);
              }
            }
            if (adjVisited.length > 0) {
              const link = rng.pick(adjVisited);
              carve(grid, cols, hc, hr, link[0], link[1], link[2]);
              visited[idx(hc, hr, cols)] = 1;
              remaining--;
              c = hc;
              r = hr;
              found = true;
            }
          }
        }
      }
    }
    return grid;
  }

  // 4. Braided Multi-Path Maze (Backtracker + strategic loop creation)
  function generateBraided(cols, rows, rng) {
    const grid = generateBacktracker(cols, rows, rng);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const walls = grid[idx(c, r, cols)];
        // Count intact walls: if 3 walls, it's a dead end
        let wallCount = 0;
        const closedDirs = [];
        for (let i = 0; i < 4; i++) {
          const d = ALL_DIRS[i];
          if (walls & d) {
            wallCount++;
            const nc = c + DX[d];
            const nr = r + DY[d];
            if (inBounds(nc, nr, cols, rows)) {
              closedDirs.push([nc, nr, d]);
            }
          }
        }
        if (wallCount === 3 && closedDirs.length > 0 && rng.next() < 0.24) {
          const openChoice = rng.pick(closedDirs);
          carve(grid, cols, c, r, openChoice[0], openChoice[1], openChoice[2]);
        }
      }
    }
    return grid;
  }

  /**
   * BFS shortest path & distance map
   */
  function bfsDistances(grid, cols, rows, startC, startR) {
    const total = cols * rows;
    const dist = new Int32Array(total);
    dist.fill(-1);
    const parent = new Int32Array(total);
    parent.fill(-1);

    const startIdx = idx(startC, startR, cols);
    dist[startIdx] = 0;

    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;

    while (head < tail) {
      const curr = queue[head++];
      const c = curr % cols;
      const r = (curr / cols) | 0;
      const walls = grid[curr];
      const nextDist = dist[curr] + 1;

      for (let i = 0; i < 4; i++) {
        const d = ALL_DIRS[i];
        if (walls & d) continue;
        const nc = c + DX[d];
        const nr = r + DY[d];
        if (!inBounds(nc, nr, cols, rows)) continue;
        const nIdx = idx(nc, nr, cols);
        if (dist[nIdx] === -1) {
          dist[nIdx] = nextDist;
          parent[nIdx] = curr;
          queue[tail++] = nIdx;
        }
      }
    }

    return { dist, parent };
  }

  function findShortestPath(maze, fromC, fromR, toC, toR) {
    const { cols, rows, grid } = maze;
    const { dist, parent } = bfsDistances(grid, cols, rows, fromC, fromR);
    const targetIdx = idx(toC, toR, cols);
    if (dist[targetIdx] === -1) return [];

    const path = [];
    let cur = targetIdx;
    while (cur !== -1) {
      path.push({ c: cur % cols, r: (cur / cols) | 0 });
      cur = parent[cur];
    }
    path.reverse();
    return path;
  }

  function canMove(maze, c, r, dirBit) {
    const walls = maze.grid[idx(c, r, maze.cols)];
    if (walls & dirBit) return false;
    const nc = c + DX[dirBit];
    const nr = r + DY[dirBit];
    return inBounds(nc, nr, maze.cols, maze.rows);
  }

  function generateMaze(options) {
    const cols = options.cols;
    const rows = options.rows;
    const algorithm = options.algorithm || 'backtracker';
    const seed = options.seed !== undefined ? options.seed : Date.now() + Math.random();
    const coinCount = options.coinCount || 0;
    const rng = global.MazeRNG.createRng(seed);

    let grid;
    if (algorithm === 'prims') {
      grid = generatePrims(cols, rows, rng);
    } else if (algorithm === 'huntAndKill') {
      grid = generateHuntAndKill(cols, rows, rng);
    } else if (algorithm === 'braided') {
      grid = generateBraided(cols, rows, rng);
    } else {
      grid = generateBacktracker(cols, rows, rng);
    }

    const start = { c: 0, r: 0 };
    const { dist } = bfsDistances(grid, cols, rows, start.c, start.r);

    // Default exit at bottom-right corner; if path is unusually short, pick farthest reachable cell
    let end = { c: cols - 1, r: rows - 1 };
    const brDist = dist[idx(end.c, end.r, cols)];
    if (brDist < Math.floor((cols + rows) * 0.75)) {
      let bestDist = -1;
      for (let i = 0; i < dist.length; i++) {
        if (dist[i] > bestDist) {
          bestDist = dist[i];
          end = { c: i % cols, r: (i / cols) | 0 };
        }
      }
    }

    const mazeObj = {
      cols,
      rows,
      grid,
      algorithm,
      start,
      end,
      coins: [],
      shortestSteps: 0
    };

    const solution = findShortestPath(mazeObj, start.c, start.r, end.c, end.r);
    mazeObj.shortestSteps = Math.max(1, solution.length - 1);

    // Place collectible coins across reachable cells (excluding start/end)
    if (coinCount > 0) {
      const candidates = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if ((c === start.c && r === start.r) || (c === end.c && r === end.r)) continue;
          if (dist[idx(c, r, cols)] > 1) {
            candidates.push({ c, r, collected: false });
          }
        }
      }
      const shuffled = rng.shuffle(candidates);
      mazeObj.coins = shuffled.slice(0, Math.min(coinCount, shuffled.length));
    }

    return mazeObj;
  }

  global.MazeEngine = {
    DIR,
    DX,
    DY,
    generateMaze,
    findShortestPath,
    canMove
  };
})(window);

