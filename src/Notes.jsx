import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from './store.jsx';
import { Modal, Empty, Head } from './ui.jsx';

const COLORS = ['#FFE9A8', '#FFD3B0', '#C9EBD2', '#CFE3FF', '#F3D1F4'];
export default function Notes() {
  const { s, add, upd, del } = useStore();
  const [ed, setEd] = useState(null); // null | {id?, text, color}
  const save = () => { if (ed.text.trim()) (ed.id ? upd('notes', ed.id, { text: ed.text, color: ed.color }) : add('notes', { text: ed.text, color: ed.color })); setEd(null); };
  return (
    <div>
      <Head title="Notes" action={<button className="btn" onClick={() => setEd({ text: '', color: COLORS[0] })}><Plus size={16} className="inline" /> Note</button>} />
      {s.notes.length === 0 && <Empty t="No notes yet. Jot down a reminder." />}
      <div className="grid grid-cols-2 gap-3">
        {s.notes.map((n, i) => (
          <div key={n.id} onClick={() => setEd(n)} style={{ background: n.color, transform: `rotate(${i % 2 ? 1 : -1}deg)` }}
            className="min-h-[7rem] cursor-pointer whitespace-pre-wrap break-words rounded-lg p-3 text-sm shadow-md transition active:scale-95">{n.text}</div>))}
      </div>
      {ed && <Modal title={ed.id ? 'Edit note' : 'New note'} onClose={() => setEd(null)}>
        <textarea autoFocus rows={6} className="inp mb-3" style={{ background: ed.color }} placeholder="Write something…" value={ed.text} onChange={e => setEd({ ...ed, text: e.target.value })} />
        <div className="mb-4 flex gap-2">{COLORS.map(c => <button key={c} aria-label="Colour" onClick={() => setEd({ ...ed, color: c })} style={{ background: c }} className={`h-8 w-8 rounded-full border-2 ${ed.color === c ? 'border-brand' : 'border-transparent'}`} />)}</div>
        <div className="flex gap-2">{ed.id && <button className="btn-ghost text-red-500" onClick={() => { del('notes', ed.id); setEd(null); }}><Trash2 size={16} /></button>}
          <button className="btn flex-1" onClick={save}>Save note</button></div>
      </Modal>}
    </div>);
}
