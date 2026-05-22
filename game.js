/**
 * Go game engine — 5×5, Chinese-style area scoring helpers.
 */
const EMPTY = 0;
const BLACK = 1;
const WHITE = 2;
const KOMI = 2.5;
const SIZE = 5;

const COORD_LABELS = 'abcde';

function opponent(color) {
  return color === BLACK ? WHITE : BLACK;
}

function createGame() {
  return {
    size: SIZE,
    board: Array(SIZE).fill(null).map(() => Array(SIZE).fill(EMPTY)),
    currentPlayer: BLACK,
    humanColor: BLACK,
    captures: { [BLACK]: 0, [WHITE]: 0 },
    moveHistory: [],
    koPoint: null,
    consecutivePasses: 0,
    over: false,
    winner: null,
    lastMove: null,
  };
}

function inBounds(r, c, size = SIZE) {
  return r >= 0 && r < size && c >= 0 && c < size;
}

function neighbors(r, c, size = SIZE) {
  const n = [];
  if (r > 0) n.push([r - 1, c]);
  if (r < size - 1) n.push([r + 1, c]);
  if (c > 0) n.push([r, c - 1]);
  if (c < size - 1) n.push([r, c + 1]);
  return n;
}

function cloneBoard(board) {
  return board.map(row => row.slice());
}

function boardKey(board) {
  return board.flat().join('');
}

function getGroup(board, r, c, size = SIZE) {
  const color = board[r][c];
  if (color === EMPTY) return { stones: [], liberties: new Set() };
  const stones = [];
  const liberties = new Set();
  const visited = new Set();
  const stack = [[r, c]];

  while (stack.length) {
    const [sr, sc] = stack.pop();
    const key = `${sr},${sc}`;
    if (visited.has(key)) continue;
    visited.add(key);
    stones.push([sr, sc]);

    for (const [nr, nc] of neighbors(sr, sc, size)) {
      if (board[nr][nc] === EMPTY) liberties.add(`${nr},${nc}`);
      else if (board[nr][nc] === color && !visited.has(`${nr},${nc}`)) {
        stack.push([nr, nc]);
      }
    }
  }
  return { stones, liberties };
}

function removeGroup(board, stones) {
  for (const [r, c] of stones) board[r][c] = EMPTY;
}

function getCaptured(board, r, c, color, size = SIZE) {
  const captured = [];
  const opp = opponent(color);
  for (const [nr, nc] of neighbors(r, c, size)) {
    if (board[nr][nc] !== opp) continue;
    const g = getGroup(board, nr, nc, size);
    if (g.liberties.size === 0) captured.push(...g.stones);
  }
  return captured;
}

function hasLibertyAfter(board, r, c, color, size = SIZE) {
  const g = getGroup(board, r, c, size);
  return g.liberties.size > 0;
}

function isLegalMove(game, r, c) {
  if (game.over) return false;
  if (!inBounds(r, c)) return false;
  if (game.board[r][c] !== EMPTY) return false;
  if (game.koPoint && game.koPoint[0] === r && game.koPoint[1] === c) return false;

  const board = cloneBoard(game.board);
  const color = game.currentPlayer;
  board[r][c] = color;

  const captured = getCaptured(board, r, c, color);
  const unique = new Map();
  for (const s of captured) unique.set(`${s[0]},${s[1]}`, s);
  const capList = [...unique.values()];
  for (const [cr, cc] of capList) removeGroup(board, [[cr, cc]]);

  if (!hasLibertyAfter(board, r, c, color) && capList.length === 0) {
    return false;
  }

  if (capList.length === 1) {
    const test = cloneBoard(board);
    test[r][c] = EMPTY;
    test[capList[0][0]][capList[0][1]] = opponent(color);
    if (boardKey(test) === boardKey(game.board)) return false;
  }

  return true;
}

function getLegalMoves(game) {
  const moves = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (isLegalMove(game, r, c)) moves.push([r, c]);
    }
  }
  return moves;
}

function coordToLabel(r, c) {
  return `${COORD_LABELS[c]}${SIZE - r}`;
}

function playMove(game, r, c, isPass = false) {
  if (game.over) return null;

  if (isPass) {
    game.consecutivePasses++;
    const record = {
      color: game.currentPlayer,
      pass: true,
      captures: game.captures[game.currentPlayer],
      coord: 'pass',
      label: 'Pass',
    };
    game.moveHistory.push(record);
    game.koPoint = null;
    game.lastMove = null;

    if (game.consecutivePasses >= 2) {
      endGame(game);
    } else {
      game.currentPlayer = opponent(game.currentPlayer);
    }
    return record;
  }

  if (!isLegalMove(game, r, c)) return null;

  const color = game.currentPlayer;
  const boardBefore = cloneBoard(game.board);
  const prevKey = boardKey(boardBefore);

  game.board[r][c] = color;
  game.consecutivePasses = 0;

  const captured = getCaptured(game.board, r, c, color);
  const unique = new Map();
  for (const s of captured) unique.set(`${s[0]},${s[1]}`, s);
  const capList = [...unique.values()];

  for (const [cr, cc] of capList) {
    removeGroup(game.board, [[cr, cc]]);
    game.captures[color]++;
  }

  game.koPoint = null;
  if (capList.length === 1) {
    const test = cloneBoard(game.board);
    test[r][c] = EMPTY;
    test[capList[0][0]][capList[0][1]] = opponent(color);
    if (boardKey(test) === prevKey) {
      game.koPoint = [r, c];
    }
  }

  const record = {
    color,
    r,
    c,
    coord: `${r},${c}`,
    label: coordToLabel(r, c),
    captured: capList.length,
    captures: game.captures[color],
  };
  game.moveHistory.push(record);
  game.lastMove = [r, c];
  game.currentPlayer = opponent(game.currentPlayer);

  return record;
}

function estimateTerritory(board, size = SIZE) {
  const visited = Array(size).fill(null).map(() => Array(size).fill(false));
  let black = 0;
  let white = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] !== EMPTY || visited[r][c]) continue;

      const region = [];
      const borders = new Set();
      const stack = [[r, c]];
      visited[r][c] = true;

      while (stack.length) {
        const [sr, sc] = stack.pop();
        region.push([sr, sc]);
        for (const [nr, nc] of neighbors(sr, sc, size)) {
          if (board[nr][nc] === EMPTY && !visited[nr][nc]) {
            visited[nr][nc] = true;
            stack.push([nr, nc]);
          } else if (board[nr][nc] !== EMPTY) {
            borders.add(board[nr][nc]);
          }
        }
      }

      if (borders.size === 1) {
        const owner = borders.values().next().value;
        if (owner === BLACK) black += region.length;
        else white += region.length;
      }
    }
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] === BLACK) black++;
      else if (board[r][c] === WHITE) white++;
    }
  }

  return { black, white };
}

function getScores(game) {
  const territory = estimateTerritory(game.board);
  const blackScore =
    territory.black + game.captures[BLACK];
  const whiteScore =
    territory.white + game.captures[WHITE] + KOMI;
  return {
    territory,
    black: blackScore,
    white: whiteScore,
    captures: { ...game.captures },
  };
}

function endGame(game) {
  game.over = true;
  const scores = getScores(game);
  if (scores.black > scores.white) game.winner = BLACK;
  else if (scores.white > scores.black) game.winner = WHITE;
  else game.winner = null;
}

function evaluatePosition(game, perspective = BLACK) {
  const scores = getScores(game);
  const diff = scores.black - scores.white;
  return perspective === BLACK ? diff : -diff;
}

if (typeof module !== 'undefined') module.exports = {
  EMPTY, BLACK, WHITE, KOMI, SIZE, COORD_LABELS,
  createGame, opponent, inBounds, isLegalMove, getLegalMoves,
  playMove, getScores, estimateTerritory, evaluatePosition,
  coordToLabel, getGroup, cloneBoard,
};
