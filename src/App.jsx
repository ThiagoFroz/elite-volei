import React, { useEffect, useMemo, useState } from 'react';
import { Trophy, Users, AlertTriangle, Lock, RotateCcw, Trash2, CheckCircle2 } from 'lucide-react';
import {
  formDuplaFromList,
  resolveDuplasMatch,
  formQuartetFromSelection,
  resolveQuartetoMatch,
  detectCrossCourtConflicts,
} from './engine/volleyballEngine';
import {
  loadInitialCourtState,
  saveCourtSlice,
  subscribeToCourts,
} from './services/courtStore';

const PIN_DUPLAS = import.meta.env.VITE_PIN_DUPLAS || '1234';
const PIN_QUARTETO = import.meta.env.VITE_PIN_QUARTETO || '5678';

export default function App() {
  const [state, setState] = useState(null);
  const [role, setRole] = useState('public');

  // Inputs Duplas (lista individual)
  const [duplaNameInput, setDuplaNameInput] = useState('');
  const [selectedDuplaPartner, setSelectedDuplaPartner] = useState('');

  // Inputs Quarteto
  const [playerNameInput, setPlayerNameInput] = useState('');
  const [playerGenderInput, setPlayerGenderInput] = useState('M');
  const [selectedManId, setSelectedManId] = useState('');

  useEffect(() => {
    loadInitialCourtState().then((loaded) => {
      // Garante compatibilidade caso haja estado antigo salvo no localStorage/Supabase
      if (!Array.isArray(loaded.duplas.playersList)) {
        loaded.duplas.playersList = [];
      }
      setState(loaded);
    });
    const unsubscribe = subscribeToCourts((courtId, payload) => {
      setState((prev) => {
        if (!prev) return prev;
        const nextPayload =
          courtId === 'duplas' && !Array.isArray(payload.playersList)
            ? { ...payload, playersList: [] }
            : payload;
        return { ...prev, [courtId]: nextPayload };
      });
    });
    return unsubscribe;
  }, []);

  const conflicts = useMemo(() => (state ? detectCrossCourtConflicts(state) : []), [state]);

  if (!state) {
    return (
      <div className="min-h-screen bg-neutral-950 text-amber-400 flex items-center justify-center font-bold">
        Carregando quadras do Elite Vôlei...
      </div>
    );
  }

  const handleSwitchRole = (targetRole) => {
    if (targetRole === 'public') return setRole('public');
    const expectedPin = targetRole === 'adm_duplas' ? PIN_DUPLAS : PIN_QUARTETO;
    const typed = window.prompt('Digite o PIN de acesso da Administração:');
    if (typed === expectedPin) {
      setRole(targetRole);
    } else if (typed !== null) {
      alert('PIN incorreto.');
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

  // ==================== AÇÕES DUPLAS ====================
  const addDuplaPlayer = (e) => {
    e.preventDefault();
    if (!duplaNameInput.trim()) return;
    const next = structuredClone(state.duplas);
    next.playersList.push({
      id: crypto.randomUUID(),
      name: duplaNameInput.trim(),
      games: 0,
      joinedAt: Date.now(),
    });
    setDuplaNameInput('');
    updateDuplas(next);
  };

  const removeDuplaPlayer = (id) => {
    const next = structuredClone(state.duplas);
    next.playersList = next.playersList.filter((p) => p.id !== id);
    if (selectedDuplaPartner === id) setSelectedDuplaPartner('');
    updateDuplas(next);
  };

  const confirmDuplaCall = () => {
    const next = formDuplaFromList(state.duplas, selectedDuplaPartner);
    setSelectedDuplaPartner('');
    updateDuplas(next);
  };

  // ==================== AÇÕES QUARTETO ====================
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

  const removeQuartetMan = (id) => {
    const next = structuredClone(state.quarteto);
    next.menQueue = next.menQueue.filter((m) => m.id !== id);
    if (selectedManId === id) setSelectedManId('');
    updateQuarteto(next);
  };

  const removeQuartetWoman = (id) => {
    const next = structuredClone(state.quarteto);
    next.womenQueue = next.womenQueue.filter((w) => w.id !== id);
    updateQuarteto(next);
  };

  const confirmQuartetCall = () => {
    const next = formQuartetFromSelection(state.quarteto, selectedManId || null);
    setSelectedManId('');
    updateQuarteto(next);
  };

  const needsDuplaSlot = !state.duplas.teamA || !state.duplas.teamB;
  const needsQuartetSlot = !state.quarteto.teamA || !state.quarteto.teamB;

  const firstDuplaPlayer = state.duplas.playersList[0] || null;
  const firstQuartetWoman = state.quarteto.womenQueue[0] || null;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-12">
      {/* Cabeçalho */}
      <header className="border-b border-amber-500/30 bg-neutral-900/90 sticky top-0 z-20 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-neutral-950 font-black flex items-center justify-center">
              EV
            </div>
            <div>
              <h1 className="font-extrabold tracking-wide text-amber-400 leading-none">
                ELITE VÔLEI
              </h1>
              <span className="text-[11px] text-neutral-400">Controle de Quadras ao Vivo</span>
            </div>
          </div>

          <div className="flex gap-1.5 text-xs">
            <button
              onClick={() => handleSwitchRole('public')}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                role === 'public'
                  ? 'bg-amber-500 text-neutral-950'
                  : 'bg-neutral-800 text-neutral-300'
              }`}
            >
              Ao Vivo
            </button>
            <button
              onClick={() => handleSwitchRole('adm_duplas')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 ${
                role === 'adm_duplas'
                  ? 'bg-amber-500 text-neutral-950'
                  : 'bg-neutral-800 text-neutral-300'
              }`}
            >
              <Lock className="w-3 h-3" /> ADM Duplas
            </button>
            <button
              onClick={() => handleSwitchRole('adm_quarteto')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 ${
                role === 'adm_quarteto'
                  ? 'bg-amber-500 text-neutral-950'
                  : 'bg-neutral-800 text-neutral-300'
              }`}
            >
              <Lock className="w-3 h-3" /> ADM Maria (4x4)
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-6">
        {conflicts.length > 0 && (
          <div className="bg-amber-500/15 border border-amber-400/50 rounded-xl p-3 flex items-center gap-3 text-amber-300 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400" />
            <div>
              <strong>Atenção de Quadra:</strong>{' '}
              <span className="underline">{conflicts.join(', ')}</span> está em jogo agora e está
              na frente na lista da outra quadra!
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-6">
          {/* ==================== QUADRA 1: DUPLAS ==================== */}
          <section className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <h2 className="font-bold text-amber-400 flex items-center gap-2">
                <Trophy className="w-4 h-4" /> QUADRA 1 — DUPLAS (2x2)
              </h2>
              <span className="text-xs text-neutral-400">Máx. 2 vitórias</span>
            </div>

            {/* Em Quadra */}
            <div className="grid grid-cols-2 gap-3">
              {['A', 'B'].map((side) => {
                const pair = side === 'A' ? state.duplas.teamA : state.duplas.teamB;
                return (
                  <div
                    key={side}
                    className="bg-neutral-950 border border-amber-500/30 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex justify-between items-center text-[11px] text-amber-400 font-bold">
                      <span>DUPLA {side}</span>
                      <span>{pair ? `${pair.streak}/2 vitórias` : 'Vaga aberta'}</span>
                    </div>
                    <p className="font-semibold text-sm min-h-[40px]">
                      {pair ? `${pair.p1} & ${pair.p2}` : 'Aguardando chamada...'}
                    </p>
                    {role === 'adm_duplas' && pair && (
                      <button
                        onClick={() => updateDuplas(resolveDuplasMatch(state.duplas, side))}
                        className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs"
                      >
                        Vitória Dupla {side}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Status A Volta */}
            {state.duplas.volta.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3 space-y-1.5">
                <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" /> NA VOLTA (2 Vitórias Seguidas)
                </div>
                {state.duplas.volta.map((v, idx) => (
                  <div key={idx} className="flex justify-between text-xs">
                    <span>
                      {v.pair.p1} & {v.pair.p2}
                    </span>
                    <span className="font-semibold text-amber-300">
                      {v.status === 'resting' ? 'Descansando 1 jogo' : 'ENTRA NA PRÓXIMA!'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Painel de Chamada: 1º da lista escolhe qualquer um */}
            {role === 'adm_duplas' && needsDuplaSlot && state.duplas.playersList.length >= 2 && (
              <div className="bg-amber-500/10 border border-amber-400/40 rounded-xl p-3 space-y-2">
                <div className="text-xs font-bold text-amber-400">
                  Vez de: <span className="text-white">{firstDuplaPlayer.name}</span> (#1 da lista)
                </div>
                <div className="flex gap-2">
                  <select
                    value={selectedDuplaPartner}
                    onChange={(e) => setSelectedDuplaPartner(e.target.value)}
                    className="w-full bg-neutral-950 border border-amber-500/40 rounded-lg px-2 py-1.5 text-xs"
                  >
                    <option value="">Escolha qualquer parceiro(a) da lista...</option>
                    {state.duplas.playersList.slice(1).map((p, idx) => (
                      <option key={p.id} value={p.id}>
                        #{idx + 2} — {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={!selectedDuplaPartner}
                    onClick={confirmDuplaCall}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 disabled:opacity-40 text-neutral-950 font-bold text-xs shrink-0 flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Entrar
                  </button>
                </div>
              </div>
            )}

            {/* Cadastro na lista de Duplas */}
            {role === 'adm_duplas' && (
              <form onSubmit={addDuplaPlayer} className="flex gap-2">
                <input
                  value={duplaNameInput}
                  onChange={(e) => setDuplaNameInput(e.target.value)}
                  placeholder="Adicionar jogador na lista de Duplas"
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button className="px-3 py-1.5 rounded-lg bg-amber-500 text-neutral-950 font-bold text-xs shrink-0">
                  + Lista
                </button>
              </form>
            )}

            {/* Lista Completa (Quem está na frente) */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-neutral-400 uppercase">
                Lista de Espera — Duplas ({state.duplas.playersList.length})
              </h3>
              {state.duplas.playersList.length === 0 ? (
                <p className="text-xs text-neutral-500">Ninguém na lista no momento.</p>
              ) : (
                state.duplas.playersList.map((player, idx) => (
                  <div
                    key={player.id}
                    className={`rounded-lg px-3 py-2 flex items-center justify-between text-xs border ${
                      idx === 0
                        ? 'bg-amber-500/15 border-amber-500/50'
                        : 'bg-neutral-950 border-neutral-800'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-bold">#{idx + 1}</span>
                      <span className="font-medium">{player.name}</span>
                      {idx === 0 && (
                        <span className="text-[10px] bg-amber-500 text-neutral-950 font-bold px-1.5 py-0.5 rounded">
                          ESCOLHE PARCEIRO
                        </span>
                      )}
                      <span className="text-neutral-500">({player.games}j)</span>
                    </div>
                    {role === 'adm_duplas' && (
                      <button
                        title="Remover da lista"
                        onClick={() => removeDuplaPlayer(player.id)}
                        className="p-1 text-neutral-400 hover:text-red-400 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* ==================== QUADRA 2: QUARTETO MISTO ==================== */}
          <section className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <h2 className="font-bold text-amber-400 flex items-center gap-2">
                <Users className="w-4 h-4" /> QUADRA 2 — QUARTETO (3H + 1M)
              </h2>
              <span className="text-xs text-neutral-400">ADM: Maria</span>
            </div>

            {/* Em Quadra */}
            <div className="grid grid-cols-2 gap-3">
              {['A', 'B'].map((side) => {
                const team = side === 'A' ? state.quarteto.teamA : state.quarteto.teamB;
                return (
                  <div
                    key={side}
                    className="bg-neutral-950 border border-amber-500/30 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex justify-between items-center text-[11px] text-amber-400 font-bold">
                      <span>QUARTETO {side}</span>
                      <span>{team ? `${team.streak}/2 vitórias` : 'Vaga aberta'}</span>
                    </div>
                    {team ? (
                      <div className="text-xs space-y-0.5 min-h-[56px]">
                        <p className="text-neutral-200">{team.men.join(', ')}</p>
                        <p className="text-amber-300 font-semibold">
                          ♀ {team.woman}{' '}
                          {team.repeatedWoman && (
                            <span className="text-[10px] bg-amber-500/20 px-1 rounded">
                              (2ª seguida)
                            </span>
                          )}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-500 min-h-[56px]">
                        Aguardando mulher chamar...
                      </p>
                    )}

                    {role === 'adm_quarteto' && team && (
                      <button
                        onClick={() => updateQuarteto(resolveQuartetoMatch(state.quarteto, side))}
                        className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs"
                      >
                        Vitória Quarteto {side}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Status A Volta Quarteto */}
            {state.quarteto.volta.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3 space-y-1.5">
                <div className="text-xs font-bold text-amber-400">
                  NA VOLTA — QUARTETO (2 Vitórias)
                </div>
                {state.quarteto.volta.map((v, idx) => (
                  <div key={idx} className="flex justify-between text-xs">
                    <span>
                      {v.team.men.join(', ')} + ♀ {v.team.woman}
                    </span>
                    <span className="font-semibold text-amber-300">
                      {v.status === 'resting' ? 'Descansando 1 jogo' : 'ENTRA NA PRÓXIMA!'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Painel de Chamada: 1ª mulher escolhe 1 homem, outros 2 vêm pela ordem */}
            {role === 'adm_quarteto' && needsQuartetSlot && state.quarteto.menQueue.length >= 3 && (
              <div className="bg-amber-500/10 border border-amber-400/40 rounded-xl p-3 space-y-2">
                <div className="text-xs font-bold text-amber-400">
                  Mulher que chama:{' '}
                  <span className="text-white">
                    {firstQuartetWoman
                      ? `${firstQuartetWoman.name} (#1)`
                      : `${state.quarteto.lastWomenOnCourt[0] || 'Nenhuma'} (repetição)`}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-300">
                  Ela escolhe <strong>1 homem</strong>; os outros <strong>2</strong> entram pela
                  ordem da lista.
                </p>
                <div className="flex gap-2">
                  <select
                    value={selectedManId}
                    onChange={(e) => setSelectedManId(e.target.value)}
                    className="w-full bg-neutral-950 border border-amber-500/40 rounded-lg px-2 py-1.5 text-xs"
                  >
                    <option value="">Usar os 3 primeiros da fila (sem escolha)</option>
                    {state.quarteto.menQueue.map((m, idx) => (
                      <option key={m.id} value={m.id}>
                        #{idx + 1} — {m.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={confirmQuartetCall}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-neutral-950 font-bold text-xs shrink-0 flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Entrar
                  </button>
                </div>
              </div>
            )}

            {/* Cadastro ADM Maria */}
            {role === 'adm_quarteto' && (
              <form onSubmit={addQuartetPlayer} className="flex gap-2">
                <input
                  value={playerNameInput}
                  onChange={(e) => setPlayerNameInput(e.target.value)}
                  placeholder="Nome do atleta"
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <select
                  value={playerGenderInput}
                  onChange={(e) => setPlayerGenderInput(e.target.value)}
                  className="bg-neutral-950 border border-neutral-700 rounded-lg px-2 py-1.5 text-xs"
                >
                  <option value="M">Homem</option>
                  <option value="F">Mulher</option>
                </select>
                <button className="px-3 py-1.5 rounded-lg bg-amber-500 text-neutral-950 font-bold text-xs shrink-0">
                  + Fila
                </button>
              </form>
            )}

            {/* Listas Separadas (quem está na frente) */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-1.5">
                <h4 className="font-bold text-neutral-400">
                  Lista Homens ({state.quarteto.menQueue.length})
                </h4>
                {state.quarteto.menQueue.map((m, i) => (
                  <div key={m.id} className="flex items-center justify-between gap-1">
                    <span className={i < 2 ? 'text-amber-300 font-semibold' : ''}>
                      #{i + 1} {m.name}
                    </span>
                    {role === 'adm_quarteto' && (
                      <button
                        title="Remover homem da lista"
                        onClick={() => removeQuartetMan(m.id)}
                        className="text-neutral-500 hover:text-red-400 p-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-1.5">
                <h4 className="font-bold text-neutral-400">
                  Lista Mulheres ({state.quarteto.womenQueue.length})
                </h4>
                {state.quarteto.womenQueue.length === 0 ? (
                  <p className="text-[11px] text-amber-400/80">
                    Fila vazia (mulher em quadra pode repetir)
                  </p>
                ) : (
                  state.quarteto.womenQueue.map((w, i) => (
                    <div key={w.id} className="flex items-center justify-between gap-1">
                      <span className={i === 0 ? 'text-amber-300 font-semibold' : ''}>
                        #{i + 1} {w.name}
                      </span>
                      {role === 'adm_quarteto' && (
                        <button
                          title="Remover mulher da lista"
                          onClick={() => removeQuartetWoman(w.id)}
                          className="text-neutral-500 hover:text-red-400 p-0.5"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
