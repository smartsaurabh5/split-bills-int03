import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { splitEqually } from "../lib/money.js";

// Simple in-memory store. Swap this module for PostgreSQL/MongoDB later
// without changing route or calculation logic.
const users = [];
const groups = [];
const expenses = [];
const settlements = [];
let nextOrder = 1;

// Fictional demo users for local evaluation only (no real personal data).
const SEED_USERS = [
  {
    id: "user-amit",
    name: "Amit Sharma",
    email: "amit@example.com",
    password: "password123",
  },
  {
    id: "user-riya",
    name: "Riya Verma",
    email: "riya@example.com",
    password: "password123",
  },
  {
    id: "user-kabir",
    name: "Kabir Mehta",
    email: "kabir@example.com",
    password: "password123",
  },
];

export function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}

export function seedUsers() {
  if (users.length > 0) return;

  for (const seed of SEED_USERS) {
    users.push({
      id: seed.id,
      name: seed.name,
      email: seed.email.toLowerCase(),
      passwordHash: bcrypt.hashSync(seed.password, 10),
    });
  }
}

/**
 * Seeds one sample group so reviewers see live balances, an unequal split
 * (₹100.00 / 3 = ₹33.34 + ₹33.33 + ₹33.33), and settlement suggestions on login.
 */
export function seedSampleData() {
  if (groups.length > 0) return;

  const memberIds = ["user-amit", "user-kabir", "user-riya"];
  const goaTrip = createGroup({
    name: "Goa Trip",
    memberIds,
    createdBy: "user-amit",
  });

  createExpense({
    groupId: goaTrip.id,
    description: "Dinner",
    amount: 90000,
    paidBy: "user-amit",
    shares: splitEqually(90000, memberIds),
    createdBy: "user-amit",
  });

  createExpense({
    groupId: goaTrip.id,
    description: "Beach Snacks",
    amount: 10000,
    paidBy: "user-riya",
    shares: splitEqually(10000, memberIds),
    createdBy: "user-riya",
  });
}

export function resetStore({ withSampleData = false } = {}) {
  users.length = 0;
  groups.length = 0;
  expenses.length = 0;
  settlements.length = 0;
  nextOrder = 1;
  seedUsers();
  if (withSampleData) {
    seedSampleData();
  }
}

export function getAllUsers() {
  return users.map(toPublicUser);
}

export function findUserById(id) {
  return users.find((user) => user.id === id) || null;
}

export function findUserByEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  return users.find((user) => user.email === normalized) || null;
}

export function createGroup({ name, memberIds, createdBy }) {
  const group = {
    id: crypto.randomUUID(),
    name,
    memberIds: [...memberIds],
    createdBy,
    createdAt: new Date().toISOString(),
    order: nextOrder++,
  };
  groups.push(group);
  return group;
}

export function findGroupById(id) {
  return groups.find((group) => group.id === id) || null;
}

export function getGroupsForUser(userId) {
  return groups
    .filter((group) => group.memberIds.includes(userId))
    .sort((a, b) => b.order - a.order);
}

export function createExpense({ groupId, description, amount, paidBy, shares, createdBy }) {
  const expense = {
    id: crypto.randomUUID(),
    groupId,
    description,
    amount,
    paidBy,
    shares,
    createdBy,
    createdAt: new Date().toISOString(),
    order: nextOrder++,
  };
  expenses.push(expense);
  return expense;
}

export function getExpensesByGroup(groupId) {
  return expenses
    .filter((expense) => expense.groupId === groupId)
    .sort((a, b) => b.order - a.order);
}

export function createSettlement({ groupId, fromUserId, toUserId, amount, createdBy }) {
  const settlement = {
    id: crypto.randomUUID(),
    groupId,
    fromUserId,
    toUserId,
    amount,
    createdBy,
    createdAt: new Date().toISOString(),
    order: nextOrder++,
  };
  settlements.push(settlement);
  return settlement;
}

export function getSettlementsByGroup(groupId) {
  return settlements
    .filter((settlement) => settlement.groupId === groupId)
    .sort((a, b) => b.order - a.order);
}
