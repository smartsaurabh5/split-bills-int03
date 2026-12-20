import { Link } from "react-router-dom";

export default function Navbar({ user, onLogout }) {
  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            ₹
          </span>
          <span className="brand-text">
            <strong>Split Bills</strong>
            <small>INT-03</small>
          </span>
        </Link>

        {user && (
          <div className="navbar-user">
            <span className="user-pill">{user.name}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLogout}>
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
