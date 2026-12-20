// All monetary values in this module are strictly integers in paise (₹1 = 100 paise).

export const MIN_EXPENSE_PAISE = 100; // ₹1.00
export const MAX_EXPENSE_PAISE = 10000000; // ₹1,00,000.00

/**
 * Splits an integer amount in paise equally across the given memberIds.
 * Any remainder paise are distributed +1 to the earliest members so the
 * shares always sum exactly to the original amount.
 */
export function splitEqually(amountPaise, memberIds) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new Error("Amount must be a positive integer in paise.");
  }
  if (!Array.isArray(memberIds) || memberIds.length === 0) {
    throw new Error("At least one member is required to split an expense.");
  }

  const count = memberIds.length;
  const baseShare = Math.floor(amountPaise / count);
  const remainder = amountPaise % count;

  return memberIds.map((userId, index) => ({
    userId,
    amount: index < remainder ? baseShare + 1 : baseShare,
  }));
}

/**
 * Calculates each member's net balance (in paise) from expenses and settlements.
 * Positive balance = others owe this member.
 * Negative balance = this member owes others.
 * Invariant: sum of all member balances is always 0.
 */
export function calculateBalances(memberIds, expenses = [], settlements = []) {
  const balances = Object.fromEntries(memberIds.map((id) => [id, 0]));

  for (const expense of expenses) {
    if (Object.hasOwn(balances, expense.paidBy)) {
      balances[expense.paidBy] += expense.amount;
    }

    for (const share of expense.shares) {
      if (Object.hasOwn(balances, share.userId)) {
        balances[share.userId] -= share.amount;
      }
    }
  }

  // A settlement moves money from debtor (fromUserId) to creditor (toUserId).
  for (const settlement of settlements) {
    if (Object.hasOwn(balances, settlement.fromUserId)) {
      balances[settlement.fromUserId] += settlement.amount;
    }
    if (Object.hasOwn(balances, settlement.toUserId)) {
      balances[settlement.toUserId] -= settlement.amount;
    }
  }

  return balances;
}

/**
 * Produces a simple greedy list of transfers to settle all balances to zero.
 * Matches the largest debtor with the largest creditor at each step.
 */
export function calculateSettlementSuggestions(balances) {
  const debtors = [];
  const creditors = [];

  for (const [userId, balance] of Object.entries(balances)) {
    if (balance < 0) {
      debtors.push({ userId, amount: -balance });
    } else if (balance > 0) {
      creditors.push({ userId, amount: balance });
    }
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const suggestions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transfer = Math.min(debtor.amount, creditor.amount);

    if (transfer > 0) {
      suggestions.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amount: transfer,
      });
    }

    debtor.amount -= transfer;
    creditor.amount -= transfer;

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return suggestions;
}
