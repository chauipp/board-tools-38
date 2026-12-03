import { Component, lazy, Suspense } from "react";
import { Trans, useLingui } from "@lingui/react/macro";

// Panel ném lỗi khi render (hay chunk của nó không tải được) chỉ được hỏng CHÍNH
// nó. Không có lớp này, React gỡ cả cây giao diện và board thành trang trắng —
// và vì panel đang mở được lưu vào workspace của từng người, nó mở lại, trắng
// trang, ở mọi lần vào board sau đó (Reports, #37). Nút đóng gọi onClose của
// panel, tức là xoá inspector khỏi workspace: lần sau vào board không mở lại.
class PanelErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  // Panel Chi tiết thiết kế giữ nguyên instance khi đổi sang thẻ khác: thẻ đổi
  // (resetKey đổi) thì thử dựng lại, đừng để lỗi của thẻ cũ dính sang thẻ mới.
  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  componentDidCatch(error, info) {
    console.error("Panel của dock bị lỗi khi hiển thị:", error, info?.componentStack);
  }

  render() {
    if (this.state.error) return <PanelErrorFallback error={this.state.error} onClose={this.props.onClose} />;
    return this.props.children;
  }
}

function PanelErrorFallback({ error, onClose }) {
  const { t } = useLingui();
  return (
    <section className="gd-panel gd-panel-error" role="alert">
      <div className="gd-panel-head">
        <div><h2><Trans>Panel này gặp lỗi</Trans></h2></div>
        {onClose && <button type="button" className="btn ghost icon" aria-label={t`Đóng panel bị lỗi`} onClick={onClose}>×</button>}
      </div>
      <p className="gd-help"><Trans>Panel không hiển thị được. Board và dữ liệu vẫn an toàn. Đóng panel rồi mở lại để thử lần nữa.</Trans></p>
      {onClose && <button type="button" className="btn" onClick={onClose}><Trans>Đóng panel</Trans></button>}
      <div style={{ marginTop: 8, fontSize: 11, color: "var(--ink-dim)" }}>{String(error?.message || error)}</div>
    </section>
  );
}

// Panel tải chậm (React.lazy) mà chỗ dùng không phải đổi gì: component trả về
// tự bọc Suspense với fallback rỗng, và error boundary ở trên. Hai lớp này
// không thêm nút DOM nào, nên khi panel đã tải thì cây DOM y hệt lúc import
// tĩnh; lần mở đầu tiên panel chỉ hiện trễ đúng thời gian tải chunk của nó.
export function lazyPanel(load) {
  const Lazy = lazy(load);
  return function LazyPanel(props) {
    return (
      <PanelErrorBoundary onClose={props.onClose} resetKey={props.node?.id ?? null}>
        <Suspense fallback={null}>
          <Lazy {...props} />
        </Suspense>
      </PanelErrorBoundary>
    );
  };
}
