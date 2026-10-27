import { createContext, useCallback, useContext, useState } from "react";
import API from "../api/axios.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("user");
    return stored ? JSON.parse(stored) : null;
  });

  const login = (token, userData) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  };

  // Re-reads the account from the server (e.g. to pick up an NGO verification decision).
  const refreshUser = useCallback(async () => {
    try {
      const { data } = await API.get("/auth/me");
      const fresh = {
        id: data._id,
        name: data.name,
        email: data.email,
        role: data.role,
        verificationStatus: data.verificationStatus || "approved",
        verificationNote: data.verificationNote || "",
      };
      localStorage.setItem("user", JSON.stringify(fresh));
      setUser(fresh);
      return fresh;
    } catch {
      return null;
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
