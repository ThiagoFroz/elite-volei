import { createClient } from '@supabase/supabase-js';
import { createInitialState } from '../engine/volleyballEngine';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const STORAGE_KEY = 'elite_volei_state_v1';

export async function loadInitialCourtState() {
  if (!supabase) {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : createInitialState();
  }

  const { data } = await supabase.from('elite_state').select('*');
  const base = createInitialState();

  if (data && data.length > 0) {
    data.forEach((row) => {
      if (row.id === 'duplas') base.duplas = row.payload;
      if (row.id === 'quarteto') base.quarteto = row.payload;
    });
  }
  return base;
}

export async function saveCourtSlice(courtId, payload) {
  // Atualiza fallback local
  const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || createInitialState();
  current[courtId] = payload;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(current));

  if (!supabase) return;

  await supabase.from('elite_state').upsert({
    id: courtId,
    payload,
    updated_at: new Date().toISOString(),
  });
}

export function subscribeToCourts(onUpdate) {
  if (!supabase) return () => {};

  const channel = supabase
    .channel('elite-courts-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'elite_state' },
      (change) => {
        if (change.new?.id && change.new?.payload) {
          onUpdate(change.new.id, change.new.payload);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
