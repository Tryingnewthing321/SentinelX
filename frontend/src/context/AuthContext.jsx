
import { useEffect, useState } from "react";

import api from "../services/api";
import { AuthContext } from "./authContext";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // ======================================================
  // INITIALIZE AUTHENTICATION
  // ======================================================

  useEffect(() => {
    const initializeAuth = async () => {
      const token = localStorage.getItem("sentinelx_token");

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.get("/auth/me");

        setUser(response.data.user);
      } catch {
        localStorage.removeItem("sentinelx_token");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // ======================================================
  // LOGIN
  // ======================================================

  const login = async (email, password) => {
    const response = await api.post("/auth/login", {
      email,
      password
    });

    const { token } = response.data;

    // Store JWT token
    localStorage.setItem("sentinelx_token", token);

    try {
      // Fetch complete authenticated user profile
      const profileResponse = await api.get("/auth/me");

      const authenticatedUser = profileResponse.data.user;

      setUser(authenticatedUser);

      return authenticatedUser;

    } catch (error) {
      // Clear invalid or unusable authentication state
      localStorage.removeItem("sentinelx_token");
      setUser(null);

      throw error;
    }
  };

  // ======================================================
  // LOGOUT
  // ======================================================

  const logout = () => {
    localStorage.removeItem("sentinelx_token");
    setUser(null);
  };

  // ======================================================
  // AUTHENTICATION CONTEXT
  // ======================================================

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
