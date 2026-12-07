import { Component } from "react";
import { useLocation } from "react-router-dom";
import { Trans } from "@lingui/react/macro";

// Lỗi khi tải hoặc dựng một trang (CQ-28). Trang IdeaMap và Calculator là
// React.lazy: chunk của chúng tải lỗi khi có bản deploy mới lúc tab còn mở
// (tên chunk cũ không còn) hoặc khi mất mạng. Không có lớp này thì React gỡ cả
// cây và app thành trang trắng. Nút "Tải lại trang" lấy lại index.html mới,
// nên cũng chữa được trường hợp deploy.
//
// Đổi đường dẫn thì thử dựng lại: lỗi của trang trước không dính sang trang sau.
export default function RouteErrorBoundary({ children }) {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
}

class Boundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  componentDidCatch(error, info) {
    console.error("Page failed to load:", error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div style={{ padding: 40 }} role="alert">
        <p><Trans>Không mở được trang này. Có thể app vừa được cập nhật hoặc mạng bị ngắt.</Trans></p>
        <button type="button" className="btn" onClick={() => window.location.reload()}><Trans>Tải lại trang</Trans></button>
        <div style={{ marginTop: 8, fontSize: 11, color: "var(--ink-dim)" }}>{String(error?.message || error)}</div>
      </div>
    );
  }
}
