import { useState } from 'react';
import { Plus, Trash2, TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import { useStore } from './store.jsx';
import { fmt, today } from './lib.js';
import { Modal, Empty, Head } from './ui.jsx';

export default function Ledger() {
  const { s, add, del } = useStore();
  const [open, setOpen] = useState(false);
  const [flt, setFlt] = useState({ type: 'All', mode: 'All', q: '' });
  const sum = t => s.ledger.filter(x => x.type === t).reduce((a, x) => a + x.amount, 0);
  const inc = sum('Income'), exp = sum('Expense');
  const rows = s.ledger.filter(x => (flt.type === 'All' || x.type === flt.type) && (flt.mode === 'All' || x.mode === flt.mode)
    && (x.party + x.remarks).toLowerCase().includes(flt.q.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date));
  const Stat = ({ icon: I, l, v, c }) => <div className="card flex-1 !p-3"><I size={16} className={c} /><p className="mt-1 text-xs text-gray-500">{l}</p><p className="text-base font-bold">{fmt(v)}</p></div>;
  return (
    <div>
      <Head title="Ledger" action={<button className="btn" onClick={() => setOpen(true)}><Plus size={16} className="inline" /> Entry</button>} />
      <div className="mb-4 flex gap-2">
        <Stat icon={TrendingUp} l="Income" v={inc} c="text-green-600" /><Stat icon={TrendingDown} l="Expenses" v={exp} c="text-red-500" />
        <Stat icon={Wallet} l={inc - exp >= 0 ? 'Net balance' : 'Net deficit'} v={inc - exp} c="text-brand" />
      </div>
      <input className="inp mb-2" placeholder="Search payee or remarks" value={flt.q} onChange={e => setFlt({ ...flt, q: e.target.value })} />
      <div className="mb-4 flex gap-2">
        <select className="inp" value={flt.type} onChange={e => setFlt({ ...flt, type: e.target.value })}>{['All', 'Income', 'Expense'].map(o => <option key={o}>{o}</option>)}</select>
        <select className="inp" value={flt.mode} onChange={e => setFlt({ ...flt, mode: e.target.value })}>{['All', 'Cash', 'UPI', 'Cheque'].map(o => <option key={o}>{o}</option>)}</select>
      </div>
      {rows.length === 0 && <Empty t="No entries match. Log your first transaction." />}
      {rows.map(x => (
        <div key={x.id} className="card mb-2 flex items-center justify-between">
          <div className="min-w-0"><p className="truncate font-medium">{x.party}</p>
            <p className="text-xs text-gray-400">{x.date} · {x.mode}{x.remarks && ` · ${x.remarks}`}</p></div>
          <div className="flex items-center gap-3"><b className={x.type === 'Income' ? 'text-green-600' : 'text-red-500'}>{x.type === 'Income' ? '+' : '-'}{fmt(x.amount)}</b>
            <button aria-label="Delete" onClick={() => del('ledger', x.id)}><Trash2 size={16} className="text-gray-300" /></button></div>
        </div>))}
      {open && <EntryModal onClose={() => setOpen(false)} />}
    </div>);
}

function EntryModal({ onClose }) {
  const { add } = useStore();
  const [f, setF] = useState({ type: 'Expense', date: today(), party: '', amount: '', mode: 'UPI', remarks: '' });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return <Modal title="New entry" onClose={onClose}>
    <div className="mb-3 grid grid-cols-2 rounded-xl bg-gray-100 p-1 text-sm">{['Expense', 'Income'].map(t => (
      <button key={t} onClick={() => setF({ ...f, type: t })} className={`rounded-lg py-1.5 ${f.type === t ? 'bg-white font-semibold text-brand shadow-sm' : 'text-gray-500'}`}>{t}</button>))}</div>
    <input type="date" className="inp mb-2" value={f.date} onChange={set('date')} />
    <input className="inp mb-2" placeholder={f.type === 'Expense' ? 'Paid to / Particular' : 'Received from / Particular'} value={f.party} onChange={set('party')} />
    <input type="number" className="inp mb-2" placeholder="Amount ₹" value={f.amount} onChange={set('amount')} />
    <select className="inp mb-2" value={f.mode} onChange={set('mode')}>{['Cash', 'UPI', 'Cheque'].map(m => <option key={m}>{m}</option>)}</select>
    <input className="inp mb-4" placeholder="Remarks / reference no. (optional)" value={f.remarks} onChange={set('remarks')} />
    <button className="btn w-full" disabled={!f.party.trim() || !(+f.amount > 0)} onClick={() => { add('ledger', { ...f, party: f.party.trim(), amount: +f.amount }); onClose(); }}>Save entry</button>
  </Modal>;
}
