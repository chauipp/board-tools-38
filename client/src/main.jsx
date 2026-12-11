import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, useParams, useLocation } from "react-router-dom";
import { I18nProvider } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { i18n } from "./lib/i18n.js";
import "@fontsource/anton";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./index.css";
import Home from "./pages/Home.jsx";
import BoardList from "./pages/BoardList.jsx";
// Hai trang nặng tải theo route (task 2.9): mở danh sách board không phải tải
// cả bản đồ ý tưởng lẫn máy tính.
const IdeaMap = React.lazy(() => import("./pages/IdeaMap.jsx"));
const Calculator = React.lazy(() => import("./pages/Calculator.jsx"));
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import AuthGate from "./components/AuthGate.jsx";
import RouteErrorBoundary from "./components/RouteErrorBoundary.jsx";
import TipLayer from "./components/TipLayer.jsx";
import DialogHost from "./components/DialogHost.jsx";

function IdentityChip() {
  const { user, logout } = useAuth();
  const [imgOk, setImgOk] = React.useState(true);

  return (
    <div className="identity-chip">
      {user.picture && imgOk && (
        <img
          className="identity-chip-avatar"
          src={user.picture}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgOk(false)}
        />
      )}
      <span className="identity-chip-name">{user.name}</span>
      <button type="button" className="btn ghost identity-chip-logout" onClick={logout}>
        <Trans>Đăng xuất</Trans>
      </button>
    </div>
  );
}

// Trang bản đồ ý tưởng có PresenceBar riêng trên thanh filter, đã gồm avatar
// và nút Đăng xuất — chip góc dưới trái ở đó là thừa và còn đè lên canvas.
// Phải nằm trong BrowserRouter mới đọc được đường dẫn hiện tại.
function GlobalIdentityChip() {
  const { pathname } = useLocation();
  if (/^\/idea-map\/[^/]+$/.test(pathname)) return null;
  return <IdentityChip />;
}

// Đổi :boardId mà element khớp vẫn là một, react-router v6 KHÔNG unmount — nó
// chỉ re-render. IdeaMap giữ past/future/selectedIds/presentIndex là state cục
// bộ, nên nếu không remount thì undo sau khi chuyển board sẽ ghi nội dung board
// cũ đè lên board mới. `key` buộc React dựng lại từ đầu ở mỗi board.
function IdeaMapRoute() {
  const { boardId } = useParams();
  return <IdeaMap key={boardId} />;
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <I18nProvider i18n={i18n}>
      {/* Tooltip chung: đọc thuộc tính `title` của mọi nút ở mọi trang. */}
      <TipLayer />
      {/* Hộp hỏi lại và thông báo của app, thay hộp của trình duyệt (lib/dialogs.js). */}
      <DialogHost />
      <AuthProvider>
        <AuthGate>
          <BrowserRouter>
            <GlobalIdentityChip />
            <RouteErrorBoundary>
            <React.Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/idea-map" element={<BoardList />} />
              <Route path="/idea-map/:boardId" element={<IdeaMapRoute />} />
              <Route path="/calculator" element={<Calculator />} />
            </Routes>
            </React.Suspense>
            </RouteErrorBoundary>
          </BrowserRouter>
        </AuthGate>
      </AuthProvider>
    </I18nProvider>
  </React.StrictMode>
);
