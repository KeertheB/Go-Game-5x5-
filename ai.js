/**
 * Heuristic AI for 5×5 Go — minimax with limited depth.
 */
const AI = (() => {
  const CORNER = [[0, 0], [0, 4], [4, 0], [4, 4]];
  const CENTER = [2, 2];

  function moveScore(game, r, c, color) {
    let score = 0;
    const opp = opponent(color);

    const testGame = {
      ...game,
      board: cloneBoard(game.board),
      currentPlayer: color,
      captures: { ...game.captures },
      koPoint: game.koPoint ? [...game.koPoint] : null,
    };

    const result = playMove(testGame, r, c);
    if (!result) return -Infinity;

    if (result.captured > 0) score += 40 * result.captured;

    const g = getGroup(testGame.board, r, c);
    score += g.liberties.size * 4;

    for (const [cr, cc] of CORNER) {
      if (r === cr && c === cc) score += 12;
    }
    if (r === CENTER[0] && c === CENTER[1]) score += 6;

    for (const [nr, nc] of neighbors(r, c)) {
      if (game.board[nr][nc] === color) score += 5;
      if (game.board[nr][nc] === opp) {
        const og = getGroup(testGame.board, nr, nc);
        if (og.liberties.size === 1) score += 15;
        if (og.liberties.size === 2) score += 8;
      }
    }

    const distToEdge = Math.min(r, c, SIZE - 1 - r, SIZE - 1 - c);
    if (distToEdge === 0 && g.liberties.size <= 2) score -= 10;

    score += evaluatePosition(testGame, color) * 2;

    if (game.lastMove) {
      const [lr, lc] = game.lastMove;
      const dist = Math.abs(lr - r) + Math.abs(lc - c);
      if (dist <= 2) score += 3;
    }

    return score;
  }

  function pickBestMove(game, color) {
    const moves = getLegalMoves(game);
    if (moves.length === 0) return null;

    let best = null;
    let bestScore = -Infinity;

    for (const [r, c] of moves) {
      const s = moveScore(game, r, c, color);
      const jitter = Math.random() * 0.5;
      if (s + jitter > bestScore) {
        bestScore = s + jitter;
        best = [r, c];
      }
    }

    return best;
  }

  function minimax(game, depth, alpha, beta, maximizing, aiColor) {
    if (depth === 0 || game.over) {
      return evaluatePosition(game, aiColor);
    }

    const moves = getLegalMoves(game);
    if (moves.length === 0) {
      return evaluatePosition(game, aiColor);
    }

    const color = maximizing ? aiColor : opponent(aiColor);
    const sorted = moves
      .map(m => [m, moveScore(game, m[0], m[1], color)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, Math.min(8, moves.length))
      .map(x => x[0]);

    if (maximizing) {
      let maxEval = -Infinity;
      for (const [r, c] of sorted) {
        const sim = simulateMove(game, r, c);
        if (!sim) continue;
        const ev = minimax(sim, depth - 1, alpha, beta, false, aiColor);
        maxEval = Math.max(maxEval, ev);
        alpha = Math.max(alpha, ev);
        if (beta <= alpha) break;
      }
      return maxEval;
    }

    let minEval = Infinity;
    for (const [r, c] of sorted) {
      const sim = simulateMove(game, r, c);
      if (!sim) continue;
      const ev = minimax(sim, depth - 1, alpha, beta, true, aiColor);
      minEval = Math.min(minEval, ev);
      beta = Math.min(beta, ev);
      if (beta <= alpha) break;
    }
    return minEval;
  }

  function simulateMove(game, r, c) {
    const g = {
      size: game.size,
      board: cloneBoard(game.board),
      currentPlayer: game.currentPlayer,
      captures: { ...game.captures },
      koPoint: game.koPoint ? [...game.koPoint] : null,
      consecutivePasses: game.consecutivePasses,
      over: game.over,
      moveHistory: game.moveHistory,
      lastMove: game.lastMove,
    };
    const res = playMove(g, r, c);
    return res ? g : null;
  }

  function chooseMove(game, aiColor) {
    const moves = getLegalMoves(game);
    if (moves.length === 0) return null;

    if (moves.length <= 2) {
      return pickBestMove(game, aiColor);
    }

    let best = null;
    let bestEval = -Infinity;
    const depth = moves.length > 12 ? 2 : 3;

    const ordered = moves
      .map(m => [m, moveScore(game, m[0], m[1], aiColor)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    for (const [[r, c]] of ordered) {
      const sim = simulateMove(game, r, c);
      if (!sim) continue;
      const ev = minimax(sim, depth - 1, -Infinity, Infinity, false, aiColor);
      if (ev > bestEval) {
        bestEval = ev;
        best = [r, c];
      }
    }

    return best || pickBestMove(game, aiColor);
  }

  return { chooseMove, moveScore };
})();
