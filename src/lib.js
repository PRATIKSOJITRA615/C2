export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

export const fmt = (n = 0) => {
  const v = Math.abs(Number(n) || 0);
  return '₹' + v.toLocaleString('en-IN', {
    minimumFractionDigits: v % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  });
};

export const EXPENSE_CATEGORIES = [
  { id: 'general', label: 'General', icon: 'Receipt', color: 'bg-gray-100 text-gray-700' },
  { id: 'food', label: 'Food & Dining', icon: 'Utensils', color: 'bg-orange-100 text-orange-600' },
  { id: 'groceries', label: 'Groceries', icon: 'ShoppingCart', color: 'bg-emerald-100 text-emerald-600' },
  { id: 'transport', label: 'Transportation', icon: 'Plane', color: 'bg-blue-100 text-blue-600' },
  { id: 'entertainment', label: 'Entertainment', icon: 'Film', color: 'bg-purple-100 text-purple-600' },
  { id: 'home', label: 'Home & Rent', icon: 'Home', color: 'bg-amber-100 text-amber-600' },
  { id: 'utilities', label: 'Utilities', icon: 'Zap', color: 'bg-yellow-100 text-yellow-600' },
  { id: 'shopping', label: 'Shopping', icon: 'ShoppingBag', color: 'bg-pink-100 text-pink-600' },
];

export const GROUP_TYPES = [
  { id: 'trip', label: 'Trip', icon: 'Plane', emoji: '✈️' },
  { id: 'home', label: 'Home', icon: 'Home', emoji: '🏠' },
  { id: 'couple', label: 'Couple', icon: 'Heart', emoji: '💑' },
  { id: 'other', label: 'Other', icon: 'Users', emoji: '👥' },
];

// Net balance per person: + is owed money (creditor), - owes money (debtor)
export function balances(exps = [], sets = [], memberIds = null) {
  const b = {};
  if (memberIds && Array.isArray(memberIds)) {
    memberIds.forEach(id => { b[id] = 0; });
  }
  const add = (k, v) => {
    if (!k) return;
    b[k] = Math.round(((b[k] || 0) + v) * 100) / 100;
  };

  exps.forEach(e => {
    // Payers: either e.payers object or single payer e.paidBy
    if (e.payers && typeof e.payers === 'object' && Object.keys(e.payers).length > 0) {
      Object.entries(e.payers).forEach(([p, amt]) => add(p, Number(amt) || 0));
    } else if (e.paidBy) {
      add(e.paidBy, Number(e.amount) || 0);
    }

    // Splits: e.splits object { personId: amountOwed }
    if (e.splits && typeof e.splits === 'object') {
      Object.entries(e.splits).forEach(([p, amt]) => add(p, -(Number(amt) || 0)));
    }
  });

  sets.forEach(s => {
    const amt = Number(s.amount) || 0;
    add(s.from, amt);
    add(s.to, -amt);
  });

  // Clean up floating point near-zeroes
  Object.keys(b).forEach(k => {
    if (Math.abs(b[k]) < 0.005) b[k] = 0;
    else b[k] = +(b[k].toFixed(2));
  });

  return b;
}

// Splitwise Debt Simplification: minimizes transactions among members
export function simplify(b) {
  const cr = [], de = [];
  Object.entries(b).forEach(([k, v]) => {
    const val = Math.round(v * 100);
    if (val > 0) cr.push({ id: k, amount: val });
    else if (val < 0) de.push({ id: k, amount: -val });
  });

  const out = [];

  // Match exact amounts first to minimize transactions
  for (let i = 0; i < de.length; i++) {
    if (de[i].amount <= 0) continue;
    for (let j = 0; j < cr.length; j++) {
      if (cr[j].amount <= 0) continue;
      if (de[i].amount === cr[j].amount) {
        out.push({
          from: de[i].id,
          to: cr[j].id,
          amount: +(de[i].amount / 100).toFixed(2),
        });
        de[i].amount = 0;
        cr[j].amount = 0;
        break;
      }
    }
  }

  const activeDe = de.filter(d => d.amount > 0).sort((x, y) => y.amount - x.amount);
  const activeCr = cr.filter(c => c.amount > 0).sort((x, y) => y.amount - x.amount);

  let i = 0, j = 0;
  while (i < activeCr.length && j < activeDe.length) {
    const m = Math.min(activeCr[i].amount, activeDe[j].amount);
    if (m > 0) {
      out.push({
        from: activeDe[j].id,
        to: activeCr[i].id,
        amount: +(m / 100).toFixed(2),
      });
      activeCr[i].amount -= m;
      activeDe[j].amount -= m;
    }
    if (activeCr[i].amount <= 0) i++;
    if (activeDe[j].amount <= 0) j++;
  }

  return out;
}

// Direct pairwise debts without debt simplification
export function pairwiseDebts(exps = [], sets = []) {
  const matrix = {};
  const addDebt = (from, to, amt) => {
    if (!from || !to || from === to || !amt) return;
    if (!matrix[from]) matrix[from] = {};
    matrix[from][to] = Math.round(((matrix[from][to] || 0) + amt) * 100);
  };

  exps.forEach(e => {
    const total = Number(e.amount) || 0;
    if (total <= 0) return;
    const splits = e.splits || {};

    if (e.payers && typeof e.payers === 'object' && Object.keys(e.payers).length > 0) {
      Object.entries(e.payers).forEach(([payer, paidAmt]) => {
        const pAmt = Number(paidAmt) || 0;
        if (pAmt <= 0) return;
        const ratio = pAmt / total;
        Object.entries(splits).forEach(([participant, owedAmt]) => {
          if (participant !== payer) {
            addDebt(participant, payer, (Number(owedAmt) || 0) * ratio);
          }
        });
      });
    } else if (e.paidBy) {
      const payer = e.paidBy;
      Object.entries(splits).forEach(([participant, owedAmt]) => {
        if (participant !== payer) {
          addDebt(participant, payer, Number(owedAmt) || 0);
        }
      });
    }
  });

  // Settlements offset pairwise debt directly
  sets.forEach(s => {
    const amt = Math.round((Number(s.amount) || 0) * 100);
    if (amt <= 0) return;
    if (!matrix[s.from]) matrix[s.from] = {};
    matrix[s.from][s.to] = (matrix[s.from][s.to] || 0) - amt;
  });

  const out = [];
  const allPeople = Object.keys(matrix);
  Object.values(matrix).forEach(m => Object.keys(m).forEach(p => allPeople.push(p)));
  const uniquePeople = Array.from(new Set(allPeople));

  for (let i = 0; i < uniquePeople.length; i++) {
    for (let j = i + 1; j < uniquePeople.length; j++) {
      const p1 = uniquePeople[i];
      const p2 = uniquePeople[j];
      const o12 = matrix[p1]?.[p2] || 0;
      const o21 = matrix[p2]?.[p1] || 0;
      const diff = o12 - o21;
      if (diff > 0.5) {
        out.push({ from: p1, to: p2, amount: +(diff / 100).toFixed(2) });
      } else if (diff < -0.5) {
        out.push({ from: p2, to: p1, amount: +((-diff) / 100).toFixed(2) });
      }
    }
  }
  return out;
}

/* User involvement & share in a single expense (for list badges) */
export function userExpenseShare(expense, userId = 'me') {
  const total = Number(expense.amount) || 0;
  const paid = expense.payers
    ? (Number(expense.payers[userId]) || 0)
    : (expense.paidBy === userId ? total : 0);
  const owed = Number(expense.splits?.[userId]) || 0;
  const net = Math.round((paid - owed) * 100) / 100;

  if (paid > 0 && net > 0.005) {
    return { type: 'lent', amount: net, label: 'you lent' };
  }
  if (paid > 0 && Math.abs(net) <= 0.005) {
    return { type: 'paid_own', amount: paid, label: 'you paid for yourself' };
  }
  if (owed > 0.005) {
    return { type: 'borrowed', amount: owed, label: 'you borrowed' };
  }
  return { type: 'not_involved', amount: 0, label: 'not involved' };
}

// Net balance between current user ('me') and a specific friend
export function friendBalance(friendId, exps = [], sets = []) {
  let net = 0;
  exps.forEach(e => {
    const total = Number(e.amount) || 0;
    if (total <= 0) return;
    const myPaid = e.payers ? (Number(e.payers['me']) || 0) : (e.paidBy === 'me' ? total : 0);
    const frPaid = e.payers ? (Number(e.payers[friendId]) || 0) : (e.paidBy === friendId ? total : 0);
    const myOwed = Number(e.splits?.['me']) || 0;
    const frOwed = Number(e.splits?.[friendId]) || 0;

    if (myPaid > 0 && frOwed > 0) {
      net += frOwed * (myPaid / total);
    }
    if (frPaid > 0 && myOwed > 0) {
      net -= myOwed * (frPaid / total);
    }
  });

  sets.forEach(s => {
    if (s.from === 'me' && s.to === friendId) {
      net += Number(s.amount) || 0;
    }
    if (s.from === friendId && s.to === 'me') {
      net -= Number(s.amount) || 0;
    }
  });

  return Math.round(net * 100) / 100;
}

// Calculate split distribution according to mode
export function calcSplits(mode, totalAmount, selIds = [], values = {}) {
  const amt = Number(totalAmount) || 0;
  if (!selIds.length || amt <= 0) return null;
  const o = {};

  if (mode === 'equal') {
    const count = selIds.length;
    const each = Math.floor((amt / count) * 100) / 100;
    let remCents = Math.round((amt - each * count) * 100);
    selIds.forEach(id => {
      let val = each;
      if (remCents > 0) {
        val = Math.round((val + 0.01) * 100) / 100;
        remCents--;
      }
      o[id] = val;
    });
    return o;
  }

  if (mode === 'exact') {
    let sum = 0;
    selIds.forEach(id => {
      const v = Number(values[id]) || 0;
      o[id] = Math.round(v * 100) / 100;
      sum += o[id];
    });
    if (Math.abs(sum - amt) > 0.01) return null;
    return o;
  }

  if (mode === 'percent') {
    let sumPct = 0;
    selIds.forEach(id => {
      const p = Number(values[id]) || 0;
      sumPct += p;
    });
    if (Math.abs(sumPct - 100) > 0.05) return null;

    let distributed = 0;
    selIds.forEach(id => {
      const p = Number(values[id]) || 0;
      const shareAmt = Math.floor((amt * (p / 100)) * 100) / 100;
      o[id] = shareAmt;
      distributed += shareAmt;
    });
    let remCents = Math.round((amt - distributed) * 100);
    const sorted = [...selIds].sort((a, b) => (Number(values[b]) || 0) - (Number(values[a]) || 0));
    sorted.forEach(id => {
      if (remCents > 0) {
        o[id] = Math.round((o[id] + 0.01) * 100) / 100;
        remCents--;
      }
    });
    return o;
  }

  if (mode === 'shares') {
    let totalShares = 0;
    selIds.forEach(id => {
      const s = Number(values[id]) || 1;
      totalShares += s;
    });
    if (totalShares <= 0) return null;

    let distributed = 0;
    selIds.forEach(id => {
      const s = Number(values[id]) || 1;
      const shareAmt = Math.floor((amt * (s / totalShares)) * 100) / 100;
      o[id] = shareAmt;
      distributed += shareAmt;
    });
    let remCents = Math.round((amt - distributed) * 100);
    const sorted = [...selIds].sort((a, b) => (Number(values[b]) || 1) - (Number(values[a]) || 1));
    sorted.forEach(id => {
      if (remCents > 0) {
        o[id] = Math.round((o[id] + 0.01) * 100) / 100;
        remCents--;
      }
    });
    return o;
  }

  return null;
}

export function daysTo(d) {
  const [, m, dd] = d.split('-').map(Number);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  let n = new Date(t.getFullYear(), m - 1, dd);
  if (n < t) n = new Date(t.getFullYear() + 1, m - 1, dd);
  return Math.round((n - t) / 864e5);
}
