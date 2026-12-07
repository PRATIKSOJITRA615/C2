import { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_NOTIF_SETTINGS } from './notifications.js';

const Ctx = createContext();
const KEY = 'finhub-data-v1';
const init = {
  people: [{ id: 'me', name: 'You' }],
  groups: [],
  expenses: [],
  settlements: [],
  ledger: [],
  birthdays: [],
  notes: [],
  workLogs: [],
  notifSettings: DEFAULT_NOTIF_SETTINGS,
};
export const uid = () => Math.random().toString(36).slice(2, 9);

export function Provider({ children }) {
  const [s, setS] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      return {
        ...init,
        ...saved,
        people: (saved.people && saved.people.length > 0) ? saved.people : init.people,
        notifSettings: { ...DEFAULT_NOTIF_SETTINGS, ...(saved.notifSettings || {}) },
      };
    } catch {
      return init;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {}
  }, [s]);

  const add = (k, item) => setS(p => ({ ...p, [k]: [{ id: uid(), ...item }, ...(p[k] || [])] }));
  const upd = (k, id, patch) => setS(p => ({ ...p, [k]: (p[k] || []).map(x => (x.id === id ? { ...x, ...patch } : x)) }));
  const del = (k, id) => setS(p => ({ ...p, [k]: (p[k] || []).filter(x => x.id !== id) }));
  const setNotifSettings = patch => setS(p => ({ ...p, notifSettings: { ...p.notifSettings, ...patch } }));
  const batch = fn => setS(p => fn(p));

  return <Ctx.Provider value={{ s, add, upd, del, setNotifSettings, batch }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
