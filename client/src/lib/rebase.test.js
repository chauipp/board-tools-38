import test from "node:test";
import assert from "node:assert/strict";
import { COLLECTIONS, diffCollection, diffBoard, rebaseBoard, rebaseBoardDetailed, reservePlan, isSaneBoard } from "./rebase.js";

// Board tối thiểu nhưng ĐỦ mọi bộ sưu tập: thiếu một bộ thì rebaseBoard vẫn
// chạy (nó tự lùi về mảng rỗng), và một bài kiểm chạy trên board thiếu field sẽ
// không phát hiện được lỗi ở chính bộ đó.
function boardOf(patch = {}) {
  return {
    nodes: [], edges: [], groups: [], statuses: [], tags: [], palette: [], drawings: [],
    nextNodeId: 1, nextEdgeId: 1, nextGroupId: 1, nextStatusId: 1,
    nextTagId: 1, nextPaletteId: 1, nextDrawingId: 1,
    bg: null, grid: null, pack: null,
    ...patch
  };
}

const N = (id, patch = {}) => ({ id, title: "T" + id, desc: "", x: 0, y: 0, tagId: null, statusId: null, ...patch });

test("diffCollection tách đúng thêm / sửa / xoá", () => {
  const d = diffCollection([N(1), N(2), N(3)], [N(1), N(2, { x: 99 }), N(4)]);
  assert.deepEqual(d.removed, [3]);
  assert.deepEqual(d.added.map((o) => o.id), [4]);
  assert.deepEqual(d.changed.map((o) => o.id), [2]);
});

// Delta không có thay đổi nào (trước là isEmptyDelta trong rebase.js, chỉ test dùng).
function isEmptyDelta(delta) {
  return !Object.keys(delta.scalars).length &&
    COLLECTIONS.every(({ key }) => !delta.collections[key].removed.length && !delta.collections[key].added.length && !delta.collections[key].changed.length);
}

test("không đổi gì thì delta rỗng", () => {
  const b = boardOf({ nodes: [N(1)] });
  assert.equal(isEmptyDelta(diffBoard(b, b)), true);
});

test("đổi thiết lập cấp bảng cũng vào delta", () => {
  const base = boardOf();
  const next = boardOf({ pack: "neon" });
  assert.equal(isEmptyDelta(diffBoard(base, next)), false);
  assert.deepEqual(diffBoard(base, next).scalars, { pack: "neon" });
});

test("rebase giữ brief local khi server đổi node và edge", () => {
  const base = boardOf({ kind: "game-design", gameDesignBrief: { genre: "", targetAudience: "", playerFantasy: "", playerJourney: [] }, nodes: [N(1), N(2)], edges: [{ id: 1, from: 1, to: 2 }], nextNodeId: 3, nextEdgeId: 2 });
  const server = boardOf({ ...base, nodes: [N(1, { x: 50 }), N(2)], edges: [{ id: 1, from: 1, to: 2, relation: "unlocks" }] });
  const mine = boardOf({ ...base, gameDesignBrief: { ...base.gameDesignBrief, genre: "Roguelite" } });
  const out = rebaseBoard(server, base, mine);
  assert.equal(out.gameDesignBrief.genre, "Roguelite");
  assert.equal(out.nodes[0].x, 50);
  assert.equal(out.edges[0].relation, "unlocks");
});

test("rebase giữ Game Flow local khi server đổi node", () => {
  const base = boardOf({ kind: "game-design", gameDesignFlow: { playerLoop: [], progressionMap: [] }, nodes: [N(1)], nextNodeId: 2 });
  const server = boardOf({ ...base, nodes: [N(1, { x: 50 })] });
  const mine = boardOf({ ...base, gameDesignFlow: { playerLoop: [{ id: "loop-1", title: "Khám phá" }], progressionMap: [] } });
  const out = rebaseBoard(server, base, mine);
  assert.equal(out.gameDesignFlow.playerLoop[0].title, "Khám phá");
  assert.equal(out.nodes[0].x, 50);
});

test("rebase giữ checklist GD của mình và relation edge của server", () => {
  const base = boardOf({
    kind: "game-design",
    nodes: [N(1, { design: { acceptanceCriteria: "Có cooldown" } }), N(2)],
    edges: [{ id: 1, from: 1, to: 2 }], nextNodeId: 3, nextEdgeId: 2
  });
  const server = boardOf({
    kind: "game-design",
    nodes: base.nodes,
    edges: [{ id: 1, from: 1, to: 2, relation: "unlocks" }], nextNodeId: 3, nextEdgeId: 2
  });
  const mine = boardOf({
    kind: "game-design",
    nodes: [N(1, { design: { acceptanceCriteria: [{ id: "ac-1", text: "Có cooldown", done: true }] } }), N(2)],
    edges: base.edges, nextNodeId: 3, nextEdgeId: 2
  });
  const out = rebaseBoard(server, base, mine);
  assert.deepEqual(out.nodes[0].design.acceptanceCriteria, [{ id: "ac-1", text: "Có cooldown", done: true }]);
  assert.equal(out.edges[0].relation, "unlocks");
});

// Đây là chính cái cảnh cần chữa: hai người kéo hai thẻ khác nhau cùng lúc.
test("hai người sửa hai thẻ khác nhau → cả hai thay đổi cùng sống", () => {
  const base = boardOf({ nodes: [N(1), N(2)], nextNodeId: 3 });
  const server = boardOf({ nodes: [N(1, { x: 500 }), N(2)], nextNodeId: 3 });   // người kia kéo thẻ 1
  const mine = boardOf({ nodes: [N(1), N(2, { y: 300 })], nextNodeId: 3 });     // mình kéo thẻ 2

  const out = rebaseBoard(server, base, mine);
  assert.equal(out.nodes.find((n) => n.id === 1).x, 500, "thay đổi của người kia phải còn");
  assert.equal(out.nodes.find((n) => n.id === 2).y, 300, "thay đổi của mình phải còn");
});

test("mình thêm thẻ, người kia thêm thẻ khác → giữ cả hai", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2 });
  const server = boardOf({ nodes: [N(1), N(2)], nextNodeId: 3 });
  const mine = boardOf({ nodes: [N(1), N(9)], nextNodeId: 10 });

  const out = rebaseBoard(server, base, mine);
  assert.deepEqual(out.nodes.map((n) => n.id).sort((a, b) => a - b), [1, 2, 9]);
  assert.equal(out.nextNodeId, 10);
});

test("mình xoá thẻ → cú xoá thắng, và dây nối vào nó bị cắt theo", () => {
  const base = boardOf({ nodes: [N(1), N(2)], edges: [], nextNodeId: 3, nextEdgeId: 1 });
  // Người kia vừa nối một dây mới vào đúng cái thẻ mình sắp xoá.
  const server = boardOf({ nodes: [N(1), N(2)], edges: [{ id: 1, from: 1, to: 2 }], nextNodeId: 3, nextEdgeId: 2 });
  const mine = boardOf({ nodes: [N(1)], edges: [], nextNodeId: 3, nextEdgeId: 1 });

  const out = rebaseBoard(server, base, mine);
  assert.deepEqual(out.nodes.map((n) => n.id), [1]);
  assert.deepEqual(out.edges, [], "dây mồ côi phải bị cắt, không được để treo");
  assert.equal(isSaneBoard(out), true);
});

test("người kia xoá thứ mình vừa sửa → không hồi sinh nó", () => {
  const base = boardOf({ nodes: [N(1), N(2)], nextNodeId: 3 });
  const server = boardOf({ nodes: [N(1)], nextNodeId: 3 });
  const mine = boardOf({ nodes: [N(1), N(2, { color: "dot-1" })], nextNodeId: 3 });

  const out = rebaseBoard(server, base, mine);
  assert.deepEqual(out.nodes.map((n) => n.id), [1]);
});

// Cảnh hiếm nhất nhưng hỏng nặng nhất: hai máy cùng đọc nextNodeId = 3 rồi cùng
// cấp id 3 cho hai thẻ KHÁC NHAU.
test("hai người cùng tạo thẻ trùng id → thẻ của mình được cấp id mới", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2 });
  const server = boardOf({ nodes: [N(1), N(2, { title: "của người kia" })], nextNodeId: 3 });
  const mine = boardOf({ nodes: [N(1), N(2, { title: "của mình" })], nextNodeId: 3 });

  const out = rebaseBoard(server, base, mine);
  assert.equal(out.nodes.length, 3);
  assert.equal(out.nodes.find((n) => n.title === "của người kia").id, 2);
  const mineNode = out.nodes.find((n) => n.title === "của mình");
  assert.notEqual(mineNode.id, 2, "không được để hai thẻ cùng id 2");
  assert.ok(out.nextNodeId > mineNode.id, "bộ đếm phải vượt qua id vừa cấp");
  assert.equal(isSaneBoard(out), true);
});

test("id thẻ bị cấp lại thì dây nối của mình phải trỏ theo id mới", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2, nextEdgeId: 1 });
  const server = boardOf({ nodes: [N(1), N(2, { title: "người kia" })], nextNodeId: 3, nextEdgeId: 1 });
  // Mình tạo thẻ 2 rồi nối 1 → 2 ngay trong cùng một lượt.
  const mine = boardOf({
    nodes: [N(1), N(2, { title: "của mình" })],
    edges: [{ id: 1, from: 1, to: 2 }],
    nextNodeId: 3, nextEdgeId: 2
  });

  const out = rebaseBoard(server, base, mine);
  const mineNode = out.nodes.find((n) => n.title === "của mình");
  assert.equal(out.edges.length, 1);
  assert.equal(out.edges[0].to, mineNode.id, "dây phải bám theo id mới, không trỏ vào thẻ của người kia");
  assert.equal(isSaneBoard(out), true);
});

test("id khung bị cấp lại thì dây nối vào KHUNG cũng trỏ theo", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2, nextGroupId: 1, nextEdgeId: 1 });
  const server = boardOf({
    nodes: [N(1)], groups: [{ id: 1, title: "khung người kia", x: 0, y: 0, w: 200, h: 200 }],
    nextNodeId: 2, nextGroupId: 2, nextEdgeId: 1
  });
  const mine = boardOf({
    nodes: [N(1)], groups: [{ id: 1, title: "khung của mình", x: 0, y: 0, w: 300, h: 300 }],
    edges: [{ id: 1, from: 1, fromKind: "node", to: 1, toKind: "group" }],
    nextNodeId: 2, nextGroupId: 2, nextEdgeId: 2
  });

  const out = rebaseBoard(server, base, mine);
  const mineGroup = out.groups.find((g) => g.title === "khung của mình");
  assert.notEqual(mineGroup.id, 1);
  assert.equal(out.edges[0].to, mineGroup.id);
  assert.equal(out.edges[0].toKind, "group");
  assert.equal(isSaneBoard(out), true);
});

test("id badge bị cấp lại thì statusId/tagId trên thẻ của mình trỏ theo", () => {
  const base = boardOf({ nextStatusId: 1, nextTagId: 1, nextNodeId: 1 });
  const server = boardOf({
    statuses: [{ id: 1, name: "của người kia", color: "st-idea" }],
    tags: [{ id: 1, name: "nhãn người kia", color: "dot-1" }],
    nextStatusId: 2, nextTagId: 2, nextNodeId: 1
  });
  const mine = boardOf({
    statuses: [{ id: 1, name: "của mình", color: "st-chosen" }],
    tags: [{ id: 1, name: "nhãn của mình", color: "dot-2" }],
    nodes: [N(1, { statusId: 1, tagId: 1 })],
    nextStatusId: 2, nextTagId: 2, nextNodeId: 2
  });

  const out = rebaseBoard(server, base, mine);
  const mineStatus = out.statuses.find((s) => s.name === "của mình");
  const mineTag = out.tags.find((tg) => tg.name === "nhãn của mình");
  const node = out.nodes.find((n) => n.id === 1);
  assert.notEqual(mineStatus.id, 1);
  assert.notEqual(mineTag.id, 1);
  assert.equal(node.statusId, mineStatus.id);
  assert.equal(node.tagId, mineTag.id);
});

// Màu tự tạo được trỏ tới bằng CHUỖI token "pal-<id>", không phải bằng số —
// nên nó là chỗ dễ bị bỏ sót nhất khi cấp lại id.
test("id màu tự tạo bị cấp lại thì token pal-N trên thẻ/dây/nét vẽ trỏ theo", () => {
  const base = boardOf({ nextPaletteId: 1, nextNodeId: 1, nextDrawingId: 1 });
  const server = boardOf({ palette: [{ id: 1, hex: "#111111" }], nextPaletteId: 2 });
  const mine = boardOf({
    palette: [{ id: 1, hex: "#ff0000" }],
    nodes: [N(1, { color: "pal-1" })],
    drawings: [{ id: 1, kind: "pen", pts: [0, 0, 5, 5], color: "pal-1", w: 2 }],
    nextPaletteId: 2, nextNodeId: 2, nextDrawingId: 2
  });

  const out = rebaseBoard(server, base, mine);
  const minePal = out.palette.find((c) => c.hex === "#ff0000");
  assert.notEqual(minePal.id, 1);
  assert.equal(out.nodes[0].color, "pal-" + minePal.id);
  assert.equal(out.drawings[0].color, "pal-" + minePal.id);
  assert.equal(out.palette.find((c) => c.hex === "#111111").id, 1, "màu của người kia giữ nguyên id");
});

test("token màu cố định (dot-1) không bị đụng tới", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2 });
  const server = boardOf({ nodes: [N(1)], nextNodeId: 2 });
  const mine = boardOf({ nodes: [N(1, { color: "dot-1" })], nextNodeId: 2 });
  assert.equal(rebaseBoard(server, base, mine).nodes[0].color, "dot-1");
});

test("bộ đếm luôn tiến, không bao giờ lùi", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2 });
  const server = boardOf({ nodes: [N(1), N(2), N(3)], nextNodeId: 4 });
  const mine = boardOf({ nodes: [N(1, { x: 5 })], nextNodeId: 2 });
  assert.equal(rebaseBoard(server, base, mine).nextNodeId, 4);
});

test("nét vẽ ghép được như mọi bộ khác", () => {
  const stroke = (id, x) => ({ id, kind: "pen", pts: [x, 0, x + 10, 10], color: "pen-mono", w: 2 });
  const base = boardOf({ drawings: [stroke(1, 0)], nextDrawingId: 2 });
  const server = boardOf({ drawings: [stroke(1, 0), stroke(2, 50)], nextDrawingId: 3 });
  const mine = boardOf({ drawings: [], nextDrawingId: 2 });               // mình gôm nét 1
  const out = rebaseBoard(server, base, mine);
  assert.deepEqual(out.drawings.map((d) => d.id), [2], "nét người kia vừa vẽ phải còn, nét mình gôm phải mất");
});

test("thiếu tham số thì trả null chứ không ném lỗi", () => {
  assert.equal(rebaseBoard(null, boardOf(), boardOf()), null);
  assert.equal(rebaseBoard(boardOf(), null, boardOf()), null);
  assert.equal(rebaseBoard(boardOf(), boardOf(), null), null);
});

test("isSaneBoard bắt id trùng và dây trỏ vào hư không", () => {
  assert.equal(isSaneBoard(boardOf({ nodes: [N(1), N(1)] })), false);
  assert.equal(isSaneBoard(boardOf({ nodes: [N(1)], edges: [{ id: 1, from: 1, to: 99 }] })), false);
  assert.equal(isSaneBoard(boardOf({ nodes: [N(1), N(2)], edges: [{ id: 1, from: 1, to: 2 }] })), true);
});

// Đây là cái hố mà savingRef ở IdeaMap.jsx (saveNow) phải chặn TRƯỚC khi gọi
// tới đây: nếu `base` bị đọc quá sớm (từ một cú saveNow bắn chồng lên cú vừa
// rồi của CHÍNH MÌNH), nó sẽ không biết thẻ mình vừa tạo đã tồn tại trên
// server rồi — hàm này khi đó không cách nào phân biệt "server có id này vì
// chính mình vừa lưu xong" với "server có id này vì người lạ trùng id", nên xử
// lý (đúng luật cho trường hợp thứ hai) là cấp id mới và giữ lại CẢ HAI. Kết
// quả: thẻ vừa tạo bị nhân bản. Test này không kiểm code sửa (nó nằm ở
// IdeaMap.jsx, không thể unit-test tới đây) — nó ghi lại vì sao `base` không
// được phép stale, để không ai "tối ưu" bỏ mất chốt savingRef sau này.
test("base không cập nhật kịp thẻ mình vừa tạo → tưởng lầm là trùng id, nhân bản thẻ", () => {
  const base = boardOf({ nodes: [], nextNodeId: 5 });                        // trước khi dán ảnh
  const server = boardOf({ nodes: [N(5, { w: 200 })], nextNodeId: 6 });      // lần lưu (paste) của MÌNH đã lên server
  const mine = boardOf({ nodes: [N(5, { w: 500 })], nextNodeId: 6 });        // mình vừa kéo rộng thẻ đó ra

  const out = rebaseBoard(server, base, mine);
  assert.equal(out.nodes.length, 2, "base stale khiến thẻ 5 bị coi là VỪA THÊM nên nhân bản thành 2");
  assert.ok(out.nodes.some((n) => n.w === 200), "bản gốc (cỡ cũ) vẫn còn nguyên — đúng hiện tượng người dùng thấy");
});

// Board thiếu hẳn field (bản cũ chưa có `drawings`/`palette`) không được làm vỡ
// đường ghép — nếu vỡ thì người dùng board cũ mất luôn cả đường dự phòng.
test("board cũ thiếu field vẫn ghép được", () => {
  const base = { nodes: [N(1)], edges: [], groups: [], statuses: [], tags: [], nextNodeId: 2 };
  const server = { nodes: [N(1, { x: 40 })], edges: [], groups: [], statuses: [], tags: [], nextNodeId: 2 };
  const mine = { nodes: [N(1), N(2)], edges: [], groups: [], statuses: [], tags: [], nextNodeId: 3 };
  const out = rebaseBoard(server, base, mine);
  assert.equal(out.nodes.length, 2);
  assert.equal(out.nodes.find((n) => n.id === 1).x, 40);
  assert.deepEqual(out.drawings, []);
});

test("rebaseBoardDetailed trả bản đồ đổi id; remapId / remapIdSet dời theo đúng id", async () => {
  const { rebaseBoardDetailed, remapId, remapIdSet, hasRemap } = await import("./rebase.js");
  const empty = { nodes: [], edges: [], groups: [], statuses: [], tags: [], palette: [], drawings: [], nextNodeId: 1 };
  const server = { ...empty, nodes: [{ id: 1, title: "Remote" }], nextNodeId: 2 };
  const mine = { ...empty, nodes: [{ id: 1, title: "Mine" }], nextNodeId: 2 };
  const out = rebaseBoardDetailed(server, empty, mine);
  assert.ok(hasRemap(out.plan));
  const newId = remapId(out.plan, "nodes", 1);
  assert.notEqual(newId, 1);
  assert.equal(out.board.nodes.find((n) => n.id === newId).title, "Mine");
  assert.equal(out.board.nodes.find((n) => n.id === 1).title, "Remote");
  assert.deepEqual([...remapIdSet(new Set([1, 9]), out.plan, "nodes")].sort(), [9, newId].sort());
  // Không có id nào đổi thì trả CHÍNH Set cũ.
  const keep = new Set([9]);
  assert.equal(remapIdSet(keep, out.plan, "nodes"), keep);
  assert.equal(remapId(null, "nodes", 5), 5);
  assert.equal(hasRemap(rebaseBoardDetailed(server, server, server).plan), false);
});

// ── R3-2 (Codex, review vòng 3): ghép theo từng trường ────────────────────
test("R3-2: mình chỉ đổi tên, người kia dời thẻ và đổi trạng thái → giữ cả ba", () => {
  const base = boardOf({ nodes: [N(1, { title: "Old", x: 0, statusId: 1 })], statuses: [{ id: 1 }, { id: 2 }] });
  const server = boardOf({ nodes: [N(1, { title: "Old", x: 10, statusId: 2 })], statuses: [{ id: 1 }, { id: 2 }] });
  const next = boardOf({ nodes: [N(1, { title: "New", x: 0, statusId: 1 })], statuses: [{ id: 1 }, { id: 2 }] });
  const n1 = rebaseBoard(server, base, next).nodes[0];
  assert.equal(n1.title, "New");
  assert.equal(n1.x, 10);
  assert.equal(n1.statusId, 2);
});

test("R3-2: hai người cùng sửa MỘT trường → bản của mình (người lưu sau) thắng, trường khác vẫn ghép", () => {
  const base = boardOf({ nodes: [N(1, { x: 0, y: 0 })] });
  const server = boardOf({ nodes: [N(1, { x: 10, y: 5 })] });
  const next = boardOf({ nodes: [N(1, { x: 20, y: 0 })] });
  const n1 = rebaseBoard(server, base, next).nodes[0];
  assert.equal(n1.x, 20);
  assert.equal(n1.y, 5);
});

test("R3-2: mình xoá một trường → trường đó mất; trường người kia thêm vẫn còn", () => {
  const base = boardOf({ nodes: [N(1, { color: "dot-1" })] });
  const server = boardOf({ nodes: [N(1, { color: "dot-1", w: 300 })] });
  const { color: _c, ...noColor } = N(1, { color: "dot-1" });
  const next = boardOf({ nodes: [noColor] });
  const n1 = rebaseBoard(server, base, next).nodes[0];
  assert.equal("color" in n1, false);
  assert.equal(n1.w, 300);
});

test("R3-2: chỉ trường mình đổi mới đi qua bản đồ đổi id; trường của server giữ nguyên id của server", () => {
  // Hai người cùng tạo tag số 5. Mình gắn tag mới vào thẻ 1; người kia đổi
  // trạng thái thẻ 1 sang status 2 của họ.
  const base = boardOf({ nodes: [N(1)], statuses: [{ id: 1 }, { id: 2 }], nextTagId: 5 });
  const server = boardOf({ nodes: [N(1, { statusId: 2 })], statuses: [{ id: 1 }, { id: 2 }], tags: [{ id: 5, name: "Theirs" }], nextTagId: 6 });
  const next = boardOf({ nodes: [N(1, { tagId: 5 })], statuses: [{ id: 1 }, { id: 2 }], tags: [{ id: 5, name: "Mine" }], nextTagId: 6 });
  const out = rebaseBoard(server, base, next);
  const mine = out.tags.find((t) => t.name === "Mine");
  assert.notEqual(mine.id, 5);
  const n1 = out.nodes[0];
  assert.equal(n1.tagId, mine.id, "tag mình gắn phải trỏ theo id mới");
  assert.equal(n1.statusId, 2, "trạng thái người kia đặt giữ nguyên");
});

// ── R3-4 (Codex, review vòng 3): tham chiếu thẻ trong Game Flow / Balance / design ──
const flowOf = (cardIds) => ({ playerLoop: [{ id: "loop-1", title: "Loop", action: "", outcome: "", note: "", cardIds }], progressionMap: [] });

test("R3-4: thẻ mình tạo bị cấp lại id thì bước Player Loop mình gắn vào nó trỏ theo", () => {
  const base = boardOf({ nextNodeId: 1, gameDesignFlow: flowOf([]) });
  const server = boardOf({ nodes: [N(1, { title: "Theirs" })], nextNodeId: 2, gameDesignFlow: flowOf([]) });
  const next = boardOf({ nodes: [N(1, { title: "Mine" })], nextNodeId: 2, gameDesignFlow: flowOf(["1"]) });
  const out = rebaseBoard(server, base, next);
  const mine = out.nodes.find((n) => n.title === "Mine");
  assert.notEqual(mine.id, 1);
  assert.deepEqual(out.gameDesignFlow.playerLoop[0].cardIds, [String(mine.id)], "không được trỏ vào thẻ của người kia");
});

test("R3-4: cardIds trong Balance và trong design của thẻ mình cũng trỏ theo", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2, gameDesignBalance: { metrics: [], curves: [] } });
  const server = boardOf({ nodes: [N(1), N(2, { title: "Theirs" })], nextNodeId: 3, gameDesignBalance: { metrics: [], curves: [] } });
  const next = boardOf({
    nodes: [N(1, { design: { followUpTasks: [{ id: "t1", title: "x", cardIds: ["2", "1"] }] } }), N(2, { title: "Mine" })],
    nextNodeId: 3,
    gameDesignBalance: { metrics: [{ id: "m1", key: "hp", name: "HP", cardIds: ["2"] }], curves: [] }
  });
  const out = rebaseBoard(server, base, next);
  const mine = out.nodes.find((n) => n.title === "Mine");
  assert.equal(mine.id, 3);
  assert.deepEqual(out.gameDesignBalance.metrics[0].cardIds, ["3"]);
  assert.deepEqual(out.nodes.find((n) => n.id === 1).design.followUpTasks[0].cardIds, ["3", "1"]);
});

test("R3-4: mình không đụng Game Flow (khác object, cùng nội dung) → giữ bản người kia vừa sửa", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2, gameDesignFlow: flowOf([]) });
  const server = boardOf({ nodes: [N(1)], nextNodeId: 2, gameDesignFlow: flowOf(["1"]) });
  const next = boardOf({ nodes: [N(1, { title: "Đổi tên" })], nextNodeId: 2, gameDesignFlow: flowOf([]) });
  const out = rebaseBoard(server, base, next);
  assert.deepEqual(out.gameDesignFlow.playerLoop[0].cardIds, ["1"], "tham chiếu người kia vừa gắn phải còn");
  assert.equal(out.nodes[0].title, "Đổi tên");
});

test("R3-4: tham chiếu tới thẻ người kia vừa xoá bị cắt, như dây mồ côi", () => {
  const base = boardOf({ nodes: [N(1), N(2)], nextNodeId: 3, gameDesignFlow: flowOf([]) });
  const server = boardOf({ nodes: [N(1)], nextNodeId: 3, gameDesignFlow: flowOf([]) });
  const next = boardOf({ nodes: [N(1), N(2)], nextNodeId: 3, gameDesignFlow: flowOf(["2", "1"]) });
  const out = rebaseBoard(server, base, next);
  assert.deepEqual(out.gameDesignFlow.playerLoop[0].cardIds, ["1"]);
});

// R4-3 (review vòng 4): khoá cây trỏ tới thẻ/khung bằng id trong
// `treeLayoutLock` (groupMembers, siblingOrder, branchDirections).
test("R4-3: thẻ mình bị cấp lại id thì khoá cây của mình trỏ theo", () => {
  const frame = { id: 1, x: 0, y: 0, w: 500, h: 500 };
  const lock = (members, kids) => ({ directions: ["right"], depth: 80, breadth: 24, leaf: 12,
    groupMembers: { 1: members }, siblingOrder: { "node:1": kids }, branchDirections: { [kids[0]]: "right" } });
  const base = boardOf({ nodes: [N(1)], groups: [frame], nextNodeId: 2, nextGroupId: 2 });
  const server = boardOf({ nodes: [N(1), N(2, { title: "Theirs" })], groups: [frame], nextNodeId: 3, nextGroupId: 2 });
  const next = boardOf({ nodes: [N(1, { treeLayoutLock: lock([2], ["node:2"]) }), N(2, { title: "Mine" })], groups: [frame], nextNodeId: 3, nextGroupId: 2 });
  const out = rebaseBoard(server, base, next);
  const mine = out.nodes.find((n) => n.title === "Mine").id;
  assert.equal(mine, 3);
  assert.deepEqual(out.nodes.find((n) => n.id === 1).treeLayoutLock, lock([3], ["node:3"]));
  assert.equal(out.nodes.find((n) => n.id === 2).title, "Theirs");
});

test("R4-3: khung mình tạo bị cấp lại id thì khoá cây dời cả khoá groupMembers lẫn khoá group:<id>", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2, nextGroupId: 1 });
  const server = boardOf({ nodes: [N(1)], groups: [{ id: 1, title: "Theirs", x: 900, y: 0, w: 100, h: 100 }], nextNodeId: 2, nextGroupId: 2 });
  const lockOf = (g) => ({ directions: ["down"], depth: 80, breadth: 24, leaf: 12,
    groupMembers: { [g]: [1] }, siblingOrder: { "node:1": [`group:${g}`] }, branchDirections: { [`group:${g}`]: "down" } });
  const next = boardOf({ nodes: [N(1, { treeLayoutLock: lockOf(1) })], groups: [{ id: 1, title: "Mine", x: 0, y: 0, w: 300, h: 300 }], nextNodeId: 2, nextGroupId: 2 });
  const out = rebaseBoard(server, base, next);
  const mine = out.groups.find((g) => g.title === "Mine").id;
  assert.equal(mine, 2);
  assert.deepEqual(out.nodes[0].treeLayoutLock, lockOf(2));
});

test("R4-1: bản đồ đổi id thừa hưởng giữ id đã cấp và đẩy thẻ mới khác ra khỏi id đó", () => {
  const base = boardOf({ nextNodeId: 1 });
  const server = boardOf({ nodes: [N(1, { title: "X" })], nextNodeId: 2 });
  const next = boardOf({ nodes: [N(1, { title: "A" }), N(2, { title: "B" })], nextNodeId: 3 });
  const inherit = { nodes: new Map([[1, 2]]) };
  const { board, plan } = rebaseBoardDetailed(server, base, next, inherit);
  const id = (t) => board.nodes.find((n) => n.title === t).id;
  assert.equal(id("X"), 1);
  assert.equal(id("A"), 2);
  assert.equal(id("B"), 3);
  assert.deepEqual([...plan.nodes], [[1, 2], [2, 3]]);
  assert.equal(board.nextNodeId, 4);
});

test("R4-1: bộ đếm không lùi dưới id thừa hưởng kể cả khi thẻ đó đã bị xoá", () => {
  const base = boardOf({ nextNodeId: 1 });
  const server = boardOf({ nodes: [N(1, { title: "X" })], nextNodeId: 2 });
  const next = boardOf({ nextNodeId: 2 });
  const { board } = rebaseBoardDetailed(server, base, next, { nodes: new Map([[1, 2]]) });
  assert.equal(board.nextNodeId, 3);
});

test("R4-1: id người kia đã tạo rồi xoá không được tái dùng cho thẻ mình", () => {
  const base = boardOf({ nodes: [N(1)], nextNodeId: 2 });
  // Người kia tạo thẻ 2 rồi xoá: server không còn thẻ 2 nhưng bộ đếm đã qua nó.
  const server = boardOf({ nodes: [N(1)], nextNodeId: 3 });
  const next = boardOf({ nodes: [N(1), N(2, { title: "Mine" })], nextNodeId: 3 });
  const out = rebaseBoard(server, base, next);
  assert.equal(out.nodes.find((n) => n.title === "Mine").id, 3, "máy khác còn cầm cú xoá thẻ 2 sẽ xoá nhầm thẻ này");
  assert.equal(out.nextNodeId, 4);
});

test("R4-1: id cú đang bay giữ nguyên cũng được giữ chỗ cho bản chờ", () => {
  const server = boardOf({ nodes: [N(1, { title: "X" })], nextNodeId: 2 });
  // Cú đang bay công bố A (đổi 1→2) và C (giữ id 5).
  const flight = boardOf({ nodes: [N(1, { title: "X" }), N(2, { title: "A" }), N(5, { title: "C" })], nextNodeId: 6 });
  const reserved = reservePlan({ nodes: new Map([[1, 2]]) }, flight, server);
  assert.deepEqual([...reserved.nodes].sort((a, b) => a[0] - b[0]), [[1, 2], [5, 5]]);
  // Bản chờ đã xoá C nhưng vẫn có A dưới id cũ: A theo id 2, bộ đếm không lùi dưới 5.
  const base = boardOf({ nextNodeId: 1 });
  const entry = boardOf({ nodes: [N(1, { title: "A" })], nextNodeId: 6 });
  const { board, plan } = rebaseBoardDetailed(server, base, entry, reserved);
  assert.equal(board.nodes.find((n) => n.title === "A").id, 2);
  assert.deepEqual([...plan.nodes], [[1, 2]], "bản đồ trả về không mang mục giữ chỗ id → chính nó");
  assert.ok(board.nextNodeId > 5);
});

// R5-7(b): Nhập JSON thay cả board bằng một bản có thể cũ hơn — bộ đếm id
// không được lùi, nếu không id của thứ đã xoá sẽ bị cấp lại.
test("R5-7b: keepCounters giữ bộ đếm cao nhất giữa bản nhập và bản đang có", async () => {
  const { keepCounters } = await import("./rebase.js");
  const current = boardOf({ nodes: [N(1)], nextNodeId: 9, nextEdgeId: 4, nextStatusId: 3 });
  const imported = boardOf({ nodes: [N(1), N(2)], nextNodeId: 3, nextEdgeId: 1, nextStatusId: 7 });
  const out = keepCounters(imported, current);
  assert.equal(out.nextNodeId, 9);
  assert.equal(out.nextEdgeId, 4);
  assert.equal(out.nextStatusId, 7);
  assert.deepEqual(out.nodes, imported.nodes, "nội dung giữ nguyên bản nhập");
  const ahead = keepCounters(boardOf({ nodes: [N(12)], nextNodeId: 5 }), current);
  assert.equal(ahead.nextNodeId, 13, "luôn lớn hơn mọi id đang có");
});

test("id loại thẻ tự tạo bị cấp lại thì node.type \"custom-<id>\" của mình trỏ theo", () => {
  const base = boardOf({ cardTypes: [], nextCardTypeId: 1, nextNodeId: 1 });
  const server = boardOf({ cardTypes: [{ id: 1, name: "của người kia", icon: "gem", color: "dot-1" }], nextCardTypeId: 2, nextNodeId: 1 });
  const mine = boardOf({
    cardTypes: [{ id: 1, name: "của mình", icon: "key", color: "dot-2" }],
    nodes: [N(1, { type: "custom-1" })],
    nextCardTypeId: 2, nextNodeId: 2
  });
  const out = rebaseBoard(server, base, mine);
  const mineType = out.cardTypes.find((item) => item.name === "của mình");
  assert.notEqual(mineType.id, 1);
  assert.equal(out.nodes.find((n) => n.id === 1).type, `custom-${mineType.id}`);
  assert.ok(out.cardTypes.some((item) => item.name === "của người kia" && item.id === 1));
});
