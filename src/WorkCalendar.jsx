import { useMemo, useState } from 'react';
import {
  Plus, ChevronLeft, ChevronRight, CalendarDays,
  CheckCircle2, Circle, Trash2, Edit3, Search, Briefcase
} from 'lucide-react';
import { useStore } from './store.jsx';
import { today } from './lib.js';
import { Modal, Empty, Head } from './ui.jsx';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WORK_TAGS = [
  { id: 'work', label: 'Work', badge: 'bg-orange-50 text-brand' },
  { id: 'meeting', label: 'Meeting', badge: 'bg-blue-50 text-blue-600' },
  { id: 'study', label: 'Study', badge: 'bg-purple-50 text-purple-600' },
  { id: 'personal', label: 'Personal', badge: 'bg-emerald-50 text-emerald-600' },
  { id: 'other', label: 'Other', badge: 'bg-gray-100 text-gray-600' },
];

const pad2 = n => String(n).padStart(2, '0');
const toIso = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;

function parseIso(iso) {
  const [y, m, d] = (iso || today()).split('-').map(Number);
  return { y, m: m - 1, d };
}

function formatDateHeading(iso, todayIso) {
  const { y, m, d } = parseIso(iso);
  const dt = new Date(y, m, d);
  const label = dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return iso === todayIso ? `Today · ${label}` : label;
}

function buildMonthCells(year, month) {
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstDow; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ day, iso: toIso(year, month, day) });
  }
  return cells;
}

export default function WorkCalendar() {
  const { s, add, upd, del } = useStore();
  const todayIso = today();
  const initial = parseIso(todayIso);

  const [view, setView] = useState('calendar'); // 'calendar' | 'history'
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [cursor, setCursor] = useState({ y: initial.y, m: initial.m });
  const [query, setQuery] = useState('');
  const [modalItem, setModalItem] = useState(null); // null | { mode: 'add', date } | { mode: 'edit', item }

  const logs = s.workLogs || [];

  const logsByDate = useMemo(() => {
    const map = {};
    logs.forEach(item => {
      if (!item.date) return;
      if (!map[item.date]) map[item.date] = [];
      map[item.date].push(item);
    });
    return map;
  }, [logs]);

  const monthPrefix = `${cursor.y}-${pad2(cursor.m + 1)}-`;
  const monthStats = useMemo(() => {
    let entries = 0;
    const activeDays = new Set();
    logs.forEach(item => {
      if (item.date && item.date.startsWith(monthPrefix)) {
        entries += 1;
        activeDays.add(item.date);
      }
    });
    return { entries, days: activeDays.size };
  }, [logs, monthPrefix]);

  const cells = useMemo(() => buildMonthCells(cursor.y, cursor.m), [cursor.y, cursor.m]);

  const selectedLogs = logsByDate[selectedDate] || [];

  const allSortedLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...logs]
      .filter(item => {
        if (!q) return true;
        const tagLabel = WORK_TAGS.find(t => t.id === item.tag)?.label || '';
        return (
          (item.title || '').toLowerCase().includes(q) ||
          (item.details || '').toLowerCase().includes(q) ||
          (item.date || '').includes(q) ||
          tagLabel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [logs, query]);

  const shiftMonth = delta => {
    setCursor(prev => {
      let m = prev.m + delta;
      let y = prev.y;
      if (m < 0) {
        m = 11;
        y -= 1;
      } else if (m > 11) {
        m = 0;
        y += 1;
      }
      return { y, m };
    });
  };

  const jumpToDate = iso => {
    const parsed = parseIso(iso);
    setSelectedDate(iso);
    setCursor({ y: parsed.y, m: parsed.m });
    setView('calendar');
  };

  const isCurrentMonthAndToday =
    cursor.y === initial.y && cursor.m === initial.m && selectedDate === todayIso;

  return (
    <div>
      <Head
        title="Work Calendar"
        action={
          <button
            className="btn shrink-0"
            onClick={() => setModalItem({ mode: 'add', date: selectedDate })}
          >
            <Plus size={16} className="inline" /> Work
          </button>
        }
      />

      {/* View Switcher */}
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-gray-100 p-1 text-xs font-semibold">
        <button
          onClick={() => setView('calendar')}
          className={`rounded-lg py-2 transition ${
            view === 'calendar' ? 'bg-white text-brand shadow-sm' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          Calendar
        </button>
        <button
          onClick={() => setView('history')}
          className={`rounded-lg py-2 transition ${
            view === 'history' ? 'bg-white text-brand shadow-sm' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          All Work ({logs.length})
        </button>
      </div>

      {view === 'calendar' ? (
        <>
          {/* Monthly Calendar Card */}
          <div className="card mb-4 !p-3.5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="btn-ghost !p-2"
              >
                <ChevronLeft size={16} />
              </button>

              <div className="text-center">
                <p className="text-sm font-bold text-gray-900">
                  {MONTHS[cursor.m]} {cursor.y}
                </p>
                <p className="text-[11px] text-gray-400">
                  {monthStats.entries === 0
                    ? 'No work logged this month'
                    : `${monthStats.entries} work${monthStats.entries === 1 ? '' : 's'} across ${monthStats.days} day${monthStats.days === 1 ? '' : 's'}`}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {!isCurrentMonthAndToday && (
                  <button
                    type="button"
                    onClick={() => jumpToDate(todayIso)}
                    className="rounded-lg bg-brand-soft px-2 py-1 text-[11px] font-semibold text-brand"
                  >
                    Today
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => shiftMonth(1)}
                  className="btn-ghost !p-2"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-gray-400">
              {WEEKDAYS.map(w => (
                <span key={w} className="py-1">
                  {w}
                </span>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-1">
              {cells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} className="h-11" />;
                const dayLogs = logsByDate[cell.iso] || [];
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayIso;
                const hasWork = dayLogs.length > 0;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso)}
                    className={`relative flex h-11 flex-col items-center justify-center rounded-xl text-sm transition active:scale-95 ${
                      isSelected
                        ? 'bg-brand font-bold text-white shadow-sm'
                        : isToday
                        ? 'bg-brand-soft/70 font-semibold text-brand ring-1 ring-brand/40'
                        : hasWork
                        ? 'bg-gray-50 font-semibold text-gray-900 hover:bg-gray-100'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <span className="leading-none">{cell.day}</span>
                    {hasWork && (
                      <span
                        className={`mt-1 flex items-center gap-0.5 text-[9px] font-bold leading-none ${
                          isSelected ? 'text-white/95' : 'text-brand'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-white' : 'bg-brand'
                          }`}
                        />
                        {dayLogs.length > 1 && <span>{dayLogs.length}</span>}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date Section */}
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-gray-800">
                {formatDateHeading(selectedDate, todayIso)}
              </h2>
              <p className="text-xs text-gray-400">
                {selectedLogs.length === 0
                  ? 'Nothing logged on this date'
                  : `${selectedLogs.length} work item${selectedLogs.length === 1 ? '' : 's'} recorded`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalItem({ mode: 'add', date: selectedDate })}
              className="btn-ghost shrink-0 !px-3 !py-1.5 text-xs font-semibold text-brand hover:border-brand"
            >
              <Plus size={14} className="mr-0.5 inline" /> Add for date
            </button>
          </div>

          {selectedLogs.length === 0 ? (
            <div className="card py-7 text-center">
              <CalendarDays size={28} className="mx-auto mb-2 text-gray-300" />
              <p className="text-sm font-semibold text-gray-700">No work recorded for this day</p>
              <p className="mt-0.5 mb-3 text-xs text-gray-400">
                Write down what you worked on so you can track it by date.
              </p>
              <button
                type="button"
                className="btn !py-2 text-xs"
                onClick={() => setModalItem({ mode: 'add', date: selectedDate })}
              >
                Add daily work
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {selectedLogs.map(item => (
                <WorkItemCard
                  key={item.id}
                  item={item}
                  onToggleDone={() => upd('workLogs', item.id, { done: item.done === false })}
                  onEdit={() => setModalItem({ mode: 'edit', item })}
                  onDelete={() => del('workLogs', item.id)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        /* All Work / Search History Tab */
        <div>
          <div className="relative mb-3">
            <Search size={16} className="absolute left-3 top-3 text-gray-400" />
            <input
              className="inp !pl-9"
              placeholder="Search work, notes, tag, or YYYY-MM-DD…"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>

          {allSortedLogs.length === 0 ? (
            <Empty
              t={
                logs.length === 0
                  ? 'No daily work recorded yet. Tap + Work to add your first entry.'
                  : 'No work entries match your search.'
              }
            />
          ) : (
            <div className="space-y-2">
              {allSortedLogs.map(item => (
                <WorkItemCard
                  key={item.id}
                  item={item}
                  dateLabel={formatDateHeading(item.date, todayIso)}
                  onOpenDate={() => jumpToDate(item.date)}
                  onToggleDone={() => upd('workLogs', item.id, { done: item.done === false })}
                  onEdit={() => setModalItem({ mode: 'edit', item })}
                  onDelete={() => del('workLogs', item.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {modalItem && (
        <WorkModal
          initialDate={modalItem.mode === 'add' ? modalItem.date : modalItem.item.date}
          editItem={modalItem.mode === 'edit' ? modalItem.item : null}
          onClose={() => setModalItem(null)}
          onSave={payload => {
            if (modalItem.mode === 'edit') {
              upd('workLogs', modalItem.item.id, payload);
            } else {
              add('workLogs', payload);
            }
            const parsed = parseIso(payload.date);
            setSelectedDate(payload.date);
            setCursor({ y: parsed.y, m: parsed.m });
            setModalItem(null);
          }}
        />
      )}
    </div>
  );
}

function WorkItemCard({ item, dateLabel, onOpenDate, onToggleDone, onEdit, onDelete }) {
  const tag = WORK_TAGS.find(t => t.id === item.tag) || WORK_TAGS[0];
  const isDone = item.done !== false;

  return (
    <div className="card !p-3.5">
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={onToggleDone}
          aria-label={isDone ? 'Mark as pending' : 'Mark as completed'}
          className={`mt-0.5 shrink-0 transition ${
            isDone ? 'text-emerald-600' : 'text-gray-300 hover:text-brand'
          }`}
        >
          {isDone ? <CheckCircle2 size={20} /> : <Circle size={20} />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tag.badge}`}>
              {tag.label}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isDone ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {isDone ? 'Done' : 'In progress'}
            </span>
            {dateLabel && (
              <button
                type="button"
                onClick={onOpenDate}
                className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600 hover:text-brand"
              >
                {dateLabel}
              </button>
            )}
          </div>

          <p className="mt-1 break-words text-[15px] font-semibold leading-snug text-gray-900">
            {item.title}
          </p>

          {item.details && (
            <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-gray-500">
              {item.details}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="Edit work"
            onClick={onEdit}
            className="btn-ghost !p-1.5 text-gray-500 hover:text-brand"
          >
            <Edit3 size={14} />
          </button>
          <button
            type="button"
            aria-label="Delete work"
            onClick={() => {
              if (window.confirm('Delete this work entry?')) {
                onDelete();
              }
            }}
            className="p-1.5 text-gray-300 hover:text-red-500"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

function WorkModal({ initialDate, editItem, onClose, onSave }) {
  const [date, setDate] = useState(editItem?.date || initialDate || today());
  const [tag, setTag] = useState(editItem?.tag || 'work');
  const [title, setTitle] = useState(editItem?.title || '');
  const [details, setDetails] = useState(editItem?.details || '');
  const [done, setDone] = useState(editItem ? editItem.done !== false : true);

  const canSave = title.trim().length > 0 && Boolean(date);

  return (
    <Modal title={editItem ? 'Edit daily work' : 'Add daily work'} onClose={onClose}>
      <label className="mb-1 block text-xs font-semibold text-gray-500">Date</label>
      <input
        type="date"
        className="inp mb-3 font-medium"
        value={date}
        onChange={e => setDate(e.target.value)}
      />

      <label className="mb-1.5 block text-xs font-semibold text-gray-500">Category</label>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {WORK_TAGS.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTag(t.id)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              tag === t.id
                ? 'border-brand bg-brand text-white'
                : 'border-gray-200 bg-white text-gray-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <label className="mb-1 block text-xs font-semibold text-gray-500">Work done</label>
      <input
        className="inp mb-3 font-medium"
        placeholder="What work did you do? (e.g. Client call, Fixed bug…)"
        value={title}
        onChange={e => setTitle(e.target.value)}
        autoFocus
      />

      <label className="mb-1 block text-xs font-semibold text-gray-500">
        Details / Notes (optional)
      </label>
      <textarea
        rows={3}
        className="inp mb-3"
        placeholder="Add extra details, links, or hours spent…"
        value={details}
        onChange={e => setDetails(e.target.value)}
      />

      <label className="mb-4 flex cursor-pointer items-center justify-between rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm">
        <span className="flex items-center gap-2 font-medium text-gray-700">
          <Briefcase size={16} className="text-brand" />
          Mark as completed
        </span>
        <input
          type="checkbox"
          className="h-4 w-4 accent-[#ED9254]"
          checked={done}
          onChange={e => setDone(e.target.checked)}
        />
      </label>

      <button
        type="button"
        className="btn w-full"
        disabled={!canSave}
        onClick={() =>
          onSave({
            date,
            tag,
            title: title.trim(),
            details: details.trim(),
            done,
          })
        }
      >
        {editItem ? 'Save changes' : 'Save work'}
      </button>
    </Modal>
  );
}
