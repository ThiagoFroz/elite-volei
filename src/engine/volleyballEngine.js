export function createInitialState() {
  return {
    duplas: {
      teamA: null,
      teamB: null,
      playersList: [], // { id, name, games, joinedAt }
      volta: [],       // { pair, status: 'resting' | 'ready' }
      rules: [
        'Máximo de 2 vitórias seguidas por dupla.',
        'Quem ganha 2 seguidas sai, descansa 1 jogo ("A Volta") e entra na próxima.',
        'O 1º da lista escolhe qualquer pessoa da lista para jogar com ele(a).',
      ],
    },
    quarteto: {
      teamA: null,
      teamB: null,
      menQueue: [],
      womenQueue: [],
      volta: [],
      lastWomenOnCourt: [],
      rules: [
        'Formação: 3 Homens + 1 Mulher por time.',
        'Sempre uma mulher chama o jogo: ela escolhe 1 homem e os outros 2 vêm pela ordem da lista.',
        'Máximo de 2 vitórias seguidas (regra da "Volta").',
        'Se faltar mulher na fila, a mulher que jogou pode repetir a partida.',
      ],
    },
  };
}

function advanceVoltaCycle(voltaList) {
  return voltaList.map((item) =>
    item.status === 'resting' ? { ...item, status: 'ready' } : item
  );
}

/**
 * Move um item de uma lista para uma nova posição (índice 0-based)
 */
export function moveItemToPosition(list, fromIndex, toIndex) {
  const arr = [...list];
  if (fromIndex < 0 || fromIndex >= arr.length) return arr;
  const clampedTo = Math.max(0, Math.min(arr.length - 1, toIndex));
  const [item] = arr.splice(fromIndex, 1);
  arr.splice(clampedTo, 0, item);
  return arr;
}

/**
 * DUPLA: O 1º da lista escolhe qualquer outra pessoa da lista
 */
export function formDuplaFromList(duplasState, chosenId) {
  const state = structuredClone(duplasState);
  if (state.playersList.length < 2) return state;

  const p1 = state.playersList.shift();
  const chosenIdx = state.playersList.findIndex((p) => p.id === chosenId);
  if (chosenIdx === -1) {
    state.playersList.unshift(p1);
    return state;
  }
  const [p2] = state.playersList.splice(chosenIdx, 1);

  const newPair = {
    id: crypto.randomUUID(),
    p1: p1.name,
    p2: p2.name,
    streak: 0,
    games: Math.min(p1.games || 0, p2.games || 0),
  };

  if (!state.teamA) state.teamA = newPair;
  else if (!state.teamB) state.teamB = newPair;

  return state;
}

export function resolveDuplasMatch(duplasState, winnerSide) {
  const state = structuredClone(duplasState);
  if (!state.teamA || !state.teamB) return state;

  const winner = winnerSide === 'A' ? state.teamA : state.teamB;
  const loser = winnerSide === 'A' ? state.teamB : state.teamA;

  winner.games += 1;
  winner.streak += 1;
  loser.games += 1;
  loser.streak = 0;

  state.playersList.push(
    { id: crypto.randomUUID(), name: loser.p1, games: loser.games, joinedAt: Date.now() },
    { id: crypto.randomUUID(), name: loser.p2, games: loser.games, joinedAt: Date.now() + 1 }
  );

  state.volta = advanceVoltaCycle(state.volta);

  const pullVoltaPair = () => {
    const readyIdx = state.volta.findIndex((v) => v.status === 'ready');
    if (readyIdx !== -1) {
      const [returning] = state.volta.splice(readyIdx, 1);
      return { ...returning.pair, streak: 0 };
    }
    return null;
  };

  if (winner.streak >= 2) {
    state.volta.push({
      pair: { ...winner, streak: 0 },
      status: 'resting',
    });
    state.teamA = pullVoltaPair();
    state.teamB = pullVoltaPair();
  } else {
    const returning = pullVoltaPair();
    if (winnerSide === 'A') {
      state.teamA = winner;
      state.teamB = returning;
    } else {
      state.teamB = winner;
      state.teamA = returning;
    }
  }

  return state;
}

/**
 * QUARTETO: A 1ª mulher da fila escolhe 1 homem; os outros 2 vêm pela ordem da lista
 */
export function formQuartetFromSelection(quartetoState, chosenManId = null, repeatWomanName = null) {
  const state = structuredClone(quartetoState);
  if (state.menQueue.length < 3) return state;

  let womanObj = state.womenQueue.shift();
  let repeatedWoman = false;

  if (!womanObj) {
    const fallback = repeatWomanName || state.lastWomenOnCourt[0];
    if (!fallback) return state;
    womanObj = { id: crypto.randomUUID(), name: fallback, games: 1 };
    repeatedWoman = true;
  }

  let pickedMen = [];
  if (chosenManId) {
    const chosenIdx = state.menQueue.findIndex((m) => m.id === chosenManId);
    if (chosenIdx !== -1) {
      const [chosen] = state.menQueue.splice(chosenIdx, 1);
      pickedMen.push(chosen);
    }
  }

  while (pickedMen.length < 3 && state.menQueue.length > 0) {
    pickedMen.push(state.menQueue.shift());
  }

  const newTeam = {
    id: crypto.randomUUID(),
    men: pickedMen.map((m) => m.name),
    woman: womanObj.name,
    streak: 0,
    repeatedWoman,
  };

  if (!state.teamA) state.teamA = newTeam;
  else if (!state.teamB) state.teamB = newTeam;

  return state;
}

export function resolveQuartetoMatch(quartetoState, winnerSide) {
  const state = structuredClone(quartetoState);
  if (!state.teamA || !state.teamB) return state;

  const winner = winnerSide === 'A' ? state.teamA : state.teamB;
  const loser = winnerSide === 'A' ? state.teamB : state.teamA;

  winner.streak += 1;
  state.lastWomenOnCourt = [loser.woman, winner.woman];

  loser.men.forEach((name, idx) => {
    state.menQueue.push({
      id: crypto.randomUUID(),
      name,
      games: 1,
      joinedAt: Date.now() + idx,
    });
  });
  state.womenQueue.push({
    id: crypto.randomUUID(),
    name: loser.woman,
    games: 1,
    joinedAt: Date.now(),
  });

  state.volta = advanceVoltaCycle(state.volta);

  const pullVoltaTeam = () => {
    const readyIdx = state.volta.findIndex((v) => v.status === 'ready');
    if (readyIdx !== -1) {
      const [returning] = state.volta.splice(readyIdx, 1);
      return { ...returning.team, streak: 0 };
    }
    return null;
  };

  if (winner.streak >= 2) {
    state.volta.push({
      team: { ...winner, streak: 0 },
      status: 'resting',
    });
    state.teamA = pullVoltaTeam();
    state.teamB = pullVoltaTeam();
  } else {
    const returning = pullVoltaTeam();
    if (winnerSide === 'A') {
      state.teamA = winner;
      state.teamB = returning;
    } else {
      state.teamB = winner;
      state.teamA = returning;
    }
  }

  return state;
}

export function detectCrossCourtConflicts(state) {
  const playingInDuplas = new Set(
    [state.duplas.teamA?.p1, state.duplas.teamA?.p2, state.duplas.teamB?.p1, state.duplas.teamB?.p2]
      .filter(Boolean)
      .map((n) => n.trim().toLowerCase())
  );

  const playingInQuarteto = new Set(
    [
      ...(state.quarteto.teamA?.men || []),
      state.quarteto.teamA?.woman,
      ...(state.quarteto.teamB?.men || []),
      state.quarteto.teamB?.woman,
    ]
      .filter(Boolean)
      .map((n) => n.trim().toLowerCase())
  );

  const nextInDuplas = (state.duplas.playersList || []).slice(0, 2).map((p) => p.name);
  const nextInQuarteto = [
    ...(state.quarteto.menQueue || []).slice(0, 3).map((m) => m.name),
    ...(state.quarteto.womenQueue?.[0] ? [state.quarteto.womenQueue[0].name] : []),
  ];

  const conflicts = new Set();

  nextInDuplas.forEach((name) => {
    if (playingInQuarteto.has(name.trim().toLowerCase())) conflicts.add(name);
  });

  nextInQuarteto.forEach((name) => {
    if (playingInDuplas.has(name.trim().toLowerCase())) conflicts.add(name);
  });

  return Array.from(conflicts);
}
