
import { useEffect } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import {
  AuthProvider,
  useAuth
} from "./context/AuthContext";

import socket from "./services/socket";

// Layout components
import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";

// Pages
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import SecurityEvents from "./pages/SecurityEvents";
import Alerts from "./pages/Alerts";
import AlertDetails from "./pages/AlertDetails";
import Analytics from "./pages/Analytics";
import NetworkActivity from "./pages/NetworkActivity";
import UserManagement from "./pages/UserManagement";

// Protect routes from unauthenticated users
function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Loading SentinelX...
      </div>
    );
  }

  return isAuthenticated
    ? children
    : <Navigate to="/login" replace />;
}

// Main authenticated application
function MainLayout() {
  const { user } = useAuth();

  useEffect(() => {
    const token = localStorage.getItem("sentinelx_token");

    if (!token) return;

    socket.auth = { token };
    socket.connect();

    const handleConnect = () => {
      console.log(
        "SentinelX real-time connection established:",
        socket.id
      );
    };

    const handleDisconnect = () => {
      console.log(
        "SentinelX real-time connection disconnected"
      );
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.disconnect();
    };
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-900">
      <Sidebar />

      <main className="min-w-0 flex-1">
        <Topbar />

        <Routes>
          {/* Dashboard */}
          <Route
            path="/"
            element={<Dashboard />}
          />

          {/* Security Events */}
          <Route
            path="/events"
            element={<SecurityEvents />}
          />

          {/* Alerts */}
          <Route
            path="/alerts"
            element={<Alerts />}
          />

          <Route
            path="/alerts/:id"
            element={<AlertDetails />}
          />

          {/* Analytics */}
          <Route
            path="/analytics"
            element={<Analytics />}
          />

          {/* Network Activity */}
          <Route
            path="/network"
            element={<NetworkActivity />}
          />

          {/* ADMIN-only User Management */}
          <Route
            path="/users"
            element={
              user?.role === "ADMIN"
                ? <UserManagement />
                : <Navigate to="/" replace />
            }
          />

          {/* Unknown routes */}
          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </main>
    </div>
  );
}

// Application routes
function AppRoutes() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Loading SentinelX...
      </div>
    );
  }

  return (
    <Routes>
      {/* Login */}
      <Route
        path="/login"
        element={
          isAuthenticated
            ? <Navigate to="/" replace />
            : <Login />
        }
      />

      {/* Protected application */}
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

// Root application
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
