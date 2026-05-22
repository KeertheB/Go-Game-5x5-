/**
 * Mentor-style commentary after each move.
 */
const Mentor = (() => {
  const OPENING = [
    'A solid opening — corners and sides are the foundation on a small board.',
    'Good instinct to stake a claim early. Keep an eye on whether your group can live.',
    'Starting in a high-value area. Remember that connection beats isolated stones.',
  ];

  const CAPTURE = [
    'Well played — you removed their stones and gained momentum.',
    'A clean capture. That group had no liberties; nicely spotted.',
    'Taking stones shifts the balance. Just check that your own group stays safe afterward.',
  ];

  const ATTACK = [
    'You are putting pressure on their stones. If they do not respond, a capture may follow.',
    'A probing move — you are reducing their liberties. Stay calm and read the answer.',
    'Aggressive but reasonable here. Make sure you are not overextending.',
  ];

  const DEFEND = [
    'A sensible defensive play — strengthening your group before things get tight.',
    'Good patience. Adding liberties now can save trouble later.',
    'You reinforced a weak point. That kind of foresight wins small-board games.',
  ];

  const WEAK = [
    'This move is playable, but it leaves your stone a bit thin. Consider connecting on the next turn.',
    'Not a disaster, but there may have been a sharper option nearby. Take a breath and read the whole board.',
    'A little passive here. You might look for a move that threatens territory or attack next.',
    'The placement is a bit loose. Watch whether your opponent can cut or reduce your space.',
  ];

  const STRONG = [
    'Strong shape — your stones work together and that is the heart of Go.',
    'A thoughtful move. You are balancing influence and solid territory.',
    'Nice timing. You are improving your position without giving away too much.',
  ];

  const AI_MOVE = [
    'Your opponent strengthens their position. Look for where you can respond or reduce.',
    'The AI is building influence. Consider whether to invade, connect, or defend.',
    'A calm reply from the AI. Compare your territory and liberties before answering.',
  ];

  const PASS_COMMENT = [
    'Passing can make sense when little is left to gain. Be sure the board is truly settled.',
    'You passed — if both players pass in a row, the game ends and we count territory.',
  ];

  const GAME_OVER = {
    win: 'Congratulations. Your territory and captures carried the day. Review the move list if you would like to learn from this game.',
    lose: 'A close game. The AI edged ahead on points — study where territory was lost and try another round.',
    draw: 'An even result. On a 5×5 board that is rare and well fought.',
  };

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function analyzeMove(gameBefore, record, isHuman) {
    if (!record) return pick(OPENING);

    if (record.pass) {
      return isHuman ? pick(PASS_COMMENT) : pick(AI_MOVE);
    }

    if (!isHuman) {
      return pick(AI_MOVE);
    }

    const { r, c, color, captured = 0 } = record;
    const parts = [];
    const evalState = { ...gameBefore, currentPlayer: color };

    const sim = {
      ...evalState,
      board: cloneBoard(evalState.board),
      captures: { ...evalState.captures },
      koPoint: evalState.koPoint ? [...evalState.koPoint] : null,
    };
    playMove(sim, r, c);

    if (captured > 0) {
      parts.push({ weight: 10, text: pick(CAPTURE) });
    }

    const g = getGroup(sim.board, r, c);
    if (g.liberties.size >= 3) {
      parts.push({ weight: 5, text: pick(STRONG) });
    } else if (g.liberties.size === 1) {
      parts.push({ weight: 7, text: 'Your group is in atari — only one liberty left. A reply is urgent.' });
    }

    let attacked = false;
    const opp = opponent(color);
    for (const [nr, nc] of neighbors(r, c)) {
      if (gameBefore.board[nr][nc] === opp) {
        const og = getGroup(sim.board, nr, nc);
        if (og.liberties.size <= 2) attacked = true;
      }
    }
    if (attacked && captured === 0) {
      parts.push({ weight: 6, text: pick(ATTACK) });
    }

    if (g.liberties.size === 2 && !attacked && captured === 0) {
      parts.push({ weight: 4, text: pick(DEFEND) });
    }

    const score = AI.moveScore(evalState, r, c, color);
    const moves = getLegalMoves(evalState);
    let maxScore = -Infinity;
    for (const [mr, mc] of moves) {
      const s = AI.moveScore(evalState, mr, mc, color);
      if (s > maxScore) maxScore = s;
    }

    if (maxScore > -Infinity && score < maxScore * 0.55) {
      parts.push({ weight: 8, text: pick(WEAK) });
    } else if (score >= maxScore * 0.85 && captured === 0) {
      parts.push({ weight: 5, text: pick(STRONG) });
    }

    if (gameBefore.moveHistory.length < 2) {
      parts.push({ weight: 3, text: pick(OPENING) });
    }

    if (parts.length === 0) return pick(STRONG);

    parts.sort((a, b) => b.weight - a.weight);
    return parts[0].text;
  }

  function gameEndMessage(game, humanColor) {
    if (!game.winner) return 'The game ended in a draw. Well played on both sides.';
    if (game.winner === humanColor) return GAME_OVER.win;
    return GAME_OVER.lose;
  }

  return { analyzeMove, gameEndMessage };
})();
