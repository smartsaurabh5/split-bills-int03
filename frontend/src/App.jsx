import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { apiRequest, getStoredToken, setStoredToken } from "./api/client.js";
import Navbar from "./components/Navbar.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import GroupsPage from "./pages/GroupsPage.jsx";
import GroupDetailPage from "./pages/GroupDetailPage.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(Boolean(getStoredToken()));

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    let active = true;
    apiRequest("/auth/me")
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        setStoredToken(null);
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleLoginSuccess(token, loggedInUser) {
    setStoredToken(token);
    setUser(loggedInUser);
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
  }

  if (checkingSession) {
    return (
      <>
        <Navbar user={null} onLogout={handleLogout} />
        <main className="container main-content">
          <div className="loading-state">Checking your session...</div>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar user={user} onLogout={handleLogout} />
      <main className="container main-content">
        <Routes>
          <Route
            path="/login"
            element={
              user ? (
                <Navigate to="/" replace />
              ) : (
                <LoginPage onLoginSuccess={handleLoginSuccess} />
              )
            }
          />
          <Route
            path="/"
            element={
              user ? (
                <GroupsPage user={user} onUnauthorized={handleLogout} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route
            path="/groups/:id"
            element={
              user ? (
                <GroupDetailPage user={user} onUnauthorized={handleLogout} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to={user ? "/" : "/login"} replace />} />
        </Routes>
      </main>
    </>
  );
}
