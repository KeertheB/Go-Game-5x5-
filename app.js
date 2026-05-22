/**
 * UI and game flow — human vs AI on 5×5 Go.
 */
(() => {
  const setupScreen = document.getElementById('setup-screen');
  const gameScreen = document.getElementById('game-screen');
  const boardEl = document.getElementById('board');
  const aiThinkingEl = document.getElementById('ai-thinking');
  const mentorEl = document.getElementById('mentor-message');
  const moveHistoryEl = document.getElementById('move-history');
  const turnIndicator = document.getElementById('turn-indicator');
  const gameResultEl = document.getElementById('game-result');
  const gameResultWinnerEl = document.getElementById('game-result-winner');
  const gameResultScoreEl = document.getElementById('game-result-score');
  const btnPass = document.getElementById('btn-pass');
  const btnNew = document.getElementById('btn-new');

  let game = null;
  let humanColor = BLACK;
  let aiColor = WHITE;
  let busy = false;
  let stoneEls = {};

  const AI_THINK_MIN_MS = 900;
  const AI_THINK_MAX_MS = 1800;

  function colorName(c) {
    return c === BLACK ? 'Black' : 'White';
  }

  function startGame(chosenColor) {
    humanColor = chosenColor === 'white' ? WHITE : BLACK;
    aiColor = opponent(humanColor);
    game = createGame();
    game.humanColor = humanColor;
    game.currentPlayer = BLACK;

    setupScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');

    hideGameResult();
    buildBoard();
    updateUI();
    setMentor(
      humanColor === BLACK
        ? 'You play Black and move first. Corners are valuable on 5×5 — play with balance and connection in mind.'
        : 'You play White with 2.5 komi. Let Black open, then look for chances to reduce territory or attack.'
    );

    if (game.currentPlayer === aiColor) {
      scheduleAIMove();
    }
  }

  function getBoardMetrics() {
    const styles = getComputedStyle(boardEl);
    return {
      cell: parseFloat(styles.getPropertyValue('--cell')) || 64,
      pad: parseFloat(styles.getPropertyValue('--pad')) || 36,
    };
  }

  function getIntersectionFromEvent(e) {
    const rect = boardEl.getBoundingClientRect();
    const { cell, pad } = getBoardMetrics();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const c = Math.round((x - pad) / cell);
    const r = Math.round((y - pad) / cell);
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return null;
    return [r, c];
  }

  function buildBoard() {
    boardEl.innerHTML = '';
    stoneEls = {};
    const cell = 64;
    const pad = 36;

    const gridWrap = document.createElement('div');
    gridWrap.className = 'grid-lines';

    for (let i = 0; i < SIZE; i++) {
      const h = document.createElement('div');
      h.className = 'grid-line-h';
      h.style.top = `${(i / (SIZE - 1)) * 100}%`;
      gridWrap.appendChild(h);

      const v = document.createElement('div');
      v.className = 'grid-line-v';
      v.style.left = `${(i / (SIZE - 1)) * 100}%`;
      gridWrap.appendChild(v);
    }

    const stars = [[2, 2]];
    for (const [r, c] of stars) {
      const sp = document.createElement('div');
      sp.className = 'star-point';
      sp.style.left = `${pad + (c / (SIZE - 1)) * (SIZE - 1) * cell}px`;
      sp.style.top = `${pad + (r / (SIZE - 1)) * (SIZE - 1) * cell}px`;
      gridWrap.appendChild(sp);
    }

    boardEl.appendChild(gridWrap);

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const inter = document.createElement('div');
        inter.className = 'intersection';
        inter.setAttribute('role', 'button');
        inter.tabIndex = 0;
        inter.dataset.r = r;
        inter.dataset.c = c;
        inter.setAttribute('aria-label', `Intersection ${coordToLabel(r, c)}`);
        inter.style.left = `${pad + c * cell}px`;
        inter.style.top = `${pad + r * cell}px`;

        const preview = document.createElement('div');
        preview.className = `preview-stone preview-stone--${humanColor === BLACK ? 'black' : 'white'}`;
        inter.appendChild(preview);

        inter.addEventListener('click', (e) => {
          e.stopPropagation();
          onIntersectionClick(r, c);
        });
        inter.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onIntersectionClick(r, c);
          }
        });
        inter.addEventListener('mouseenter', () => {
          const p = inter.querySelector('.preview-stone');
          if (p?.classList.contains('valid')) p.classList.add('hovered');
        });
        inter.addEventListener('mouseleave', () => {
          inter.querySelector('.preview-stone')?.classList.remove('hovered');
        });

        boardEl.appendChild(inter);
        stoneEls[`${r},${c}`] = null;
      }
    }

    for (let c = 0; c < SIZE; c++) {
      const lbl = document.createElement('span');
      lbl.className = 'coord-label';
      lbl.textContent = COORD_LABELS[c];
      lbl.style.left = `${pad + c * cell}px`;
      lbl.style.bottom = '6px';
      lbl.style.transform = 'translateX(-50%)';
      boardEl.appendChild(lbl);
    }
    for (let r = 0; r < SIZE; r++) {
      const lbl = document.createElement('span');
      lbl.className = 'coord-label';
      lbl.textContent = String(SIZE - r);
      lbl.style.top = `${pad + r * cell}px`;
      lbl.style.left = '8px';
      lbl.style.transform = 'translateY(-50%)';
      boardEl.appendChild(lbl);
    }

  }

  function updateAllLegalPreviews() {
    const show =
      game && !game.over && !busy && game.currentPlayer === humanColor;
    const colorClass =
      humanColor === BLACK ? 'preview-stone--black' : 'preview-stone--white';

    boardEl.classList.toggle('show-legal-moves', show);

    boardEl.querySelectorAll('.intersection').forEach(inter => {
      const preview = inter.querySelector('.preview-stone');
      if (!preview) return;

      preview.className = `preview-stone ${colorClass}`;

      if (!show) return;

      const r = +inter.dataset.r;
      const c = +inter.dataset.c;
      if (game.board[r][c] === EMPTY && isLegalMove(game, r, c)) {
        preview.classList.add('valid');
      }
    });
  }

  function onIntersectionClick(r, c) {
    if (busy || game.over || game.currentPlayer !== humanColor) return;
    if (!isLegalMove(game, r, c)) return;
    playHumanMove(r, c);
  }

  function snapshotGame() {
    return {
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
  }

  function playHumanMove(r, c) {
    if (busy || game.over || game.currentPlayer !== humanColor) return;
    if (!isLegalMove(game, r, c)) return;

    busy = true;
    const before = snapshotGame();
    const record = playMove(game, r, c);
    if (!record) {
      busy = false;
      return;
    }

    try {
      renderMove(record);
      updateUI();
      setMentor(Mentor.analyzeMove(before, record, true));
    } catch (err) {
      console.error('Mentor error:', err);
      busy = false;
      return;
    }

    if (game.over) {
      onGameOver();
      busy = false;
      return;
    }

    if (game.currentPlayer === aiColor) {
      scheduleAIMove();
    } else {
      busy = false;
    }
  }

  function scheduleAIMove() {
    busy = true;
    updateUI();
    btnPass.disabled = true;
    aiThinkingEl.classList.remove('hidden');

    const delay =
      AI_THINK_MIN_MS +
      Math.random() * (AI_THINK_MAX_MS - AI_THINK_MIN_MS);

    setTimeout(() => {
      try {
        const before = snapshotGame();
        const move = AI.chooseMove(game, aiColor);

        if (move) {
          const [r, c] = move;
          const record = playMove(game, r, c);
          renderMove(record);
          updateUI();
          setMentor(Mentor.analyzeMove(before, record, false));
        } else {
          playMove(game, 0, 0, true);
          updateUI();
          setMentor('The AI passed. Consider whether the board is settled or if one more move gains points.');
        }

        if (game.over) onGameOver();
      } catch (err) {
        console.error('AI error:', err);
        setMentor('The AI had trouble choosing a move. Please click New game to try again.');
      } finally {
        aiThinkingEl.classList.add('hidden');
        busy = false;
        updateUI();
        btnPass.disabled = game.over || game.currentPlayer !== humanColor;
      }
    }, delay);
  }

  function renderMove(record) {
    if (!record || record.pass) {
      refreshStones();
      return;
    }

    const { r, c, color } = record;
    const key = `${r},${c}`;
    const inter = boardEl.querySelector(`[data-r="${r}"][data-c="${c}"]`);

    if (stoneEls[key]) {
      stoneEls[key].remove();
    }

    const stone = document.createElement('div');
    stone.className = `stone stone--${color === BLACK ? 'black' : 'white'}`;
    inter.appendChild(stone);
    stoneEls[key] = stone;

    boardEl.querySelectorAll('.stone.last-move').forEach(s => s.classList.remove('last-move'));
    stone.classList.add('last-move');

    refreshStones();
  }

  function refreshStones() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const key = `${r},${c}`;
        const val = game.board[r][c];
        const inter = boardEl.querySelector(`[data-r="${r}"][data-c="${c}"]`);
        const existing = stoneEls[key];

        if (val === EMPTY) {
          if (existing) {
            existing.classList.add('capturing');
            existing.addEventListener('animationend', () => existing.remove(), { once: true });
            stoneEls[key] = null;
          }
          continue;
        }

        if (!existing) {
          const stone = document.createElement('div');
          stone.className = `stone stone--${val === BLACK ? 'black' : 'white'}`;
          inter.appendChild(stone);
          stoneEls[key] = stone;
        }
      }
    }

    if (game.lastMove) {
      const [lr, lc] = game.lastMove;
      const s = stoneEls[`${lr},${lc}`];
      if (s) s.classList.add('last-move');
    }
  }

  function updateUI() {
    const scores = getScores(game);
    document.getElementById('score-black').textContent = scores.black.toFixed(1);
    document.getElementById('score-white').textContent = scores.white.toFixed(1);
    document.getElementById('captured-by-black').textContent = game.captures[BLACK];
    document.getElementById('captured-by-white').textContent = game.captures[WHITE];

    const t = scores.territory;
    const total = t.black + t.white || 1;
    document.getElementById('territory-black').textContent = t.black;
    document.getElementById('territory-white').textContent = t.white;
    document.getElementById('territory-black-bar').style.width = `${(t.black / total) * 100}%`;
    document.getElementById('territory-white-bar').style.width = `${(t.white / total) * 100}%`;

    if (game.over) {
      turnIndicator.textContent = 'Game over';
      showGameResult();
    } else {
      hideGameResult();
      const cur = game.currentPlayer;
      const whose = cur === humanColor ? 'Your turn' : 'AI thinking…';
      turnIndicator.textContent = game.currentPlayer === humanColor
        ? `${colorName(cur)} to play — ${whose}`
        : `${colorName(cur)} — AI`;
    }

    moveHistoryEl.innerHTML = '';
    game.moveHistory.forEach((m, i) => {
      const li = document.createElement('li');
      const isHuman = m.color === humanColor;
      li.className = isHuman ? 'human' : '';
      if (m.captured > 0) li.classList.add('capture');
      const num = i + 1;
      if (m.pass) {
        li.textContent = `${num}. ${colorName(m.color)} — Pass`;
      } else {
        li.textContent = `${num}. ${colorName(m.color)} — ${m.label}`;
      }
      moveHistoryEl.appendChild(li);
    });
    moveHistoryEl.scrollTop = moveHistoryEl.scrollHeight;

    const isHumanTurn =
      !game.over && !busy && game.currentPlayer === humanColor;

    boardEl.querySelectorAll('.intersection').forEach(inter => {
      inter.classList.toggle('not-your-turn', !isHumanTurn);
      inter.tabIndex = isHumanTurn ? 0 : -1;
    });

    btnPass.disabled = busy || game.over || game.currentPlayer !== humanColor;

    updateAllLegalPreviews();
  }

  function setMentor(text) {
    mentorEl.innerHTML = `<p>${escapeHtml(text)}</p>`;
    mentorEl.scrollTop = 0;
  }

  function escapeHtml(s) {
    const d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function showGameResult() {
    const scores = getScores(game);
    gameResultEl.classList.remove(
      'hidden',
      'game-result--you-win',
      'game-result--you-lose',
      'game-result--draw'
    );

    if (!game.winner) {
      gameResultEl.classList.add('game-result--draw');
      gameResultWinnerEl.textContent = 'Draw';
    } else if (game.winner === humanColor) {
      gameResultEl.classList.add('game-result--you-win');
      gameResultWinnerEl.textContent = `You win — ${colorName(game.winner)}`;
    } else {
      gameResultEl.classList.add('game-result--you-lose');
      gameResultWinnerEl.textContent = `${colorName(game.winner)} wins`;
    }

    gameResultScoreEl.textContent = `Final score — Black ${scores.black.toFixed(1)} · White ${scores.white.toFixed(1)}`;
  }

  function hideGameResult() {
    gameResultEl.classList.add('hidden');
    gameResultEl.classList.remove(
      'game-result--you-win',
      'game-result--you-lose',
      'game-result--draw'
    );
  }

  function onGameOver() {
    setMentor(Mentor.gameEndMessage(game, humanColor));
    showGameResult();
    turnIndicator.textContent = 'Game over';
  }

  function onPass() {
    if (busy || game.over || game.currentPlayer !== humanColor) return;
    busy = true;
    const before = snapshotGame();
    const record = playMove(game, 0, 0, true);
    updateUI();
    setMentor(Mentor.analyzeMove(before, record, true));

    if (game.over) {
      onGameOver();
      busy = false;
      return;
    }

    busy = false;
    if (game.currentPlayer === aiColor) scheduleAIMove();
  }

  function resetToSetup() {
    game = null;
    busy = false;
    hideGameResult();
    aiThinkingEl.classList.add('hidden');
    gameScreen.classList.add('hidden');
    setupScreen.classList.remove('hidden');
  }

  document.querySelectorAll('.color-btn').forEach(btn => {
    btn.addEventListener('click', () => startGame(btn.dataset.color));
  });

  btnPass.addEventListener('click', onPass);
  btnNew.addEventListener('click', resetToSetup);

  boardEl.addEventListener('click', (e) => {
    const hit = getIntersectionFromEvent(e);
    if (hit) onIntersectionClick(hit[0], hit[1]);
  });
})();
