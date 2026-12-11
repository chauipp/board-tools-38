import { normalizeWorkspace } from "../../lib/workspace-state.js";
import { Link } from "react-router-dom";
import { Trans, useLingui } from "@lingui/react/macro";
import { boardExport } from "../../lib/board-export.js";
import { BOARD_BGS, BOARD_GRIDS, COLOR_PACKS } from "../../lib/board-theme.js";
import LocaleToggle from "../LocaleToggle.jsx";
import PdfUsage from "../PdfUsage.jsx";
import { IconSketch, IconMenu, IconSearch, IconBoardStyle } from "./icons.jsx";
import TopMenu from "./TopMenu.jsx";
import { useBoard } from "../../lib/board-context.js";
import { BOARD_LAYERS, LAYER_PLAY } from "../../../../shared/board-layers.js";
import { LAYER_DIM_MAX, LAYER_DIM_MIN } from "../../lib/layer-prefs.js";
import { DEFAULT_EDGE_MOTION, EDGE_MOTION_LIMITS } from "../../lib/edge-motion.js";

// Đảo to góc trên trái: menu ☰, tên board, tìm kiếm, menu Giao diện và số bộ
// lọc đang bật. Trước là một khối JSX
// trong IdeaMap.jsx; cây DOM và class giữ nguyên.
export default function BoardTopBar({ activeFilterCount, clearFilters, exportVersionedJson, goToMatch, matchCount, matchIdx, matches, openSnapshots, outlineOpen, search, searchInputRef, searchOpen, setBoardBg, setBoardGrid, setBoardPack, setIoMode, setIoOpen, setIoText, setOutlineOpen, setSearch, setTheme, setWheelMode, skin, startPresentation, theme, toggleSearch, toggleSkin, viewportSize, wheelMode, workspace, workspaceCameraRef }) {
  const { store, camera, edgeMotion, setEdgeMotion, edgeMotionPrefs, setEdgeMotionPrefs, layers } = useBoard();
  const { board, boardName, role } = store;
  const { setView, view } = camera;
  const { t } = useLingui();
  const motionLabels = {
    speed: t`Tốc độ chấm (đơn vị canvas/giây)`,
    gap: t`Chấm lớn đến chấm nhỏ (giây)`,
    interval: t`Giữa hai chấm lớn (giây)`
  };
  function updateMotionPref(key, value) {
    setEdgeMotionPrefs((prefs) => prefs[key] === value ? prefs : { ...prefs, [key]: value });
  }
  // Tên preset nằm ở đây chứ không ở lib/board-theme.js: module đó là dữ liệu
  // thuần, test bằng node:test, không kéo được `t` của lingui vào.
  const BG_LABEL = {
    paper: t`Giấy kraft`, white: t`Trắng`, slate: t`Xám đá`,
    mint: t`Bạc hà`, blush: t`Hồng phấn`, sky: t`Xanh trời`,
    sand: t`Cát`, lavender: t`Oải hương`, blueprint: t`Bản vẽ`
  };
  const GRID_LABEL = {
    dots: t`Lưới chấm`, lines: t`Lưới ô`, plain: t`Không lưới`
  };
  const PACK_LABEL = {
    pastel: t`Pastel`, vivid: t`Rực`, mono: t`Đơn sắc`,
    earth: t`Đất`, neon: t`Neon`
  };
  return (
    <>
      {/* ĐẢO TO — góc trên trái. Vừa là bảng điều khiển (☰, tên board, tìm kiếm,
          bật/tắt panel) vừa là CHỖ NEO của các đảo nhỏ. Nó co lại còn bằng đúng
          hàng nút của mình khi không panel nào neo vào, nên bảng trống thì không
          còn một pixel nào bị chiếm — khác hẳn .topbar + .filterbar cũ ăn ~140px
          vĩnh viễn. */}
      <div className="island tl">
        <div className="island-row">
          {/* Một ☰ duy nhất thay cho ba menu Board/Dữ liệu/Xem + cụm thiết lập:
              tất cả đều là việc thỉnh thoảng mới làm, không đáng chiếm mặt tiền.
              data-mutating = móc CSS đánh dấu control ghi dữ liệu board; ở chế độ
              chỉ xem chúng bị vô hiệu hoá, phần còn lại vẫn dùng được.
              "Mời thành viên" nằm ở PresenceBar (đảo người), cạnh danh sách người
              đang mở board — mời ai đó là việc của cùng một mạch suy nghĩ. */}
          <TopMenu label={<IconMenu />} title={t`Menu`}>
            <Link to="/idea-map" className="btn ghost"><Trans>← Danh sách bảng</Trans></Link>
            <div className="menubar-sep" />
            <button className="btn ghost" onClick={() => { setIoMode("export"); setIoText(JSON.stringify(boardExport(board, view, boardName, store.lastUpdatedAtRef.current), null, 2)); setIoOpen(true); }}><Trans>Xuất JSON</Trans></button>
            <button className="btn ghost" onClick={exportVersionedJson}><Trans>Tải JSON</Trans></button>
            <button className="btn ghost" data-mutating onClick={() => { setIoMode("import"); setIoText(""); setIoOpen(true); }}><Trans>Nhập JSON</Trans></button>
            <button className="btn ghost" onClick={openSnapshots}><Trans>Bản lưu</Trans></button>
            {/* Dung lượng PDF đứng cùng nhóm "dữ liệu" với Xuất/Nhập JSON, không
                đứng cùng nhóm "cách xem" — nó nói về thứ đang chiếm chỗ trên
                kho, chứ không đổi gì trên màn hình. */}
            <PdfUsage />
            <div className="menubar-sep" />
            <button className="btn ghost" disabled={board.groups.length === 0} onClick={startPresentation}><Trans>Trình chiếu</Trans></button>
            <button className={"btn ghost toggle" + (outlineOpen ? " active" : "")} onClick={() => setOutlineOpen((v) => !v)}><Trans>Mục lục</Trans></button>
            {/* Ngôn ngữ, sáng/tối và skin đã rời menu này sang panel Giao diện ở
                thanh đáy — chúng cùng một họ với nền bảng và bộ màu, để rải hai
                chỗ thì muốn chỉnh giao diện phải nhớ mở hai nơi. Còn lại ở đây
                đúng ba nhóm: đi đâu, dữ liệu, và cách xem. */}
          </TopMenu>

          <span className="island-name" title={boardName}>{boardName}</span>

          <button
            type="button"
            className={"island-btn" + (searchOpen ? " on" : "")}
            title={t`Tìm kiếm (Ctrl+F)`}
            onClick={toggleSearch}
          ><IconSearch /></button>
          {searchOpen && (
            <div className="search-box">
              <input
                ref={searchInputRef}
                type="text"
                placeholder={t`Tìm theo tên/mô tả…`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { e.preventDefault(); goToMatch(e.shiftKey ? -1 : 1); }
                  // Escape đóng ô tìm — cùng phản xạ với mọi ô nhập khác trong app.
                  if (e.key === "Escape") { e.preventDefault(); toggleSearch(); }
                }}
              />
              {search.trim() && (
                <>
                  <span className="search-count mono">{matches.length ? matchIdx + 1 : 0}/{matches.length}</span>
                  <button type="button" className="island-btn" title={t`Kết quả trước (Shift+Enter)`} onClick={() => goToMatch(-1)}>↑</button>
                  <button type="button" className="island-btn" title={t`Kết quả sau (Enter)`} onClick={() => goToMatch(1)}>↓</button>
                </>
              )}
            </div>
          )}

          <div className="island-sep" />

          {/* HAI LỚP của board (shared/board-layers.js): lớp Làm là board như
              trước giờ, lớp Chơi là thứ tự người chơi đi qua. Công tắc và độ mờ
              của lớp còn lại là tuỳ chọn RIÊNG từng người (localStorage, như
              "Chấm chạy trên dây nối"), không ghi vào board — nên không mang
              data-mutating và người chỉ xem vẫn đổi được. */}
          <div className="layer-switch" role="group" aria-label={t`Lớp của bảng`}>
            {BOARD_LAYERS.map((layer) => (
              <button
                key={layer}
                type="button"
                className={"layer-switch-btn" + (layers.mode === layer ? " on" : "")}
                aria-pressed={layers.mode === layer}
                data-layer={layer}
                title={layer === LAYER_PLAY ? t`Chế độ chơi: thứ tự người chơi đi qua` : t`Chế độ làm: bảng làm việc`}
                onClick={() => layers.setMode(layer)}
              >{layer === LAYER_PLAY ? <Trans>Chơi</Trans> : <Trans>Làm</Trans>}</button>
            ))}
          </div>
          {/* Thanh này chỉnh độ mờ của thứ KHÔNG thuộc lớp đang xem. Ở chế độ
              Làm, board chưa dùng lớp Chơi thì không có gì mờ cả, nên thanh
              trượt không điều khiển gì: chỉ hiện ở chế độ Chơi, hoặc khi chế độ
              Làm đang có thẻ / dây nối chỉ thuộc lớp Chơi. */}
          {(layers.isPlay || layers.hasDimmed) && (
            <label className="layer-dim" title={t`Độ mờ của lớp còn lại`}>
              <input
                type="range"
                min={LAYER_DIM_MIN} max={LAYER_DIM_MAX} step="1"
                value={layers.dim}
                aria-label={t`Độ mờ của lớp còn lại`}
                onChange={(event) => layers.setDim(event.target.value)}
              />
              <span className="mono">{layers.dim}%</span>
            </label>
          )}

          <div className="island-sep" />

          {/* Giao diện đứng ở ĐÂY chứ không ở thanh đáy: ba nút dưới đó mở ra bộ
              LỌC (bấm chip là thẻ bị làm mờ), còn cái này là THIẾT LẬP, không lọc
              gì cả. Cùng một dải chỉ cách nhau một vạch ngăn thì vẫn đọc ra là
              cùng loại — phải tách hẳn sang chỗ khác.
              Nội dung bung ra ngay dưới nút, không hiện tuốt dưới đáy: bấm ở đây
              mà kết quả nhảy ra chỗ khác thì mắt phải đi tìm. */}
          <TopMenu label={<IconBoardStyle />} title={t`Giao diện`} wide closeOnClick={false}>
            {/* Ranh giới quan trọng nhất của bảng này: ba hàng trên chỉ đổi cho
                MÌNH (localStorage), hai hàng dưới ghi vào dữ liệu board nên MỌI
                NGƯỜI cùng thấy. Không nói rõ thì người ta đổi nền bảng mà tưởng
                chỉ mình thấy. Hai hàng dưới đã mang data-mutating nên tài khoản
                chỉ xem thấy chúng mờ đi — thêm một tín hiệu nữa cùng hướng. */}
            <div className="theme-section"><Trans>Chỉ mình bạn thấy</Trans></div>
            <details className="look-section">
              <summary><Trans>Bố cục và ngôn ngữ</Trans></summary>
              <div className="look-section-content">
                <div className="theme-row workspace-settings">
                  <span role="status" aria-live="polite">{workspace.status === "account-changed" ? t`Tài khoản đã thay đổi — tải lại trang để đồng bộ` : workspace.status === "local" ? t`Giao diện lưu trên máy — chờ đồng bộ` : workspace.status === "saved" ? t`Giao diện đã đồng bộ` : t`Đang lưu giao diện…`}</span>
                  <button type="button" className="btn ghost small" onClick={() => {
                    const defaults = normalizeWorkspace();
                    workspace.update({ ...defaults, camera: { x: viewportSize.w / 2, y: viewportSize.h / 2, scale: 1 } });
                    const view = { panX: 0, panY: 0, scale: 1 };
                    workspaceCameraRef.current = { controller: workspace.controller, hydration: workspace.hydration, ...viewportSize, applying: view };
                    setView(view);
                    void workspace.flush();
                  }}><Trans>Đặt lại giao diện</Trans></button>
                </div>
                <div className="theme-row">
                  <span className="fb-count"><Trans>Ngôn ngữ</Trans></span>
                  <div className="fb-chips"><LocaleToggle /></div>
                </div>
              </div>
            </details>
            <details className="look-section">
              <summary><Trans>Hiển thị và thao tác</Trans></summary>
              <div className="look-section-content">
                <div className="theme-row">
                  <span className="fb-count"><Trans>Sáng/tối</Trans></span>
                  <div className="fb-chips">
                    <button
                      className={"btn ghost toggle" + (theme === "light" ? " active" : "")}
                      onClick={() => setTheme("light")}
                    ><Trans>Sáng</Trans></button>
                    <button
                      className={"btn ghost toggle" + (theme === "dark" ? " active" : "")}
                      onClick={() => setTheme("dark")}
                    ><Trans>Tối</Trans></button>
                  </div>
                </div>
                {/* Cuộn hai ngón nghĩa là gì. Đứng ở nhóm "chỉ mình bạn thấy" vì nó
                    là chuyện CÁI MÁY đang cầm, không phải chuyện cái bảng: cùng một
                    board mở trên laptop và trên máy có chuột rời thì hai người muốn
                    hai hành vi khác nhau.
                    "Tự động" nhận thiết bị theo dấu hiệu của từng sự kiện wheel và
                    đúng gần hết các trường hợp — nhưng trên macOS thì nút lăn chuột
                    cho ra đúng những con số mà touchpad cho, không có cách nào tách.
                    Đó là lý do hai nút chọn tay tồn tại, không phải để cho đủ bộ. */}
                <div className="theme-row">
                  <span className="fb-count"><Trans>Cuộn hai ngón</Trans></span>
                  <div className="fb-chips">
                    <button
                      className={"btn ghost toggle" + (wheelMode === "auto" ? " active" : "")}
                      title={t`Nhận thiết bị theo cách cuộn: touchpad thì lia bảng, nút lăn thì thu phóng`}
                      onClick={() => setWheelMode("auto")}
                    ><Trans>Tự động</Trans></button>
                    <button
                      className={"btn ghost toggle" + (wheelMode === "pan" ? " active" : "")}
                      title={t`Cuộn luôn là lia bảng. Chụm hai ngón (hoặc Ctrl+cuộn) để thu phóng`}
                      onClick={() => setWheelMode("pan")}
                    ><Trans>Lia bảng</Trans></button>
                    <button
                      className={"btn ghost toggle" + (wheelMode === "zoom" ? " active" : "")}
                      title={t`Cuộn luôn là thu phóng. Giữ Shift để lia bảng`}
                      onClick={() => setWheelMode("zoom")}
                    ><Trans>Thu phóng</Trans></button>
                  </div>
                </div>
                <div className="theme-row">
                  <span className="fb-count"><Trans>Kiểu vẽ</Trans></span>
                  <div className="fb-chips">
                    <button
                      className={"btn ghost toggle" + (skin !== "sketch" ? " active" : "")}
                      onClick={() => { if (skin === "sketch") toggleSkin(); }}
                    ><Trans>Sạch</Trans></button>
                    <button
                      className={"btn ghost toggle" + (skin === "sketch" ? " active" : "")}
                      onClick={() => { if (skin !== "sketch") toggleSkin(); }}
                    ><IconSketch /> <Trans>Vẽ tay</Trans></button>
                  </div>
                </div>
              </div>
            </details>

            <details className="look-section">
              <summary><Trans>Chấm chạy trên dây nối</Trans></summary>
              <div className="look-section-content">
                <label className="theme-row">
                  <span className="fb-count"><Trans>Bật hiệu ứng</Trans></span>
                  <input type="checkbox" role="switch" checked={edgeMotion} onChange={(event) => setEdgeMotion(event.target.checked)} />
                </label>
                {edgeMotion && (
                  <div className="edge-motion-settings">
                    {Object.entries(EDGE_MOTION_LIMITS).map(([key, limits]) => (
                      <div className="edge-motion-setting" key={key}>
                        <span>{motionLabels[key]}</span>
                        <div className="edge-motion-controls">
                          <input
                            type="range"
                            aria-label={motionLabels[key]}
                            {...limits}
                            value={edgeMotionPrefs[key]}
                            onChange={(event) => updateMotionPref(key, event.target.valueAsNumber)}
                          />
                          <input
                            key={edgeMotionPrefs[key]}
                            type="number"
                            aria-label={motionLabels[key]}
                            {...limits}
                            defaultValue={edgeMotionPrefs[key]}
                            onBlur={(event) => {
                              const field = event.currentTarget;
                              const entered = field.valueAsNumber;
                              const value = Number.isFinite(entered)
                                ? Math.max(limits.min, Math.min(limits.max, Math.round(entered / limits.step) * limits.step))
                                : edgeMotionPrefs[key];
                              const rounded = Number(value.toFixed(2));
                              field.value = String(rounded);
                              updateMotionPref(key, rounded);
                            }}
                            onKeyDown={(event) => {
                              if (event.key !== "Enter") return;
                              event.preventDefault();
                              event.currentTarget.blur();
                            }}
                          />
                        </div>
                      </div>
                    ))}
                    <button className="btn ghost" type="button" onClick={() => setEdgeMotionPrefs(DEFAULT_EDGE_MOTION)}>
                      <Trans>Khôi phục nhịp mặc định</Trans>
                    </button>
                  </div>
                )}
              </div>
            </details>

            <div className="theme-section"><Trans>Mọi người cùng thấy</Trans></div>
            <details className="look-section">
              <summary><Trans>Nền, lưới và bộ màu</Trans></summary>
              <div className="look-section-content">
                <div className="theme-row">
                  <span className="fb-count"><Trans>Nền bảng</Trans></span>
                  <div className="fb-chips">
                    {/* Nút đầu là "theo giao diện" (bg = null): nền chạy theo sáng/tối
                        như trước khi có preset. Nó KHÔNG nằm trong BOARD_BGS vì đó là
                        danh sách preset, còn đây là "không preset nào". */}
                    <button
                      className={"bg-swatch bg-none" + (board.bg == null ? " on" : "")}
                      data-mutating
                      disabled={role === "viewer"}
                      onClick={() => setBoardBg(null)}
                      title={t`Theo giao diện sáng/tối`}
                    />
                    {BOARD_BGS.map((id) => (
                      <button
                        key={id}
                        className={"bg-swatch" + (board.bg === id ? " on" : "")}
                        data-bg={id}
                        data-mutating
                        disabled={role === "viewer"}
                        onClick={() => setBoardBg(id)}
                        title={BG_LABEL[id]}
                      />
                    ))}
                  </div>
                </div>
                <div className="theme-row">
                  <span className="fb-count"><Trans>Lưới</Trans></span>
                  <div className="fb-chips">
                    {/* Lưới chấm là kiểu duy nhất có từ đầu nên nó là grid = null,
                        y hệt "theo giao diện" ở hàng nền: board cũ trong DB không có
                        field này và phải vẽ ra đúng như trước. */}
                    <button
                      className={"grid-swatch" + (board.grid == null ? " on" : "")}
                      data-grid="dots"
                      data-mutating
                      disabled={role === "viewer"}
                      onClick={() => setBoardGrid(null)}
                      title={GRID_LABEL.dots}
                    />
                    {BOARD_GRIDS.map((id) => (
                      <button
                        key={id}
                        className={"grid-swatch" + (board.grid === id ? " on" : "")}
                        data-grid={id}
                        data-mutating
                        disabled={role === "viewer"}
                        onClick={() => setBoardGrid(id)}
                        title={GRID_LABEL[id]}
                      />
                    ))}
                  </div>
                </div>
                <div className="theme-row">
                  <span className="fb-count"><Trans>Bộ màu</Trans></span>
                  <div className="fb-chips">
                    <button
                      className={"btn ghost toggle" + (board.pack == null ? " active" : "")}
                      data-mutating
                      disabled={role === "viewer"}
                      onClick={() => setBoardPack(null)}
                    ><Trans>Cổ điển</Trans></button>
                    {COLOR_PACKS.map((id) => (
                      <button
                        key={id}
                        className={"btn ghost toggle" + (board.pack === id ? " active" : "")}
                        data-mutating
                        disabled={role === "viewer"}
                        onClick={() => setBoardPack(id)}
                      >{PACK_LABEL[id]}</button>
                    ))}
                  </div>
                </div>
              </div>
            </details>
          </TopMenu>
        </div>

        {activeFilterCount > 0 && (
          <div className="fb-tail">
            <span className="fb-count mono" title={t`Số thẻ khớp bộ lọc`}>
              <Trans>Khớp {matchCount}/{board.nodes.length}</Trans>
            </span>
            <button className="fb-clear" onClick={clearFilters}><Trans>Xoá lọc</Trans></button>
          </div>
        )}

      </div>
    </>
  );
}
