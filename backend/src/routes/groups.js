import { Router } from "express";
import {
  createExpense,
  createGroup,
  createSettlement,
  findGroupById,
  findUserById,
  getExpensesByGroup,
  getGroupsForUser,
  getSettlementsByGroup,
  toPublicUser,
} from "../data/store.js";
import {
  MAX_EXPENSE_PAISE,
  MIN_EXPENSE_PAISE,
  calculateBalances,
  calculateSettlementSuggestions,
  splitEqually,
} from "../lib/money.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// All group routes require a valid JWT.
router.use(requireAuth);

function getMembersForGroup(group) {
  return group.memberIds
    .map((id) => findUserById(id))
    .filter(Boolean)
    .map(toPublicUser);
}

function getGroupOrError(groupId, userId, res) {
  const group = findGroupById(groupId);
  if (!group) {
    res.status(404).json({ error: "Group not found." });
    return null;
  }
  if (!group.memberIds.includes(userId)) {
    res.status(403).json({ error: "You are not a member of this group." });
    return null;
  }
  return group;
}

function formatExpense(expense, memberMap) {
  return {
    id: expense.id,
    groupId: expense.groupId,
    description: expense.description,
    amount: expense.amount,
    paidBy: expense.paidBy,
    paidByName: memberMap.get(expense.paidBy)?.name || expense.paidBy,
    shares: expense.shares.map((share) => ({
      userId: share.userId,
      name: memberMap.get(share.userId)?.name || share.userId,
      amount: share.amount,
    })),
    createdBy: expense.createdBy,
    createdAt: expense.createdAt,
  };
}

function formatSettlement(settlement, memberMap) {
  return {
    id: settlement.id,
    groupId: settlement.groupId,
    fromUserId: settlement.fromUserId,
    fromName: memberMap.get(settlement.fromUserId)?.name || settlement.fromUserId,
    toUserId: settlement.toUserId,
    toName: memberMap.get(settlement.toUserId)?.name || settlement.toUserId,
    amount: settlement.amount,
    createdBy: settlement.createdBy,
    createdAt: settlement.createdAt,
  };
}

// POST /groups — Create a group (creator is always included; minimum 2 unique members)
router.post("/", (req, res) => {
  const { name, memberIds } = req.body || {};

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "Group name is required." });
  }
  const trimmedName = name.trim();
  if (trimmedName.length > 100) {
    return res.status(400).json({ error: "Group name must be 100 characters or fewer." });
  }

  if (!Array.isArray(memberIds)) {
    return res.status(400).json({ error: "memberIds must be an array of user IDs." });
  }

  for (const id of memberIds) {
    if (typeof id !== "string" || !findUserById(id)) {
      return res.status(400).json({ error: `Invalid member ID: ${String(id)}.` });
    }
  }

  // Always include the creator and keep member order deterministic.
  const uniqueMemberIds = Array.from(new Set([req.user.id, ...memberIds])).sort();
  if (uniqueMemberIds.length < 2) {
    return res.status(400).json({ error: "A group must have at least 2 members (including you)." });
  }

  const group = createGroup({
    name: trimmedName,
    memberIds: uniqueMemberIds,
    createdBy: req.user.id,
  });

  return res.status(201).json({
    id: group.id,
    name: group.name,
    createdBy: group.createdBy,
    createdAt: group.createdAt,
    members: getMembersForGroup(group),
  });
});

// GET /groups — List groups the logged-in user belongs to
router.get("/", (req, res) => {
  const userGroups = getGroupsForUser(req.user.id).map((group) => {
    const members = getMembersForGroup(group);
    const expenses = getExpensesByGroup(group.id);
    const settlements = getSettlementsByGroup(group.id);
    const balanceMap = calculateBalances(group.memberIds, expenses, settlements);
    const totalSpent = expenses.reduce((sum, expense) => sum + expense.amount, 0);

    return {
      id: group.id,
      name: group.name,
      createdBy: group.createdBy,
      createdAt: group.createdAt,
      members,
      expenseCount: expenses.length,
      totalSpent,
      myBalance: balanceMap[req.user.id] || 0,
    };
  });

  return res.json({ groups: userGroups });
});

// GET /groups/:id — Group details, expenses (newest first), balances, settlements, suggestions
router.get("/:id", (req, res) => {
  const group = getGroupOrError(req.params.id, req.user.id, res);
  if (!group) return;

  const members = getMembersForGroup(group);
  const memberMap = new Map(members.map((member) => [member.id, member]));
  const expenses = getExpensesByGroup(group.id);
  const settlements = getSettlementsByGroup(group.id);
  const balanceMap = calculateBalances(group.memberIds, expenses, settlements);
  const totalSpent = expenses.reduce((sum, expense) => sum + expense.amount, 0);

  const balances = members.map((member) => ({
    userId: member.id,
    name: member.name,
    email: member.email,
    balance: balanceMap[member.id] || 0,
  }));

  const suggestions = calculateSettlementSuggestions(balanceMap).map((item) => ({
    fromUserId: item.fromUserId,
    fromName: memberMap.get(item.fromUserId)?.name || item.fromUserId,
    toUserId: item.toUserId,
    toName: memberMap.get(item.toUserId)?.name || item.toUserId,
    amount: item.amount,
  }));

  return res.json({
    id: group.id,
    name: group.name,
    createdBy: group.createdBy,
    createdAt: group.createdAt,
    members,
    totalSpent,
    balances,
    suggestions,
    expenses: expenses.map((expense) => formatExpense(expense, memberMap)),
    settlements: settlements.map((settlement) => formatSettlement(settlement, memberMap)),
  });
});

// POST /groups/:id/expenses — Add an equally split expense (amount in integer paise)
router.post("/:id/expenses", (req, res) => {
  const group = getGroupOrError(req.params.id, req.user.id, res);
  if (!group) return;

  const { description, amount, paidBy } = req.body || {};

  if (typeof description !== "string" || !description.trim()) {
    return res.status(400).json({ error: "Description is required." });
  }
  const trimmedDescription = description.trim();
  if (trimmedDescription.length > 200) {
    return res.status(400).json({ error: "Description must be 200 characters or fewer." });
  }

  if (!Number.isInteger(amount)) {
    return res.status(400).json({ error: "Amount must be an integer in paise (e.g., 90000 for ₹900.00)." });
  }
  if (amount < MIN_EXPENSE_PAISE || amount > MAX_EXPENSE_PAISE) {
    return res.status(400).json({
      error: "Amount must be between ₹1.00 (100 paise) and ₹1,00,000.00 (10000000 paise).",
    });
  }

  if (typeof paidBy !== "string" || !group.memberIds.includes(paidBy)) {
    return res.status(400).json({ error: "paidBy must be a valid member of this group." });
  }

  const shares = splitEqually(amount, group.memberIds);
  const expense = createExpense({
    groupId: group.id,
    description: trimmedDescription,
    amount,
    paidBy,
    shares,
    createdBy: req.user.id,
  });

  const members = getMembersForGroup(group);
  const memberMap = new Map(members.map((member) => [member.id, member]));

  return res.status(201).json(formatExpense(expense, memberMap));
});

// POST /groups/:id/settlements — Bonus: record a payment between two group members
router.post("/:id/settlements", (req, res) => {
  const group = getGroupOrError(req.params.id, req.user.id, res);
  if (!group) return;

  const { fromUserId, toUserId, amount } = req.body || {};

  if (typeof fromUserId !== "string" || !group.memberIds.includes(fromUserId)) {
    return res.status(400).json({ error: "fromUserId must be a valid member of this group." });
  }
  if (typeof toUserId !== "string" || !group.memberIds.includes(toUserId)) {
    return res.status(400).json({ error: "toUserId must be a valid member of this group." });
  }
  if (fromUserId === toUserId) {
    return res.status(400).json({ error: "Payer and receiver must be different members." });
  }
  if (!Number.isInteger(amount) || amount < 1 || amount > MAX_EXPENSE_PAISE) {
    return res.status(400).json({
      error: "Settlement amount must be a positive integer in paise (up to ₹1,00,000.00).",
    });
  }

  const settlement = createSettlement({
    groupId: group.id,
    fromUserId,
    toUserId,
    amount,
    createdBy: req.user.id,
  });

  const members = getMembersForGroup(group);
  const memberMap = new Map(members.map((member) => [member.id, member]));

  return res.status(201).json(formatSettlement(settlement, memberMap));
});

export default router;
