import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  splitEqually,
  calculateBalances,
  calculateSettlementSuggestions,
} from "../src/lib/money.js";

describe("splitEqually", () => {
  it("splits evenly divisible amounts equally", () => {
    const shares = splitEqually(90000, ["amit", "riya", "kabir"]);
    assert.deepEqual(shares, [
      { userId: "amit", amount: 30000 },
      { userId: "riya", amount: 30000 },
      { userId: "kabir", amount: 30000 },
    ]);
  });

  it("distributes remainder paise so shares add up exactly (₹100 among 3)", () => {
    const shares = splitEqually(10000, ["amit", "riya", "kabir"]);
    assert.deepEqual(shares, [
      { userId: "amit", amount: 3334 },
      { userId: "riya", amount: 3333 },
      { userId: "kabir", amount: 3333 },
    ]);
    const total = shares.reduce((sum, share) => sum + share.amount, 0);
    assert.equal(total, 10000);
  });

  it("handles remainder of 2 paise accurately (₹1.01 among 3 = 34 + 34 + 33)", () => {
    const shares = splitEqually(101, ["amit", "riya", "kabir"]);
    assert.deepEqual(shares, [
      { userId: "amit", amount: 34 },
      { userId: "riya", amount: 34 },
      { userId: "kabir", amount: 33 },
    ]);
    const total = shares.reduce((sum, share) => sum + share.amount, 0);
    assert.equal(total, 101);
  });

  it("rejects non-integer or non-positive amounts", () => {
    assert.throws(() => splitEqually(100.5, ["amit", "riya"]));
    assert.throws(() => splitEqually(0, ["amit", "riya"]));
    assert.throws(() => splitEqually(-500, ["amit", "riya"]));
    assert.throws(() => splitEqually(1000, []));
  });
});

describe("calculateBalances", () => {
  it("computes positive/negative balances that always sum to zero", () => {
    const members = ["amit", "riya", "kabir"];
    const expenses = [
      {
        paidBy: "amit",
        amount: 90000,
        shares: splitEqually(90000, members),
      },
      {
        paidBy: "riya",
        amount: 10000,
        shares: splitEqually(10000, members),
      },
    ];

    const balances = calculateBalances(members, expenses);

    // Amit paid 90000, owes 30000 + 3334 = 33334 -> +56666
    // Riya paid 10000, owes 30000 + 3333 = 33333 -> -23333
    // Kabir paid 0, owes 30000 + 3333 = 33333 -> -33333
    assert.deepEqual(balances, {
      amit: 56666,
      riya: -23333,
      kabir: -33333,
    });

    const netSum = Object.values(balances).reduce((sum, value) => sum + value, 0);
    assert.equal(netSum, 0);
  });

  it("updates balances correctly when settlements are recorded", () => {
    const members = ["amit", "riya", "kabir"];
    const expenses = [
      {
        paidBy: "riya",
        amount: 90000,
        shares: splitEqually(90000, members),
      },
    ];
    const settlements = [
      {
        fromUserId: "amit",
        toUserId: "riya",
        amount: 30000,
      },
    ];

    const balances = calculateBalances(members, expenses, settlements);
    assert.deepEqual(balances, {
      amit: 0,
      riya: 30000,
      kabir: -30000,
    });
  });
});

describe("calculateSettlementSuggestions", () => {
  it("suggests minimal direct transfers to settle all balances", () => {
    const suggestions = calculateSettlementSuggestions({
      amit: 56666,
      riya: -23333,
      kabir: -33333,
    });

    assert.deepEqual(suggestions, [
      { fromUserId: "kabir", toUserId: "amit", amount: 33333 },
      { fromUserId: "riya", toUserId: "amit", amount: 23333 },
    ]);
  });

  it("returns empty array when everyone is already settled", () => {
    const suggestions = calculateSettlementSuggestions({
      amit: 0,
      riya: 0,
      kabir: 0,
    });
    assert.deepEqual(suggestions, []);
  });
});
