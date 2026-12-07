import { useEffect, useState } from 'react';
import { Users, BookOpen, Cake, CalendarDays, StickyNote } from 'lucide-react';
import Splits from './Splits.jsx';
import Ledger from './Ledger.jsx';
import Birthdays from './Birthdays.jsx';
import WorkCalendar from './WorkCalendar.jsx';
import Notes from './Notes.jsx';
import { useStore } from './store.jsx';
import { daysTo } from './lib.js';
import { onNotificationTap, syncOccasionNotifications } from './notifications.js';

const TABS = [
  ['split', 'Split', Users, Splits],
  ['ledger', 'Ledger', BookOpen, Ledger],
  ['bday', 'Birthdays', Cake, Birthdays],
  ['work', 'Calendar', CalendarDays, WorkCalendar],
  ['notes', 'Notes', StickyNote, Notes],
];

export default function App() {
  const { s } = useStore();
  const [tab, setTab] = useState('split');
  const View = TABS.find(t => t[0] === tab)[3];

  const dueCount = s.birthdays.filter(b => b.date && daysTo(b.date) <= 1).length;

  useEffect(() => {
    syncOccasionNotifications(s.birthdays, s.notifSettings);
  }, [s.birthdays, s.notifSettings]);

  useEffect(() => {
    return onNotificationTap(extra => {
      if (extra?.tab) setTab(extra.tab);
    });
  }, []);

  return (
    <div className="mx-auto min-h-screen max-w-md bg-white">
      <main className="px-4 pb-28 pt-6" style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}>
        <View />
      </main>
      <nav
        className="fixed bottom-0 left-1/2 flex w-full max-w-md -translate-x-1/2 justify-around border-t border-gray-100 bg-white/95 pt-2 shadow-[0_-4px_16px_rgba(0,0,0,.05)] backdrop-blur"
        style={{ paddingBottom: 'max(.5rem, env(safe-area-inset-bottom))' }}
      >
        {TABS.map(([k, l, I]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`relative flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] transition ${
              tab === k ? 'font-semibold text-brand' : 'text-gray-400'
            }`}
          >
            <span className={`relative rounded-full px-3 py-1 transition ${tab === k ? 'bg-brand-soft' : ''}`}>
              <I size={20} />
              {k === 'bday' && dueCount > 0 && (
                <span className="absolute right-2 top-0.5 grid h-4 min-w-[1rem] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {dueCount}
                </span>
              )}
            </span>
            {l}
          </button>
        ))}
      </nav>
    </div>
  );
}
