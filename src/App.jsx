import React, { useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Users,
  AlertTriangle,
  Lock,
  Unlock,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Pencil,
  ArrowUp,
  ArrowDown,
  ScrollText,
  Plus,
  Snowflake,
  Play,
  Link2,
  Unlink2,
  Undo2,
} from 'lucide-react';
import {
  formDuplaFromList,
  resolveDuplasMatch,
  fixTwoPlayersInList,
  splitFixedPairInList,
  putFixedPairOnCourt,
  formQuartetFromSelection,
  resolveQuartetoMatch,
  detectCrossCourtConflicts,
  moveItemToPosition,
  createInitialState,
} from './engine/volleyballEngine';
import {
  loadInitialCourtState,
  saveCourtSlice,
  subscribeToCourts,
} from './services/courtStore';

const ADMIN_PIN = import.meta.env.VITE_PIN_DUPLAS || import.meta.env.VITE_PIN_QUARTETO || '1810';

export default function App() {
  const [state, setState] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState('dupla'); // 'dupla' | 'quarteto'

  // Histórico de 1 passo para Desfazer última vitória
  const [lastDuplasState, setLastDuplasState] = useState(null);
  const [lastQuartetoState, setLastQuartetoState] = useState(null);

  // Inputs Dupla
  const [duplaNameInput, setDuplaNameInput] = useState('');
  const [selectedDuplaPartner, setSelectedDuplaPartner] = useState('');
  const [fixFirstId, setFixFirstId] = useState('');
  const [fixSecondId, setFixSecondId] = useState('');
  const [newDuplaRule, setNewDuplaRule] = useState('');

  // Inputs Quarteto
  const [playerNameInput, setPlayerNameInput] = useState('');
  const [playerGenderInput, setPlayerGenderInput] = useState('M');
  const [selectedManId, setSelectedManId] = useState('');
  const [newQuartetoRule, setNewQuartetoRule] = useState('');

  const normalizeState = (loaded) => {
    const defaults = createInitialState();
    return {
      duplas: {
        ...defaults.duplas,
        ...(loaded?.duplas || {}),
        playersList: Array.isArray(loaded?.duplas?.playersList) ? loaded.duplas.playersList : [],
        frozen: Array.isArray(loaded?.duplas?.frozen) ? loaded.duplas.frozen : [],
        rules: Array.isArray(loaded?.duplas?.rules) ? loaded.duplas.rules : defaults.duplas.rules,
      },
      quarteto: {
        ...defaults.quarteto,
        ...(loaded?.quarteto || {}),
        menQueue: Array.isArray(loaded?.quarteto?.menQueue) ? loaded.quarteto.menQueue : [],
        womenQueue: Array.isArray(loaded?.quarteto?.womenQueue) ? loaded.quarteto.womenQueue : [],
        frozen: Array.isArray(loaded?.quarteto?.frozen) ? loaded.quarteto.frozen : [],
        rules: Array.isArray(loaded?.quarteto?.rules) ? loaded.quarteto.rules : defaults.quarteto.rules,
      },
    };
  };

  useEffect(() => {
    loadInitialCourtState().then((loaded) => setState(normalizeState(loaded)));
    const unsubscribe = subscribeToCourts((courtId, payload) => {
      setState((prev) => {
        if (!prev) return prev;
        return normalizeState({ ...prev, [courtId]: payload });
      });
    });
    return unsubscribe;
  }, []);

  const conflicts = useMemo(() => (state ? detectCrossCourtConflicts(state) : []), [state]);

  if (!state) {
    return (
      <div className="min-h-screen bg-neutral-950 text-amber-400 flex items-center justify-center font-bold text-base">
        Carregando quadras do Elite Vôlei...
      </div>
    );
  }

  const toggleAdmin = () => {
    if (isAdmin) {
      setIsAdmin(false);
      return;
    }
    const typed = window.prompt('Digite a senha da Administração:');
    if (typed === ADMIN_PIN) {
      setIsAdmin(true);
    } else if (typed !== null) {
      alert('Senha incorreta.');
    }
  };

  const updateDuplas = async (nextDuplas) => {
    setState((prev) => ({ ...prev, duplas: nextDuplas }));
    await saveCourtSlice('duplas', nextDuplas);
  };

  const updateQuarteto = async (nextQuarteto) => {
    setState((prev) => ({ ...prev, quarteto: nextQuarteto }));
    await saveCourtSlice('quarteto', nextQuarteto);
  };

  // ==================== AÇÕES DUPLA ====================
  const handleDuplasVictory = (side) => {
    setLastDuplasState(structuredClone(state.duplas));
    updateDuplas(resolveDuplasMatch(state.duplas, side));
  };

  const handleUndoDuplas = () => {
    if (!lastDuplasState) return;
    if (!window.confirm('Desfazer a última vitória registrada na Dupla?')) return;
    const restored = lastDuplasState;
    setLastDuplasState(null);
    updateDuplas(restored);
  };

  const addDuplaPlayer = (e) => {
    e.preventDefault();
    if (!duplaNameInput.trim()) return;
    const next = structuredClone(state.duplas);
    next.playersList.push({
      id: crypto.randomUUID(),
      type: 'solo',
      name: duplaNameInput.trim(),
      games: 0,
      joinedAt: Date.now(),
    });
    setDuplaNameInput('');
    updateDuplas(next);
  };

  const handleFixPair = () => {
    if (!fixFirstId || !fixSecondId || fixFirstId === fixSecondId) return;
    updateDuplas(fixTwoPlayersInList(state.duplas, fixFirstId, fixSecondId));
    setFixFirstId('');
    setFixSecondId('');
  };

  const handleSplitPair = (pair) => {
    if (!window.confirm(`Separar a dupla fixa "${pair.name}" em dois nomes individuais?`)) return;
    updateDuplas(splitFixedPairInList(state.duplas, pair.id));
  };

  const editDuplaPlayer = (player) => {
    if (player.type === 'pair') {
      const p1 = window.prompt('Editar nome do jogador 1:', player.p1);
      if (!p1 || !p1.trim()) return;
      const p2 = window.prompt('Editar nome do jogador 2:', player.p2);
      if (!p2 || !p2.trim()) return;
      const next = structuredClone(state.duplas);
      const target = next.playersList.find((p) => p.id === player.id);
      if (target) {
        target.p1 = p1.trim();
        target.p2 = p2.trim();
        target.name = `${target.p1} & ${target.p2}`;
      }
      updateDuplas(next);
      return;
    }
    const edited = window.prompt('Editar nome do jogador:', player.name);
    if (!edited || !edited.trim()) return;
    const next = structuredClone(state.duplas);
    const target = next.playersList.find((p) => p.id === player.id);
    if (target) target.name = edited.trim();
    updateDuplas(next);
  };

  const removeDuplaPlayer = (player) => {
    if (!window.confirm(`Tem certeza que deseja remover "${player.name}" da lista de Dupla?`)) return;
    const next = structuredClone(state.duplas);
    next.playersList = next.playersList.filter((p) => p.id !== player.id);
    if (selectedDuplaPartner === player.id) setSelectedDuplaPartner('');
    updateDuplas(next);
  };

  const freezeDuplaPlayer = (player) => {
    if (!window.confirm(`Mover "${player.name}" para Congelados?`)) return;
    const next = structuredClone(state.duplas);
    next.playersList = next.playersList.filter((p) => p.id !== player.id);
    if (player.type === 'pair') {
      next.frozen.push(
        { id: crypto.randomUUID(), name: player.p1, games: player.games || 0, frozenAt: Date.now() },
        { id: crypto.randomUUID(), name: player.p2, games: player.games || 0, frozenAt: Date.now() + 1 }
      );
    } else {
      next.frozen.push({
        id: crypto.randomUUID(),
        name: player.name,
        games: player.games || 0,
        frozenAt: Date.now(),
      });
    }
    if (selectedDuplaPartner === player.id) setSelectedDuplaPartner('');
    updateDuplas(next);
  };

  const unfreezeDuplaPlayer = (person) => {
    if (!window.confirm(`Confirmar volta de "${person.name}" para a lista de espera de Dupla?`)) return;
    const next = structuredClone(state.duplas);
    next.frozen = next.frozen.filter((f) => f.id !== person.id);
    next.playersList.push({
      id: crypto.randomUUID(),
      type: 'solo',
      name: person.name,
      games: person.games || 0,
      joinedAt: Date.now(),
    });
    updateDuplas(next);
  };

  const unfreezeAllDuplas = () => {
    if (!window.confirm('Confirmar volta de TODOS os congelados para a lista de espera de Dupla?')) return;
    const next = structuredClone(state.duplas);
    next.frozen.forEach((person, idx) => {
      next.playersList.push({
        id: crypto.randomUUID(),
        type: 'solo',
        name: person.name,
        games: person.games || 0,
        joinedAt: Date.now() + idx,
      });
    });
    next.frozen = [];
    updateDuplas(next);
  };

  const removeFrozenDupla = (person) => {
    if (!window.confirm(`Remover "${person.name}" de Congelados?`)) return;
    const next = structuredClone(state.duplas);
    next.frozen = next.frozen.filter((f) => f.id !== person.id);
    updateDuplas(next);
  };

  const moveDuplaPlayer = (fromIndex, toIndex) => {
    const next = structuredClone(state.duplas);
    next.playersList = moveItemToPosition(next.playersList, fromIndex, toIndex);
    updateDuplas(next);
  };

  const addDuplaRule = (e) => {
    e.preventDefault();
    if (!newDuplaRule.trim()) return;
    const next = structuredClone(state.duplas);
    next.rules.push(newDuplaRule.trim());
    setNewDuplaRule('');
    updateDuplas(next);
  };

  const editDuplaRule = (idx, current) => {
    const edited = window.prompt('Editar regra:', current);
    if (!edited || !edited.trim()) return;
    const next = structuredClone(state.duplas);
    next.rules[idx] = edited.trim();
    updateDuplas(next);
  };

  const removeDuplaRule = (idx) => {
    if (!window.confirm('Deseja remover esta regra?')) return;
    const next = structuredClone(state.duplas);
    next.rules.splice(idx, 1);
    updateDuplas(next);
  };

  const clearDuplaCourt = (side) => {
    const pair = side === 'A' ? state.duplas.teamA : state.duplas.teamB;
    if (!pair) return;
    if (!window.confirm(`Remover a Dupla ${side} (${pair.p1} & ${pair.p2}) e mover para Congelados?`)) return;
    const next = structuredClone(state.duplas);
    next.frozen.push(
      { id: crypto.randomUUID(), name: pair.p1, games: pair.games || 0, frozenAt: Date.now() },
      { id: crypto.randomUUID(), name: pair.p2, games: pair.games || 0, frozenAt: Date.now() + 1 }
    );
    if (side === 'A') next.teamA = null;
    else next.teamB = null;
    updateDuplas(next);
  };

  // ==================== AÇÕES QUARTETO ====================
  const handleQuartetoVictory = (side) => {
    setLastQuartetoState(structuredClone(state.quarteto));
    updateQuarteto(resolveQuartetoMatch(state.quarteto, side));
  };

  const handleUndoQuarteto = () => {
    if (!lastQuartetoState) return;
    if (!window.confirm('Desfazer a última vitória registrada no Quarteto?')) return;
    const restored = lastQuartetoState;
    setLastQuartetoState(null);
    updateQuarteto(restored);
  };

  const addQuartetPlayer = (e) => {
    e.preventDefault();
    if (!playerNameInput.trim()) return;
    const next = structuredClone(state.quarteto);
    const entry = {
      id: crypto.randomUUID(),
      name: playerNameInput.trim(),
      games: 0,
      joinedAt: Date.now(),
    };
    if (playerGenderInput === 'M') next.menQueue.push(entry);
    else next.womenQueue.push(entry);
    setPlayerNameInput('');
    updateQuarteto(next);
  };

  const editQuartetPerson = (listKey, person) => {
    const edited = window.prompt('Editar nome:', person.name);
    if (!edited || !edited.trim()) return;
    const next = structuredClone(state.quarteto);
    const target = next[listKey].find((p) => p.id === person.id);
    if (target) target.name = edited.trim();
    updateQuarteto(next);
  };

  const removeQuartetPerson = (listKey, person) => {
    const label = listKey === 'menQueue' ? 'Homens' : 'Mulheres';
    if (!window.confirm(`Tem certeza que deseja remover "${person.name}" da lista de ${label}?`)) return;
    const next = structuredClone(state.quarteto);
    next[listKey] = next[listKey].filter((p) => p.id !== person.id);
    if (listKey === 'menQueue' && selectedManId === person.id) setSelectedManId('');
    updateQuarteto(next);
  };

  const freezeQuartetPerson = (listKey, person) => {
    if (!window.confirm(`Mover "${person.name}" para Congelados?`)) return;
    const next = structuredClone(state.quarteto);
    next[listKey] = next[listKey].filter((p) => p.id !== person.id);
    next.frozen.push({
      id: crypto.randomUUID(),
      name: person.name,
      gender: listKey === 'menQueue' ? 'M' : 'F',
      games: person.games || 0,
      frozenAt: Date.now(),
    });
    if (listKey === 'menQueue' && selectedManId === person.id) setSelectedManId('');
    updateQuarteto(next);
  };

  const unfreezeQuartetPerson = (person) => {
    const label = person.gender === 'F' ? 'Mulheres' : 'Homens';
    if (!window.confirm(`Confirmar volta de "${person.name}" para a lista de ${label}?`)) return;
    const next = structuredClone(state.quarteto);
    next.frozen = next.frozen.filter((f) => f.id !== person.id);
    const entry = {
      id: crypto.randomUUID(),
      name: person.name,
      games: person.games || 0,
      joinedAt: Date.now(),
    };
    if (person.gender === 'F') next.womenQueue.push(entry);
    else next.menQueue.push(entry);
    updateQuarteto(next);
  };

  const unfreezeAllQuarteto = () => {
    if (!window.confirm('Confirmar volta de TODOS os congelados para as listas do Quarteto?')) return;
    const next = structuredClone(state.quarteto);
    next.frozen.forEach((person, idx) => {
      const entry = {
        id: crypto.randomUUID(),
        name: person.name,
        games: person.games || 0,
        joinedAt: Date.now() + idx,
      };
      if (person.gender === 'F') next.womenQueue.push(entry);
      else next.menQueue.push(entry);
    });
    next.frozen = [];
    updateQuarteto(next);
  };

  const removeFrozenQuarteto = (person) => {
    if (!window.confirm(`Remover "${person.name}" de Congelados?`)) return;
    const next = structuredClone(state.quarteto);
    next.frozen = next.frozen.filter((f) => f.id !== person.id);
    updateQuarteto(next);
  };

  const moveQuartetPerson = (listKey, fromIndex, toIndex) => {
    const next = structuredClone(state.quarteto);
    next[listKey] = moveItemToPosition(next[listKey], fromIndex, toIndex);
    updateQuarteto(next);
  };

  const addQuartetoRule = (e) => {
    e.preventDefault();
    if (!newQuartetoRule.trim()) return;
    const next = structuredClone(state.quarteto);
    next.rules.push(newQuartetoRule.trim());
    setNewQuartetoRule('');
    updateQuarteto(next);
  };

  const editQuartetoRule = (idx, current) => {
    const edited = window.prompt('Editar regra:', current);
    if (!edited || !edited.trim()) return;
    const next = structuredClone(state.quarteto);
    next.rules[idx] = edited.trim();
    updateQuarteto(next);
  };

  const removeQuartetoRule = (idx) => {
    if (!window.confirm('Deseja remover esta regra?')) return;
    const next = structuredClone(state.quarteto);
    next.rules.splice(idx, 1);
    updateQuarteto(next);
  };

  const clearQuartetoCourt = (side) => {
    const team = side === 'A' ? state.quarteto.teamA : state.quarteto.teamB;
    if (!team) return;
    if (!window.confirm(`Remover o Quarteto ${side} e mover todos para Congelados?`)) return;
    const next = structuredClone(state.quarteto);
    team.men.forEach((name, idx) => {
      next.frozen.push({
        id: crypto.randomUUID(),
        name,
        gender: 'M',
        games: 1,
        frozenAt: Date.now() + idx,
      });
    });
    next.frozen.push({
      id: crypto.randomUUID(),
      name: team.woman,
      gender: 'F',
      games: 1,
      frozenAt: Date.now() + 10,
    });
    if (side === 'A') next.teamA = null;
    else next.teamB = null;
    updateQuarteto(next);
  };

  const needsDuplaSlot = !state.duplas.teamA || !state.duplas.teamB;
  const needsQuartetSlot = !state.quarteto.teamA || !state.quarteto.teamB;
  const firstDuplaItem = state.duplas.playersList[0] || null;
  const soloPlayersForFixing = state.duplas.playersList.filter((p) => p.type !== 'pair');
  const firstQuartetWoman = state.quarteto.womenQueue[0] || null;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-12">
      {/* Cabeçalho compacto */}
      <header className="border-b border-amber-500/30 bg-neutral-900/95 sticky top-0 z-20 backdrop-blur">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Elite Volleyball" className="w-10 h-10 object-contain shrink-0" />
            <div>
              <h1 className="font-extrabold tracking-wide text-amber-400 leading-none text-base">
                ELITE VÔLEI
              </h1>
              <span className="text-[11px] text-neutral-400">
                {isAdmin ? 'Modo ADM Ativo' : 'Ao Vivo'}
              </span>
            </div>
          </div>

          <button
            onClick={toggleAdmin}
            className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 border ${
              isAdmin
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-neutral-800 border-neutral-700 text-neutral-300'
            }`}
          >
            {isAdmin ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            {isAdmin ? 'Sair ADM' : 'ADM'}
          </button>
        </div>

        {/* Seletor Grande e Fixo: 1 categoria de cada vez */}
        <div className="max-w-lg mx-auto px-4 pb-3">
          <div className="grid grid-cols-2 gap-2 bg-neutral-950 p-1.5 rounded-xl border border-neutral-800">
            <button
              onClick={() => setActiveTab('dupla')}
              className={`py-2.5 rounded-lg font-extrabold text-sm flex items-center justify-center gap-2 transition ${
                activeTab === 'dupla'
                  ? 'bg-amber-500 text-neutral-950 shadow-lg shadow-amber-500/20'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Trophy className="w-4 h-4" /> DUPLA
            </button>
            <button
              onClick={() => setActiveTab('quarteto')}
              className={`py-2.5 rounded-lg font-extrabold text-sm flex items-center justify-center gap-2 transition ${
                activeTab === 'quarteto'
                  ? 'bg-amber-500 text-neutral-950 shadow-lg shadow-amber-500/20'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Users className="w-4 h-4" /> QUARTETO
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-5">
        {conflicts.length > 0 && (
          <div className="bg-amber-500/15 border border-amber-400/50 rounded-xl p-3 flex items-center gap-3 text-amber-300 text-xs">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400" />
            <div>
              <strong>Atenção:</strong>{' '}
              <span className="underline">{conflicts.join(', ')}</span> está em jogo agora e já
              está na frente na outra lista!
            </div>
          </div>
        )}

        {/* ==================== SESSÃO: DUPLA ==================== */}
        {activeTab === 'dupla' && (
          <section className="space-y-4">
            {/* Botão Desfazer última vitória (Dupla) */}
            {isAdmin && lastDuplasState && (
              <button
                onClick={handleUndoDuplas}
                className="w-full py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-2"
              >
                <Undo2 className="w-4 h-4" /> Desfazer última vitória (Voltar)
              </button>
            )}

            {/* Em Quadra */}
            <div className="grid grid-cols-2 gap-3">
              {['A', 'B'].map((side) => {
                const pair = side === 'A' ? state.duplas.teamA : state.duplas.teamB;
                return (
                  <div
                    key={side}
                    className="bg-neutral-900 border border-amber-500/40 rounded-2xl p-3.5 space-y-2.5"
                  >
                    <div className="flex justify-between items-center text-[11px] text-amber-400 font-bold">
                      <span>DUPLA {side}</span>
                      <span>{pair ? `${pair.streak}/2 vit.` : 'Aberta'}</span>
                    </div>
                    <p className="font-bold text-sm leading-snug min-h-[42px] flex items-center">
                      {pair ? `${pair.p1} & ${pair.p2}` : 'Aguardando...'}
                    </p>
                    {isAdmin && pair && (
                      <div className="flex gap-1.5 pt-1">
                        <button
                          onClick={() => handleDuplasVictory(side)}
                          className="flex-1 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs"
                        >
                          Vitória {side}
                        </button>
                        <button
                          title="Remover da quadra e congelar"
                          onClick={() => clearDuplaCourt(side)}
                          className="px-2.5 rounded-lg bg-neutral-800 hover:bg-sky-950 text-neutral-400 hover:text-sky-300"
                        >
                          <Snowflake className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Na Volta */}
            {state.duplas.volta.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4" /> NA VOLTA (2 Vitórias Seguidas)
                </div>
                {state.duplas.volta.map((v, idx) => (
                  <div key={idx} className="flex justify-between text-xs font-medium">
                    <span>
                      {v.pair.p1} & {v.pair.p2}
                    </span>
                    <span className="font-bold text-amber-300">
                      {v.status === 'resting' ? 'Descansa 1 jogo' : 'ENTRA AGORA!'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Chamada: Dupla Fixa #1 OU 1º da lista escolhe qualquer solo */}
            {isAdmin && needsDuplaSlot && firstDuplaItem && (
              <div className="bg-amber-500/10 border border-amber-400/50 rounded-xl p-3.5 space-y-2.5">
                {firstDuplaItem.type === 'pair' ? (
                  <>
                    <div className="text-xs font-bold text-amber-400">
                      Dupla fixa na vez:{' '}
                      <span className="text-white text-sm">{firstDuplaItem.name}</span>
                    </div>
                    <button
                      onClick={() => updateDuplas(putFixedPairOnCourt(state.duplas, firstDuplaItem.id))}
                      className="w-full py-2.5 rounded-lg bg-amber-500 text-neutral-950 font-extrabold text-sm flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Colocar Dupla Fixa em Quadra
                    </button>
                  </>
                ) : (
                  soloPlayersForFixing.length >= 2 && (
                    <>
                      <div className="text-xs font-bold text-amber-400">
                        Vez de: <span className="text-white text-sm">{firstDuplaItem.name}</span> (#1)
                      </div>
                      <div className="flex flex-col gap-2">
                        <select
                          value={selectedDuplaPartner}
                          onChange={(e) => setSelectedDuplaPartner(e.target.value)}
                          className="w-full bg-neutral-950 border border-amber-500/40 rounded-lg px-3 py-2.5 text-sm"
                        >
                          <option value="">Escolha qualquer parceiro(a) da lista...</option>
                          {state.duplas.playersList.slice(1).map((p, idx) =>
                            p.type === 'pair' ? null : (
                              <option key={p.id} value={p.id}>
                                #{idx + 2} — {p.name}
                              </option>
                            )
                          )}
                        </select>
                        <button
                          disabled={!selectedDuplaPartner}
                          onClick={() => {
                            updateDuplas(formDuplaFromList(state.duplas, selectedDuplaPartner));
                            setSelectedDuplaPartner('');
                          }}
                          className="w-full py-2.5 rounded-lg bg-amber-500 disabled:opacity-40 text-neutral-950 font-extrabold text-sm flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Confirmar Dupla na Quadra
                        </button>
                      </div>
                    </>
                  )
                )}
              </div>
            )}

            {/* Adicionar jogador + Fixar 2 nomes */}
            {isAdmin && (
              <div className="space-y-2.5">
                <form onSubmit={addDuplaPlayer} className="flex gap-2">
                  <input
                    value={duplaNameInput}
                    onChange={(e) => setDuplaNameInput(e.target.value)}
                    placeholder="Adicionar nome na lista"
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                  <button className="px-4 py-2.5 rounded-xl bg-amber-500 text-neutral-950 font-bold text-sm shrink-0">
                    + Fila
                  </button>
                </form>

                {soloPlayersForFixing.length >= 2 && (
                  <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-3 space-y-2">
                    <div className="text-[11px] font-bold text-amber-400 flex items-center gap-1.5 uppercase">
                      <Link2 className="w-3.5 h-3.5" /> Fixar Dupla (Juntar 2 nomes)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={fixFirstId}
                        onChange={(e) => setFixFirstId(e.target.value)}
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1.5 text-xs"
                      >
                        <option value="">Jogador 1...</option>
                        {soloPlayersForFixing.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={fixSecondId}
                        onChange={(e) => setFixSecondId(e.target.value)}
                        className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1.5 text-xs"
                      >
                        <option value="">Jogador 2...</option>
                        {soloPlayersForFixing
                          .filter((p) => p.id !== fixFirstId)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <button
                      disabled={!fixFirstId || !fixSecondId || fixFirstId === fixSecondId}
                      onClick={handleFixPair}
                      className="w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 font-bold text-xs disabled:opacity-40 flex items-center justify-center gap-1.5"
                    >
                      <Link2 className="w-3.5 h-3.5" /> Juntar como Dupla Fixa
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Lista de Espera Dupla */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-extrabold text-amber-400 uppercase tracking-wide">
                Fila de Espera — Dupla ({state.duplas.playersList.length})
              </h3>
              {state.duplas.playersList.length === 0 ? (
                <p className="text-sm text-neutral-500">Ninguém na fila no momento.</p>
              ) : (
                state.duplas.playersList.map((player, idx) => (
                  <div
                    key={player.id}
                    className={`rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm border ${
                      idx === 0
                        ? 'bg-amber-500/15 border-amber-500/60'
                        : player.type === 'pair'
                        ? 'bg-amber-950/30 border-amber-500/30'
                        : 'bg-neutral-950 border-neutral-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-amber-400 font-black">#{idx + 1}</span>
                      <span className="font-semibold">{player.name}</span>
                      {player.type === 'pair' && (
                        <span className="text-[10px] bg-amber-500/20 border border-amber-500/50 text-amber-300 font-bold px-1.5 py-0.5 rounded">
                          FIXA
                        </span>
                      )}
                      {idx === 0 && (
                        <span className="text-[10px] bg-amber-500 text-neutral-950 font-extrabold px-1.5 py-0.5 rounded">
                          PRÓXIMO
                        </span>
                      )}
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        {player.type === 'pair' && (
                          <button
                            title="Separar dupla fixa"
                            onClick={() => handleSplitPair(player)}
                            className="p-1 text-amber-400 hover:text-amber-200"
                          >
                            <Unlink2 className="w-4 h-4" />
                          </button>
                        )}
                        <select
                          aria-label="Mover posição"
                          value={idx}
                          onChange={(e) => moveDuplaPlayer(idx, Number(e.target.value))}
                          className="bg-neutral-900 border border-neutral-700 rounded px-1.5 py-1 text-xs text-amber-300"
                        >
                          {state.duplas.playersList.map((_, pos) => (
                            <option key={pos} value={pos}>
                              #{pos + 1}
                            </option>
                          ))}
                        </select>
                        <button
                          disabled={idx === 0}
                          onClick={() => moveDuplaPlayer(idx, idx - 1)}
                          className="p-1 text-neutral-400 hover:text-amber-400 disabled:opacity-30"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          disabled={idx === state.duplas.playersList.length - 1}
                          onClick={() => moveDuplaPlayer(idx, idx + 1)}
                          className="p-1 text-neutral-400 hover:text-amber-400 disabled:opacity-30"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          title="Congelar jogador"
                          onClick={() => freezeDuplaPlayer(player)}
                          className="p-1 text-neutral-400 hover:text-sky-400"
                        >
                          <Snowflake className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => editDuplaPlayer(player)}
                          className="p-1 text-neutral-400 hover:text-amber-400"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => removeDuplaPlayer(player)}
                          className="p-1 text-neutral-400 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* SEÇÃO CONGELADOS — DUPLA */}
            <div className="bg-sky-950/30 border border-sky-500/40 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-sky-400 flex items-center gap-1.5 uppercase tracking-wide">
                  <Snowflake className="w-4 h-4" /> Congelados — Dupla ({state.duplas.frozen.length})
                </h3>
                {isAdmin && state.duplas.frozen.length > 0 && (
                  <button
                    onClick={unfreezeAllDuplas}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-sky-500 text-neutral-950 hover:bg-sky-400"
                  >
                    Voltar todos
                  </button>
                )}
              </div>
              {state.duplas.frozen.length === 0 ? (
                <p className="text-xs text-sky-200/60">
                  Ninguém congelado no momento. Quem perde vem para cá até confirmar retorno.
                </p>
              ) : (
                state.duplas.frozen.map((person) => (
                  <div
                    key={person.id}
                    className="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm bg-neutral-950/80 border border-sky-500/30"
                  >
                    <span className="font-medium text-sky-100">{person.name}</span>
                    {isAdmin && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => unfreezeDuplaPlayer(person)}
                          className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-neutral-950 font-bold text-xs flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" /> Voltar p/ Fila
                        </button>
                        <button
                          title="Remover de congelados"
                          onClick={() => removeFrozenDupla(person)}
                          className="p-1 text-neutral-400 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Regras Dupla */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-amber-400 flex items-center gap-1.5 uppercase">
                <ScrollText className="w-4 h-4" /> Regras da Dupla
              </h3>
              <ul className="space-y-1.5 text-xs text-neutral-300">
                {state.duplas.rules.map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-2 bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2"
                  >
                    <span>• {rule}</span>
                    {isAdmin && (
                      <div className="flex gap-1 shrink-0">
                        <button
                          onClick={() => editDuplaRule(idx, rule)}
                          className="p-1 text-neutral-400 hover:text-amber-400"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => removeDuplaRule(idx)}
                          className="p-1 text-neutral-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {isAdmin && (
                <form onSubmit={addDuplaRule} className="flex gap-2 pt-1">
                  <input
                    value={newDuplaRule}
                    onChange={(e) => setNewDuplaRule(e.target.value)}
                    placeholder="Adicionar nova regra..."
                    className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-xs"
                  />
                  <button className="px-3 py-2 rounded-lg bg-neutral-800 hover:bg-amber-500 hover:text-neutral-950 font-bold text-xs flex items-center gap-1 shrink-0">
                    <Plus className="w-3.5 h-3.5" /> Regra
                  </button>
                </form>
              )}
            </div>
          </section>
        )}

        {/* ==================== SESSÃO: QUARTETO ==================== */}
        {activeTab === 'quarteto' && (
          <section className="space-y-4">
            {/* Botão Desfazer última vitória (Quarteto) */}
            {isAdmin && lastQuartetoState && (
              <button
                onClick={handleUndoQuarteto}
                className="w-full py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-2"
              >
                <Undo2 className="w-4 h-4" /> Desfazer última vitória (Voltar)
              </button>
            )}

            {/* Em Quadra */}
            <div className="grid grid-cols-2 gap-3">
              {['A', 'B'].map((side) => {
                const team = side === 'A' ? state.quarteto.teamA : state.quarteto.teamB;
                return (
                  <div
                    key={side}
                    className="bg-neutral-900 border border-amber-500/40 rounded-2xl p-3.5 space-y-2"
                  >
                    <div className="flex justify-between items-center text-[11px] text-amber-400 font-bold">
                      <span>QUARTETO {side}</span>
                      <span>{team ? `${team.streak}/2 vit.` : 'Aberta'}</span>
                    </div>
                    {team ? (
                      <div className="text-xs space-y-1 min-h-[60px]">
                        <p className="text-neutral-100 font-semibold leading-snug">
                          {team.men.join(', ')}
                        </p>
                        <p className="text-amber-300 font-bold">
                          ♀ {team.woman}{' '}
                          {team.repeatedWoman && (
                            <span className="text-[10px] bg-amber-500/20 px-1 rounded">
                              (2ª)
                            </span>
                          )}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-500 min-h-[60px] flex items-center">
                        Aguardando mulher chamar...
                      </p>
                    )}

                    {isAdmin && team && (
                      <div className="flex gap-1.5 pt-1">
                        <button
                          onClick={() => handleQuartetoVictory(side)}
                          className="flex-1 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs"
                        >
                          Vitória {side}
                        </button>
                        <button
                          title="Remover da quadra e congelar"
                          onClick={() => clearQuartetoCourt(side)}
                          className="px-2.5 rounded-lg bg-neutral-800 hover:bg-sky-950 text-neutral-400 hover:text-sky-300"
                        >
                          <Snowflake className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Na Volta Quarteto */}
            {state.quarteto.volta.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4" /> NA VOLTA — QUARTETO (2 Vitórias)
                </div>
                {state.quarteto.volta.map((v, idx) => (
                  <div key={idx} className="flex justify-between gap-2 text-xs">
                    <span>
                      {v.team.men.join(', ')} + ♀ {v.team.woman}
                    </span>
                    <span className="font-bold text-amber-300 shrink-0">
                      {v.status === 'resting' ? 'Descansa 1' : 'ENTRA AGORA!'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Chamada: Mulher escolhe 1 homem */}
            {isAdmin && needsQuartetSlot && state.quarteto.menQueue.length >= 3 && (
              <div className="bg-amber-500/10 border border-amber-400/50 rounded-xl p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-amber-400">
                  Mulher que chama:{' '}
                  <span className="text-white text-sm">
                    {firstQuartetWoman
                      ? `${firstQuartetWoman.name} (#1)`
                      : `${state.quarteto.lastWomenOnCourt[0] || 'Nenhuma'} (repetição)`}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-300">
                  Ela escolhe <strong>1 homem</strong>; os outros <strong>2</strong> entram pela
                  ordem da lista.
                </p>
                <div className="flex flex-col gap-2">
                  <select
                    value={selectedManId}
                    onChange={(e) => setSelectedManId(e.target.value)}
                    className="w-full bg-neutral-950 border border-amber-500/40 rounded-lg px-3 py-2.5 text-sm"
                  >
                    <option value="">Usar os 3 primeiros da fila (sem escolha)</option>
                    {state.quarteto.menQueue.map((m, idx) => (
                      <option key={m.id} value={m.id}>
                        #{idx + 1} — {m.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => {
                      updateQuarteto(formQuartetFromSelection(state.quarteto, selectedManId || null));
                      setSelectedManId('');
                    }}
                    className="w-full py-2.5 rounded-lg bg-amber-500 text-neutral-950 font-extrabold text-sm flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Confirmar Quarteto na Quadra
                  </button>
                </div>
              </div>
            )}

            {/* Cadastro Quarteto */}
            {isAdmin && (
              <form onSubmit={addQuartetPlayer} className="flex gap-2">
                <input
                  value={playerNameInput}
                  onChange={(e) => setPlayerNameInput(e.target.value)}
                  placeholder="Nome do atleta"
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm"
                />
                <select
                  value={playerGenderInput}
                  onChange={(e) => setPlayerGenderInput(e.target.value)}
                  className="bg-neutral-900 border border-neutral-700 rounded-xl px-2.5 py-2.5 text-sm font-semibold"
                >
                  <option value="M">H</option>
                  <option value="F">M</option>
                </select>
                <button className="px-4 py-2.5 rounded-xl bg-amber-500 text-neutral-950 font-bold text-sm shrink-0">
                  + Fila
                </button>
              </form>
            )}

            {/* Listas H e M */}
            <div className="space-y-3">
              {/* Lista Mulheres */}
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-2.5">
                <h4 className="text-xs font-extrabold text-amber-400 uppercase tracking-wide">
                  ♀ Lista Mulheres ({state.quarteto.womenQueue.length})
                </h4>
                {state.quarteto.womenQueue.length === 0 ? (
                  <p className="text-xs text-amber-400/80">
                    Fila vazia (mulher em quadra pode repetir)
                  </p>
                ) : (
                  state.quarteto.womenQueue.map((w, i) => (
                    <div
                      key={w.id}
                      className={`rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-sm border ${
                        i === 0
                          ? 'bg-amber-500/15 border-amber-500/60'
                          : 'bg-neutral-950 border-neutral-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400 font-black">#{i + 1}</span>
                        <span className="font-semibold">{w.name}</span>
                        {i === 0 && (
                          <span className="text-[10px] bg-amber-500 text-neutral-950 font-extrabold px-1.5 py-0.5 rounded">
                            CHAMA
                          </span>
                        )}
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1">
                          <select
                            aria-label="Mover posição"
                            value={i}
                            onChange={(e) =>
                              moveQuartetPerson('womenQueue', i, Number(e.target.value))
                            }
                            className="bg-neutral-900 border border-neutral-700 rounded px-1.5 py-1 text-xs text-amber-300"
                          >
                            {state.quarteto.womenQueue.map((_, pos) => (
                              <option key={pos} value={pos}>
                                #{pos + 1}
                              </option>
                            ))}
                          </select>
                          <button
                            title="Congelar"
                            onClick={() => freezeQuartetPerson('womenQueue', w)}
                            className="p-1 text-neutral-400 hover:text-sky-400"
                          >
                            <Snowflake className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => editQuartetPerson('womenQueue', w)}
                            className="p-1 text-neutral-400 hover:text-amber-400"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => removeQuartetPerson('womenQueue', w)}
                            className="p-1 text-neutral-400 hover:text-red-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Lista Homens */}
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-2.5">
                <h4 className="text-xs font-extrabold text-amber-400 uppercase tracking-wide">
                  ♂ Lista Homens ({state.quarteto.menQueue.length})
                </h4>
                {state.quarteto.menQueue.length === 0 ? (
                  <p className="text-xs text-neutral-500">Nenhum homem na fila.</p>
                ) : (
                  state.quarteto.menQueue.map((m, i) => (
                    <div
                      key={m.id}
                      className={`rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-sm border ${
                        i < 2
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : 'bg-neutral-950 border-neutral-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400 font-black">#{i + 1}</span>
                        <span className="font-semibold">{m.name}</span>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1">
                          <select
                            aria-label="Mover posição"
                            value={i}
                            onChange={(e) => moveQuartetPerson('menQueue', i, Number(e.target.value))}
                            className="bg-neutral-900 border border-neutral-700 rounded px-1.5 py-1 text-xs text-amber-300"
                          >
                            {state.quarteto.menQueue.map((_, pos) => (
                              <option key={pos} value={pos}>
                                #{pos + 1}
                              </option>
                            ))}
                          </select>
                          <button
                            title="Congelar"
                            onClick={() => freezeQuartetPerson('menQueue', m)}
                            className="p-1 text-neutral-400 hover:text-sky-400"
                          >
                            <Snowflake className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => editQuartetPerson('menQueue', m)}
                            className="p-1 text-neutral-400 hover:text-amber-400"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => removeQuartetPerson('menQueue', m)}
                            className="p-1 text-neutral-400 hover:text-red-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* SEÇÃO CONGELADOS — QUARTETO */}
            <div className="bg-sky-950/30 border border-sky-500/40 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-sky-400 flex items-center gap-1.5 uppercase tracking-wide">
                  <Snowflake className="w-4 h-4" /> Congelados — Quarteto ({state.quarteto.frozen.length})
                </h3>
                {isAdmin && state.quarteto.frozen.length > 0 && (
                  <button
                    onClick={unfreezeAllQuarteto}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-sky-500 text-neutral-950 hover:bg-sky-400"
                  >
                    Voltar todos
                  </button>
                )}
              </div>
              {state.quarteto.frozen.length === 0 ? (
                <p className="text-xs text-sky-200/60">
                  Ninguém congelado no momento. Quem perde vem para cá até confirmar retorno.
                </p>
              ) : (
                state.quarteto.frozen.map((person) => (
                  <div
                    key={person.id}
                    className="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm bg-neutral-950/80 border border-sky-500/30"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                        {person.gender === 'F' ? '♀ M' : '♂ H'}
                      </span>
                      <span className="font-medium text-sky-100">{person.name}</span>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => unfreezeQuartetPerson(person)}
                          className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-neutral-950 font-bold text-xs flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" /> Voltar p/ Fila
                        </button>
                        <button
                          title="Remover de congelados"
                          onClick={() => removeFrozenQuarteto(person)}
                          className="p-1 text-neutral-400 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Regras Quarteto */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-amber-400 flex items-center gap-1.5 uppercase">
                <ScrollText className="w-4 h-4" /> Regras do Quarteto
              </h3>
              <ul className="space-y-1.5 text-xs text-neutral-300">
                {state.quarteto.rules.map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-2 bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2"
                  >
                    <span>• {rule}</span>
                    {isAdmin && (
                      <div className="flex gap-1 shrink-0">
                        <button
                          onClick={() => editQuartetoRule(idx, rule)}
                          className="p-1 text-neutral-400 hover:text-amber-400"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => removeQuartetoRule(idx)}
                          className="p-1 text-neutral-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {isAdmin && (
                <form onSubmit={addQuartetoRule} className="flex gap-2 pt-1">
                  <input
                    value={newQuartetoRule}
                    onChange={(e) => setNewQuartetoRule(e.target.value)}
                    placeholder="Adicionar nova regra..."
                    className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-xs"
                  />
                  <button className="px-3 py-2 rounded-lg bg-neutral-800 hover:bg-amber-500 hover:text-neutral-950 font-bold text-xs flex items-center gap-1 shrink-0">
                    <Plus className="w-3.5 h-3.5" /> Regra
                  </button>
                </form>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
