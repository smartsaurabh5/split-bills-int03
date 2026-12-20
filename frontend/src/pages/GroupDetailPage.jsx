import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import Alert from "../components/Alert.jsx";
import {
  formatPaise,
  formatTimestamp,
  paiseToInputString,
  parseRupeesToPaise,
  previewEqualSplit,
  shortName,
} from "../utils/format.js";

function balanceClass(amount) {
  if (amount > 0) return "balance-positive";
  if (amount < 0) return "balance-negative";
  return "balance-zero";
}

function balanceStatusText(amount) {
  if (amount > 0) return "gets back";
  if (amount < 0) return "owes";
  return "settled up";
}

export default function GroupDetailPage({ user, onUnauthorized }) {
  const { id } = useParams();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeTab, setActiveTab] = useState("expense");

  // Add Expense form state
  const [description, setDescription] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [paidBy, setPaidBy] = useState(user.id);
  const [addingExpense, setAddingExpense] = useState(false);

  // Settle Up form state
  const [fromUserId, setFromUserId] = useState("");
  const [toUserId, setToUserId] = useState("");
  const [settlementInput, setSettlementInput] = useState("");
  const [settling, setSettling] = useState(false);

  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  function initializeSettlementDefaults(groupData) {
    if (!groupData || groupData.members.length < 2) return;
    const validIds = new Set(groupData.members.map((member) => member.id));
    setFromUserId((prev) => (validIds.has(prev) ? prev : groupData.members[0].id));
    setToUserId((prev) => (validIds.has(prev) ? prev : groupData.members[1].id));
  }

  async function fetchGroup({ showLoader = false } = {}) {
    if (showLoader) {
      setLoading(true);
      setGroup(null);
    }
    setLoadError("");
    try {
      const data = await apiRequest(`/groups/${id}`);
      setGroup(data);
      initializeSettlementDefaults(data);
      setPaidBy((prev) =>
        data.members.some((member) => member.id === prev) ? prev : data.members[0]?.id || user.id
      );
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setFormError("");
    setSuccessMessage("");
    fetchGroup({ showLoader: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function switchTab(nextTab) {
    setActiveTab(nextTab);
    setFormError("");
    setSuccessMessage("");
  }

  function applySuggestion(suggestion) {
    setActiveTab("settle");
    setFromUserId(suggestion.fromUserId);
    setToUserId(suggestion.toUserId);
    setSettlementInput(paiseToInputString(suggestion.amount));
    setFormError("");
    setSuccessMessage("");
  }

  async function handleAddExpense(event) {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");

    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setFormError("Please enter a description for the expense.");
      return;
    }

    const amountPaise = parseRupeesToPaise(amountInput);
    if (amountPaise === null) {
      setFormError("Enter a valid rupee amount (up to 2 decimal places).");
      return;
    }
    if (amountPaise < 100 || amountPaise > 10000000) {
      setFormError("Amount must be between ₹1.00 and ₹1,00,000.00.");
      return;
    }

    setAddingExpense(true);
    try {
      await apiRequest(`/groups/${id}/expenses`, {
        method: "POST",
        body: {
          description: trimmedDescription,
          amount: amountPaise,
          paidBy,
        },
      });
      setDescription("");
      setAmountInput("");
      setSuccessMessage(`Added "${trimmedDescription}" (${formatPaise(amountPaise)}).`);
      await fetchGroup();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setFormError(err.message);
    } finally {
      setAddingExpense(false);
    }
  }

  async function handleSettleUp(event) {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");

    if (!fromUserId || !toUserId || fromUserId === toUserId) {
      setFormError("Please choose two different members.");
      return;
    }

    const amountPaise = parseRupeesToPaise(settlementInput);
    if (amountPaise === null || amountPaise < 1 || amountPaise > 10000000) {
      setFormError("Enter a valid positive amount up to ₹1,00,000.00.");
      return;
    }

    setSettling(true);
    try {
      const settlement = await apiRequest(`/groups/${id}/settlements`, {
        method: "POST",
        body: {
          fromUserId,
          toUserId,
          amount: amountPaise,
        },
      });
      setSettlementInput("");
      setSuccessMessage(
        `Recorded payment: ${shortName(settlement.fromName)} paid ${shortName(
          settlement.toName
        )} ${formatPaise(settlement.amount)}.`
      );
      await fetchGroup();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setFormError(err.message);
    } finally {
      setSettling(false);
    }
  }

  if (loading) {
    return <div className="loading-state">Loading group details...</div>;
  }

  if (loadError && !group) {
    return (
      <div className="stack">
        <Link to="/" className="back-link">
          ← Back to groups
        </Link>
        <Alert type="error" message={loadError} />
      </div>
    );
  }

  if (!group) return null;

  const netLedgerBalance = group.balances.reduce((sum, member) => sum + member.balance, 0);
  const draftAmountPaise = parseRupeesToPaise(amountInput);
  const showSplitPreview =
    draftAmountPaise !== null && draftAmountPaise >= 100 && draftAmountPaise <= 10000000;
  const splitPreview = showSplitPreview ? previewEqualSplit(draftAmountPaise, group.members) : [];
  const hasRemainder = showSplitPreview && draftAmountPaise % group.members.length !== 0;

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <Link to="/" className="back-link">
            ← Back to groups
          </Link>
          <h1>{group.name}</h1>
          <p className="page-subtitle">
            {group.members.map((member) => shortName(member.name)).join(" · ")}
          </p>
        </div>

        <div className="summary-pill">
          <span>Total spent</span>
          <strong className="tabular">{formatPaise(group.totalSpent)}</strong>
        </div>
      </div>

      <Alert type="error" message={loadError} onDismiss={() => setLoadError("")} />
      <Alert
        type="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />

      <div className="detail-layout">
        <div className="stack">
          <section className="card">
            <h2 className="card-title">Member Balances</h2>
            <p className="card-subtitle">Positive means others owe them; negative means they owe.</p>
            <div className="row-list">
              {group.balances.map((member) => (
                <div key={member.userId} className="row-item">
                  <div>
                    <div className="row-primary">
                      {member.name} {member.userId === user.id ? "(You)" : ""}
                    </div>
                    <div className="row-secondary">{balanceStatusText(member.balance)}</div>
                  </div>
                  <div className={`balance-amount tabular ${balanceClass(member.balance)}`}>
                    {member.balance > 0 ? "+" : ""}
                    {formatPaise(member.balance)}
                  </div>
                </div>
              ))}
            </div>
            <div className={`ledger-check tabular ${netLedgerBalance === 0 ? "ok" : "warn"}`}>
              <span>
                {netLedgerBalance === 0 ? "Ledger balanced" : "Ledger imbalance detected"}
              </span>
              <strong>Net: {formatPaise(netLedgerBalance)}</strong>
            </div>
          </section>

          <section className="card">
            <h2 className="card-title">Who Pays Whom</h2>
            <p className="card-subtitle">Suggested payments to bring every balance to ₹0.00.</p>
            {group.suggestions.length === 0 ? (
              <p className="helper-text">All balances are settled.</p>
            ) : (
              <div className="stack" style={{ gap: "0.55rem" }}>
                {group.suggestions.map((item) => (
                  <div
                    key={`${item.fromUserId}-${item.toUserId}`}
                    className="suggestion-item"
                  >
                    <span>
                      <strong>{shortName(item.fromName)}</strong> pays{" "}
                      <strong>{shortName(item.toName)}</strong>{" "}
                      <strong className="tabular">{formatPaise(item.amount)}</strong>
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => applySuggestion(item)}
                      disabled={settling || addingExpense}
                    >
                      Settle up
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="card-title">Expenses</h2>
            <p className="card-subtitle">Newest first. Split equally among all group members.</p>

            {group.expenses.length === 0 ? (
              <div className="empty-state">No expenses yet. Add one using the form.</div>
            ) : (
              <div>
                {group.expenses.map((expense) => (
                  <div key={expense.id} className="expense-item">
                    <div className="expense-top">
                      <div>
                        <div className="row-primary">{expense.description}</div>
                        <div className="row-secondary">
                          Paid by {expense.paidByName} · {formatTimestamp(expense.createdAt)}
                        </div>
                      </div>
                      <div className="expense-amount tabular">{formatPaise(expense.amount)}</div>
                    </div>
                    <div className="share-tags">
                      {expense.shares.map((share) => (
                        <span key={share.userId} className="share-tag tabular">
                          {shortName(share.name)}: {formatPaise(share.amount)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {group.settlements.length > 0 && (
            <section className="card">
              <h2 className="card-title">Settlements</h2>
              <p className="card-subtitle">Payments recorded between members.</p>
              <div className="row-list">
                {group.settlements.map((settlement) => (
                  <div key={settlement.id} className="row-item">
                    <div>
                      <div className="row-primary">
                        {shortName(settlement.fromName)} paid {shortName(settlement.toName)}
                      </div>
                      <div className="row-secondary">{formatTimestamp(settlement.createdAt)}</div>
                    </div>
                    <div className="balance-amount balance-positive tabular">
                      {formatPaise(settlement.amount)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="card">
          <div className="tab-bar" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "expense"}
              className={`tab-btn ${activeTab === "expense" ? "active" : ""}`}
              onClick={() => switchTab("expense")}
              disabled={addingExpense || settling}
            >
              Add Expense
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "settle"}
              className={`tab-btn ${activeTab === "settle" ? "active" : ""}`}
              onClick={() => switchTab("settle")}
              disabled={addingExpense || settling}
            >
              Settle Up
            </button>
          </div>

          {activeTab === "expense" ? (
            <form className="form-stack" onSubmit={handleAddExpense}>
              <Alert type="error" message={formError} onDismiss={() => setFormError("")} />

              <div className="field">
                <label htmlFor="expense-description">Description</label>
                <input
                  id="expense-description"
                  type="text"
                  className="input"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="e.g., Dinner"
                  maxLength={200}
                  disabled={addingExpense}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="expense-amount">Amount (₹)</label>
                <input
                  id="expense-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="1"
                  max="100000"
                  className="input tabular"
                  value={amountInput}
                  onChange={(event) => setAmountInput(event.target.value)}
                  placeholder="e.g., 900.00"
                  disabled={addingExpense}
                  required
                />
                <span className="helper-text">
                  Between ₹1.00 and ₹1,00,000.00, split equally among members.
                </span>
              </div>

              <div className="field">
                <label htmlFor="expense-paid-by">Paid by</label>
                <select
                  id="expense-paid-by"
                  className="input"
                  value={paidBy}
                  onChange={(event) => setPaidBy(event.target.value)}
                  disabled={addingExpense}
                >
                  {group.members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              </div>

              {showSplitPreview && (
                <div className="split-preview">
                  <div className="split-preview-header">
                    <span>Split preview</span>
                    <span className="tabular">Total: {formatPaise(draftAmountPaise)}</span>
                  </div>
                  <div className="share-tags">
                    {splitPreview.map((share) => (
                      <span key={share.userId} className="share-tag tabular">
                        {shortName(share.name)}: {formatPaise(share.amount)}
                      </span>
                    ))}
                  </div>
                  {hasRemainder && (
                    <p className="split-preview-note">
                      Includes +1 paisa remainder rounding so shares add up exactly.
                    </p>
                  )}
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-block" disabled={addingExpense}>
                {addingExpense ? "Adding..." : "Add expense"}
              </button>
            </form>
          ) : (
            <form className="form-stack" onSubmit={handleSettleUp}>
              <Alert type="error" message={formError} onDismiss={() => setFormError("")} />

              <div className="field">
                <label htmlFor="settle-from">From (payer)</label>
                <select
                  id="settle-from"
                  className="input"
                  value={fromUserId}
                  onChange={(event) => setFromUserId(event.target.value)}
                  disabled={settling}
                >
                  {group.members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="settle-to">To (receiver)</label>
                <select
                  id="settle-to"
                  className="input"
                  value={toUserId}
                  onChange={(event) => setToUserId(event.target.value)}
                  disabled={settling}
                >
                  {group.members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="settle-amount">Amount (₹)</label>
                <input
                  id="settle-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max="100000"
                  className="input tabular"
                  value={settlementInput}
                  onChange={(event) => setSettlementInput(event.target.value)}
                  placeholder="e.g., 300.00"
                  disabled={settling}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={settling}>
                {settling ? "Recording..." : "Record payment"}
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
