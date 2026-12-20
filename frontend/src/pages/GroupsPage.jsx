import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import Alert from "../components/Alert.jsx";
import { formatPaise, shortName } from "../utils/format.js";

function balanceClass(amount) {
  if (amount > 0) return "balance-positive";
  if (amount < 0) return "balance-negative";
  return "balance-zero";
}

function balanceLabel(amount) {
  if (amount > 0) return `You get back ${formatPaise(amount)}`;
  if (amount < 0) return `You owe ${formatPaise(Math.abs(amount))}`;
  return "Settled up";
}

export default function GroupsPage({ user, onUnauthorized }) {
  const [groups, setGroups] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [groupName, setGroupName] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function loadData() {
    setLoading(true);
    setLoadError("");
    try {
      const [groupsRes, usersRes] = await Promise.all([
        apiRequest("/groups"),
        apiRequest("/users"),
      ]);
      setGroups(groupsRes.groups || []);
      setAllUsers(usersRes.users || []);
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
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleMember(userId) {
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  }

  async function handleCreateGroup(event) {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");

    const trimmedName = groupName.trim();
    if (!trimmedName) {
      setFormError("Please enter a group name.");
      return;
    }

    const memberIds = Array.from(new Set([user.id, ...selectedIds]));
    if (memberIds.length < 2) {
      setFormError("Select at least one other member to create a group.");
      return;
    }

    setCreating(true);
    try {
      const created = await apiRequest("/groups", {
        method: "POST",
        body: { name: trimmedName, memberIds },
      });
      setGroupName("");
      setSelectedIds([]);
      setSuccessMessage(`Group "${created.name}" created.`);
      const groupsRes = await apiRequest("/groups");
      setGroups(groupsRes.groups || []);
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setFormError(err.message);
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return <div className="loading-state">Loading your groups...</div>;
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Your Groups</h1>
          <p className="page-subtitle">Select a group to view balances and add expenses.</p>
        </div>
      </div>

      <Alert type="error" message={loadError} onDismiss={() => setLoadError("")} />
      <Alert
        type="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />

      <div className="groups-layout">
        <section className="stack">
          {groups.length === 0 ? (
            <div className="card empty-state">
              <p>You are not in any groups yet.</p>
              <p style={{ marginTop: "0.35rem" }}>Create your first group to start splitting bills.</p>
            </div>
          ) : (
            groups.map((group) => (
              <Link key={group.id} to={`/groups/${group.id}`} className="group-card">
                <div className="group-card-top">
                  <div>
                    <h3>{group.name}</h3>
                    <p className="group-meta">
                      {group.members.map((member) => shortName(member.name)).join(", ")}
                    </p>
                  </div>
                  <span className={`tabular ${balanceClass(group.myBalance)}`}>
                    {balanceLabel(group.myBalance)}
                  </span>
                </div>
                <div className="group-card-bottom">
                  <span>
                    {group.expenseCount} {group.expenseCount === 1 ? "expense" : "expenses"}
                  </span>
                  <span className="tabular">Total: {formatPaise(group.totalSpent)}</span>
                </div>
              </Link>
            ))
          )}
        </section>

        <aside className="card">
          <h2 className="card-title">Create Group</h2>
          <p className="card-subtitle">You are added automatically. Pick at least one friend.</p>

          <form className="form-stack" onSubmit={handleCreateGroup}>
            <Alert type="error" message={formError} onDismiss={() => setFormError("")} />

            <div className="field">
              <label htmlFor="group-name">Group name</label>
              <input
                id="group-name"
                type="text"
                className="input"
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
                placeholder="e.g., Goa Trip"
                maxLength={100}
                disabled={creating}
                required
              />
            </div>

            <div className="field">
              <span className="field-label">Members</span>
              <div className="checkbox-list">
                {allUsers.map((person) => {
                  const isSelf = person.id === user.id;
                  const checked = isSelf || selectedIds.includes(person.id);

                  return (
                    <label
                      key={person.id}
                      className={`checkbox-row ${isSelf ? "locked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isSelf || creating}
                        onChange={() => toggleMember(person.id)}
                      />
                      <span className="checkbox-meta">
                        <span>
                          {person.name} {isSelf ? "(You)" : ""}
                        </span>
                        <small>{person.email}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={creating}>
              {creating ? "Creating..." : "Create group"}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
