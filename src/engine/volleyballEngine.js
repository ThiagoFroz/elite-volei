export function createInitialState() {
  return {
    duplas: {
      teamA: null,
      teamB: null,
      playersList: [],
      frozen: [],
      volta: [],
      rules: [
        'Máximo de 2 vitórias seguidas por dupla.',
        'Quem ganha 2 seguidas sai, descansa 1 jogo ("A Volta") e entra na próxima.',
        'O 1º da lista escolhe qualquer pessoa da lista para jogar com ele(a).',
        'Duplas fixas (dois nomes juntos) podem ser criadas e separadas pelo ADM.',
        'Quem perde vai para Congelados e só volta para a lista após confirmação.',
      ],
    },
    quarteto: {
      teamA: null,
      teamB: null,
      menQueue: [],
      womenQueue: [],
      frozen: [],
      volta: [],
      lastWomenOnCourt: [],
      rules: [
        'Formação: 3 Homens + 1 Mulher por time.',
        'Sempre uma mulher chama o jogo: ela escolhe 1 homem e os outros 2 vêm pela ordem da lista.',
        'Máximo de 2 vitórias seguidas (regra da "Volta").',
        'Se faltar mulher na fila, a mulher que jogou pode repetir a partida.',
        'Quem perde vai para Congelados e só volta para a lista após confirmação.',
      ],
    },
  };
}

function advanceVoltaCycle(voltaList) {
  return voltaList.map((item) =>
    item.status === 'resting' ? { ...item, status: 'ready' } : item
  );
}

export function moveItemToPosition(list, fromIndex, toIndex) {
  const arr = [...list];
  if (fromIndex < 0 || fromIndex >= arr.length) return arr;
  const clampedTo = Math.max(0, Math.min(arr.length - 1, toIndex));
  const [item] = arr.splice(fromIndex, 1);
  arr.splice(clampedTo, 0, item);
  return arr;
}

export function fixTwoPlayersInList(duplasState, id1, id2) {
  const state = structuredClone(duplasState);
  const idx1 = state.playersList.findIndex((p) => p.id === id1 && p.type !== 'pair');
  const idx2 = state.playersList.findIndex((p) => p.id === id2 && p.type !== 'pair');
  if (idx1 === -1 || idx2 === -1 || id1 === id2) return state;

  const firstIdx = Math.min(idx1, idx2);
  const p1 = state.playersList[idx1];
  const p2 = state.playersList[idx2];

  const fixedPair = {
    id: crypto.randomUUID(),
    type: 'pair',
    p1: p1.name,
    p2: p2.name,
    name: `${p1.name} & ${p2.name}`,
    games: Math.min(p1.games || 0, p2.games || 0),
    joinedAt: Math.min(p1.joinedAt || Date.now(), p2.joinedAt || Date.now()),
  };

  state.playersList = state.playersList.filter((p) => p.id !== id1 && p.id !== id2);
  state.playersList.splice(firstIdx, 0, fixedPair);
  return state;
}

export function splitFixedPairInList(duplasState, pairId) {
  const state = structuredClone(duplasState);
  const idx = state.playersList.findIndex((p) => p.id === pairId && p.type === 'pair');
  if (idx === -1) return state;

  const [pair] = state.playersList.splice(idx, 1);
  state.playersList.splice(
    idx,
    0,
    { id: crypto.randomUUID(), type: 'solo', name: pair.p1, games: pair.games || 0, joinedAt: Date.now() },
    { id: crypto.randomUUID(), type: 'solo', name: pair.p2, games: pair.games || 0, joinedAt: Date.now() + 1 }
  );
  return state;
}

export function putFixedPairOnCourt(duplasState, pairId) {
  const state = structuredClone(duplasState);
  const idx = state.playersList.findIndex((p) => p.id === pairId && p.type === 'pair');
  if (idx === -1) return state;

  const [pair] = state.playersList.splice(idx, 1);
  const newPair = {
    id: crypto.randomUUID(),
    p1: pair.p1,
    p2: pair.p2,
    streak: 0,
    games: pair.games || 0,
  };

  if (!state.teamA) state.teamA = newPair;
  else if (!state.teamB) state.teamB = newPair;

  return state;
}

export function formDuplaFromList(duplasState, chosenId) {
  const state = structuredClone(duplasState);
  if (state.playersList.length < 2) return state;

  const p1 = state.playersList[0];
  if (p1.type === 'pair') {
    return putFixedPairOnCourt(state, p1.id);
  }

  const chosenIdx = state.playersList.findIndex((p) => p.id === chosenId && p.type !== 'pair');
  if (chosenIdx === -1 || chosenIdx === 0) return state;

  const [p2] = state.playersList.splice(chosenIdx, 1);
  state.playersList.shift();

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
  if (!Array.isArray(state.frozen)) state.frozen = [];

  const winner = winnerSide === 'A' ? state.teamA : state.teamB;
  const loser = winnerSide === 'A' ? state.teamB : state.teamA;

  winner.games += 1;
  winner.streak += 1;
  loser.games += 1;
  loser.streak = 0;

  state.frozen.push(
    { id: crypto.randomUUID(), name: loser.p1, games: loser.games, frozenAt: Date.now() },
    { id: crypto.randomUUID(), name: loser.p2, games: loser.games, frozenAt: Date.now() + 1 }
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
    state.volta.push({ pair: { ...winner, streak: 0 }, status: 'resting' });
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
  if (!Array.isArray(state.frozen)) state.frozen = [];

  const winner = winnerSide === 'A' ? state.teamA : state.teamB;
  const loser = winnerSide === 'A' ? state.teamB : state.teamA;

  winner.streak += 1;
  state.lastWomenOnCourt = [loser.woman, winner.woman];

  loser.men.forEach((name, idx) => {
    state.frozen.push({
      id: crypto.randomUUID(),
      name,
      gender: 'M',
      games: 1,
      frozenAt: Date.now() + idx,
    });
  });
  state.frozen.push({
    id: crypto.randomUUID(),
    name: loser.woman,
    gender: 'F',
    games: 1,
    frozenAt: Date.now() + 10,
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
    state.volta.push({ team: { ...winner, streak: 0 }, status: 'resting' });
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

  const nextInDuplas = (state.duplas.playersList || [])
    .slice(0, 2)
    .flatMap((p) => (p.type === 'pair' ? [p.p1, p.p2] : [p.name]));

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
