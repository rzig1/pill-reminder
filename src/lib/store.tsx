import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';

import { logKey } from './dates';
import type { DoseLog, DoseStatus, Medication } from './types';

const MEDS_KEY = 'pillreminder.meds';
const LOGS_KEY = 'pillreminder.logs';
/** Logs older than this are pruned on load. */
const LOG_RETENTION_DAYS = 90;

type State = {
  ready: boolean;
  meds: Medication[];
  logs: Record<string, DoseLog>;
};

type Action =
  | { type: 'loaded'; meds: Medication[]; logs: Record<string, DoseLog> }
  | { type: 'saveMed'; med: Medication }
  | { type: 'deleteMed'; id: string }
  | { type: 'dose'; medId: string; date: string; time: string; status: DoseStatus | null; at: number };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'loaded':
      return { ready: true, meds: action.meds, logs: action.logs };

    case 'saveMed': {
      const i = state.meds.findIndex((m) => m.id === action.med.id);
      const meds = i === -1 ? [...state.meds, action.med] : state.meds.map((m, j) => (j === i ? action.med : m));
      return { ...state, meds };
    }

    case 'deleteMed':
      return {
        ...state,
        meds: state.meds.filter((m) => m.id !== action.id),
        logs: Object.fromEntries(Object.entries(state.logs).filter(([, v]) => v.medId !== action.id)),
      };

    case 'dose': {
      const { medId, date, time, status, at } = action;
      const key = logKey(medId, date, time);
      const before = state.logs[key]?.status ?? null;
      if (before === status) return state;

      const logs = { ...state.logs };
      if (status === null) delete logs[key];
      else logs[key] = { medId, date, time, status, at };

      // Keep the stock count in step with doses taken.
      const delta = (before === 'taken' ? 1 : 0) - (status === 'taken' ? 1 : 0);
      const meds =
        delta === 0
          ? state.meds
          : state.meds.map((m) =>
              m.id === medId && m.stock !== null ? { ...m, stock: Math.max(0, m.stock + delta * m.quantity) } : m,
            );
      return { ...state, meds, logs };
    }
  }
}

type StoreValue = State & {
  getMed: (id: string) => Medication | undefined;
  saveMed: (med: Medication) => void;
  deleteMed: (id: string) => void;
  /** Pass null to clear the dose back to pending. */
  setDoseStatus: (medId: string, date: string, time: string, status: DoseStatus | null) => void;
};

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, { ready: false, meds: [], logs: {} });
  const { ready, meds, logs } = state;

  useEffect(() => {
    (async () => {
      let meds: Medication[] = [];
      let logs: Record<string, DoseLog> = {};
      try {
        const [m, l] = await AsyncStorage.multiGet([MEDS_KEY, LOGS_KEY]);
        if (m[1]) meds = JSON.parse(m[1]);
        if (l[1]) {
          const all: Record<string, DoseLog> = JSON.parse(l[1]);
          const cutoff = Date.now() - LOG_RETENTION_DAYS * 86_400_000;
          logs = Object.fromEntries(Object.entries(all).filter(([, v]) => v.at >= cutoff));
        }
      } catch (e) {
        console.warn('Failed to load data', e);
      }
      dispatch({ type: 'loaded', meds, logs });
    })();
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(MEDS_KEY, JSON.stringify(meds)).catch(() => {});
  }, [ready, meds]);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs)).catch(() => {});
  }, [ready, logs]);

  const getMed = useCallback((id: string) => meds.find((m) => m.id === id), [meds]);
  const saveMed = useCallback((med: Medication) => dispatch({ type: 'saveMed', med }), []);
  const deleteMed = useCallback((id: string) => dispatch({ type: 'deleteMed', id }), []);
  const setDoseStatus = useCallback(
    (medId: string, date: string, time: string, status: DoseStatus | null) =>
      dispatch({ type: 'dose', medId, date, time, status, at: Date.now() }),
    [],
  );

  const value = useMemo(
    () => ({ ready, meds, logs, getMed, saveMed, deleteMed, setDoseStatus }),
    [ready, meds, logs, getMed, saveMed, deleteMed, setDoseStatus],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
