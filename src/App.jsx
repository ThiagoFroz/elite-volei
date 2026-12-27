import React, { useEffect, useMemo, useState } from 'react';
import { Trophy, Users, AlertTriangle, Lock, RotateCcw, UserPlus, UserMinus } from 'lucide-react';
import {
  resolveDuplasMatch,
  handlePartnerLeft,
  pairTwoAvulsos,
  resolveQuartetoMatch,
  buildNextQuartetTeam,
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
  const [role, setRole] = useState('public'); // 'public' | 'adm_duplas' | 'adm_quarteto'
  const [p1Input, setP1Input] = useState('');
  const [p2Input, setP2Input] = useState('');
  const [playerNameInput, setPlayerNameInput] = useState('');
  const [playerGenderInput, setPlayerGenderInput] = useState('M');

  useEffect(() => {
    loadInitialCourtState().then(setState);
    const unsubscribe = subscribeToCourts((courtId, payload) => {
      setState((prev) => (prev ? { ...prev, [courtId]: payload } : prev));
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

  // Ações ADM Duplas
  const addPair = (e) => {
    e.preventDefault();
    if (!p1Input.trim() || !p2Input.trim()) return;
    const next = structuredClone(state.duplas);
    const newPair = {
      id: crypto.randomUUID(),
      p1: p1Input.trim(),
      p2: p2Input.trim(),
      streak: 0,
      games: 0,
      waitRounds: 0,
    };

    if (!next.teamA) next.teamA = newPair;
    else if (!next.teamB) next.teamB = newPair;
    else next.queue.push(newPair);

    setP1Input('');
    setP2Input('');
    updateDuplas(next);
  };

  // Ações ADM Quarteto (Maria)
  const addQuartetPlayer = (e) => {
    e.preventDefault();
    if (!playerNameInput.trim()) return;
    const next = structuredClone(state.quarteto);
    const entry = {
      id: crypto.randomUUID(),
      name: playerNameInput.trim(),
      games: 0,
      waitRounds: 0,
      joinedAt: Date.now(),
    };

    if (playerGenderInput === 'M') next.menQueue.push(entry);
    else next.womenQueue.push(entry);

    if (!next.teamA) {
      const built = buildNextQuartetTeam(next);
      if (built.team) next.teamA = built.team;
    }
    if (!next.teamB) {
      const built = buildNextQuartetTeam(next);
      if (built.team) next.teamB = built.team;
    }

    setPlayerNameInput('');
    updateQuarteto(next);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-12">
      {/* Cabeçalho Elite */}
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
        {/* Banner de Alerta de Trânsito entre Quadras */}
        {conflicts.length > 0 && (
          <div className="bg-amber-500/15 border border-amber-400/50 rounded-xl p-3 flex items-center gap-3 text-amber-300 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400" />
            <div>
              <strong>Atenção de Quadra:</strong>{' '}
              <span className="underline">{conflicts.join(', ')}</span> está em jogo agora e já é
              o(a) próximo(a) na outra quadra!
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
                      <span>{pair ? `${pair.streak}/2 vitórias` : '-'}</span>
                    </div>
                    <p className="font-semibold text-sm min-h-[40px]">
                      {pair ? `${pair.p1} & ${pair.p2}` : 'Aguardando dupla...'}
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

            {/* Cadastro ADM Duplas */}
            {role === 'adm_duplas' && (
              <form onSubmit={addPair} className="flex gap-2">
                <input
                  value={p1Input}
                  onChange={(e) => setP1Input(e.target.value)}
                  placeholder="Jogador 1"
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <input
                  value={p2Input}
                  onChange={(e) => setP2Input(e.target.value)}
                  placeholder="Jogador 2"
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button className="px-3 py-1.5 rounded-lg bg-amber-500 text-neutral-950 font-bold text-xs shrink-0">
                  + Fila
                </button>
              </form>
            )}

            {/* Fila de Duplas */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-neutral-400 uppercase">
                Próximas Duplas ({state.duplas.queue.length})
              </h3>
              {state.duplas.queue.map((pair, idx) => (
                <div
                  key={pair.id}
                  className="bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="text-amber-400 font-bold mr-2">#{idx + 1}</span>
                    <span className="font-medium">
                      {pair.p1} & {pair.p2}
                    </span>
                    <span className="text-neutral-500 ml-2">({pair.games} jogos)</span>
                  </div>
                  {role === 'adm_duplas' && (
                    <div className="flex gap-1">
                      <button
                        title={`${pair.p1} saiu (manter ${pair.p2} como avulso)`}
                        onClick={() =>
                          updateDuplas(handlePartnerLeft(state.duplas, pair.id, pair.p2))
                        }
                        className="px-2 py-1 bg-neutral-800 hover:bg-red-950 text-neutral-300 rounded text-[11px]"
                      >
                        <UserMinus className="w-3 h-3 inline" /> {pair.p1}
                      </button>
                      <button
                        title={`${pair.p2} saiu (manter ${pair.p1} como avulso)`}
                        onClick={() =>
                          updateDuplas(handlePartnerLeft(state.duplas, pair.id, pair.p1))
                        }
                        className="px-2 py-1 bg-neutral-800 hover:bg-red-950 text-neutral-300 rounded text-[11px]"
                      >
                        <UserMinus className="w-3 h-3 inline" /> {pair.p2}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Avulsos com Prioridade */}
            {state.duplas.avulsos.length > 0 && (
              <div className="border-t border-neutral-800 pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400">
                    Avulsos (Parceiro saiu)
                  </span>
                  {role === 'adm_duplas' && state.duplas.avulsos.length >= 2 && (
                    <button
                      onClick={() =>
                        updateDuplas(
                          pairTwoAvulsos(
                            state.duplas,
                            state.duplas.avulsos[0].id,
                            state.duplas.avulsos[1].id
                          )
                        )
                      }
                      className="text-[11px] bg-amber-500 text-neutral-950 font-bold px-2 py-1 rounded flex items-center gap-1"
                    >
                      <UserPlus className="w-3 h-3" /> Juntar 2 primeiros
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {state.duplas.avulsos.map((a) => (
                    <span
                      key={a.id}
                      className="text-xs bg-neutral-800 border border-amber-500/30 px-2.5 py-1 rounded-full"
                    >
                      {a.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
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
                      <span>{team ? `${team.streak}/2 vitórias` : '-'}</span>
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
                        Aguardando 3H + 1M...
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

            {/* Filas Separadas H e M */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-1.5">
                <h4 className="font-bold text-neutral-400">
                  Fila Homens ({state.quarteto.menQueue.length})
                </h4>
                {state.quarteto.menQueue.map((m, i) => (
                  <div key={m.id} className="flex justify-between">
                    <span className={i < 3 ? 'text-amber-300 font-semibold' : ''}>
                      #{i + 1} {m.name}
                    </span>
                    <span className="text-neutral-500">{m.games}j</span>
                  </div>
                ))}
              </div>

              <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-1.5">
                <h4 className="font-bold text-neutral-400">
                  Fila Mulheres ({state.quarteto.womenQueue.length})
                </h4>
                {state.quarteto.womenQueue.length === 0 ? (
                  <p className="text-[11px] text-amber-400/80">
                    Fila vazia (mulher em quadra pode repetir)
                  </p>
                ) : (
                  state.quarteto.womenQueue.map((w, i) => (
                    <div key={w.id} className="flex justify-between">
                      <span className={i === 0 ? 'text-amber-300 font-semibold' : ''}>
                        #{i + 1} {w.name}
                      </span>
                      <span className="text-neutral-500">{w.games}j</span>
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
