import { Trans } from "@lingui/react/macro";
import { useAuth } from "../context/AuthContext.jsx";
import LoginGate from "./LoginGate.jsx";

// Đang hỏi server "tôi là ai" thì chưa vẽ gì; chưa đăng nhập thì màn đăng nhập.
// Không hỏi được (server/DB lỗi, mất mạng) thì báo đúng như thế và cho thử lại —
// KHÔNG đưa ra màn đăng nhập: phiên vẫn còn, đăng nhập lại chỉ báo thất bại (U-21).
export default function AuthGate({ children }) {
  const { user, loading, error, retry } = useAuth();
  if (loading) return null;
  if (error) {
    return (
      <div style={{ padding: 40 }} role="alert">
        <p><Trans>Không kết nối được tới server để kiểm tra đăng nhập. Kiểm tra mạng rồi thử lại.</Trans></p>
        <button type="button" className="btn" onClick={retry}><Trans>Thử lại</Trans></button>
        <div style={{ marginTop: 8, fontSize: 11, color: "var(--ink-dim)" }}>{error}</div>
      </div>
    );
  }
  if (!user) return <LoginGate />;
  return children;
}
