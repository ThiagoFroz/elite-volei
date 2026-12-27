// Estado inicial limpo para iniciar um dia de treino
export function createInitialState() {
  return {
    duplas: {
      teamA: null, // { id, p1, p2, streak, games, waitRounds }
      teamB: null,
      queue: [],   // Fila de duplas fechadas
      volta: [],   // { pair, status: 'resting' | 'ready' }
      avulsos: [], // Jogadores avulsos aguardando parceiro com prioridade
    },
    quarteto: {
      teamA: null, // { id, men: [string, string, string], woman: string, streak }
      teamB: null,
      menQueue: [],   // { id, name, games, waitRounds, joinedAt }
      womenQueue: [], // { id, name, games, waitRounds, joinedAt }
      volta: [],      // { team, status: 'resting' | 'ready' }
      lastWomenOnCourt: [], // Fallback caso não haja mulher disponível na fila
    },
  };
}

// Avança o ciclo de quem está "Na Volta" após uma partida ser concluída
function advanceVoltaCycle(voltaList) {
  return voltaList.map((item) =>
    item.status === 'resting' ? { ...item, status: 'ready' } : item
  );
}

// Ordena fila individual priorizando quem jogou menos (anti-panelinha) e espera há mais tempo
function sortFairQueue(list) {
  return [...list].sort((a, b) => {
    if (a.games !== b.games) return a.games - b.games;
    if (b.waitRounds !== a.waitRounds) return b.waitRounds - a.waitRounds;
    return a.joinedAt - b.joinedAt;
  });
}

/**
 * QUADRA 1: DUPLAS (2x2)
 * Processa o resultado da partida aplicando a regra de 2 vitórias + A Volta.
 */
export function resolveDuplasMatch(duplasState, winnerSide) {
  const state = structuredClone(duplasState);
  if (!state.teamA || !state.teamB) return state;

  const winner = winnerSide === 'A' ? state.teamA : state.teamB;
  const loser = winnerSide === 'A' ? state.teamB : state.teamA;

  // Atualiza contadores de partidas jogadas
  winner.games += 1;
  winner.streak += 1;
  winner.waitRounds = 0;

  loser.games += 1;
  loser.streak = 0;
  loser.waitRounds = 0;

  // Incrementa rodadas de espera de quem ficou na fila
  state.queue = state.queue.map((p) => ({ ...p, waitRounds: p.waitRounds + 1 }));

  // Perdedor vai para o final da fila
  state.queue.push(loser);

  // Avança quem já estava descansando 1 partida na Volta
  state.volta = advanceVoltaCycle(state.volta);

  // Função auxiliar para puxar a próxima dupla (prioridade absoluta para Volta 'ready')
  const pullNextPair = () => {
    const readyIdx = state.volta.findIndex((v) => v.status === 'ready');
    if (readyIdx !== -1) {
      const [returning] = state.volta.splice(readyIdx, 1);
      return { ...returning.pair, streak: 0, waitRounds: 0 };
    }
    return state.queue.shift() || null;
  };

  if (winner.streak >= 2) {
    // Atingiu 2 vitórias seguidas: sai da quadra e marca "A Volta" (1 partida fora)
    state.volta.push({
      pair: { ...winner, streak: 0 },
      status: 'resting',
    });
    // Como a dupla campeã saiu, entram duas novas duplas para o próximo jogo
    state.teamA = pullNextPair();
    state.teamB = pullNextPair();
  } else {
    // Vencedor fica na quadra com 1 vitória; entra um desafiante
    const challenger = pullNextPair();
    if (winnerSide === 'A') {
      state.teamA = winner;
      state.teamB = challenger;
    } else {
      state.teamB = winner;
      state.teamA = challenger;
    }
  }

  return state;
}

/**
 * QUADRA 1: Parceiro saiu da dupla -> o que ficou vira Avulso com prioridade
 */
export function handlePartnerLeft(duplasState, pairId, stayingPlayerName) {
  const state = structuredClone(duplasState);
  state.queue = state.queue.filter((p) => p.id !== pairId);
  state.avulsos.push({
    id: crypto.randomUUID(),
    name: stayingPlayerName,
    joinedAt: Date.now(),
  });
  return state;
}

/**
 * QUADRA 1: Junta dois avulsos em uma nova dupla e coloca no topo da fila (prioridade)
 */
export function pairTwoAvulsos(duplasState, id1, id2) {
  const state = structuredClone(duplasState);
  const p1 = state.avulsos.find((a) => a.id === id1);
  const p2 = state.avulsos.find((a) => a.id === id2);
  if (!p1 || !p2) return state;

  state.avulsos = state.avulsos.filter((a) => a.id !== id1 && a.id !== id2);
  const newPair = {
    id: crypto.randomUUID(),
    p1: p1.name,
    p2: p2.name,
    streak: 0,
    games: 0,
    waitRounds: 0,
  };

  // Entra no início da fila pois já estavam aguardando
  state.queue.unshift(newPair);
  return state;
}

/**
 * QUADRA 2: QUARTETO MISTO (3 Homens + 1 Mulher)
 * Monta um time puxando 3H + 1M das filas. Se faltar mulher, permite repetição.
 */
export function buildNextQuartetTeam(quartetoState, fallbackWomanName = null) {
  // 1. Verifica se existe time pronto "Na Volta"
  const readyIdx = quartetoState.volta.findIndex((v) => v.status === 'ready');
  if (readyIdx !== -1) {
    const [returning] = quartetoState.volta.splice(readyIdx, 1);
    return { team: { ...returning.team, streak: 0 }, repeatedWoman: false };
  }

  // 2. Ordena filas por justiça (menos jogos primeiro)
  quartetoState.menQueue = sortFairQueue(quartetoState.menQueue);
  quartetoState.womenQueue = sortFairQueue(quartetoState.womenQueue);

  if (quartetoState.menQueue.length < 3) {
    return { team: null, error: 'Faltam homens na fila (mínimo 3).' };
  }

  const pickedMen = quartetoState.menQueue.splice(0, 3);
  let pickedWoman = quartetoState.womenQueue.shift();
  let repeatedWoman = false;

  // Regra da Maria: se não houver mulher na fila, mulher pode jogar duas seguidas
  if (!pickedWoman) {
    const repeatName = fallbackWomanName || quartetoState.lastWomenOnCourt[0];
    if (!repeatName) {
      // Devolve os homens para a fila caso não haja nenhuma mulher disponível
      quartetoState.menQueue.unshift(...pickedMen);
      return { team: null, error: 'Nenhuma mulher disponível na fila.' };
    }
    pickedWoman = { id: crypto.randomUUID(), name: repeatName, games: 1, waitRounds: 0 };
    repeatedWoman = true;
  }

  return {
    team: {
      id: crypto.randomUUID(),
      men: pickedMen.map((m) => m.name),
      woman: pickedWoman.name,
      streak: 0,
      repeatedWoman,
    },
    repeatedWoman,
  };
}

/**
 * QUADRA 2: Processa resultado do Quarteto Misto
 */
export function resolveQuartetoMatch(quartetoState, winnerSide) {
  const state = structuredClone(quartetoState);
  if (!state.teamA || !state.teamB) return state;

  const winner = winnerSide === 'A' ? state.teamA : state.teamB;
  const loser = winnerSide === 'A' ? state.teamB : state.teamA;

  winner.streak += 1;
  state.lastWomenOnCourt = [loser.woman, winner.woman];

  // Incrementa espera de quem ficou fora
  state.menQueue = state.menQueue.map((m) => ({ ...m, waitRounds: m.waitRounds + 1 }));
  state.womenQueue = state.womenQueue.map((w) => ({ ...w, waitRounds: w.waitRounds + 1 }));

  // Devolve os 4 perdedores para suas respectivas filas individuais
  loser.men.forEach((name) => {
    state.menQueue.push({
      id: crypto.randomUUID(),
      name,
      games: 1,
      waitRounds: 0,
      joinedAt: Date.now(),
    });
  });
  state.womenQueue.push({
    id: crypto.randomUUID(),
    name: loser.woman,
    games: 1,
    waitRounds: 0,
    joinedAt: Date.now(),
  });

  state.volta = advanceVoltaCycle(state.volta);

  if (winner.streak >= 2) {
    // 2 vitórias seguidas: quarteto sai e marca "A Volta"
    state.volta.push({
      team: { ...winner, streak: 0 },
      status: 'resting',
    });
    const nextA = buildNextQuartetTeam(state, winner.woman);
    const nextB = buildNextQuartetTeam(state, loser.woman);
    state.teamA = nextA.team;
    state.teamB = nextB.team;
  } else {
    const challenger = buildNextQuartetTeam(state, loser.woman);
    if (winnerSide === 'A') {
      state.teamA = winner;
      state.teamB = challenger.team;
    } else {
      state.teamB = winner;
      state.teamA = challenger.team;
    }
  }

  return state;
}

/**
 * ALERTA DE TRÂNSITO ENTRE QUADRAS:
 * Retorna lista de nomes que estão jogando em uma quadra e são os próximos na outra.
 */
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

  const nextInDuplas = state.duplas.queue[0]
    ? [state.duplas.queue[0].p1, state.duplas.queue[0].p2]
    : [];

  const nextInQuarteto = [
    ...state.quarteto.menQueue.slice(0, 3).map((m) => m.name),
    ...(state.quarteto.womenQueue[0] ? [state.quarteto.womenQueue[0].name] : []),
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
