# Branch Collapse Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development. Steps use checkbox syntax. Mỗi agent chỉ nhận task được giao và các ràng buộc chung. Agent chính review trước khi mở khóa task phụ thuộc.

**Goal:** Thu gọn các thẻ riêng của nhánh và giữ đường nối vào thẻ dùng chung như mẫu Pen.dev.
**Architecture:** Hàm graph thuần tạo projection; hook giữ trạng thái cục bộ; BoardCanvas dùng projection cho lớp thẻ và dây; nút trong IdeaCard quản lý tương tác.
**Tech Stack:** React 18, Vite, JS ESM, Node test, Lingui, smoke và Playwright.

## Global Constraints

- Dùng worktree hiện có `C:/Users/royal/.codex/worktrees/collapse-branches/board-tools-38` sau khi kiểm tra status và baseline. Bản Pen.dev ở workspace gốc, không cần chép vào worktree để chạy.
- Mọi quyết định hiển thị tính từ dữ liệu board đầy đủ. Đường có hướng được đọc từ from tới to. Khung nhóm và các cạnh nối nhóm luôn được giữ, nên đầu thẻ của cạnh nối nhóm cũng được coi là điểm dùng chung.
- Thu gọn là trạng thái cục bộ của lượt xem board, áp dụng cho cả viewer; đổi board hoặc tải lại sẽ mở lại. Không thêm API, trường MongoDB hay thư viện.
- Không chỉnh auto-layout, tọa độ, dữ liệu board, quyền tạo thẻ, history hoặc phát sự kiện. Không thêm CSS global ngoài selector dành riêng cho nút.
- Từ root worktree, prefix shell bằng `rtk`; dùng `rtk proxy` nếu cần đầu ra đầy đủ. Agent trả file đã sửa, lệnh đã chạy với exit code, rủi ro, diff. Chỉ agent chính tick plan sau review. Không commit/push nếu chưa có chỉ đạo.

## File map và thứ tự thực hiện

T1 → T2 → T3 → T4 → T6 → T7. T5 có thể chạy riêng song song với T1–T4 trên file riêng. T6 chỉ bắt đầu sau T4 và T5. T8 theo sau toàn bộ. Các locator chính: `IdeaMap.jsx` tại JSX BoardCanvas; `BoardCanvas.jsx` tại `liveNodes.map`, `edges={board.edges}`, và lookup `hoveredEdgeId`; `IdeaCard.jsx` tại bốn span `connector-zone`. Tất cả đường dẫn dưới đây tính từ root.

## - [x] Task 1: Tạo chỉ mục cạnh có hướng và traversal

**Files:** tạo `client/src/lib/branch-collapse.js` và `client/src/lib/branch-collapse.test.js`. **Produces:** `indexBranchGraph(nodes, edges) → {out, incoming, groupLinked}`, adjacency map `Map<string, Set<string>>`; `walkBranch(startIds, adjacency, allowed) → Set<string>`, allowed là predicate mặc định trả true.

- [x] Viết tests bằng node:test và assert/strict. Fixture nodes `[1,2,3].map(id => ({id}))`; edges `[{from:1,to:2},{from:"2",to:"1"},{from:2,to:3,toKind:"group"},{from:9,to:1}]`. Assert out("1") = {"2"}, incoming("1") = {"2"}, groupLinked = {"2"}, walk(["1"],out) = {"1","2"}. Thêm test allowed chặn "2" cho ra {"1"}.
- [x] Chạy `rtk node --test client/src/lib/branch-collapse.test.js`, kỳ vọng đỏ khi import chưa có.
- [x] Tạo Set ID từ `String(node.id)`, dựng adjacency xuôi/ngược chỉ cho node→node có đủ hai đầu; kind thiếu là node. Với cạnh có một đầu group và đầu node hợp lệ, thêm đầu node vào groupLinked. Traversal dùng stack và visited, gọi allowed trước khi thêm và enqueue.
- [x] Chạy lại lệnh test; báo diff chỉ hai file.

## - [x] Task 2: Xác định hai thẻ riêng và đường cần giữ

**Files:** chỉ hai file T1. **Produces:** `getBranchHiddenIds(graph, anchorId) → Set<string>`.

- [x] Thêm fixture với nodes `["root","review","blocked","ready","mid","approved","shared"].map(id=>({id}))`, edges dựng từ cặp `[["root","review"],["root","blocked"],["review","ready"],["review","mid"],["review","approved"],["ready","shared"],["blocked","shared"]]`. Assert `assert.deepEqual(getBranchHiddenIds(graph,"review"), new Set(["mid","approved"]))`.
- [x] Thêm test vòng `review→a→b→a, b→review` ẩn a/b, review hiện; test thêm `outside→b` giữ a/b; test zigzag `review→a→join, review→b→join` ẩn cả ba khi chỉ nối nội bộ; với `outside→join` giữ cả ba. Thêm case `review→a→b, b→group` giữ a/b.
- [x] Chạy test đỏ. Tính D bằng traversal xuôi từ anchor rồi xóa anchor. Tập seed = phần tử D có cạnh vào từ ngoài D (bỏ anchor), hoặc thuộc groupLinked. Đi xuôi từ seed trong D để giữ cả phần sau thẻ chung. Đi ngược **từ seed** trong D để giữ các đường dẫn đến điểm chung. Trả D trừ hợp hai tập. Chặn anchor trong cả hai traversal bảo vệ. Nếu không có seed thì trả D. Dùng stack đã có, không đệ quy.
- [x] Chạy test xanh. Thêm case `review→a→seed→next, review→other→next, outside→seed`: `other` ẩn. Ca này bảo vệ quyết định đi ngược từ seed, không đi ngược từ next.

## - [x] Task 3: Ghép projection của nhiều nút đã đóng

**Files:** hai file T1. **Produces:** `projectBranchCollapse(nodes, edges, collapsedIds) → {hiddenNodeIds, hiddenEdgeIds, hiddenCountById}`; tất cả ID trong Set/Map là string.

- [x] Test với fixture T2. Với `new Set(["review"])`, tập ẩn = mid/approved, chỉ cạnh chạm chúng bị ẩn, count(review)=2. Gán id cạnh ổn định theo index. Assert Ready→Shared, Blocked→Shared vẫn hiện. Test rỗng, ID đã xóa, và nhánh lồng `a→b→c` với cả a/b đóng; mở a vẫn ẩn c do b còn đóng.
- [x] Chạy test đỏ. Tạo graph một lần, union tập ẩn theo mỗi anchor từ graph đầy đủ rồi đánh dấu các cạnh có đầu node bị ẩn. Count của anchor là số thẻ thuộc tập ẩn riêng của nó, không trừ phần đã đóng bởi anchor khác. Bỏ ID anchor không tồn tại. Không lọc group.
- [x] Chạy lại test; rà special case `fromKind="group", from===idNode` không bị nhầm đầu node. Bảo toàn thứ tự input và kiểm bằng deepEqual bản sao sau gọi.

## - [x] Task 4: Hook trạng thái theo board

**Files:** tạo `client/src/lib/useBranchCollapse.js`. **Consumes:** APIs T1–T3. **Produces:** `useBranchCollapse(boardId,nodes,edges) → {hiddenNodeIds,hiddenEdgeIds,collapsedIds,canCollapseIds,hiddenCountById,toggleCollapse}` với `toggleCollapse(id)` ổn định khi render lại cùng board.
 
- [x] Dùng `useState` với state `{boardId,ids:Set}`, chiếu Set rỗng ngay khi scope khác, reset hook state khi đổi board. Trong updater clone Set, normalize `String(id)`, toggle theo scope hiện tại; không mutate. Loại ID không còn tồn tại khi board.nodes đổi để không đóng nhầm nếu ID được dùng lại.
- [x] Memo projection theo nodes/edges/ids. Với khả năng thu gọn, dùng một graph memo, chỉ tính cho node có cạnh đi ra; kết quả đưa vào `canCollapseIds` khi tập ẩn không rỗng. Dùng lại graph bằng cách thêm helper private nhận graph cho projection nếu cần, giữ API T3 nguyên. Kiểm thực tế trong T7.
- [x] Chạy `rtk npm --prefix client run lint`. Không sửa IdeaMap hoặc CSS ở task này; review riêng rủi ro vòng render và stale boardId.

## - [x] Task 5: Nút có thể dùng bằng chuột và bàn phím

**Files:** tạo `client/src/components/BranchCollapseButton.jsx`, sửa `client/src/styles/board/connectors.css`; catalog theo quy trình task 7. **Produces:** component default `BranchCollapseButton({nodeId, collapsed, count, selected, onToggle})`.

- [x] Dùng button type=button, class `branch-collapse-btn` thêm `is-collapsed` và `is-selected`, `data-branch-collapse`, `aria-expanded={!collapsed}`. Lingui `t` cho “Thu gọn nhánh”, “Mở rộng nhánh”; title cùng nhãn. Render số khi collapsed và count > 0; khi mở để vòng tròn rỗng. Pointer-down và click đều stopPropagation, click gọi `onToggle(nodeId)`. Không tự chặn bàn phím mặc định của button.
- [x] CSS đặt sau vùng `.connector-zone.right`, với cùng trục giữa và khoảng cách độc lập. Đọc vùng hitbox hiện hữu trong connectors.css, đo bằng boundingClientRect sau tích hợp. Nút đường kính 20 CSS px, viền nét trung tính, có màu accent khi hover/focus. Ẩn bằng opacity/pointer-events khi chưa hover, chưa focus, chưa chọn và chưa đóng. Selector `.idea-card:hover .branch-collapse-btn`, `:focus-visible`, `.is-selected`, `.is-collapsed` làm hiện lại. Không thêm dấu trừ.
- [x] Chạy lint và báo CSS selector nào dùng để giữ nút lúc con trỏ đi từ thẻ sang nút; nếu có khoảng hở dead zone, mở rộng vùng hover riêng bằng pseudo-element, không đè hitbox cộng. Điều kiện thực tế được kiểm T7.

## - [x] Task 6: Nối hook vào canvas và khóa tương tác với đối tượng ẩn

**Files:** `client/src/pages/IdeaMap.jsx`, `client/src/components/board/BoardCanvas.jsx`, `client/src/components/IdeaCard.jsx`. **Consumes:** T4, T5.

- [x] Gọi hook cạnh dữ liệu board trong IdeaMap. Truyền projection qua một prop `branchCollapse` xuống BoardCanvas; giữ board store và maps gốc. Tạo `visibleEdges = board.edges.filter(e => !hiddenEdgeIds.has(String(e.id)))` bằng memo; dùng visibleEdges cho EdgeLayer và lookup tay cầm hovered. Tại `liveNodes.map`, dùng filter qua hiddenNodeIds trước map. Không chạy lại edge routing với tập con.
- [x] Truyền các prop nguyên thủy `branchCanCollapse`, `branchCollapsed`, `branchHiddenCount`, `onBranchToggle` cho IdeaCard; ở nhánh render đọc, dựng BranchCollapseButton sau bốn connector-zone khi mode select, không linkMode, và canCollapse hoặc collapsed. Đừng đặt dưới điều kiện canEdit. Kiểm thứ tự CSS/class không làm đổi bố cục thẻ.
- [x] Sửa thêm `client/src/lib/useBoardSelection.js`: tại hai candidate lists đọc `boardRef.current.nodes` và `boardRef.current.edges` trong marquee handler, loại ID thuộc `hiddenNodeIds` và `hiddenEdgeIds` trước phép hình học. Truyền hai Set qua `selection.bind` từ IdeaMap. Để sau khi state đổi, hai setter selectedIds/selectedEdgeIds lọc ID ẩn và trả Set cũ nếu không đổi. Bỏ hoveredEdgeId khi ID đó ẩn. Không đưa tập đã lọc vào route/layout.
- [x] Trong IdeaMap, truyền `branchButtonEnabled` xuống canvas với giá trị false trong khi chỉnh bất kỳ thẻ nào, kéo đầu dây hoặc có linkDraft. Khi false, IdeaCard bỏ nút cho đến khi thao tác đang chạy kết thúc. Điều này tránh unmount trình sửa hoặc dây nháp do bấm thu gọn giữa thao tác.
- [x] Chạy lint và build. Review diff xác nhận không có call ghi lịch sử/socket/API trong luồng toggle, không thay đổi frame hay export.

## - [x] Task 7: Kiểm thử kịch bản và i18n

**Files:** `client/src/__smoke__/scenarios/board.jsx`, các catalog dưới `client/src/locales` do Lingui quản lý. **Consumes:** selector `[data-branch-collapse]`, `.idea-card[data-id]`, `[data-edge-id]`.
 
- [x] Trong phần cuối `run(log)` của scenario board, nạp board fixture T2 qua đường mock sẵn có `globalThis.__deliver("board:update", fixture)`, dùng cơ chế chờ render hiện có. Gán ID edge cho từng cặp. Click nút trong thẻ review, kiểm `aria-expanded="false"`, textContent 2, không còn DOM mid/approved và hai edge tương ứng; cả ready/shared và hai edge vào shared còn DOM. Click lần nữa và kiểm hai card/edge trở lại. Ghi log từng assert.
- [x] Thêm ca thao tác mở/đóng bằng `focus()` và click do Enter/Space trong Playwright T8 (jsdom không tự kích hoạt default keyboard click). Mô phỏng đổi board ở smoke nếu harness hỗ trợ navigation; nếu không, dùng hai route thật trong T8. Đảm bảo toggle không sinh gói thao tác được harness ghi lại.
- [x] Chạy `rtk npm --prefix client run i18n:extract`, điền bản dịch hiện có cho hai nhãn, chạy `rtk npm --prefix client run i18n:check`. Chạy `rtk npm --prefix client run test:smoke`; không ghi output build vào diff.

## - [x] Task 8: Review, browser và bàn giao (model chính)

- [x] Với mỗi task, đọc diff đầy đủ, đối chiếu acceptance và chạy lại test trong task. Trả lại đúng agent kèm file/dòng khi có lỗi. Chỉ tick checklist sau khi kết quả được xác nhận. Review hợp đồng T1–T4 và trạng thái chọn/edge T6 lần thứ hai sau tích hợp.
- [x] Dùng `ch-verifying-ui-with-playwright` trên trình duyệt thật. Fixture có 7 thẻ của T2. Chụp mặc định, hover REVIEW, hover nút, focus bằng Tab, trạng thái 2 thẻ ẩn và sau khi mở. Ở 80%, 100%, 150% zoom, assert hitbox nút không giao hitbox dấu + bên phải, đi chuột từ card tới vòng tròn không mất nút, Enter/Space hoạt động; xem role viewer, chọn vùng không chọn thẻ ẩn, đổi board rồi quay lại thấy nhánh mở. Dùng ảnh chụp để so với mẫu Pen.dev.
- [x] Chạy `rtk npm run verify` tại root, kiểm exit code và rà diff theo từng file. Nếu không chạy được browser hoặc verify, ghi rõ lỗi và giữ task mở. Kiểm không có sửa server/shared, file Pen.dev, dữ liệu hay commit ngoài phạm vi.
- [x] Sau khi tất cả task pass, cập nhật file summary với bốn mục và bằng chứng thật. Bàn giao người dùng link summary, phạm vi đã kiểm và bất kỳ giới hạn nào còn tồn tại.

## Kết quả

[Spec](../specs/2026-12-06-branch-collapse-design.md) · [Bàn giao](../summaries/2026-12-06-branch-collapse-summary.md)
