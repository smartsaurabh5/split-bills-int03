import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { resetStore } from "../src/data/store.js";

let server;
let baseUrl;

async function request(path, { method = "GET", body, token } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  return { status: response.status, data };
}

async function loginAs(email, password = "password123") {
  const res = await request("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  assert.equal(res.status, 200);
  return res.data;
}

describe("Split Bills API integration", () => {
  before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => {
    server.close();
  });

  beforeEach(() => {
    resetStore();
  });

  it("rejects unauthenticated requests and invalid logins", async () => {
    const noToken = await request("/groups");
    assert.equal(noToken.status, 401);

    const badPass = await request("/auth/login", {
      method: "POST",
      body: { email: "amit@example.com", password: "wrong" },
    });
    assert.equal(badPass.status, 401);

    const badJson = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not-valid-json",
    });
    assert.equal(badJson.status, 400);
  });

  it("validates group creation rules and enforces creator membership", async () => {
    const amit = await loginAs("amit@example.com");

    const emptyName = await request("/groups", {
      method: "POST",
      token: amit.token,
      body: { name: "   ", memberIds: ["user-riya"] },
    });
    assert.equal(emptyName.status, 400);

    const tooFew = await request("/groups", {
      method: "POST",
      token: amit.token,
      body: { name: "Solo Trip", memberIds: [amit.user.id] },
    });
    assert.equal(tooFew.status, 400);

    const unknownMember = await request("/groups", {
      method: "POST",
      token: amit.token,
      body: { name: "Bad Trip", memberIds: ["user-unknown"] },
    });
    assert.equal(unknownMember.status, 400);

    // Creator omitted from memberIds is still included automatically.
    const created = await request("/groups", {
      method: "POST",
      token: amit.token,
      body: { name: "Weekend", memberIds: ["user-riya", "user-riya"] },
    });
    assert.equal(created.status, 201);
    assert.deepEqual(
      created.data.members.map((member) => member.id),
      ["user-amit", "user-riya"]
    );
  });

  it("blocks non-members with 403 and hides groups they do not belong to", async () => {
    const amit = await loginAs("amit@example.com");
    const kabir = await loginAs("kabir@example.com");

    const created = await request("/groups", {
      method: "POST",
      token: amit.token,
      body: { name: "Duo Trip", memberIds: ["user-riya"] },
    });
    const groupId = created.data.id;

    assert.equal((await request(`/groups/${groupId}`, { token: kabir.token })).status, 403);
    assert.equal(
      (
        await request(`/groups/${groupId}/expenses`, {
          method: "POST",
          token: kabir.token,
          body: { description: "Tea", amount: 500, paidBy: "user-amit" },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await request(`/groups/${groupId}/settlements`, {
          method: "POST",
          token: kabir.token,
          body: { fromUserId: "user-amit", toUserId: "user-riya", amount: 100 },
        })
      ).status,
      403
    );

    const kabirGroups = await request("/groups", { token: kabir.token });
    assert.equal(kabirGroups.data.groups.length, 0);
  });

  it("validates integer paise bounds and paidBy membership on expenses", async () => {
    const amit = await loginAs("amit@example.com");
    const group = await request("/groups", {
      method: "POST",
      token: amit.token,
      body: { name: "Goa Trip", memberIds: ["user-riya", "user-kabir"] },
    });
    const groupId = group.data.id;

    const invalidAmounts = [100.5, "9000", 99, 10000001, -500, null];
    for (const amount of invalidAmounts) {
      const res = await request(`/groups/${groupId}/expenses`, {
        method: "POST",
        token: amit.token,
        body: { description: "Test", amount, paidBy: "user-amit" },
      });
      assert.equal(res.status, 400);
    }

    const badPayer = await request(`/groups/${groupId}/expenses`, {
      method: "POST",
      token: amit.token,
      body: { description: "Test", amount: 500, paidBy: "user-stranger" },
    });
    assert.equal(badPayer.status, 400);
  });

  it("splits unequal amounts exactly, orders newest first, and updates balances on settlement", async () => {
    const amit = await loginAs("amit@example.com");
    const kabir = await loginAs("kabir@example.com");

    const group = await request("/groups", {
      method: "POST",
      token: amit.token,
      body: { name: "Goa Trip", memberIds: ["user-riya", "user-kabir"] },
    });
    const groupId = group.data.id;

    const dinner = await request(`/groups/${groupId}/expenses`, {
      method: "POST",
      token: amit.token,
      body: { description: "Dinner", amount: 90000, paidBy: "user-amit" },
    });
    assert.equal(dinner.status, 201);

    const snacks = await request(`/groups/${groupId}/expenses`, {
      method: "POST",
      token: amit.token,
      body: { description: "Snacks", amount: 10000, paidBy: "user-riya" },
    });
    assert.equal(snacks.status, 201);
    assert.deepEqual(
      snacks.data.shares.map((share) => share.amount),
      [3334, 3333, 3333]
    );

    const detail = await request(`/groups/${groupId}`, { token: amit.token });
    assert.deepEqual(
      detail.data.expenses.map((expense) => expense.description),
      ["Snacks", "Dinner"]
    );

    const balanceMap = Object.fromEntries(
      detail.data.balances.map((item) => [item.userId, item.balance])
    );
    assert.deepEqual(balanceMap, {
      "user-amit": 56666,
      "user-kabir": -33333,
      "user-riya": -23333,
    });
    assert.equal(
      detail.data.balances.reduce((sum, item) => sum + item.balance, 0),
      0
    );

    const settlement = await request(`/groups/${groupId}/settlements`, {
      method: "POST",
      token: kabir.token,
      body: { fromUserId: "user-kabir", toUserId: "user-amit", amount: 33333 },
    });
    assert.equal(settlement.status, 201);

    const afterSettlement = await request(`/groups/${groupId}`, { token: amit.token });
    const updatedBalances = Object.fromEntries(
      afterSettlement.data.balances.map((item) => [item.userId, item.balance])
    );
    assert.deepEqual(updatedBalances, {
      "user-amit": 23333,
      "user-kabir": 0,
      "user-riya": -23333,
    });
    assert.deepEqual(
      afterSettlement.data.suggestions.map((s) => [s.fromUserId, s.toUserId, s.amount]),
      [["user-riya", "user-amit", 23333]]
    );
  });

  it("seeds a ready-to-demo Goa Trip group with balanced ledger", async () => {
    resetStore({ withSampleData: true });
    const amit = await loginAs("amit@example.com");

    const groupsRes = await request("/groups", { token: amit.token });
    assert.equal(groupsRes.status, 200);
    assert.equal(groupsRes.data.groups.length, 1);
    assert.equal(groupsRes.data.groups[0].name, "Goa Trip");

    const detail = await request(`/groups/${groupsRes.data.groups[0].id}`, {
      token: amit.token,
    });
    assert.equal(detail.status, 200);
    assert.equal(detail.data.expenses.length, 2);
    assert.equal(
      detail.data.balances.reduce((sum, item) => sum + item.balance, 0),
      0
    );
  });
});
