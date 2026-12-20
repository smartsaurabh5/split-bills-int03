import { useState } from "react";
import { apiRequest } from "../api/client.js";
import Alert from "../components/Alert.jsx";

const DEMO_ACCOUNTS = [
  { label: "Amit", email: "amit@example.com" },
  { label: "Riya", email: "riya@example.com" },
  { label: "Kabir", email: "kabir@example.com" },
];

export default function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState("amit@example.com");
  const [password, setPassword] = useState("password123");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: { email: trimmedEmail, password },
      });
      onLoginSuccess(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoAccount(demoEmail) {
    setEmail(demoEmail);
    setPassword("password123");
    setError("");
  }

  return (
    <div className="login-wrapper">
      <div className="card">
        <h1 className="card-title" style={{ fontSize: "1.35rem" }}>
          Sign in to Split Bills
        </h1>
        <p className="card-subtitle">
          Track shared trip expenses and see exactly who owes whom.
        </p>

        <form className="form-stack" onSubmit={handleSubmit}>
          <Alert type="error" message={error} onDismiss={() => setError("")} />

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="amit@example.com"
              autoComplete="username"
              disabled={submitting}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                className="input password-input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter password"
                autoComplete="current-password"
                disabled={submitting}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                disabled={submitting}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="demo-users">
          <p className="demo-users-label">Demo accounts (password: password123):</p>
          <div className="demo-chips">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemoAccount(account.email)}
                disabled={submitting}
              >
                {account.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
