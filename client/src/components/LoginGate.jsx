import { useEffect, useRef, useState } from "react";
import { Trans } from "@lingui/react/macro";
import { useAuth } from "../context/AuthContext.jsx";
import { loginWithGoogle, loginWithPassword } from "../lib/auth.js";
import { APP_NAME } from "../lib/usePageTitle.js";
import { useSpotlight } from "../lib/useSpotlight.js";

const GSI_SRC = "https://accounts.google.com/gsi/client";

function loadGsiScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const existing = document.querySelector(`script[src="${GSI_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("GSI_LOAD_FAILED")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = GSI_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("GSI_LOAD_FAILED"));
    document.head.appendChild(script);
  });
}

// Decode-only (no signature check — the server is the one that verifies the
// token). Used purely to show the user which account was rejected.
function decodeEmailFromIdToken(idToken) {
  try {
    const payload = idToken.split(".")[1];
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "===".slice((base64.length + 3) % 4);
    const json = atob(padded);
    return JSON.parse(json).email || null;
  } catch (e) {
    return null;
  }
}

export default function LoginGate() {
  const { setUser } = useAuth();
  const buttonRef = useRef(null);
  const gateRef = useRef(null);
  const cardRef = useRef(null);
  useSpotlight(gateRef, cardRef);
  const [googleUnavailable, setGoogleUnavailable] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState(null);
  const [rejectedEmail, setRejectedEmail] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    if (submitting || !username.trim() || !password) return;
    setSubmitting(true);
    setError(null);
    try {
      const user = await loginWithPassword(username.trim(), password);
      setUser(user);
    } catch (e) {
      setPassword("");
      if (e.code === "INVALID_CREDENTIALS") setError("invalid_credentials");
      else if (e.code === "TOO_MANY_ATTEMPTS") setError("too_many_attempts");
      else setError("login_failed");
      setSubmitting(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    loadGsiScript()
      .then(() => {
        if (cancelled) return;
        window.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
          callback: async (response) => {
            // Chọn tài khoản xong là chờ server xác minh: hiện trạng thái đang
            // đăng nhập, như đường mật khẩu (P3 đăng nhập).
            setGoogleBusy(true);
            setError(null);
            try {
              const user = await loginWithGoogle(response.credential);
              setUser(user);
            } catch (e) {
              setGoogleBusy(false);
              if (e.code === "NOT_ALLOWED") {
                setRejectedEmail(decodeEmailFromIdToken(response.credential));
                setError("not_allowed");
              } else {
                setError("login_failed");
              }
            }
          }
        });
        if (buttonRef.current) {
          window.google.accounts.id.renderButton(buttonRef.current, { theme: "outline", size: "large" });
        }
      })
      // Script Google bị chặn / mất mạng: người dùng CHƯA làm gì, nên không báo
      // "Đăng nhập thất bại" — chỉ nói nút Google không dùng được, đăng nhập
      // bằng mật khẩu vẫn chạy (P3 đăng nhập).
      .catch(() => { if (!cancelled) setGoogleUnavailable(true); });
    return () => {
      cancelled = true;
    };
  }, [setUser]);

  return (
    <div className="login-gate" ref={gateRef}>
      <div className="login-card" ref={cardRef}>
        <h1>
          {APP_NAME}
        </h1>
        <p>
          <Trans>Đăng nhập để tiếp tục.</Trans>
        </p>
        <div ref={buttonRef} />
        {googleUnavailable && (
          <p className="login-note" style={{ fontSize: 12, color: "var(--ink-dim)" }}>
            <Trans>Không tải được đăng nhập Google. Bạn vẫn có thể đăng nhập bằng tên đăng nhập và mật khẩu.</Trans>
          </p>
        )}
        {googleBusy && <p className="login-note" role="status" style={{ fontSize: 12 }}><Trans>Đang đăng nhập…</Trans></p>}
        <div className="login-divider">
          <span>
            <Trans>hoặc</Trans>
          </span>
        </div>
        <form className="login-form" onSubmit={handlePasswordSubmit}>
          <label className="login-field">
            <input
              placeholder=" "
              type="text"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={64}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <span>
              <Trans>Tên đăng nhập</Trans>
            </span>
          </label>
          <label className="login-field">
            <input
              placeholder=" "
              type="password"
              name="password"
              autoComplete="current-password"
              maxLength={256}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <span>
              <Trans>Mật khẩu</Trans>
            </span>
          </label>
          <button type="submit" className="btn" disabled={submitting || !username.trim() || !password}>
            {submitting ? <Trans>Đang đăng nhập…</Trans> : <Trans>Đăng nhập</Trans>}
          </button>
        </form>
        {error === "not_allowed" && (
          <p className="login-error">
            {rejectedEmail ? (
              <Trans>Tài khoản {rejectedEmail} chưa được cấp quyền truy cập.</Trans>
            ) : (
              <Trans>Tài khoản này chưa được cấp quyền truy cập.</Trans>
            )}
          </p>
        )}
        {error === "invalid_credentials" && (
          <p className="login-error">
            <Trans>Sai tên đăng nhập hoặc mật khẩu.</Trans>
          </p>
        )}
        {error === "too_many_attempts" && (
          <p className="login-error">
            <Trans>Thử sai quá nhiều lần, đợi vài phút rồi thử lại.</Trans>
          </p>
        )}
        {error === "login_failed" && (
          <p className="login-error">
            <Trans>Đăng nhập thất bại, thử lại.</Trans>
          </p>
        )}
      </div>
    </div>
  );
}
