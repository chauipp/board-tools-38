import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getMe, logout as apiLogout } from "../lib/auth.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Mã lỗi khi KHÔNG hỏi được server "tôi là ai" (5xx, mất mạng). Khác hẳn
  // "chưa đăng nhập" (401 → user null): trước đây hai trường hợp gộp làm một, và
  // người đang đăng nhập bị đưa ra màn đăng nhập mỗi lần server/DB trục trặc (U-21).
  const [error, setError] = useState(null);

  const checkSession = useCallback(() => {
    setLoading(true);
    setError(null);
    return getMe()
      .then(setUser)
      .catch((e) => setError(e?.code || "AUTH_ME_FAILED"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { checkSession(); }, [checkSession]);

  useEffect(() => {
    function onExpired() {
      setUser(null);
    }
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, []);

  // Đăng xuất phía client luôn xảy ra, kể cả khi server không trả lời: trước
  // đây lỗi mạng làm bỏ qua setUser(null) (người dùng bấm mà không ra được) và
  // thành unhandled rejection. Server không xoá được phiên thì chỉ ghi log; lần
  // tải trang sau getMe() sẽ thấy phiên còn và đăng nhập lại như cũ.
  async function logout() {
    try {
      const ok = await apiLogout();
      if (!ok) console.warn("[auth] server did not confirm logout");
    } catch (e) {
      console.warn("[auth] logout request failed:", e);
    } finally {
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, error, retry: checkSession, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
