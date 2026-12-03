
import {
  lazy,
  Suspense,
  useEffect,
  useState
} from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext.jsx";
import { useAuth } from "./context/useAuth";

import socket from "./services/socket";

// Layout components
import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";

// Lazy-loaded pages
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const SecurityEvents = lazy(() => import("./pages/SecurityEvents"));
const Alerts = lazy(() => import("./pages/Alerts"));
const AlertDetails = lazy(() => import("./pages/AlertDetails"));
const Analytics = lazy(() => import("./pages/Analytics"));
const NetworkActivity = lazy(() => import("./pages/NetworkActivity"));
const UserManagement = lazy(() => import("./pages/UserManagement"));
const Settings = lazy(() => import("./pages/Settings"));

// ======================================================
// PAGE LOADING FALLBACK
// ======================================================

function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-cyan-400">
      <div className="text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-cyan-400" />

        <p className="mt-4 text-sm text-slate-400">
          Loading SentinelX...
        </p>
      </div>
    </div>
  );
}

// ======================================================
// PROTECTED ROUTE
// ======================================================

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

// ======================================================
// MAIN AUTHENTICATED APPLICATION
// ======================================================

function MainLayout() {
  const { user } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Socket.IO connection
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

  // Close mobile sidebar when Escape is pressed
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <div className="flex min-h-screen bg-slate-900">

      {/* Mobile sidebar backdrop */}

      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
        />
      )}

      {/* Sidebar */}

      <Sidebar
        mobileOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Main content */}

      <main className="min-w-0 flex-1">

        <Topbar
          onMenuClick={() => setMobileMenuOpen(true)}
        />

        <Suspense fallback={<PageLoader />}>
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

            {/* Alert Details */}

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

            {/* Settings */}

            <Route
              path="/settings"
              element={<Settings />}
            />

            {/* Unknown routes */}

            <Route
              path="*"
              element={<Navigate to="/" replace />}
            />

          </Routes>
        </Suspense>

      </main>
    </div>
  );
}

// ======================================================
// APPLICATION ROUTES
// ======================================================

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
    <Suspense fallback={<PageLoader />}>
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
    </Suspense>
  );
}

// ======================================================
// ROOT APPLICATION
// ======================================================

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
