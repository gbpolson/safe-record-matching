'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { startingState } from '@/lib/seed';
import { RuleError, type State } from '@/lib/types';

const KEY = 'one-customer.v1';
/** Who the demo signs things as. A real one would use the signed-in person. */
export const ME = 'You (demo)';

type Store = {
  state: State;
  message: string;
  act: (change: (s: State, at: string) => State, said: string) => void;
  hush: () => void;
  reset: () => void;
};
const Ctx = createContext<Store | null>(null);

function load(): State {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null;
    if (kept?.customers?.length && kept.records && kept.links && kept.bookings) return kept;
  } catch { /* blocked or damaged: start fresh */ }
  return startingState(new Date().toISOString());
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const [message, setMessage] = useState('');
 useEffect(() => setState(load()), []);
  useEffect(() => {
    if (!state) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* still works, just not after a reload */ }
  }, [state]);

  const act = useCallback<Store['act']>((change, said) => {
    if (!state) return;
    try {
      setState(change(state, new Date().toISOString()));
      setMessage(said);
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      setMessage(e.message);
    }
  }, [state]);

  const reset = useCallback(() => { setState(startingState(new Date().toISOString())); setMessage('The demo is back to the start.'); }, []);

  const hush = useCallback(() => { setMessage(''); }, []);

  if (!state) return <main className="loading"><h1>One Customer, Five Systems</h1><p>Loading the demo data</p></main>;
  return <Ctx.Provider value={{ state, message, act, hush, reset }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore needs StoreProvider above it');
  return s;
}
