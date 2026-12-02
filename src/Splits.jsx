import { useState, useMemo } from 'react';
import {
  Plus, Users, UserPlus, ArrowRight, ChevronLeft, ChevronRight, Trash2,
  HandCoins, Edit3, Settings, Check, Heart, Plane, Home, Utensils,
  ShoppingCart, Film, Zap, ShoppingBag, Receipt, ArrowUpRight,
  ArrowDownLeft, Sparkles, SlidersHorizontal, CheckCircle2, AlertCircle
} from 'lucide-react';
import { useStore } from './store.jsx';
import {
  balances, simplify, pairwiseDebts, userExpenseShare, friendBalance,
  calcSplits, fmt, today, EXPENSE_CATEGORIES, GROUP_TYPES
} from './lib.js';
import { Modal, Empty, Head } from './ui.jsx';

// Consistent avatar initials color
const AVATAR_COLORS = [
  'bg-emerald-500 text-white',
  'bg-blue-500 text-white',
  'bg-purple-500 text-white',
  'bg-amber-500 text-white',
  'bg-rose-500 text-white',
  'bg-indigo-500 text-white',
  'bg-teal-500 text-white',
  'bg-orange-500 text-white',
];
function Avatar({ name = '?', size = 'md', className = '' }) {
  const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const color = AVATAR_COLORS[hash % AVATAR_COLORS.length];
  const sz = size === 'sm' ? 'w-7 h-7 text-xs' : size === 'lg' ? 'w-12 h-12 text-base' : 'w-9 h-9 text-sm';
  const initial = (name[0] || '?').toUpperCase();
  return (
    <div className={`grid place-items-center rounded-full font-semibold shrink-0 ${sz} ${color} ${className}`}>
      {initial}
    </div>
  );
}

function CategoryIcon({ category, size = 16, className = '' }) {
  switch (category) {
    case 'food': return <Utensils size={size} className={className} />;
    case 'groceries': return <ShoppingCart size={size} className={className} />;
    case 'transport': return <Plane size={size} className={className} />;
    case 'entertainment': return <Film size={size} className={className} />;
    case 'home': return <Home size={size} className={className} />;
    case 'utilities': return <Zap size={size} className={className} />;
    case 'shopping': return <ShoppingBag size={size} className={className} />;
    default: return <Receipt size={size} className={className} />;
  }
}

function GroupTypeIcon({ type, size = 18, className = '' }) {
  switch (type) {
    case 'trip': return <Plane size={size} className={className} />;
    case 'home': return <Home size={size} className={className} />;
    case 'couple': return <Heart size={size} className={className} />;
    default: return <Users size={size} className={className} />;
  }
}

export default function Splits() {
  const { s, add, upd, del, batch } = useStore();
  const [activeTab, setActiveTab] = useState('groups'); // 'groups' | 'friends' | 'activity'
  const [scopeGroup, setScopeGroup] = useState(null);    // null | 'direct' | groupId
  const [scopeFriend, setScopeFriend] = useState(null);  // null | friendId
  const [groupSubTab, setGroupSubTab] = useState('expenses'); // 'expenses' | 'balances' | 'debts' | 'totals'
  const [modal, setModal] = useState(null);              // 'expense' | 'group' | 'friend' | 'settings' | { settle } | { edit } | { viewExp } | { viewSettle }

  const nm = id => (id === 'me' ? 'You' : s.people.find(p => p.id === id)?.name || '?');
  const inScope = (x, g) => (x.groupId || 'direct') === g;

  // Group balances and debts
  const groupBal = gid => {
    const group = s.groups.find(g => g.id === gid);
    const memberIds = gid === 'direct' ? s.people.map(p => p.id) : (group?.members || []);
    return balances(
      s.expenses.filter(e => inScope(e, gid)),
      s.settlements.filter(e => inScope(e, gid)),
      memberIds
    );
  };

  const myGroupBal = gid => groupBal(gid).me || 0;

  // Total balance across all scopes
  const allScopes = ['direct', ...s.groups.map(g => g.id)];
  const overallTotal = allScopes.reduce((sum, g) => sum + myGroupBal(g), 0);

  // All activities sorted by date (newest first)
  const allActivity = useMemo(() => {
    const exps = s.expenses.map(e => ({ ...e, _kind: 'expense' }));
    const sets = s.settlements.map(st => ({ ...st, _kind: 'settlement' }));
    return [...exps, ...sets].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [s.expenses, s.settlements]);

  // Sample data loader for demonstration
  const loadDemoData = () => {
    const friendPriya = { id: 'demo_priya', name: 'Priya' };
    const friendRahul = { id: 'demo_rahul', name: 'Rahul' };
    const friendAmit = { id: 'demo_amit', name: 'Amit' };
    const newPeople = [
      ...s.people.filter(p => !['demo_priya', 'demo_rahul', 'demo_amit'].includes(p.id)),
      friendPriya, friendRahul, friendAmit
    ];

    const demoGroupId = 'demo_goa_trip';
    const demoGroup = {
      id: demoGroupId,
      name: 'Goa Trip 🏖️',
      type: 'trip',
      members: ['me', 'demo_priya', 'demo_rahul', 'demo_amit'],
      simplifyDebts: true
    };

    const d = today();
    const demoExpenses = [
      {
        id: 'demo_exp_1',
        groupId: demoGroupId,
        desc: 'Beach Resort Villa',
        amount: 8000,
        date: d,
        category: 'home',
        paidBy: 'me',
        splitType: 'equal',
        splits: { me: 2000, demo_priya: 2000, demo_rahul: 2000, demo_amit: 2000 }
      },
      {
        id: 'demo_exp_2',
        groupId: demoGroupId,
        desc: 'Seafood Shack Dinner',
        amount: 3200,
        date: d,
        category: 'food',
        paidBy: 'demo_priya',
        splitType: 'equal',
        splits: { me: 800, demo_priya: 800, demo_rahul: 800, demo_amit: 800 }
      },
      {
        id: 'demo_exp_3',
        groupId: demoGroupId,
        desc: 'Scooter Rentals (4 bikes)',
        amount: 2400,
        date: d,
        category: 'transport',
        paidBy: 'demo_rahul',
        splitType: 'equal',
        splits: { me: 600, demo_priya: 600, demo_rahul: 600, demo_amit: 600 }
      },
      {
        id: 'demo_exp_4',
        groupId: demoGroupId,
        desc: 'Water Sports at Baga',
        amount: 1500,
        date: d,
        category: 'entertainment',
        paidBy: 'me',
        splitType: 'exact',
        splits: { me: 500, demo_amit: 1000 }
      }
    ];

    const demoSettlements = [
      {
        id: 'demo_set_1',
        groupId: demoGroupId,
        from: 'demo_amit',
        to: 'me',
        amount: 1000,
        date: d
      }
    ];

    batch(prev => ({
      ...prev,
      people: newPeople,
      groups: [demoGroup, ...prev.groups.filter(g => g.id !== demoGroupId)],
      expenses: [...demoExpenses, ...prev.expenses.filter(e => e.groupId !== demoGroupId)],
      settlements: [...demoSettlements, ...prev.settlements.filter(s => s.groupId !== demoGroupId)]
    }));
  };

  // ==========================================
  // VIEW 1: FRIEND DETAIL VIEW
  // ==========================================
  if (scopeFriend) {
    const friend = s.people.find(p => p.id === scopeFriend);
    const friendName = friend?.name || 'Friend';
    const net = friendBalance(scopeFriend, s.expenses, s.settlements);
    const sharedActivity = allActivity.filter(x => {
      if (x._kind === 'expense') {
        const isPaid = (x.paidBy === 'me' || x.paidBy === scopeFriend || x.payers?.['me'] || x.payers?.[scopeFriend]);
        const isOwed = (x.splits?.['me'] !== undefined || x.splits?.[scopeFriend] !== undefined);
        return isPaid && isOwed;
      }
      return (x.from === 'me' && x.to === scopeFriend) || (x.from === scopeFriend && x.to === 'me');
    });

    return (
      <div>
        <button onClick={() => setScopeFriend(null)} className="mb-2 flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
          <ChevronLeft size={16} /> Back to Friends
        </button>

        <div className="card mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar name={friendName} size="lg" />
            <div>
              <h1 className="text-xl font-bold">{friendName}</h1>
              <p className="text-xs text-gray-400">1-on-1 Balance</p>
            </div>
          </div>
          <div className="text-right">
            <p className={`text-lg font-bold ${net > 0.005 ? 'text-green-600' : net < -0.005 ? 'text-red-500' : 'text-gray-400'}`}>
              {net > 0.005 ? `Owes you ${fmt(net)}` : net < -0.005 ? `You owe ${fmt(net)}` : 'Settled up'}
            </p>
          </div>
        </div>

        {/* Quick action buttons */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button className="btn" onClick={() => setModal('expense')}>
            <Plus size={16} className="mr-1 inline" /> Add expense
          </button>
          <button
            className="btn-ghost flex items-center justify-center gap-1.5 font-semibold text-brand hover:border-brand"
            onClick={() => setModal({
              settle: {
                from: net < -0.005 ? 'me' : scopeFriend,
                to: net < -0.005 ? scopeFriend : 'me',
                amount: Math.abs(net) || ''
              }
            })}
          >
            <HandCoins size={16} /> Settle up
          </button>
        </div>

        <h2 className="mb-2 text-sm font-semibold text-gray-500">Shared Activity</h2>
        {sharedActivity.length === 0 ? (
          <Empty t={`No shared expenses with ${friendName} yet.`} />
        ) : (
          sharedActivity.map(item => (
            <ActivityItemCard
              key={item.id}
              item={item}
              nm={nm}
              onSelect={() => setModal(item._kind === 'expense' ? { viewExp: item } : { viewSettle: item })}
            />
          ))
        )}

        {modal === 'expense' && (
          <ExpenseModal
            scope="direct"
            defaultParticipant={scopeFriend}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.settle && (
          <SettleModal
            d={modal.settle}
            scope="direct"
            allowedMembers={['me', scopeFriend]}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.viewExp && (
          <ExpenseDetailModal
            exp={modal.viewExp}
            nm={nm}
            onClose={() => setModal(null)}
            onEdit={() => setModal({ edit: modal.viewExp })}
            onDelete={() => { del('expenses', modal.viewExp.id); setModal(null); }}
          />
        )}
        {modal?.edit && (
          <ExpenseModal
            scope={modal.edit.groupId || 'direct'}
            editItem={modal.edit}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.viewSettle && (
          <SettlementDetailModal
            settle={modal.viewSettle}
            nm={nm}
            onClose={() => setModal(null)}
            onDelete={() => { del('settlements', modal.viewSettle.id); setModal(null); }}
          />
        )}
      </div>
    );
  }

  // ==========================================
  // VIEW 2: GROUP DETAIL VIEW
  // ==========================================
  if (scopeGroup) {
    const isDirect = scopeGroup === 'direct';
    const group = isDirect
      ? { id: 'direct', name: 'Friends (no group)', type: 'other', members: s.people.map(p => p.id), simplifyDebts: true }
      : s.groups.find(g => g.id === scopeGroup);

    if (!group) {
      setScopeGroup(null);
      return null;
    }

    const b = groupBal(scopeGroup);
    const simplifyOn = group.simplifyDebts !== false;
    const groupExps = s.expenses.filter(e => inScope(e, scopeGroup));
    const groupSets = s.settlements.filter(st => inScope(st, scopeGroup));
    const debts = simplifyOn ? simplify(b) : pairwiseDebts(groupExps, groupSets);

    const groupActivity = [...groupExps.map(e => ({ ...e, _kind: 'expense' })), ...groupSets.map(st => ({ ...st, _kind: 'settlement' }))]
      .sort((x, y) => (y.date || '').localeCompare(x.date || ''));

    const myBal = b.me || 0;
    const totalGroupSpend = groupExps.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const myTotalPaid = groupExps.reduce((acc, e) => {
      const p = e.payers ? (Number(e.payers.me) || 0) : (e.paidBy === 'me' ? (Number(e.amount) || 0) : 0);
      return acc + p;
    }, 0);
    const myTotalShare = groupExps.reduce((acc, e) => acc + (Number(e.splits?.me) || 0), 0);

    return (
      <div>
        {/* Navigation Bar */}
        <div className="mb-2 flex items-center justify-between">
          <button onClick={() => setScopeGroup(null)} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
            <ChevronLeft size={16} /> All groups
          </button>
          {!isDirect && (
            <button
              onClick={() => setModal('settings')}
              className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-800"
              aria-label="Group settings"
            >
              <Settings size={15} /> Settings
            </button>
          )}
        </div>

        {/* Group Header Card */}
        <div className="card mb-4 bg-gradient-to-br from-brand-soft to-orange-50/40 !border-brand/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-brand shadow-sm">
                <GroupTypeIcon type={group.type} size={20} />
              </span>
              <div>
                <h1 className="text-xl font-bold">{group.name}</h1>
                <p className="text-xs text-gray-500">
                  {group.members?.length || 0} members · Total spend {fmt(totalGroupSpend)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-white/90 p-3 shadow-sm">
            <p className="text-xs text-gray-500">Your balance in this group</p>
            <p className={`text-2xl font-bold ${myBal > 0.005 ? 'text-green-600' : myBal < -0.005 ? 'text-red-500' : 'text-gray-500'}`}>
              {myBal > 0.005 ? `You are owed ${fmt(myBal)}` : myBal < -0.005 ? `You owe ${fmt(myBal)}` : 'You are all settled up 🎉'}
            </p>
          </div>

          {/* Quick Actions */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="btn" onClick={() => setModal('expense')}>
              <Plus size={16} className="mr-1 inline" /> Add expense
            </button>
            <button
              className="btn-ghost flex items-center justify-center gap-1.5 font-semibold text-brand hover:border-brand bg-white"
              onClick={() => {
                const firstDebt = debts.find(d => d.from === 'me' || d.to === 'me') || debts[0];
                setModal({
                  settle: firstDebt || { from: 'me', to: group.members?.find(m => m !== 'me') || 'me', amount: '' }
                });
              }}
            >
              <HandCoins size={16} /> Settle up
            </button>
          </div>
        </div>

        {/* Sub-Tabs: Expenses, Balances, Debts, Totals */}
        <div className="mb-4 grid grid-cols-4 rounded-xl bg-gray-100 p-1 text-xs font-semibold">
          {[
            ['expenses', 'Expenses'],
            ['debts', 'Debts'],
            ['balances', 'Balances'],
            ['totals', 'Totals']
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setGroupSubTab(k)}
              className={`rounded-lg py-2 transition ${groupSubTab === k ? 'bg-white text-brand shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* TAB CONTENT 1: EXPENSES & ACTIVITY */}
        {groupSubTab === 'expenses' && (
          <div>
            {groupActivity.length === 0 ? (
              <Empty t="No expenses or payments recorded yet. Add the first one!" />
            ) : (
              groupActivity.map(item => (
                <ActivityItemCard
                  key={item.id}
                  item={item}
                  nm={nm}
                  onSelect={() => setModal(item._kind === 'expense' ? { viewExp: item } : { viewSettle: item })}
                />
              ))
            )}
          </div>
        )}

        {/* TAB CONTENT 2: WHO OWES WHOM / DEBTS */}
        {groupSubTab === 'debts' && (
          <div>
            <div className="mb-3 flex items-center justify-between text-xs text-gray-500">
              <span>{simplifyOn ? 'Simplified debts active' : 'Pairwise debts active'}</span>
              {!isDirect && (
                <button
                  onClick={() => upd('groups', group.id, { simplifyDebts: !simplifyOn })}
                  className="flex items-center gap-1 font-semibold text-brand hover:underline"
                >
                  <SlidersHorizontal size={13} /> {simplifyOn ? 'Turn off simplify' : 'Simplify debts'}
                </button>
              )}
            </div>

            {debts.length === 0 ? (
              <div className="card text-center text-sm text-gray-500 py-8">
                <CheckCircle2 size={32} className="mx-auto mb-2 text-green-500" />
                <p className="font-semibold text-gray-700">All settled up!</p>
                <p className="text-xs text-gray-400 mt-1">No one in this group owes any money.</p>
              </div>
            ) : (
              debts.map((d, i) => (
                <div key={i} className="card mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-gray-900">{nm(d.from)}</span>
                    <ArrowRight size={14} className="text-brand shrink-0" />
                    <span className="font-medium text-gray-900">{nm(d.to)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-gray-900">{fmt(d.amount)}</span>
                    <button
                      className="btn-ghost !py-1 text-xs font-semibold text-brand hover:border-brand"
                      onClick={() => setModal({ settle: d })}
                    >
                      Settle
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB CONTENT 3: BALANCES */}
        {groupSubTab === 'balances' && (
          <div className="card space-y-3">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Group Members</h3>
            {group.members.map(mid => {
              const val = b[mid] || 0;
              return (
                <div key={mid} className="flex items-center justify-between py-1 border-b border-gray-50 last:border-0">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={nm(mid)} size="sm" />
                    <div>
                      <p className="text-sm font-medium">{nm(mid)} {mid === 'me' && <span className="text-xs text-gray-400">(You)</span>}</p>
                    </div>
                  </div>
                  <span className={`text-sm font-semibold ${val > 0.005 ? 'text-green-600' : val < -0.005 ? 'text-red-500' : 'text-gray-400'}`}>
                    {val > 0.005 ? `gets back ${fmt(val)}` : val < -0.005 ? `owes ${fmt(val)}` : 'settled'}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB CONTENT 4: TOTALS & SPENDING BREAKDOWN */}
        {groupSubTab === 'totals' && (
          <div className="space-y-3">
            <div className="card grid grid-cols-3 gap-2 text-center !p-3">
              <div>
                <p className="text-[11px] text-gray-400">Total Group Spend</p>
                <p className="text-base font-bold text-gray-800">{fmt(totalGroupSpend)}</p>
              </div>
              <div>
                <p className="text-[11px] text-gray-400">Total You Paid</p>
                <p className="text-base font-bold text-brand">{fmt(myTotalPaid)}</p>
              </div>
              <div>
                <p className="text-[11px] text-gray-400">Your Share</p>
                <p className="text-base font-bold text-gray-700">{fmt(myTotalShare)}</p>
              </div>
            </div>

            <div className="card">
              <h3 className="mb-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Spending by Member</h3>
              <div className="space-y-2 text-xs">
                {group.members.map(mid => {
                  const paid = groupExps.reduce((acc, e) => {
                    const p = e.payers ? (Number(e.payers[mid]) || 0) : (e.paidBy === mid ? (Number(e.amount) || 0) : 0);
                    return acc + p;
                  }, 0);
                  const share = groupExps.reduce((acc, e) => acc + (Number(e.splits?.[mid]) || 0), 0);
                  return (
                    <div key={mid} className="flex items-center justify-between border-b border-gray-50 pb-2 last:border-0">
                      <div className="flex items-center gap-2">
                        <Avatar name={nm(mid)} size="sm" />
                        <div>
                          <p className="font-semibold text-gray-800">{nm(mid)}</p>
                          <p className="text-gray-400">Paid: {fmt(paid)}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-gray-700">Share: {fmt(share)}</p>
                        <p className={paid - share >= 0 ? 'text-green-600 font-semibold' : 'text-red-500 font-semibold'}>
                          {paid - share >= 0 ? `+${fmt(paid - share)}` : `-${fmt(paid - share)}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Group Modals */}
        {modal === 'expense' && (
          <ExpenseModal
            scope={scopeGroup}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.settle && (
          <SettleModal
            d={modal.settle}
            scope={scopeGroup}
            allowedMembers={group.members}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.viewExp && (
          <ExpenseDetailModal
            exp={modal.viewExp}
            nm={nm}
            onClose={() => setModal(null)}
            onEdit={() => setModal({ edit: modal.viewExp })}
            onDelete={() => { del('expenses', modal.viewExp.id); setModal(null); }}
          />
        )}
        {modal?.edit && (
          <ExpenseModal
            scope={modal.edit.groupId || 'direct'}
            editItem={modal.edit}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.viewSettle && (
          <SettlementDetailModal
            settle={modal.viewSettle}
            nm={nm}
            onClose={() => setModal(null)}
            onDelete={() => { del('settlements', modal.viewSettle.id); setModal(null); }}
          />
        )}
        {modal === 'settings' && (
          <GroupSettingsModal
            group={group}
            balances={b}
            onClose={() => setModal(null)}
            onDeleted={() => { setScopeGroup(null); setModal(null); }}
          />
        )}
      </div>
    );
  }

  // ==========================================
  // VIEW 3: MAIN OVERVIEW (Groups / Friends / Activity)
  // ==========================================
  const friendsList = s.people.filter(p => p.id !== 'me');

  return (
    <div>
      <Head
        title="Split"
        action={
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => setModal('friend')} aria-label="Add friend">
              <UserPlus size={18} />
            </button>
            <button className="btn" onClick={() => setModal('group')}>
              <Plus size={16} className="inline" /> Group
            </button>
          </div>
        }
      />

      {/* Splitwise Overall Balance Banner */}
      <div className="card mb-4 bg-gradient-to-r from-brand-soft via-orange-50/50 to-brand-soft !border-brand/20">
        <p className="text-xs font-medium text-gray-500">Overall total balance</p>
        <p className={`text-2xl font-bold mt-0.5 ${overallTotal > 0.005 ? 'text-green-600' : overallTotal < -0.005 ? 'text-red-500' : 'text-gray-700'}`}>
          {overallTotal > 0.005 ? `You are owed ${fmt(overallTotal)}` : overallTotal < -0.005 ? `You owe ${fmt(overallTotal)}` : 'You are all settled up overall 🎉'}
        </p>
      </div>

      {/* Main Switcher: Groups | Friends | Activity */}
      <div className="mb-4 grid grid-cols-3 rounded-xl bg-gray-100 p-1 text-xs font-semibold">
        {[
          ['groups', `Groups (${s.groups.length})`],
          ['friends', `Friends (${friendsList.length})`],
          ['activity', `Activity (${allActivity.length})`]
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setActiveTab(k)}
            className={`rounded-lg py-2 transition ${activeTab === k ? 'bg-white text-brand shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* GROUPS TAB */}
      {activeTab === 'groups' && (
        <div className="space-y-2">
          {s.groups.map(g => {
            const mb = myGroupBal(g.id);
            return (
              <button
                key={g.id}
                onClick={() => { setScopeGroup(g.id); setGroupSubTab('expenses'); }}
                className="card flex w-full items-center justify-between text-left transition hover:border-gray-300 active:scale-[.99]"
              >
                <span className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand">
                    <GroupTypeIcon type={g.type} size={18} />
                  </span>
                  <div>
                    <span className="font-semibold text-gray-900 block leading-tight">{g.name}</span>
                    <span className="text-xs text-gray-400">{g.members?.length || 0} members</span>
                  </div>
                </span>
                <div className="text-right flex items-center gap-2">
                  <span className={`text-sm font-semibold ${mb > 0.005 ? 'text-green-600' : mb < -0.005 ? 'text-red-500' : 'text-gray-400'}`}>
                    {Math.abs(mb) < 0.005 ? 'settled' : (mb > 0 ? `+${fmt(mb)}` : `-${fmt(mb)}`)}
                  </span>
                  <ChevronRight size={16} className="text-gray-300" />
                </div>
              </button>
            );
          })}

          {/* Friends non-group card */}
          <button
            onClick={() => { setScopeGroup('direct'); setGroupSubTab('expenses'); }}
            className="card flex w-full items-center justify-between text-left transition hover:border-gray-300 active:scale-[.99]"
          >
            <span className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gray-100 text-gray-600">
                <Users size={18} />
              </span>
              <div>
                <span className="font-semibold text-gray-900 block leading-tight">Non-group expenses</span>
                <span className="text-xs text-gray-400">Direct splits between friends</span>
              </div>
            </span>
            <div className="text-right flex items-center gap-2">
              {(() => {
                const mb = myGroupBal('direct');
                return (
                  <span className={`text-sm font-semibold ${mb > 0.005 ? 'text-green-600' : mb < -0.005 ? 'text-red-500' : 'text-gray-400'}`}>
                    {Math.abs(mb) < 0.005 ? 'settled' : (mb > 0 ? `+${fmt(mb)}` : `-${fmt(mb)}`)}
                  </span>
                );
              })()}
              <ChevronRight size={16} className="text-gray-300" />
            </div>
          </button>

          {/* Load Demo Data helper banner if user has no groups */}
          {s.groups.length === 0 && (
            <div className="card mt-4 bg-orange-50/60 !border-brand/30 p-4 text-center">
              <Sparkles size={24} className="mx-auto mb-1.5 text-brand" />
              <p className="font-semibold text-gray-800 text-sm">Experience Splitwise Group Logic</p>
              <p className="text-xs text-gray-500 mt-0.5 mb-3">
                Load a sample Goa Trip with expenses, multiple splits, and debt simplification.
              </p>
              <button onClick={loadDemoData} className="btn !py-2 !text-xs w-full">
                Load Sample Goa Trip Group
              </button>
            </div>
          )}
        </div>
      )}

      {/* FRIENDS TAB */}
      {activeTab === 'friends' && (
        <div className="space-y-2">
          {friendsList.length === 0 ? (
            <div className="card text-center py-8">
              <UserPlus size={32} className="mx-auto mb-2 text-gray-300" />
              <p className="text-sm font-semibold text-gray-700">No friends added yet</p>
              <p className="text-xs text-gray-400 mt-1 mb-4">Add your friends to start splitting expenses directly or in groups.</p>
              <button className="btn !py-2 !text-xs" onClick={() => setModal('friend')}>
                Add friend
              </button>
            </div>
          ) : (
            friendsList.map(f => {
              const fb = friendBalance(f.id, s.expenses, s.settlements);
              return (
                <button
                  key={f.id}
                  onClick={() => setScopeFriend(f.id)}
                  className="card flex w-full items-center justify-between text-left transition hover:border-gray-300 active:scale-[.99]"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={f.name} size="md" />
                    <div>
                      <p className="font-semibold text-gray-900">{f.name}</p>
                      <p className="text-xs text-gray-400">Tap for details & shared activity</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-semibold ${fb > 0.005 ? 'text-green-600' : fb < -0.005 ? 'text-red-500' : 'text-gray-400'}`}>
                      {fb > 0.005 ? `owes you ${fmt(fb)}` : fb < -0.005 ? `you owe ${fmt(fb)}` : 'settled'}
                    </span>
                    <ChevronRight size={16} className="text-gray-300" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* ACTIVITY TAB */}
      {activeTab === 'activity' && (
        <div>
          {allActivity.length === 0 ? (
            <Empty t="No activity recorded yet across any group or friend." />
          ) : (
            allActivity.map(item => (
              <ActivityItemCard
                key={item.id}
                item={item}
                nm={nm}
                groupName={s.groups.find(g => g.id === item.groupId)?.name}
                onSelect={() => setModal(item._kind === 'expense' ? { viewExp: item } : { viewSettle: item })}
              />
            ))
          )}
        </div>
      )}

      {/* Global Modals */}
      {modal === 'friend' && <FriendModal onClose={() => setModal(null)} />}
      {modal === 'group' && <GroupModal onClose={() => setModal(null)} onCreated={id => setScopeGroup(id)} />}
      {modal?.viewExp && (
        <ExpenseDetailModal
          exp={modal.viewExp}
          nm={nm}
          onClose={() => setModal(null)}
          onEdit={() => setModal({ edit: modal.viewExp })}
          onDelete={() => { del('expenses', modal.viewExp.id); setModal(null); }}
        />
      )}
      {modal?.edit && (
        <ExpenseModal
          scope={modal.edit.groupId || 'direct'}
          editItem={modal.edit}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.viewSettle && (
        <SettlementDetailModal
          settle={modal.viewSettle}
          nm={nm}
          onClose={() => setModal(null)}
          onDelete={() => { del('settlements', modal.viewSettle.id); setModal(null); }}
        />
      )}
    </div>
  );
}

// ==========================================
// ITEM CARD (EXPENSE & SETTLEMENT)
// ==========================================
function ActivityItemCard({ item, nm, groupName, onSelect }) {
  if (item._kind === 'settlement') {
    return (
      <div
        onClick={onSelect}
        className="card mb-2 flex cursor-pointer items-center justify-between transition hover:border-gray-200 active:scale-[.99]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <HandCoins size={18} />
          </span>
          <div className="min-w-0">
            <p className="font-medium text-sm text-gray-900 truncate">
              <b>{nm(item.from)}</b> paid <b>{nm(item.to)}</b>
            </p>
            <p className="text-xs text-gray-400">
              Payment · {item.date}{groupName ? ` · ${groupName}` : ''}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <b className="text-sm text-emerald-700 block">{fmt(item.amount)}</b>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            settlement
          </span>
        </div>
      </div>
    );
  }

  // Regular Expense
  const cat = EXPENSE_CATEGORIES.find(c => c.id === item.category) || EXPENSE_CATEGORIES[0];
  const share = userExpenseShare(item, 'me');
  const payerText = item.payers && Object.keys(item.payers).length > 1
    ? `${Object.keys(item.payers).length} people paid`
    : `${nm(item.paidBy)} paid`;

  return (
    <div
      onClick={onSelect}
      className="card mb-2 flex cursor-pointer items-center justify-between transition hover:border-gray-200 active:scale-[.99]"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${cat.color}`}>
          <CategoryIcon category={item.category} size={18} />
        </span>
        <div className="min-w-0">
          <p className="font-medium text-sm text-gray-900 truncate">{item.desc}</p>
          <p className="text-xs text-gray-400 truncate">
            {payerText} {fmt(item.amount)} · {item.date}{groupName ? ` · ${groupName}` : ''}
          </p>
        </div>
      </div>

      <div className="text-right shrink-0">
        <span className="text-xs font-semibold block text-gray-900">{fmt(item.amount)}</span>
        <span
          className={`text-xs font-medium ${
            share.type === 'lent'
              ? 'text-green-600'
              : share.type === 'borrowed'
              ? 'text-red-500'
              : 'text-gray-400'
          }`}
        >
          {share.type === 'lent' && `you lent ${fmt(share.amount)}`}
          {share.type === 'borrowed' && `you borrowed ${fmt(share.amount)}`}
          {share.type === 'paid_own' && 'paid for self'}
          {share.type === 'not_involved' && 'not involved'}
        </span>
      </div>
    </div>
  );
}

// ==========================================
// MODAL: ADD / EDIT EXPENSE
// ==========================================
function ExpenseModal({ scope, defaultParticipant, editItem, onClose }) {
  const { s, add, upd } = useStore();
  const isDirect = scope === 'direct';
  const group = isDirect ? null : s.groups.find(g => g.id === scope);
  const ids = isDirect ? s.people.map(p => p.id) : (group?.members || ['me']);
  const nm = id => (id === 'me' ? 'You' : s.people.find(p => p.id === id)?.name || '?');

  const [desc, setDesc] = useState(editItem?.desc || '');
  const [amount, setAmount] = useState(editItem ? String(editItem.amount) : '');
  const [date, setDate] = useState(editItem?.date || today());
  const [category, setCategory] = useState(editItem?.category || 'food');

  // Payer Mode: 'single' | 'multiple'
  const isMultiplePayersInitial = !!(editItem?.payers && Object.keys(editItem.payers).length > 1);
  const [payerMode, setPayerMode] = useState(isMultiplePayersInitial ? 'multiple' : 'single');
  const [singlePayer, setSinglePayer] = useState(editItem?.paidBy || 'me');
  const [payers, setPayers] = useState(editItem?.payers || { [singlePayer]: amount });

  // Split Mode: 'equal' | 'exact' | 'percent' | 'shares'
  const [mode, setMode] = useState(editItem?.splitType || 'equal');
  const initialSel = editItem?.splits
    ? Object.keys(editItem.splits)
    : (defaultParticipant ? ['me', defaultParticipant] : ids);
  const [sel, setSel] = useState(initialSel);
  const [values, setValues] = useState(() => {
    if (!editItem) return {};
    if (editItem.splitType === 'exact') return editItem.splits;
    if (editItem.splitType === 'percent') return editItem.percentages || {};
    if (editItem.splitType === 'shares') return editItem.shares || {};
    return {};
  });

  const amt = Number(amount) || 0;

  // Toggle member inclusion in split
  const tog = id => {
    setSel(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  // Calculate splits
  const calculatedSplits = calcSplits(mode, amt, sel, values);

  // Validate payers sum
  const payersSum = Object.entries(payers).reduce((acc, [p, v]) => acc + (Number(v) || 0), 0);
  const payersValid = payerMode === 'single'
    ? true
    : Math.abs(payersSum - amt) < 0.01;

  // Form validity
  const isValid = desc.trim().length > 0 && amt > 0 && calculatedSplits !== null && payersValid;

  const handleSave = () => {
    if (!isValid) return;

    const payload = {
      groupId: isDirect ? null : scope,
      desc: desc.trim(),
      amount: amt,
      date,
      category,
      splitType: mode,
      splits: calculatedSplits,
      percentages: mode === 'percent' ? values : undefined,
      shares: mode === 'shares' ? values : undefined,
      paidBy: payerMode === 'single' ? singlePayer : undefined,
      payers: payerMode === 'multiple' ? payers : undefined,
    };

    if (editItem) {
      upd('expenses', editItem.id, payload);
    } else {
      add('expenses', payload);
    }
    onClose();
  };

  return (
    <Modal title={editItem ? 'Edit expense' : 'Add expense'} onClose={onClose}>
      {/* Category & Description */}
      <div className="mb-3 flex gap-2">
        <select
          value={category}
          onChange={e => setCategory(e.target.value)}
          className="inp !w-28 text-xs font-semibold shrink-0"
        >
          {EXPENSE_CATEGORIES.map(c => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <input
          className="inp flex-1 font-medium"
          placeholder="What was this for? (Dinner, Taxi…)"
          value={desc}
          onChange={e => setDesc(e.target.value)}
          autoFocus={!editItem}
        />
      </div>

      {/* Amount and Date */}
      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <span className="absolute left-3 top-2.5 font-bold text-gray-400">₹</span>
          <input
            type="number"
            step="any"
            className="inp !pl-8 text-base font-bold"
            placeholder="0.00"
            value={amount}
            onChange={e => {
              const val = e.target.value;
              setAmount(val);
              if (payerMode === 'single') {
                setPayers({ [singlePayer]: val });
              }
            }}
          />
        </div>
        <input
          type="date"
          className="inp !w-36 text-xs text-gray-600"
          value={date}
          onChange={e => setDate(e.target.value)}
        />
      </div>

      {/* Paid By Section */}
      <div className="mb-4 rounded-xl border border-gray-100 bg-gray-50/60 p-3">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-gray-500">Paid by</label>
          <div className="flex gap-2 text-xs">
            <button
              onClick={() => { setPayerMode('single'); setPayers({ [singlePayer]: amount }); }}
              className={`font-medium ${payerMode === 'single' ? 'text-brand font-bold' : 'text-gray-400'}`}
            >
              One person
            </button>
            <span className="text-gray-300">|</span>
            <button
              onClick={() => setPayerMode('multiple')}
              className={`font-medium ${payerMode === 'multiple' ? 'text-brand font-bold' : 'text-gray-400'}`}
            >
              Multiple people
            </button>
          </div>
        </div>

        {payerMode === 'single' ? (
          <select
            className="inp !py-2 text-sm bg-white font-medium"
            value={singlePayer}
            onChange={e => {
              setSinglePayer(e.target.value);
              setPayers({ [e.target.value]: amount });
            }}
          >
            {ids.map(i => (
              <option key={i} value={i}>{nm(i)}</option>
            ))}
          </select>
        ) : (
          <div className="space-y-1.5 pt-1">
            {ids.map(id => (
              <div key={id} className="flex items-center justify-between text-xs">
                <span className="font-medium text-gray-700">{nm(id)}</span>
                <input
                  type="number"
                  step="any"
                  className="inp !w-24 !py-1 text-right text-xs bg-white font-semibold"
                  placeholder="₹0"
                  value={payers[id] || ''}
                  onChange={e => setPayers({ ...payers, [id]: e.target.value })}
                />
              </div>
            ))}
            <div className="flex justify-between text-[11px] font-semibold pt-1 border-t border-gray-200">
              <span className="text-gray-500">Total paid: {fmt(payersSum)}</span>
              <span className={Math.abs(payersSum - amt) < 0.01 ? 'text-green-600' : 'text-red-500'}>
                {Math.abs(payersSum - amt) < 0.01
                  ? 'Matches total'
                  : payersSum < amt
                  ? `${fmt(amt - payersSum)} remaining`
                  : `Over by ${fmt(payersSum - amt)}`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Split Mode Selector */}
      <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Split with</label>
      <div className="mb-3 grid grid-cols-4 rounded-xl bg-gray-100 p-1 text-xs font-medium">
        {[
          ['equal', 'Equally'],
          ['exact', 'Exact ₹'],
          ['percent', '% Percent'],
          ['shares', 'Shares']
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setMode(k)}
            className={`rounded-lg py-1.5 transition ${mode === k ? 'bg-white font-semibold text-brand shadow-sm' : 'text-gray-500'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Select All / Deselect All */}
      <div className="mb-2 flex items-center justify-between text-xs text-gray-400">
        <span>{sel.length} of {ids.length} selected</span>
        <button
          onClick={() => setSel(sel.length === ids.length ? ['me'] : ids)}
          className="text-brand font-medium hover:underline"
        >
          {sel.length === ids.length ? 'Deselect all' : 'Select all'}
        </button>
      </div>

      {/* Participants Split List */}
      <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
        {ids.map(id => {
          const isSelected = sel.includes(id);
          return (
            <div key={id} className="flex items-center justify-between gap-2 text-sm py-1 border-b border-gray-50 last:border-0">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="accent-[#ED9254] h-4 w-4 rounded"
                  checked={isSelected}
                  onChange={() => tog(id)}
                />
                <span className="font-medium text-gray-800">{nm(id)}</span>
              </label>

              {isSelected && (
                <div>
                  {mode === 'equal' && (
                    <span className="text-xs font-bold text-gray-700">
                      {calculatedSplits ? fmt(calculatedSplits[id]) : '—'}
                    </span>
                  )}
                  {mode === 'exact' && (
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-gray-400">₹</span>
                      <input
                        type="number"
                        step="any"
                        className="inp !w-24 !py-1 text-right text-xs font-semibold"
                        placeholder="0.00"
                        value={values[id] || ''}
                        onChange={e => setValues({ ...values, [id]: e.target.value })}
                      />
                    </div>
                  )}
                  {mode === 'percent' && (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="any"
                        className="inp !w-20 !py-1 text-right text-xs font-semibold"
                        placeholder="%"
                        value={values[id] || ''}
                        onChange={e => setValues({ ...values, [id]: e.target.value })}
                      />
                      <span className="text-xs text-gray-400">%</span>
                    </div>
                  )}
                  {mode === 'shares' && (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="1"
                        min="1"
                        className="inp !w-16 !py-1 text-center text-xs font-semibold"
                        placeholder="1"
                        value={values[id] !== undefined ? values[id] : '1'}
                        onChange={e => setValues({ ...values, [id]: e.target.value })}
                      />
                      <span className="text-[11px] text-gray-400">parts</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Split Error / Validation Messaging */}
      {amt > 0 && !calculatedSplits && sel.length > 0 && (
        <div className="mt-3 rounded-lg bg-red-50 p-2 text-xs text-red-600 flex items-center gap-1.5">
          <AlertCircle size={14} className="shrink-0" />
          <span>
            {mode === 'exact' && 'Exact amounts must sum up to the total expense.'}
            {mode === 'percent' && 'Percentages must add up to 100%.'}
            {mode === 'shares' && 'Total shares must be greater than zero.'}
          </span>
        </div>
      )}

      {/* Submit Button */}
      <button
        className="btn mt-4 w-full"
        disabled={!isValid}
        onClick={handleSave}
      >
        {editItem ? 'Save changes' : 'Save expense'}
      </button>
    </Modal>
  );
}

// ==========================================
// MODAL: RECORD SETTLEMENT (SETTLE UP)
// ==========================================
function SettleModal({ d, scope, allowedMembers, onClose }) {
  const { s, add } = useStore();
  const nm = id => (id === 'me' ? 'You' : s.people.find(p => p.id === id)?.name || '?');
  const members = allowedMembers || (scope === 'direct' ? s.people.map(p => p.id) : (s.groups.find(g => g.id === scope)?.members || ['me']));

  const [from, setFrom] = useState(d?.from || 'me');
  const [to, setTo] = useState(d?.to || members.find(m => m !== from) || 'me');
  const [amt, setAmt] = useState(d?.amount ? String(d.amount) : '');
  const [date, setDate] = useState(today());

  const handleSave = () => {
    const a = Number(amt);
    if (!a || a <= 0 || from === to) return;

    add('settlements', {
      groupId: scope === 'direct' ? null : scope,
      from,
      to,
      amount: a,
      date,
    });
    onClose();
  };

  return (
    <Modal title="Record payment" onClose={onClose}>
      <p className="text-xs text-gray-500 mb-4">Record a direct cash, UPI, or bank transfer between members.</p>

      <div className="space-y-3 mb-4">
        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1 block">Payer (who paid?)</label>
          <select className="inp text-sm font-medium" value={from} onChange={e => setFrom(e.target.value)}>
            {members.map(m => (
              <option key={m} value={m}>{nm(m)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1 block">Recipient (who received?)</label>
          <select className="inp text-sm font-medium" value={to} onChange={e => setTo(e.target.value)}>
            {members.filter(m => m !== from).map(m => (
              <option key={m} value={m}>{nm(m)}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-2.5 font-bold text-gray-400">₹</span>
            <input
              type="number"
              step="any"
              className="inp !pl-8 text-base font-bold"
              placeholder="0.00"
              value={amt}
              onChange={e => setAmt(e.target.value)}
              autoFocus
            />
          </div>
          <input
            type="date"
            className="inp !w-36 text-xs text-gray-600"
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </div>
      </div>

      <button
        className="btn w-full"
        disabled={!(Number(amt) > 0) || from === to}
        onClick={handleSave}
      >
        <HandCoins size={16} className="mr-1.5 inline" /> Record payment
      </button>
    </Modal>
  );
}

// ==========================================
// MODAL: VIEW EXPENSE DETAILS
// ==========================================
function ExpenseDetailModal({ exp, nm, onClose, onEdit, onDelete }) {
  const cat = EXPENSE_CATEGORIES.find(c => c.id === exp.category) || EXPENSE_CATEGORIES[0];
  const isMultiple = exp.payers && Object.keys(exp.payers).length > 1;

  return (
    <Modal title="Expense details" onClose={onClose}>
      <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-100">
        <span className={`grid h-12 w-12 place-items-center rounded-2xl ${cat.color} shrink-0`}>
          <CategoryIcon category={exp.category} size={22} />
        </span>
        <div>
          <h2 className="text-lg font-bold text-gray-900 leading-tight">{exp.desc}</h2>
          <p className="text-xs text-gray-400">{exp.date} · {cat.label}</p>
        </div>
      </div>

      <div className="card mb-4 bg-gray-50/70 space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-xs text-gray-500">Total amount</span>
          <span className="text-lg font-bold text-gray-900">{fmt(exp.amount)}</span>
        </div>

        <div className="pt-2 border-t border-gray-200">
          <span className="text-xs font-semibold text-gray-500 block mb-1">Paid by</span>
          {isMultiple ? (
            Object.entries(exp.payers).map(([p, amt]) => (
              <div key={p} className="flex justify-between text-xs py-0.5">
                <span className="text-gray-700">{nm(p)}</span>
                <span className="font-semibold text-gray-900">{fmt(amt)}</span>
              </div>
            ))
          ) : (
            <div className="flex justify-between text-xs">
              <span className="text-gray-700">{nm(exp.paidBy)}</span>
              <span className="font-semibold text-gray-900">{fmt(exp.amount)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Split breakdown */}
      <div className="card mb-5">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-2">Split breakdown</span>
        <div className="space-y-1.5 text-xs">
          {Object.entries(exp.splits || {}).map(([p, amt]) => (
            <div key={p} className="flex justify-between items-center py-1 border-b border-gray-50 last:border-0">
              <span className="font-medium text-gray-700">{nm(p)}</span>
              <span className="font-bold text-gray-900">{fmt(amt)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Action buttons: Edit and Delete */}
      <div className="flex gap-2">
        <button
          className="btn-ghost flex-1 flex items-center justify-center gap-1.5 text-red-500 hover:border-red-300"
          onClick={() => {
            if (window.confirm('Delete this expense?')) {
              onDelete();
            }
          }}
        >
          <Trash2 size={16} /> Delete
        </button>
        <button
          className="btn flex-1 flex items-center justify-center gap-1.5"
          onClick={onEdit}
        >
          <Edit3 size={16} /> Edit
        </button>
      </div>
    </Modal>
  );
}

// ==========================================
// MODAL: VIEW SETTLEMENT DETAILS
// ==========================================
function SettlementDetailModal({ settle, nm, onClose, onDelete }) {
  return (
    <Modal title="Payment details" onClose={onClose}>
      <div className="text-center py-4">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-600 mx-auto mb-3">
          <HandCoins size={28} />
        </span>
        <h2 className="text-2xl font-bold text-gray-900">{fmt(settle.amount)}</h2>
        <p className="text-sm font-medium text-gray-700 mt-1">
          <b>{nm(settle.from)}</b> paid <b>{nm(settle.to)}</b>
        </p>
        <p className="text-xs text-gray-400 mt-0.5">{settle.date}</p>
      </div>

      <div className="mt-4 flex gap-2">
        <button
          className="btn-ghost w-full flex items-center justify-center gap-1.5 text-red-500 hover:border-red-300"
          onClick={() => {
            if (window.confirm('Delete this settlement record?')) {
              onDelete();
            }
          }}
        >
          <Trash2 size={16} /> Delete payment
        </button>
      </div>
    </Modal>
  );
}

// ==========================================
// MODAL: CREATE NEW GROUP
// ==========================================
function GroupModal({ onClose, onCreated }) {
  const { s, add } = useStore();
  const [name, setName] = useState('');
  const [type, setType] = useState('trip');
  const [members, setMembers] = useState(['me']);
  const [newFriendName, setNewFriendName] = useState('');

  const tog = id => setMembers(x => (x.includes(id) ? x.filter(i => i !== id) : [...x, id]));

  const addQuickFriend = () => {
    if (!newFriendName.trim()) return;
    const cleanName = newFriendName.trim();
    const newId = 'p_' + Math.random().toString(36).slice(2, 7);
    add('people', { id: newId, name: cleanName });
    setMembers(prev => [...prev, newId]);
    setNewFriendName('');
  };

  const handleCreate = () => {
    if (!name.trim() || members.length < 2) return;
    const newGroupId = 'grp_' + Math.random().toString(36).slice(2, 8);
    add('groups', {
      id: newGroupId,
      name: name.trim(),
      type,
      members,
      simplifyDebts: true
    });
    onClose();
    if (onCreated) onCreated(newGroupId);
  };

  return (
    <Modal title="Create a group" onClose={onClose}>
      <input
        className="inp mb-3 font-medium"
        placeholder="Group name (Manali Trip, Flatmates…)"
        value={name}
        onChange={e => setName(e.target.value)}
        autoFocus
      />

      <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Group Type</label>
      <div className="mb-4 grid grid-cols-4 gap-2">
        {GROUP_TYPES.map(gt => (
          <button
            key={gt.id}
            onClick={() => setType(gt.id)}
            className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-xs font-semibold transition ${
              type === gt.id ? 'border-brand bg-brand-soft text-brand' : 'border-gray-200 text-gray-600'
            }`}
          >
            <GroupTypeIcon type={gt.id} size={18} />
            {gt.label}
          </button>
        ))}
      </div>

      <div className="mb-2 flex items-center justify-between">
        <label className="text-xs font-semibold text-gray-500">Group members ({members.length})</label>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
        {s.people.map(p => (
          <button
            key={p.id}
            onClick={() => tog(p.id)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              members.includes(p.id) ? 'border-brand bg-brand text-white' : 'border-gray-200 text-gray-700 bg-white'
            }`}
          >
            {p.name} {p.id === 'me' && '(You)'}
          </button>
        ))}
      </div>

      {/* Quick Add Friend inline */}
      <div className="mb-4 flex gap-2">
        <input
          className="inp !py-2 text-xs"
          placeholder="Add another person by name…"
          value={newFriendName}
          onChange={e => setNewFriendName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') addQuickFriend(); }}
        />
        <button
          className="btn-ghost !py-2 text-xs font-semibold shrink-0"
          disabled={!newFriendName.trim()}
          onClick={addQuickFriend}
        >
          Add
        </button>
      </div>

      <button
        className="btn w-full"
        disabled={!name.trim() || members.length < 2}
        onClick={handleCreate}
      >
        Create group
      </button>
    </Modal>
  );
}

// ==========================================
// MODAL: GROUP SETTINGS & MEMBER MANAGEMENT
// ==========================================
function GroupSettingsModal({ group, balances, onClose, onDeleted }) {
  const { s, upd, del, add } = useStore();
  const nm = id => (id === 'me' ? 'You' : s.people.find(p => p.id === id)?.name || '?');
  const [name, setName] = useState(group.name);
  const [type, setType] = useState(group.type || 'trip');
  const [simplifyDebts, setSimplifyDebts] = useState(group.simplifyDebts !== false);
  const [newFriendName, setNewFriendName] = useState('');

  const availableFriends = s.people.filter(p => !group.members.includes(p.id));

  const handleSave = () => {
    if (!name.trim()) return;
    upd('groups', group.id, {
      name: name.trim(),
      type,
      simplifyDebts
    });
    onClose();
  };

  const handleAddMember = personId => {
    if (group.members.includes(personId)) return;
    upd('groups', group.id, { members: [...group.members, personId] });
  };

  const handleRemoveMember = personId => {
    const bal = balances[personId] || 0;
    if (Math.abs(bal) > 0.005) {
      alert(`${nm(personId)} still has an outstanding balance of ${fmt(bal)}. Settle up before removing.`);
      return;
    }
    if (group.members.length <= 2) {
      alert('A group must have at least 2 members.');
      return;
    }
    upd('groups', group.id, { members: group.members.filter(m => m !== personId) });
  };

  const handleCreateAndAdd = () => {
    if (!newFriendName.trim()) return;
    const cleanName = newFriendName.trim();
    const newId = 'p_' + Math.random().toString(36).slice(2, 7);
    add('people', { id: newId, name: cleanName });
    upd('groups', group.id, { members: [...group.members, newId] });
    setNewFriendName('');
  };

  const handleDeleteGroup = () => {
    if (window.confirm(`Are you sure you want to delete "${group.name}"?`)) {
      del('groups', group.id);
      onDeleted();
    }
  };

  return (
    <Modal title="Group settings" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1 block">Group Name</label>
          <input className="inp font-semibold" value={name} onChange={e => setName(e.target.value)} />
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Group Type</label>
          <div className="grid grid-cols-4 gap-2">
            {GROUP_TYPES.map(gt => (
              <button
                key={gt.id}
                onClick={() => setType(gt.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-xs font-semibold transition ${
                  type === gt.id ? 'border-brand bg-brand-soft text-brand' : 'border-gray-200 text-gray-600'
                }`}
              >
                <GroupTypeIcon type={gt.id} size={18} />
                {gt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Simplify debts toggle */}
        <div className="card !p-3 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-800">Simplify group debts</p>
            <p className="text-[11px] text-gray-400">Minimizes the number of transfers needed to settle</p>
          </div>
          <button
            onClick={() => setSimplifyDebts(!simplifyDebts)}
            className={`w-11 h-6 flex items-center rounded-full p-1 transition ${simplifyDebts ? 'bg-brand' : 'bg-gray-200'}`}
          >
            <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition ${simplifyDebts ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
        </div>

        {/* Members Management */}
        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Current Members ({group.members.length})</label>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {group.members.map(mid => {
              const bal = balances[mid] || 0;
              return (
                <div key={mid} className="flex items-center justify-between py-1 border-b border-gray-50">
                  <div className="flex items-center gap-2">
                    <Avatar name={nm(mid)} size="sm" />
                    <span className="text-xs font-medium">{nm(mid)} {mid === 'me' && '(You)'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">
                      {Math.abs(bal) < 0.005 ? 'settled' : fmt(bal)}
                    </span>
                    {mid !== 'me' && (
                      <button
                        onClick={() => handleRemoveMember(mid)}
                        className="text-xs text-red-500 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Add members */}
        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Add member to group</label>
          {availableFriends.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {availableFriends.map(f => (
                <button
                  key={f.id}
                  onClick={() => handleAddMember(f.id)}
                  className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-700 hover:border-brand"
                >
                  + {f.name}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input
              className="inp !py-2 text-xs"
              placeholder="Or add someone new by name…"
              value={newFriendName}
              onChange={e => setNewFriendName(e.target.value)}
            />
            <button
              className="btn-ghost !py-2 text-xs font-semibold shrink-0"
              disabled={!newFriendName.trim()}
              onClick={handleCreateAndAdd}
            >
              Add
            </button>
          </div>
        </div>

        <div className="flex gap-2 pt-2 border-t border-gray-100">
          <button
            className="btn-ghost flex-1 text-red-500 hover:border-red-300"
            onClick={handleDeleteGroup}
          >
            Delete group
          </button>
          <button
            className="btn flex-1"
            disabled={!name.trim()}
            onClick={handleSave}
          >
            Save changes
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ==========================================
// MODAL: ADD FRIEND
// ==========================================
function FriendModal({ onClose }) {
  const { add } = useStore();
  const [name, setName] = useState('');

  const handleAdd = () => {
    if (!name.trim()) return;
    add('people', { name: name.trim() });
    onClose();
  };

  return (
    <Modal title="Add friend" onClose={onClose}>
      <input
        className="inp mb-4 font-medium"
        placeholder="Friend's full name"
        value={name}
        onChange={e => setName(e.target.value)}
        autoFocus
      />
      <button
        className="btn w-full"
        disabled={!name.trim()}
        onClick={handleAdd}
      >
        Add friend
      </button>
    </Modal>
  );
}
