'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { festiveState, type Festive } from './festiveDate';

export { festiveState, msToNewYear, lagosParts, type Festive } from './festiveDate';

/**
 * Whether the season is on, decided by the root layout for each request (Lagos date plus the `?festive` override that
 * the proxy forwards). Read during server rendering, so the hero's portrait is right in the first HTML.
 */
const SeasonContext = createContext(false);

export function FestiveProvider({ on, children }: { on: boolean; children: ReactNode }) {
  return <SeasonContext.Provider value={on}>{children}</SeasonContext.Provider>;
}

export function useSeason() {
  return useContext(SeasonContext);
}

/** Null on the server and the first client render, so nothing festive causes a hydration mismatch. */
export function useFestive(): Festive | null {
  const [state, setState] = useState<Festive | null>(null);
  useEffect(() => {
    const read = () => setState(festiveState(new Date(), location.search));
    read();
    const id = window.setInterval(read, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return state;
}
