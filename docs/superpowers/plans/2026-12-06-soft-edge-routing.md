# Dây nối cong mềm — kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development` (recommended) or `executing-plans` to implement this plan task-by-task. Steps use checkbox syntax.

**Mục tiêu:** Tách dây ngay tại điểm vào/ra, dùng cung mềm và chọn lối tránh chồng dây mà không di chuyển thẻ.

**Kiến trúc:** Giữ `routeEdge` cũ làm đường dự phòng và giữ giao diện công khai của `buildEdgeRoutes`. Router mới tạo hình học từ điểm nối, chấm các ứng viên theo môi trường của cả bảng rồi phát ra một `Route` duy nhất cho mọi consumer. SVG và PNG dùng chung engine; tập đầu vào trên canvas được lọc theo trạng thái thu gọn.

**Công nghệ:** JavaScript ESM, React/Vite, SVG, Canvas 2D, `node:test`, smoke hiện có, Chromium Playwright.

[Tài liệu thiết kế](../specs/2026-12-06-soft-edge-routing-design.md) · [Mẫu Pen.dev](#zJzg3)

## Global Constraints

- Chỉ sửa client. Không đổi API, schema, dữ liệu lưu, cơ chế xếp cây hay cơ chế kéo thả thẻ.
- SVG, vùng bấm, tay kéo đầu dây, nhãn, quét chọn và PNG dùng cùng hình học đường đi. PNG vẫn xuất toàn bộ board; canvas chỉ định tuyến phần đang hiện.
- Giữ màu/nét đứt đã đặt, chế độ chỉ xem và skin vẽ tay. Pan/zoom không chọn lại đường. Không thêm dependency sản phẩm hoặc công tắc cấu hình.
- Cảnh đông dùng tìm kiếm hữu hạn và đường dự phòng xác định. Không cam kết loại mọi giao cắt với vị trí thẻ tùy ý.
- Base đã đọc là `ba567d03` trong worktree `codex/collapse-branches`, có thay đổi Branch Collapse chưa commit. Làm tiếp tại worktree đó nếu chưa tích hợp; nếu đã tích hợp, tạo worktree triển khai từ ref chứa đúng thay đổi. Kiểm bằng `git status --short --branch` và mở `client/src/lib/useBranchCollapse.js` trước khi giao việc. Không checkout làm mất diff, không giao các agent dùng chung một file ghi trong cùng đợt. Model chính quyết định tích hợp; Task 01–15 không tự commit/push. Nếu người dùng cho phép commit/push sau này, thực hiện kiểm danh tính và diff staged theo AGENTS.md.
- Từ repo root, dùng tiền tố `rtk` khi cài sẵn. Test đích dùng `node --test <file>`; nếu PowerShell không có `rtk`, dùng lệnh gốc. Không in `.env`. Không dùng chuột/phím của người dùng để test.
- Khi giao việc gửi task, mục “Hợp đồng chung” và đường dẫn spec. Agent chỉ sửa đúng file ghi trong task, gửi diff, kết quả red/green và điểm lệch. Model chính đọc diff, chạy lại test độc lập, kiểm giao diện giữa các lớp, rồi mới tick từng task. Chốt lỗi/rủi ro trước khi mở task phụ thuộc.

## Điểm chạm hiện tại đã kiểm

| File | Chỗ người triển khai tìm |
| --- | --- |
| `client/src/lib/edge-routing.js` | `routeEdge`, `buildEdgeRoutes`, `routeIntersectsRect`, hàm `visibility` |
| `client/src/lib/useBoardDerived.js` | `edgeRoutes`, `edgeRoutesRef`; dựng map từ hình học live |
| `client/src/pages/IdeaMap.jsx` | `branchCollapse` có trước `useBoardDerived` |
| `client/src/components/board/BoardCanvas.jsx` | `visibleEdges`; tay kéo dùng `route.start/end` |
| `client/src/components/EdgeLayer.jsx` | path `.hit` và `.visible`, nhãn, marker, preview kéo |
| `client/src/lib/useBoardSelection.js` | `edgeHitIdsFor` dùng `edgeRoutesRef` |
| `client/src/lib/png-export.js` | `drawBoardToCanvas` định tuyến toàn bộ và lấy bounds từ điểm đã lấy mẫu |
| `client/src/lib/sketchy.js`, `client/src/styles/board/canvas.css` | skin vẽ tay, nét mặc định và hit stroke |
| `client/src/__smoke__/scenarios/board.jsx` | kiểm ResizeObserver, chọn dây và fixture branch collapse |

Baseline khi viết plan: `node --test client/src/lib/edge-routing.test.js` → 12/12. Chạy lại trên base lúc bắt đầu và lưu thời gian đo Task 01.

## Hợp đồng chung

Tọa độ là đơn vị canvas, không làm tròn theo zoom. ID đầu dây tra đúng kiểu hiện có; chỉ chuyển `String(id)` khi tra hidden set hoặc sắp ổn định. Các kiểu ký hiệu dùng trong task:

```ts
type Point = { x: number; y: number }
type Rect = { cx: number; cy: number; w: number; h: number }
type Side = "left" | "right" | "top" | "bottom"
type Port = { point: Point; normal: Point; side: Side }
type Segment = { to: Point } | { c1: Point; c2: Point; to: Point }
type Route = {
  d: string; points: Point[]; start: Point; end: Point; label: Point;
  length: number; endAngle: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  segments?: Segment[]; // chỉ đường do makeSoftRoute tạo
}
type RoutingRect = Rect & { shape?: "ellipse"; protectRight?: boolean }
type Job = {
  edge: { id: string | number; from: string | number; to: string | number };
  a: RoutingRect; b: RoutingRect; obstacles: Rect[];
}
type RoutingOptions = { protectedRightIds?: ReadonlySet<string> }
```

Options chỉ là tham số thứ 5 tùy chọn của `buildEdgeRoutes`; không thay callsite 4 tham số. `makeSoftRoute` trả đường liên tục; `points` chứa đúng start/end; nhãn tại nửa chiều dài, endAngle là tiếp tuyến đi vào. Collision và marquee dùng segment đã lấy mẫu, không dùng dây nối thẳng giữa hai đầu. Job có đầu không hợp lệ tiếp tục bỏ qua như base. `Map` trả theo thứ tự edge đầu vào để giữ thứ tự SVG; thuật toán chọn đường có thứ tự xử lý riêng. Chọn hòa bằng thứ tự ứng viên, tie ID dùng so sánh chuỗi `<` / `>`, không dựa locale.

### File mới và quyền ghi

- `client/src/lib/edge-soft-segments.js`: hình học path và lấy mẫu.
- `client/src/lib/edge-soft-ports.js`: pháp tuyến, mép, bank điểm nối theo cạnh.
- `client/src/lib/edge-soft-candidates.js`: ứng viên, cửa vòng, kiểm vật cản.
- `client/src/lib/edge-soft-conflicts.js`: so hai đường và bộ chỉ mục.
- `client/src/lib/edge-soft-batch.js`: chọn route từng job ổn định trong cả bảng.
- `client/src/lib/edge-soft-bridges.js`: nhịp cầu ở giao nhau không thể giảm.
- Các unit test cùng tên + `.test.js`. Fixture dùng chung `client/src/lib/edge-routing-fixtures.test-support.js`. Bài đo độc lập `client/scripts/bench-edge-routing.mjs`. Playwright dùng `client/scripts/edge-routing-playwright.mjs` và bộ Playwright tạm ngoài runtime, không thêm dependency dự án.

## Quy tắc giao theo đợt

1. 01, 02, 03 và 07 có thể giao cùng đợt, tối đa theo số slot. Mỗi agent phụ nhận đúng một task.
2. 04 sau 01/02/03. 05 sau 03/04. 06 sau 05. 08 sau 04/06/07. 09 sau 02/07. 10 sau 01/08/09.
3. 11 rồi 12 sau 10. 13 và 14 sau 12, song song được. 15 sau 11–14. 16 là cổng tích hợp do model chính thực hiện. Hai task dùng chung file không giao đồng thời kể cả khi logic độc lập.
4. Chỉ bắt đầu đợt kế khi model chính đã kiểm các dependency và tick tại file plan. Giao việc theo ID rõ ràng, ví dụ “Task 04; dependency 02/03 đã nghiệm thu; chỉ sửa file ở Task 04”.

## Task thực thi

- [x] Task 01: Chốt fixture và đo router cũ

  **Phụ thuộc:** Không.

  **Quyền ghi:** Tạo `client/src/lib/edge-routing-fixtures.test-support.js`, `client/scripts/bench-edge-routing.mjs`.

  **Giao diện hoặc đầu ra:** Xuất `makeReviewBoard()`, `makeReviewJobs()`, `makeRoutingCorpus()`; mỗi lần trả fixture mới.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Lưu kết quả baseline.

    ```js
    assert.equal(makeReviewBoard().edges.length, 7); assert.equal(makeReviewBoard().nodes.length, 7);
    assert.notEqual(makeReviewBoard().nodes, makeReviewBoard().nodes);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    REVIEW dùng [id,x,y,w,h]:
    [1,30,193,164,56], [2,238,140,180,72], [3,238,359,180,54],
    [4,520,36,164,50], [5,520,151,164,50], [6,520,245,164,60], [7,520,359,164,54].
    Cạnh ID 1..7: 1→2,1→3,2→4,2→5,2→6,4→7,3→7.
    Mỗi node có id,x,y,w,h,title,desc. REVIEW/READY/dùng chung có tên để
    Playwright tra. Board có groups=[], role="owner", bộ đếm sau ID cao nhất
    và view chuẩn; test sizeOf đọc w/h từ node. makeReviewJobs dùng cùng một
    rect object theo node ID, center x+w/2,y+h/2; obstacles loại a và b.
    Corpus: grid 240 thẻ (20×12, 220×120 spacing), nối ngang/dọc và một dây dài
    mỗi hàng; 1000 thẻ (40×25) cùng quy tắc; 80 thẻ chung khe 30–60 px;
    cộng fixture vòng, hai chiều, khung đầu dây, ellipse và khung giao nhau.
    ```

  - [x] Chạy `node client/scripts/bench-edge-routing.mjs --engine legacy --runs 20`. Boot 5 lượt làm nóng, cùng Node/host. Xuất JSON gồm node/edge count, median, p95, fallback count, full routing và 20 lần kéo chỉ dịch thẻ giữa 8 px. Tham số `--engine legacy` dùng router base trước Task 10; giữ kết quả làm bằng chứng. Các test cũ phải xanh.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 02: Tạo path chuẩn và lấy mẫu

  **Phụ thuộc:** Không.

  **Quyền ghi:** Tạo `client/src/lib/edge-soft-segments.js` và `client/src/lib/edge-soft-segments.test.js`.

  **Giao diện hoặc đầu ra:** `makeSoftRoute(start: Point, segments: Segment[]): Route`; `splitCubic(start, segment, t): [Segment, Segment]`.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    const r = makeSoftRoute({x:0,y:0}, [{to:{x:100,y:0}}]);
    assert.deepEqual(r.label,{x:50,y:0}); assert.equal(r.endAngle,0);
    assert.equal(r.d,"M 0 0 L 100 0"); assert.equal(r.length,100);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    L: ghi L, thêm endpoint chính xác. C: ghi C, chia De Casteljau tại t=.5
    đến khi độ lệch điểm điều khiển so với đoạn dây ≤ .25 canvas px hoặc depth=10.
    Hàm gọi tối đa 24 segments/candidate; vượt giới hạn báo ứng viên không khả dụng.
    Một lần duyệt points tính cumulative length, bounds và nội suy mốc length/2.
    Lấy đạo hàm cuối từ end − c2 của C hoặc end − prev của L, bỏ segment độ dài 0.
    ```

  - [x] Kiểm thêm cung đối xứng, chia t=.5 bảo toàn điểm chung, segment rỗng/0 cho số hữu hạn, tọa độ âm và đường nhiều segment. Chạy `node --test client/src/lib/edge-soft-segments.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 03: Tính cạnh ưu tiên và điểm trên viền

  **Phụ thuộc:** Không.

  **Quyền ghi:** Tạo `client/src/lib/edge-soft-ports.js` và `client/src/lib/edge-soft-ports.test.js` (03/04 sửa tuần tự).

  **Giao diện hoặc đầu ra:** `preferredSides(a: Rect,b: Rect): [Side,Side]`; `portAt(rect: RoutingRect,side: Side,tangentOffset: number): Port`.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    assert.deepEqual(preferredSides(rect(0,0),rect(300,380)),["right","left"]);
    const p=portAt({...rect(0,0,100,60),shape:"ellipse"},"right",18);
    assert.ok(Math.abs(p.point.x-40)<1e-6); assert.equal(p.point.y,18);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Chép điều kiện chọn trục/sign từ routeEdge; dọc/hướng ngược giữ đúng chiều.
    Rect: offset trên trục tiếp tuyến, vị trí pháp tuyến ở ±w/2 hoặc ±h/2.
    Ellipse cạnh phải/trái: ry=h/2, rx=w/2, dx=±rx*sqrt(1−(dy/ry)^2);
    gradient (dx/rx², dy/ry²) chuẩn hóa là normal. Cạnh trên/dưới hoán đổi trục.
    Clamp theo biên an toàn: mép tiếp tuyến trừ min(8, chiều dài cạnh/4).
    ```

  - [x] Bốn hướng, cạnh ngắn, gradient hướng ra ngoài và đảo hai đầu đều qua. Chạy `node --test client/src/lib/edge-soft-ports.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 04: Chia vị trí riêng cho các đầu dây

  **Phụ thuộc:** 01, 02, 03.

  **Quyền ghi:** Sửa `client/src/lib/edge-soft-ports.js` và `client/src/lib/edge-soft-ports.test.js`.

  **Giao diện hoặc đầu ra:** `allocatePortBanks(jobs: Job[]): Map<edgeId, {from: Record<Side,Port>, to: Record<Side,Port>}>`.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    const bank=allocatePortBanks(reviewJobs);
    assert.ok(bank.get(3).from.right.point.y < bank.get(4).from.right.point.y);
    assert.ok(bank.get(4).from.right.point.y < bank.get(5).from.right.point.y);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Lập buckets theo object rect + side. Mỗi đầu dây đăng ký cạnh ưu tiên và
    bốn cạnh ngoài có thể dùng; mỗi bucket sắp theo tọa độ tiếp tuyến của tâm
    đối diện, rồi String(edge.id), rồi from trước to. Các đầu ưu tiên đóng slot
    trước, đầu phụ dùng slot khả dụng gần vị trí theo thứ tự; ứng viên dùng bank
    không được sửa bank. Offset của nhóm ưu tiên: spacing=min(12,2*range/(n−1)),
    vị trí (index−(n−1)/2)*spacing; một đầu mặc định offset 0.
    Nếu protectRight, ưu tiên offset 0 hoặc |offset|≥22, tiếp tục thử side khác
    khi trúng nút; tuyệt đối không đổi thứ tự đầu ưu tiên để né nút.
    ```

  - [x] Thêm fan-in, cạnh rất ngắn, A↔B, ID hòa, đảo thứ tự input cho ra cùng điểm từng ID. Chạy `node --test client/src/lib/edge-soft-ports.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 05: Nối trực tiếp bằng đoạn thẳng hoặc Bézier

  **Phụ thuộc:** 03, 04.

  **Quyền ghi:** Tạo `client/src/lib/edge-soft-candidates.js` và `client/src/lib/edge-soft-candidates.test.js` (05/06 tuần tự).

  **Giao diện hoặc đầu ra:** `directSoftRoute(from: Port,to: Port): Route`.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    const d=directSoftRoute(portAt(rect(0,0),"right",0),portAt(rect(300,0),"left",0));
    assert.equal(d.d,"M 50 0 L 250 0"); assert.equal(d.endAngle,0);
    const a=portAt(rect(0,0),"right",0), b=portAt(rect(300,60),"left",0);
    assert.match(directSoftRoute(a,b).d,/ C /);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Khi chord song song normal nguồn và ngược normal đích, trùng trục trong
    .25px và đi đúng chiều: L. Trường hợp còn lại: handle = min(120, |chord|*.45);
    C1=start+from.normal*handle, C2=end+to.normal*handle;
    return makeSoftRoute(start,[{c1,c2,to:end}]). Không chọn tuyến tại đây.
    ```

  - [x] Cả 4 chiều, thẻ gần chạm và cung nhẹ theo mẫu, test tiếp tuyến. Chạy `node --test client/src/lib/edge-soft-candidates.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 06: Tạo đường vòng ngoài, né thân và vùng nút

  **Phụ thuộc:** 05.

  **Quyền ghi:** Sửa `client/src/lib/edge-soft-candidates.js` và `client/src/lib/edge-soft-candidates.test.js`.

  **Giao diện hoặc đầu ra:** `proposeSoftRoutes(job: Job, banks, intersectsRect): Route[]` trả tối đa 6 đường không xuyên thân.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    assert.ok(candidates.some(r=>r.bounds.maxX>684 && r.start.x===684 && r.end.x===684));
    assert.ok(candidates.every(r=>!routeIntersectsRect(r, blockerInterior)));
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Tạo direct từ cặp ưu tiên. Sau đó xét bốn cặp same-side left/right/top/bottom
    bằng đường vòng ngoài: lane là biên ngoài của a, b và các blockers trong
    hộp bao a+b nới 64 px, cộng khoảng hở 20. Dùng cubic vào/ra lane và L giữa;
    control đầu/cuối chạy theo normal, control ở lane chạy dọc lane. Giữ tiếp
    tuyến chung tại chỗ nối. Cụ thể quay hệ trục theo side: T là vector đơn vị
    dọc theo lane hướng từ nguồn đến đích, r=min(60,abs(dọcĐích−dọcNguồn)/3).
    Điểm vào là (lane,dọcNguồn+T*r), điểm ra là (lane,dọcĐích−T*r). Cubic vào
    có controls start+normalNguồn*min(44,khoảngCáchLane*.66), điểmVào−T*r*.7.
    Cubic ra có controls điểmRa+T*r*.7, end+normalĐích*min(44,khoảngCáchLane*.66).
    Bỏ cung nếu r<4 hoặc phải quay ngược thứ tự dọc lane,
    thử nới lane thêm 24 ở ứng viên thứ 6 cho phía thoáng nhất (hòa lấy phía phải).
    Dùng tính giao rect hiện có (tách sang segments nếu cần theo điều phối
    Task 10, hoặc nhận callback từ batch để tránh import vòng);
    lọc rect thẻ nguồn/đích bằng cách kiểm nội thất co .001, blocker nới 4 px,
    virtual controls phải chừa: x=right+3..right+22, y=cy±11 với bán kính 8.
    Thử ứng viên ít xung đột nút trước, vẫn cho một tuyến khả dụng nếu chỉ nút cản.
    legacy routeEdge dùng khi mọi ứng viên xuyên thân hoặc không có.
    ```

  - [x] REVIEW dây 4→7 có lối bên phải, kiểm normal ở hai đầu và đoạn không chạm thân; case blocker rộng/âm và group. Chạy `node --test client/src/lib/edge-soft-candidates.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 07: Đo giao, chồng và truy vấn láng giềng

  **Phụ thuộc:** Không.

  **Quyền ghi:** Tạo `client/src/lib/edge-soft-conflicts.js` và `client/src/lib/edge-soft-conflicts.test.js`.

  **Giao diện hoặc đầu ra:** `routeConflicts(a,b): {crossings, overlap, sites}`; `createRouteIndex(): {add(id,route), query(bounds)}`. Mỗi site chứa point và index hai đoạn mẫu (đánh số theo đầu đoạn).

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    assert.equal(routeConflicts(horizontal,vertical).crossings,1);
    assert.ok(routeConflicts(horizontal,parallelAtY4).overlap>=8);
    assert.equal(routeConflicts(touchAtSharedCard, horizontal).crossings,0);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Reject AABB lệch >6 px; chiếu mỗi cặp đoạn mẫu có bounding box trùng.
    Giao: nghiệm strict t,u∈(0,1), kể cả ở vertex bên trong bằng một quy ước
    nửa mở; hợp sites trong bán kính 2 px; cùng endpoint trong 8 px không tính.
    Chồng: đoạn gần song song (|sin|≤.12), cách ≤6 px và trùng hình chiếu ≥8 px;
    cộng chiều dài chiếu và giới hạn bởi chiều dài ngắn hơn. Dùng bucket 128 px
    cho bounds tuyến; thêm tối đa 64 ô, tuyến vượt ô vào danh sách dài.
    query trả ứng viên duy nhất, thứ tự ổn định, lọc AABB nới 6 px. So đoạn có
    giới hạn 4096 phép thử/cặp, xét phân bổ đều theo đoạn thẳng mẫu nếu vượt.
    ```

  - [x] Test giao tại sample vertex, song song xa, đầu chung, route dài vượt buckets và dedup nhiều ô. Chạy `node --test client/src/lib/edge-soft-conflicts.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 08: Chọn tuyến cả bảng và giảm giao cắt

  **Phụ thuộc:** 04, 06, 07.

  **Quyền ghi:** Tạo `client/src/lib/edge-soft-batch.js` và `client/src/lib/edge-soft-batch.test.js`.

  **Giao diện hoặc đầu ra:** `routeSoftBatch(jobs: Job[], fallback: (job: Job, fast: boolean) => Route, intersectsRect): Map<edgeId,Route>`.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    const r=routeSoftBatch(makeReviewJobs(), legacy, routeIntersectsRect);
    assert.ok(r.get(6).bounds.maxX>684);
    assert.equal(routeConflicts(r.get(6),r.get(4)).crossings,0);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Dựng bank một lần. Xử lý job theo khoảng cách tâm tăng dần rồi ID ổn định,
    để dây ngắn chọn trước. Chấm tuple [số lần chạm nút, tổng overlap ≥8,
    crossings, length + 18*(số segments−1), index ứng viên]; ưu tiên chặn thân
    trong proposeSoftRoutes trước khi chấm; truyền intersectsRect vào hàm tạo ứng viên. Bỏ overlap vụn <8; lượng hóa tích
    lũy overlap theo bước 4. Chỉ so 24 láng giềng gần nhất theo khoảng cách tâm
    bounds rồi ID; query rộng nhưng chấm có trần, không vẽ lại các tuyến trước.
    Fallback legacy nếu không có ứng viên; sau 40 fallback có blocker trong một
    lần build dùng fallback không tìm lưới, giữ dây hiện (Xem Task 10).
    Không cache toàn cục; gọi hai lần với cùng hình phải ra cùng lối.
    ```

  - [x] Kiểm 7 đường, hướng đầu đích, không chồng ca REVIEW, đổi thứ tự input không đổi d theo ID, tái lập hai chiều, vòng lặp, kéo nhẹ thẻ không liên quan giữ d của dây ở xa. Chạy `node --test client/src/lib/edge-soft-batch.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 09: Tạo nhịp cầu nhỏ tại giao cắt còn lại

  **Phụ thuộc:** 02, 07.

  **Quyền ghi:** Tạo `client/src/lib/edge-soft-bridges.js` và `client/src/lib/edge-soft-bridges.test.js`.

  **Giao diện hoặc đầu ra:** `addSoftBridges(routes: Map<edgeId,Route>, obstacles: Rect[], intersectsRect): Map<edgeId,Route>`. Route có `gaps?: {at:Point;r:number}[]` trên dây đi dưới.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    assert.notEqual(after.get("A").d,before.get("A").d);
    assert.deepEqual(after.get("A").start,before.get("A").start);
    assert.ok(after.get("A").bounds.minY<before.get("A").bounds.minY);
    assert.ok(after.get("B").gaps.length===1);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Xét site crossing theo thứ tự ID ổn định. Ưu tiên đường ngang hơn; hòa lấy
    ID nhỏ hơn. Nhịp chỉ đặt trên segment L quanh giao; ưu tiên đường còn lại
    nếu đường thứ nhất là C. Cần chỗ ≥18 px tới đầu dây hoặc góc, tránh nhịp khác
    trong 24 px. Cắt ở ±7 px dọc L, nối hai cubic cao 4 px theo pháp tuyến (thử
    hai phía, cùng tiếp tuyến ở chân và đỉnh). Không đặt nếu chạm thân, nút hoặc
    gây giao cắt mới với dây láng giềng; tối đa 2 nhịp/dây, 40/bảng, dùng cùng
    trần 24 láng giềng. Bỏ qua legacy/thiếu khoảng trống, giữ lối trực tiếp.
    Tạo lại toàn bộ Route gồm d, points, label, bounds, start/end bằng makeSoftRoute.
    Đặt gaps trên dây đi dưới, tâm là giao giữa cung mới và dây dưới,
    bán kính 2.75, xác định bằng routeConflicts sau khi dựng ứng viên. SVG/PNG
    chỉ che phần nhìn thấy, hình học hit giữ liên tục. Nếu thiếu site mới, bỏ nhịp.
    ```

  - [x] Ca chữ thập do khoảng chật, cạnh thẻ, hai giao sát nhau, đường cong không đủ chỗ và giữ nguyên mũi tên. Lưu ý cầu là ký hiệu phân tầng, bản thân đường chiếu vẫn có một giao hình học với dây đi dưới. Chạy `node --test client/src/lib/edge-soft-bridges.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 10: Nối router mới vào entry point công khai

  **Phụ thuộc:** 01, 08, 09.

  **Quyền ghi:** Sửa `client/src/lib/edge-routing.js` và `client/src/lib/edge-routing.test.js` (10/12 tuần tự).

  **Giao diện hoặc đầu ra:** `buildEdgeRoutes(edges,nodeById,groupById,sizeOf,options={})`; xuất `buildLegacyEdgeRoutes` làm đối chứng benchmark trong thời gian tích hợp.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    assert.equal(buildEdgeRoutes(edges,nodes,groups,sizeOf).size,7);
    assert.ok(buildEdgeRoutes(edges,nodes,groups,sizeOf).get(6).bounds.maxX>684);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Giữ hàm low-level routeEdge và routeIntersectsRect. Tách phần lấy kích thước
    thành helper dùng chung. Node rect chuyển shape từ n.shape và protectRight
    từ options.protectedRightIds.has(String(id)); group rect dùng kích thước cũ.
    Tập obstacles của Job giữ nguyên exclude endpoint và các thẻ thành viên nếu
    endpoint là group. Dùng callback routeIntersectsRect để tránh vòng import.
    Legacy đầy đủ dùng routeEdge(a,b,obstacles); bổ sung private fast fallback
    trả cubic legacy không chạy visibility sau trần của batch. Chạy addSoftBridges
    trên routes sau batch, truyền rect thẻ và vùng nút; dựng Map kết quả theo
    thứ tự edge đầu vào. Bản benchmark --engine legacy dùng buildLegacyEdgeRoutes.
    ```

  - [x] 12 test baseline vẫn qua. Cập nhật assert hình học thay vì khóa Q nếu test build bị ảnh hưởng có chủ đích. Test invalid nodes, group endpoints, ellipse và PNG caller 4 tham số. Chạy `node --test client/src/lib/edge-routing.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 11: Tích hợp thu gọn và vị trí live

  **Phụ thuộc:** 10.

  **Quyền ghi:** Sửa `client/src/lib/useBoardDerived.js`, `client/src/pages/IdeaMap.jsx`; tạo `client/src/lib/edge-routing-visibility.js` và `client/src/lib/edge-routing-visibility.test.js`.

  **Giao diện hoặc đầu ra:** `projectRoutingInputs(edges,nodeById,hiddenNodeIds,hiddenEdgeIds): {edges,nodeById}` giữ tham chiếu khi không có gì ẩn.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    assert.equal(projectRoutingInputs(edges,nodes,empty,empty).nodeById,nodes);
    assert.equal(projectRoutingInputs(edges,nodes,new Set(["5"]),new Set(["4"])).nodeById.has(5),false);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Lọc String(id) với hidden sets. Sau applyGeomOverlay, router dùng node map
    hiện và tập edges hiện; giữ map đầy đủ trả cho PeerLayer, minimap, node
    UI và draft. protectedRightIds = union canCollapseIds/collapsedIds; dùng
    hình học dự trù ổn định kể cả mode chuyển hoặc lúc đang kéo, vì nút chỉ
    tắt tạm thời. Lấy qua useMemo với dependency map/set. IdeaMap truyền
    bốn sets ngay điểm gọi useBoardDerived. Giữ useRef
    edgeRoutesRef cập nhật cùng map render; pan/zoom không phụ thuộc route memo.
    ```

  - [x] Fixture REVIEW đóng mất 5/6 và cạnh 4/5; cạnh 6/7 còn, obstacle không còn 5/6. Quét chọn chỉ hit dây hiện. Chạy `node --test client/src/lib/edge-routing-visibility.test.js`.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 12: Vẽ SVG nét mảnh và che điểm giao của nhịp cầu

  **Phụ thuộc:** 10.

  **Quyền ghi:** Sửa `client/src/components/EdgeLayer.jsx`, `client/src/styles/board/canvas.css` và nếu cần `client/src/lib/edge-routing.js` (chỉ import, type comment).

  **Giao diện hoặc đầu ra:** Đọc `route.d`, `route.gaps`; event và `data-edge-id` hiện có giữ nguyên.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    assert.equal(hit.getAttribute("d"),visible.getAttribute("d")); // skin thường
    assert.equal(svg.querySelectorAll(".hit[data-edge-id]").length, expectedEdgeCount);
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Để .hit dùng d đầy đủ và stroke 16. Path .visible dùng chung d, giữ màu và
    style từng edge; nét thường dùng calc(var(--edge-w) * .85), hover/selected/
    relation giữ token. Thu marker 7→5; giữ refX/orient/context-stroke/edge.arrow.
    Dùng useId + index cho SVG maskId (không dùng ID của board trực tiếp); mask
    userSpaceOnUse với route.bounds + 12, rect trắng và circle đen theo gaps.
    Mask chỉ trên path visible, không che hit hoặc nhãn. Hai selector này giữ
    một .visible và một .hit mỗi edge; với sketch, chỉ jitter control như cũ
    và gap vẫn cùng tọa độ. Không thay preview drag trong task này.
    ```

  - [x] Fixture crossing phải có 1 mask, dây mảnh thường và mũi tên đo ở 100%, mask không mất khi hover; kiểm bấm độc lập, chuột phải, nét đứt, arrow none và sketch ở Task 15. Chạy lint client trước khi handoff.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 13: Giữ PNG đủ đường vòng và hiệu ứng cầu

  **Phụ thuộc:** 12.

  **Quyền ghi:** Sửa `client/src/lib/png-export.js`; tạo `client/src/lib/png-export.test.js`.

  **Giao diện hoặc đầu ra:** `drawBoardToCanvas(board,sizeOf,theme)` giữ nguyên chữ ký, mọi route từ `buildEdgeRoutes`.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    assert.ok(canvas.width >= Math.ceil((route.bounds.maxX-minX+120)*2));
    assert.ok(calls.some(entry=>entry[0]==="clip" && entry[1]==="evenodd"));
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Bounds lấy từng route.bounds như points hiện tại (đường vòng có thể ra ngoài
    mọi thẻ), PAD/SCALE giữ nguyên. Có gaps: save ctx, thêm clip path gồm rect
    bao canvas và circle của gaps, clip evenodd, stroke Path2D(d), restore;
    dùng ctx.arc + moveTo để không vẽ đoạn nối giữa các circle; clip riêng
    từng gap nếu hình tròn giao nhau. Đặt lineWidth mặc định 1.2; giữ màu/style,
    mũi tên và label vẽ ngoài clip. PNG vẫn xuất mọi edges của board, kể cả
    nhánh trên canvas đang thu gọn. Không thay kiểu render card tại đây.
    ```

  - [x] Stub API Canvas để xác nhận clip/stroke/restore đúng thứ tự và path thông thường không clip; chạy `node --test client/src/lib/png-export.test.js`. Task 15 kiểm thêm PNG thật trong browser.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [x] Task 14: Bổ sung kiểm tích hợp smoke cho resize, kéo đầu dây và nhánh

  **Phụ thuộc:** 12.

  **Quyền ghi:** Sửa `client/src/__smoke__/scenarios/board.jsx` duy nhất.

  **Giao diện hoặc đầu ra:** Dùng fixture branch hiện có gần `branchCard`, `branchEdge`, `assertBranch`; không đổi harness chung.

  - [x] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    assertBranch(branchEdge(sharedEdgeId) && !branchEdge(privateEdgeId), "ẩn đúng dây riêng");
    assertBranch(new Set(outgoingStartY).size===3, "ba đầu dây của REVIEW tách nhau");
    ```

  - [x] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Thêm 3 assert vào fixture branch: khi mở, xuất phát ba dây khác y ở cạnh
    phải REVIEW; sau __resize của card, SVG d đổi, vị trí tay cầm khi hover
    bằng route endpoints; khi đóng, thẻ dùng chung và dây còn, không render
    hit path cho cạnh ẩn. Khi RENAME thẻ, không thay d nếu không đổi kích thước
    đo. Có test kiểm path cũ dựa tọa độ literal thì chuyển sang invariant
    của biên hiện có và route thay đổi đúng thời điểm; kiểm baseline cho test
    sửa trước khi bỏ giả định kiểu L/C/Q.
    ```

  - [x] Từ client: `$env:SMOKE_ONLY='board'; npm.cmd run test:smoke` trên Windows hoặc `SMOKE_ONLY=board npm run test:smoke` trên bash. Báo tên các assert và số ca qua.
  - [x] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [ ] Task 15: Kiểm trình duyệt và đo hồi quy

  **Phụ thuộc:** 11, 12, 13, 14.

  **Quyền ghi:** Tạo `client/scripts/edge-routing-playwright.mjs`; sửa `client/scripts/bench-edge-routing.mjs` nếu cần ráp hai engine.

  **Giao diện hoặc đầu ra:** Script nhận `BASE_URL`, `PLAYWRIGHT_MODULE` và `SCREENSHOT_DIR`; không lưu mật khẩu/phiên thật, không thêm dependency sản phẩm.

  - [ ] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Xác nhận phép kiểm mới bắt được đúng hành vi còn thiếu, trước khi sửa production.

    ```js
    const x = await hit.evaluate(el=>el.getPointAtLength(el.getTotalLength()/2).x);
    assert.ok(Number.isFinite(x)); // sau đó elementFromPoint phải trúng cạnh mong đợi
    assert.deepEqual(uiErrors,[]);
    ```

  - [ ] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Dùng fixture Task 01, route /api/auth/me, /api/boards/*, workspace và
    Socket.IO trong browser context, không chạm board thật. Mở bằng Chromium
    headless, chọn điểm giữa bằng getPointAtLength/getScreenCTM; test hit độc lập
    cả hai dây, hover, context menu, quay camera, kéo thẻ, kéo nối lại đầu dây,
    đổi giao diện, mở/đóng REVIEW và viewer. Kiểm tại 0.8/1/1.5 và 375×667.
    Đọc pageerror, console error, response >=400 ngoài fixture. Xuất PNG qua
    luồng app hoặc drawBoardToCanvas trong context Vite; kiểm đường ngoài không
    bị cắt và số cạnh toàn board. Ảnh tối thiểu: REVIEW mở/đóng, board dày,
    giao cắt với cầu, cửa sổ hẹp.
    ```

  - [ ] Chạy 20 lượt warm benchmark cùng Node/host cho legacy và soft (cùng corpus). Mục tiêu p95 full grid 240 ≤1.5× base + 8 ms, grid 1000 ≤1.5× base + 25 ms, dense 80 không quá 20% fallback, REVIEW 0 fallback. So thêm p95 20 lượt kéo. Nếu trượt, model chính khoanh nguyên nhân trước khi chấp nhận, không sửa ngưỡng cho qua.
  - [ ] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.


- [ ] Task 16: Nghiệm thu cuối và bàn giao

  **Phụ thuộc:** 01–15.

  **Quyền ghi:** Chỉ model chính. Cập nhật checkbox trong plan và `docs/superpowers/summaries/2026-12-06-soft-edge-routing-summary.md`.

  **Giao diện hoặc đầu ra:** Nhận diff, log red/green, kết quả đo và ảnh của từng task. Không lấy lời báo của agent thay kết quả tự chạy.

  - [ ] Chuẩn bị phép kiểm sau và chạy với implementation hiện tại. Mỗi cổng phải có bằng chứng độc lập.

    ```sh
    git diff --check
    npm run verify
    ```

  - [ ] Thực hiện đúng trình tự và các giá trị sau.

    ```text
    Đối chiếu 4 cổng: hình học (REVIEW không đè dây + đường vòng mềm),
    tương tác (bấm/kéo/quét và thu gọn), tương thích (PNG, viewer, sketch,
    dữ liệu file unchanged), hiệu năng (bảng đo cùng máy).
    Đọc toàn diff và git diff --check, chạy lại tests đích rồi npm run verify.
    Nếu Windows i18n gặp spawnSync npx ENOENT, dùng shim npx.cmd theo workflow
    đã kiểm của worktree, ghi rõ trong summary; không đổi script i18n cho task này.
    Mở Playwright kiểm lại ảnh lẫn luồng thao tác. Sau mỗi task đạt thì tick
    ngay; khi đủ 16, cập nhật summary 4 mục, nêu lệch spec/plan và giới hạn cầu.
    ```

  - [ ] Kết quả cuối có exit status, ảnh mở/đóng, bảng thời gian, danh sách file và một link local để duyệt. Chỉ commit, merge hoặc push khi trong phạm vi người dùng đã cho phép.
  - [ ] Bàn giao diff, kết quả và giới hạn cho model chính. Model chính tự chạy lại và tick sau khi đạt.

## Gói nghiệm thu nhanh cho model chính

| Cổng | Dấu hiệu từ chối |
| --- | --- |
| REVIEW và fan-out | Ba dây cùng thoát từ đúng một pixel; dây READY → thẻ dùng chung luồn qua hành lang bên trái và cắt hai dây ngắn; thử fit khác hoặc click sai dây. |
| Mềm mại | Dây dài có góc chữ L lộ rõ tại lối vào/ra lane, vọt bất thường qua cạnh thẻ, hoặc chỉ làm mỏng dây cũ. |
| Điểm giao | Cầu che sai phía, hai dây trông như nhập nhánh, nét mỏng bị cắt ở đầu, hoặc hit path bị đứt. |
| Tương tác | Nút cộng/trừ bị chặn, không kéo nối lại được, nhãn/handle nhảy khỏi dây, quét theo dây cung mà chọn sai. |
| Thu gọn | Thẻ ẩn vẫn làm vật cản, mất đường dùng chung, xuất PNG thiếu thẻ hoặc PUT ngoài thao tác chỉnh sửa. |
| Dữ liệu và hiệu năng | Có thay schema, thứ tự input đổi lựa chọn route, pan/zoom làm chọn lại route, vượt trần hoặc bị fallback bất thường. |

**Mẫu trả kết quả cho agent:** `Task NN | files | red: tên phép kiểm + lý do | green: lệnh/exit | bằng chứng | giới hạn`. Khi chưa xanh, mô tả lỗi đúng bằng input nhỏ nhất và trả lại nguyên task cho agent, không đánh dấu xong. Model chính lưu bảng chứng cứ vào summary khi toàn bộ đạt.

## Kết quả

[Tóm tắt nghiệm thu](../summaries/2026-12-06-soft-edge-routing-summary.md)
