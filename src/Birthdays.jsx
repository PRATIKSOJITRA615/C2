import { useEffect, useState } from 'react';
import {
  Plus, Phone, MessageCircle, Trash2, Cake, Heart,
  Bell, BellOff, BellRing, Settings, Clock
} from 'lucide-react';
import { useStore } from './store.jsx';
import { daysTo } from './lib.js';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendTestNotification,
  syncOccasionNotifications,
} from './notifications.js';
import { Modal, Empty, Head } from './ui.jsx';

const TYPES = [
  { id: 'birthday', label: 'Birthday', icon: Cake, badge: 'bg-orange-50 text-brand' },
  { id: 'anniversary', label: 'Anniversary', icon: Heart, badge: 'bg-rose-50 text-rose-500' },
];

function formatTime12(hour, minute) {
  const h = hour % 12 || 12;
  const ampm = hour >= 12 ? 'PM' : 'AM';
  return `${h}:${String(minute).padStart(2, '0')} ${ampm}`;
}

export default function Birthdays() {
  const { s, add, upd, del, setNotifSettings } = useStore();
  const [open, setOpen] = useState(false);
  const [notifModal, setNotifModal] = useState(false);
  const [perm, setPerm] = useState('prompt');
  const [testStatus, setTestStatus] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'birthday' | 'anniversary'
  const [f, setF] = useState({ type: 'birthday', name: '', date: '', phone: '', notify: true });

  const cfg = s.notifSettings || { enabled: true, hour: 9, minute: 0, dayBefore: true };

  useEffect(() => {
    getNotificationPermission().then(setPerm);
  }, []);

  const allItems = s.birthdays
    .map(b => ({ ...b, type: b.type || 'birthday', d: daysTo(b.date) }))
    .sort((a, b) => a.d - b.d);

  const dueItems = allItems.filter(b => b.d <= 1);
  const list = filter === 'all' ? allItems : allItems.filter(b => b.type === filter);

  const wish = b => {
    const msg =
      b.type === 'anniversary'
        ? `Happy Anniversary ${b.name}! 🎉❤️`
        : `Happy Birthday ${b.name}! 🎉🎂`;
    return `https://wa.me/${b.phone.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;
  };

  const countByType = type => allItems.filter(b => b.type === type).length;

  const openModal = () => {
    setF({
      type: filter === 'anniversary' ? 'anniversary' : 'birthday',
      name: '',
      date: '',
      phone: '',
      notify: true,
    });
    setOpen(true);
  };

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setPerm(res);
    if (res === 'granted') {
      setNotifSettings({ enabled: true });
      await syncOccasionNotifications(s.birthdays, { ...cfg, enabled: true });
    }
  };

  const handleTest = async () => {
    setTestStatus('Sending...');
    const res = await sendTestNotification();
    setPerm(res.perm);
    setTestStatus(
      res.ok
        ? 'Test notification scheduled! Check your notification tray in 2 seconds.'
        : 'Permission denied. Please allow notifications in your phone Settings.'
    );
  };

  const timeValue = `${String(cfg.hour).padStart(2, '0')}:${String(cfg.minute).padStart(2, '0')}`;

  return (
    <div>
      <Head
        title="Birthdays & Anniversaries"
        action={
          <div className="flex shrink-0 gap-1.5">
            <button
              className="btn-ghost !p-2.5"
              onClick={() => { setTestStatus(''); setNotifModal(true); }}
              aria-label="Reminder settings"
            >
              <Settings size={17} />
            </button>
            <button className="btn shrink-0" onClick={openModal}>
              <Plus size={16} className="inline" /> Add
            </button>
          </div>
        }
      />

      {/* Notification Status Bar */}
      <div className="card mb-3 flex items-center justify-between gap-2 !p-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
              perm === 'granted' && cfg.enabled
                ? 'bg-emerald-50 text-emerald-600'
                : 'bg-brand-soft text-brand'
            }`}
          >
            {perm === 'granted' && cfg.enabled ? <BellRing size={17} /> : <Bell size={17} />}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold leading-snug text-gray-800">
              {perm === 'granted' && cfg.enabled
                ? `Reminders active · ${formatTime12(cfg.hour, cfg.minute)}`
                : perm === 'denied'
                ? 'Notifications blocked in settings'
                : !cfg.enabled
                ? 'Reminders paused'
                : 'Enable date notifications'}
            </p>
            <p className="text-[11px] leading-snug text-gray-400">
              {perm === 'granted' && cfg.enabled
                ? cfg.dayBefore
                  ? 'Notifies on the date & 1 day before'
                  : 'Notifies on the date'
                : 'Get alerted on birthdays & anniversaries'}
            </p>
          </div>
        </div>
        {perm !== 'granted' && perm !== 'unsupported' ? (
          <button
            onClick={handleEnableNotifications}
            className="btn shrink-0 !px-3 !py-1.5 text-xs"
          >
            Allow
          </button>
        ) : (
          <button
            onClick={() => { setTestStatus(''); setNotifModal(true); }}
            className="btn-ghost shrink-0 !px-3 !py-1.5 text-xs"
          >
            Settings
          </button>
        )}
      </div>

      {/* Today / Tomorrow Highlight Alert Banner */}
      {dueItems.length > 0 && (
        <div className="card mb-4 border-brand/30 bg-gradient-to-r from-brand-soft to-rose-50/60 !p-3.5">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand">
            <BellRing size={14} /> Upcoming Celebration{dueItems.length > 1 ? 's' : ''}
          </p>
          <div className="space-y-2">
            {dueItems.map(item => (
              <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/90 px-3 py-2 shadow-sm">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold leading-snug text-gray-900">
                    {item.name}
                  </p>
                  <p className="text-xs font-semibold text-brand">
                    {item.d === 0 ? 'Today! 🎉' : 'Tomorrow ⏰'} ·{' '}
                    <span className="font-medium text-gray-500">
                      {item.type === 'anniversary' ? 'Anniversary' : 'Birthday'}
                    </span>
                  </p>
                </div>
                {item.phone && (
                  <div className="flex shrink-0 gap-1.5">
                    <a href={`tel:${item.phone}`} aria-label="Call" className="btn-ghost !p-2">
                      <Phone size={14} />
                    </a>
                    <a
                      href={wish(item)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Send wishes"
                      className="btn !px-2.5 !py-1.5 text-xs"
                    >
                      Wish
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter switcher: All | Birthdays | Anniversaries */}
      <div className="mb-4 grid grid-cols-3 rounded-xl bg-gray-100 p-1 text-xs font-semibold">
        {[
          ['all', `All (${allItems.length})`],
          ['birthday', `Birthdays (${countByType('birthday')})`],
          ['anniversary', `Anniversary (${countByType('anniversary')})`],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`rounded-lg py-2 transition ${filter === k ? 'bg-white text-brand shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {list.length === 0 && (
        <Empty
          t={
            filter === 'anniversary'
              ? 'No anniversaries yet. Add one to get a countdown.'
              : filter === 'birthday'
              ? 'No birthdays yet. Add someone to get a countdown.'
              : 'No birthdays or anniversaries yet. Add one to get a countdown.'
          }
        />
      )}

      {list.map(b => {
        const meta = TYPES.find(t => t.id === b.type) || TYPES[0];
        const Icon = meta.icon;
        const notifyOn = b.notify !== false;
        return (
          <div key={b.id} className="card mb-2 !p-3.5">
            <div className="flex items-start gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${meta.badge}`}>
                <Icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="break-words text-[15px] font-semibold leading-snug text-gray-900">
                    {b.name}
                  </p>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      b.d === 0
                        ? 'bg-brand text-white'
                        : b.d <= 7
                        ? 'bg-brand-soft text-brand'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {b.d === 0 ? 'Today 🎉' : b.d === 1 ? 'Tomorrow' : `${b.d} days`}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}>
                      {meta.label}
                    </span>
                    <span className="text-xs text-gray-400">
                      {new Date(b.date + 'T00:00').toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      aria-label={notifyOn ? 'Mute reminder' : 'Enable reminder'}
                      onClick={() => upd('birthdays', b.id, { notify: !notifyOn })}
                      className={`btn-ghost !p-1.5 ${notifyOn ? 'border-brand/30 text-brand' : 'text-gray-300'}`}
                      title={notifyOn ? 'Notification ON' : 'Notification OFF'}
                    >
                      {notifyOn ? <Bell size={14} /> : <BellOff size={14} />}
                    </button>
                    {b.phone && (
                      <>
                        <a href={`tel:${b.phone}`} aria-label="Call" className="btn-ghost !p-1.5">
                          <Phone size={14} />
                        </a>
                        <a
                          href={wish(b)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Send wishes"
                          className="btn-ghost !p-1.5"
                        >
                          <MessageCircle size={14} />
                        </a>
                      </>
                    )}
                    <button
                      aria-label="Delete"
                      onClick={() => del('birthdays', b.id)}
                      className="p-1 text-gray-300 hover:text-red-500"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Add Birthday / Anniversary Modal */}
      {open && (
        <Modal
          title={f.type === 'anniversary' ? 'Add anniversary' : 'Add birthday'}
          onClose={() => setOpen(false)}
        >
          <label className="mb-1.5 block text-xs font-semibold text-gray-500">Type</label>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {TYPES.map(t => {
              const Icon = t.icon;
              const active = f.type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setF({ ...f, type: t.id })}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition ${
                    active ? 'border-brand bg-brand-soft text-brand' : 'border-gray-200 text-gray-600'
                  }`}
                >
                  <Icon size={16} />
                  {t.label}
                </button>
              );
            })}
          </div>

          <input
            className="inp mb-2"
            placeholder={f.type === 'anniversary' ? 'Couple / Name (e.g. Rahul & Priya)' : 'Name'}
            value={f.name}
            onChange={e => setF({ ...f, name: e.target.value })}
          />
          <input
            type="date"
            className="inp mb-2"
            value={f.date}
            onChange={e => setF({ ...f, date: e.target.value })}
          />
          <input
            type="tel"
            className="inp mb-3"
            placeholder="Phone with country code (optional)"
            value={f.phone}
            onChange={e => setF({ ...f, phone: e.target.value })}
          />
          <label className="mb-4 flex cursor-pointer items-center justify-between rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5 text-sm">
            <span className="flex items-center gap-2 font-medium text-gray-700">
              <Bell size={16} className="text-brand" />
              Notify me on this date
            </span>
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#ED9254]"
              checked={f.notify}
              onChange={e => setF({ ...f, notify: e.target.checked })}
            />
          </label>
          <button
            className="btn w-full"
            disabled={!f.name.trim() || !f.date}
            onClick={async () => {
              if (f.notify && perm !== 'granted') {
                const res = await requestNotificationPermission();
                setPerm(res);
              }
              add('birthdays', { ...f, name: f.name.trim() });
              setF({ type: 'birthday', name: '', date: '', phone: '', notify: true });
              setOpen(false);
            }}
          >
            Save {f.type === 'anniversary' ? 'anniversary' : 'birthday'}
          </button>
        </Modal>
      )}

      {/* Reminder Settings Modal */}
      {notifModal && (
        <Modal title="Notification settings" onClose={() => setNotifModal(false)}>
          <div className="space-y-3">
            <div className="card flex items-center justify-between !p-3">
              <div>
                <p className="text-sm font-semibold text-gray-800">Birthday & Anniversary alerts</p>
                <p className="text-xs text-gray-400">Receive phone notifications on special dates</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const next = !cfg.enabled;
                  if (next && perm !== 'granted') {
                    const res = await requestNotificationPermission();
                    setPerm(res);
                  }
                  setNotifSettings({ enabled: next });
                }}
                className={`flex h-6 w-11 items-center rounded-full p-1 transition ${
                  cfg.enabled ? 'bg-brand' : 'bg-gray-200'
                }`}
              >
                <div
                  className={`h-4 w-4 transform rounded-full bg-white shadow-md transition ${
                    cfg.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="card flex items-center justify-between !p-3">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-brand" />
                <div>
                  <p className="text-sm font-semibold text-gray-800">Reminder time</p>
                  <p className="text-xs text-gray-400">Time of day to send alerts</p>
                </div>
              </div>
              <input
                type="time"
                className="inp !w-32 !py-1.5 text-sm font-semibold"
                value={timeValue}
                onChange={e => {
                  const [h, m] = e.target.value.split(':').map(Number);
                  if (!Number.isNaN(h) && !Number.isNaN(m)) {
                    setNotifSettings({ hour: h, minute: m });
                  }
                }}
              />
            </div>

            <div className="card flex items-center justify-between !p-3">
              <div>
                <p className="text-sm font-semibold text-gray-800">Also remind 1 day before</p>
                <p className="text-xs text-gray-400">Get a heads-up the day prior</p>
              </div>
              <button
                type="button"
                onClick={() => setNotifSettings({ dayBefore: !cfg.dayBefore })}
                className={`flex h-6 w-11 items-center rounded-full p-1 transition ${
                  cfg.dayBefore ? 'bg-brand' : 'bg-gray-200'
                }`}
              >
                <div
                  className={`h-4 w-4 transform rounded-full bg-white shadow-md transition ${
                    cfg.dayBefore ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={handleTest}
              className="btn-ghost flex w-full items-center justify-center gap-2 font-semibold text-brand hover:border-brand"
            >
              <BellRing size={16} /> Send test notification
            </button>

            {testStatus && (
              <p className="rounded-xl bg-gray-50 p-2.5 text-center text-xs text-gray-600">
                {testStatus}
              </p>
            )}

            <button className="btn w-full" onClick={() => setNotifModal(false)}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
