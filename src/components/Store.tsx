'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { runMatching } from '@/lib/matching';
import { demoLookup, startingState } from '@/lib/seed';
import { RuleError, type State } from '@/lib/types';

const KEY = 'safe-record-matching.v1';
/** Who the demo signs things as. A real one would use the signed-in person. */
export const ME = 'You (demo)';

type Store = {
  state: State;
  message: string;
  /** An account was just freed, so whoever it belongs to can have it. */
  freed: boolean;
  act: (change: (s: State, at: string) => State, said: string, frees?: boolean) => void;
  run: () => void;
  hush: () => void;
  reset: () => void;
};
const Ctx = createContext<Store | null>(null);

function load(): State {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null;
    if (kept?.customers?.length && kept.links && kept.events) return kept;
  } catch { /* blocked or damaged: start fresh */ }
  return startingState(new Date().toISOString());
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const [message, setMessage] = useState('');
  const [freed, setFreed] = useState(false);
  useEffect(() => setState(load()), []);
  useEffect(() => {
    if (!state) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* still works, just not after a reload */ }
  }, [state]);

  const act = useCallback<Store['act']>((change, said, frees = false) => {
    if (!state) return;
    try {
      setState(change(state, new Date().toISOString()));
      setMessage(said);
      setFreed(frees);
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      setMessage(e.message);
    }
  }, [state]);

  const run = useCallback(() => {
    if (!state) return;
    const next = runMatching(state, demoLookup(state.accounts), new Date().toISOString());
    const made = next.links.length - state.links.length, waiting = Object.keys(next.waiting).length;
    setState(next);
    setFreed(false);
    setMessage(`${made} linked by exact ID. ${waiting ? `${waiting} lookups failed and will be tried again.` : 'No lookups are waiting.'}`);
  }, [state]);

  const reset = useCallback(() => { setState(startingState(new Date().toISOString())); setMessage('The demo is back to the start.'); setFreed(false); }, []);

  const hush = useCallback(() => { setMessage(''); setFreed(false); }, []);

  if (!state) return <main className="loading"><h1>Safe Record Matching</h1><p>Loading the demo data</p></main>;
  return <Ctx.Provider value={{ state, message, freed, act, run, hush, reset }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore needs StoreProvider above it');
  return s;
}
