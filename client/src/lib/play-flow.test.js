import { test } from "node:test";
import assert from "node:assert/strict";
import { computePlayFlow, playFlowOfBoard, playInputOf, playLetter, playSignature, EMPTY_PLAY_FLOW } from "./play-flow.js";

// Thẻ đặt tên bằng chữ cho dễ đọc; id thẻ là số như trong board.
const ID = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, X: 9 };
const NAME = Object.fromEntries(Object.entries(ID).map(([k, v]) => [v, k]));

// "A→B B→C" → dây có id tăng dần theo thứ tự viết (= thứ tự tạo).
// Hậu tố "!b" / "!f" là cờ ghi đè quay lại / đi tiếp.
function edgesOf(spec, firstId = 1) {
  return spec.trim().split(/\s+/).map((token, i) => {
    const [, from, to, flag] = /^(\w)→(\w)(?:!(b|f))?$/.exec(token);
    return { id: firstId + i, from: ID[from], to: ID[to], ...(flag ? { playBack: flag === "b" } : {}) };
  });
}

// Kết quả ở dạng { "A→B": "1", … } để so cho gọn.
function flow(spec, start = "A", nodes = Object.keys(ID)) {
  const edges = edgesOf(spec);
  const result = computePlayFlow({ nodeIds: nodes.map((n) => ID[n]), edges, startId: start ? ID[start] : null });
  const labels = {};
  for (const e of edges) labels[`${NAME[e.from]}→${NAME[e.to]}`] = result.labels.get(e.id);
  return { labels, result, edges };
}

test("chuỗi A→B→C→D→E: 1, 2, 3, 4", () => {
  const { labels, result } = flow("A→B B→C C→D D→E");
  assert.deepEqual(labels, { "A→B": "1", "B→C": "2", "C→D": "3", "D→E": "4" });
  assert.deepEqual(result.warnings, []);
  assert.deepEqual([...result.depths].sort(), [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5]]);
});

test("rẽ nhánh A→B, B→C, B→D: 1, 2a, 2b", () => {
  assert.deepEqual(flow("A→B B→C B→D").labels, { "A→B": "1", "B→C": "2a", "B→D": "2b" });
});

test("nối thêm F vào D (F→D tạo sau): C→D=3a, F→D=3b, D→E=4 giữ nguyên, A vẫn là điểm bắt đầu", () => {
  const before = flow("A→B B→C C→D D→E").labels;
  const after = flow("A→B B→C C→D D→E F→D").labels;
  assert.deepEqual(after, { "A→B": "1", "B→C": "2", "C→D": "3a", "D→E": "4", "F→D": "3b" });
  // Lối vào phụ không làm hỏng số của dây nào khác.
  for (const key of ["A→B", "B→C", "D→E"]) assert.equal(after[key], before[key]);
});

test("nhánh phụ hai thẻ G→F→D: F→D=3b, G→F=2b", () => {
  assert.deepEqual(flow("A→B B→C C→D D→E F→D G→F").labels, {
    "A→B": "1", "B→C": "2a", "C→D": "3a", "D→E": "4", "F→D": "3b", "G→F": "2b"
  });
  // Tạo G→F trước F→D cũng ra đúng như vậy: chữ cái theo id trong TỪNG nhóm số.
  assert.deepEqual(flow("A→B B→C C→D D→E G→F F→D").labels, {
    "A→B": "1", "B→C": "2a", "C→D": "3a", "D→E": "4", "G→F": "2b", "F→D": "3b"
  });
});

test("dây nối tắt A→E: A→E=4b, D→E thành 4a (E ở bước 5, cả hai dây cùng số 4)", () => {
  const { labels, result } = flow("A→B B→C C→D D→E A→E");
  assert.deepEqual(labels, { "A→B": "1", "B→C": "2", "C→D": "3", "D→E": "4a", "A→E": "4b" });
  assert.equal(result.depths.get(ID.E), 5);
});

test("vòng lặp A→B→C→B: C→B là dây quay lại, không số; phần sau vẫn đúng", () => {
  const { labels, result } = flow("A→B B→C C→B C→D D→E");
  assert.deepEqual(labels, { "A→B": "1", "B→C": "2", "C→B": null, "C→D": "3", "D→E": "4" });
  assert.deepEqual([...result.backIds], [3]);
  assert.deepEqual(result.warnings, []);
  // Dây quay về chính điểm bắt đầu cũng vậy.
  assert.deepEqual(flow("A→B B→A").labels, { "A→B": "1", "B→A": null });
});

test("chưa có điểm bắt đầu: tất cả là ? kèm cảnh báo", () => {
  // Hai điểm đầu (A và F) mà board chưa lưu điểm bắt đầu: không đoán.
  const { labels, result } = flow("A→B B→C F→C", null);
  assert.deepEqual(labels, { "A→B": "?", "B→C": "?", "F→C": "?" });
  assert.deepEqual(result.warnings, [{ code: "no-start" }]);
  // Điểm bắt đầu trỏ tới thẻ không còn trong lớp Chơi cũng là chưa có.
  assert.deepEqual(flow("B→C", "A", ["B", "C"]).result.warnings, [{ code: "no-start" }]);
  // Lớp Chơi chưa có dây nào thì không có gì để cảnh báo.
  assert.deepEqual(computePlayFlow({ nodeIds: [1, 2], edges: [], startId: null }).warnings, []);
});

test("đã có điểm bắt đầu: dây không với tới được là ?", () => {
  const { labels, result } = flow("A→B G→H");
  assert.deepEqual(labels, { "A→B": "1", "G→H": "?" });
  assert.deepEqual(result.warnings, [{ code: "unreachable", edgeIds: [2] }]);
  // Nhánh đi RA từ luồng thì tới được, nên có số.
  assert.deepEqual(flow("A→B B→G G→H").labels, { "A→B": "1", "B→G": "2", "G→H": "3" });
});

test("chèn thêm một bước giữa chừng thì số các dây sau tự dịch", () => {
  assert.deepEqual(flow("A→B B→C C→D").labels, { "A→B": "1", "B→C": "2", "C→D": "3" });
  // Thay B→C bằng B→X→C.
  assert.deepEqual(flow("A→B C→D B→X X→C").labels, { "A→B": "1", "C→D": "4", "B→X": "2", "X→C": "3" });
});

test("luật 3: bước của thẻ là đường DÀI NHẤT từ điểm bắt đầu", () => {
  // Kim cương lệch: A→B→C→D và A→D. D ở bước 4, cả hai dây vào D mang số 3.
  assert.deepEqual(flow("A→D A→B B→C C→D").labels, { "A→D": "3a", "A→B": "1", "B→C": "2", "C→D": "3b" });
});

test("luật 4: căn ngược lấy min trên các thẻ kế tiếp; nhỏ hơn 1 thì không xác định", () => {
  // F dẫn vào cả C (bước 3) và E (bước 5): F ở bước min(2, 4) = 2.
  const { labels, result } = flow("A→B B→C C→D D→E F→E F→C G→F H→G");
  assert.equal(result.depths.get(ID.F), 2);
  assert.equal(result.depths.get(ID.G), 1);
  assert.equal(result.depths.get(ID.H), undefined);
  assert.equal(labels["F→E"], "4b");
  assert.equal(labels["F→C"], "2b");
  assert.equal(labels["G→F"], "1b");
  // H→G: G ở bước 1 nên số sẽ là 0 — không phải một bước chơi.
  assert.equal(labels["H→G"], "?");
  // Dây đổ vào chính điểm bắt đầu từ một thẻ ngoài luồng cũng vậy.
  assert.deepEqual(flow("A→B G→A").labels, { "A→B": "1", "G→A": "?" });
});

test("vòng lặp trong nhánh phụ không làm phép tính chạy mãi", () => {
  const { labels } = flow("A→B B→C C→D F→G G→F F→D");
  assert.equal(labels["A→B"], "1");
  assert.equal(labels["C→D"], "3a");
  assert.equal(labels["F→D"], "3b");
  // G→F đóng vòng trong nhánh phụ: là dây quay lại.
  assert.equal(labels["G→F"], null);
  assert.equal(labels["F→G"], "?");
});

test("cờ ghi đè thắng DFS", () => {
  // Ép C→D thành quay lại: D không còn tới được.
  const forced = flow("A→B B→C C→D!b D→E");
  assert.deepEqual(forced.labels, { "A→B": "1", "B→C": "2", "C→D": null, "D→E": "?" });
  // Vòng A→B→C→B: người dùng chốt B→C mới là dây quay lại, C→B đi tiếp.
  assert.deepEqual(flow("A→B B→C!b C→B!f A→C").labels, { "A→B": "2a", "B→C": null, "C→B": "2b", "A→C": "1" });
  // Ép dây đóng vòng thành đi tiếp mà không gỡ vòng: các dây trong vòng là ?, có cảnh báo.
  const cyclic = flow("A→B B→C C→B!f");
  assert.deepEqual(cyclic.labels, { "A→B": "?", "B→C": "?", "C→B": "?" });
  assert.deepEqual(cyclic.result.warnings, [{ code: "cycle", edgeIds: [1, 2, 3] }]);
  // Cờ quay lại vẫn giữ khi chưa có điểm bắt đầu.
  assert.deepEqual(flow("A→B B→A!b", null).labels, { "A→B": "?", "B→A": null });
});

test("kết quả không phụ thuộc thứ tự dây trong mảng, chỉ theo id", () => {
  const edges = edgesOf("A→B B→C B→D C→E D→E");
  const nodeIds = Object.values(ID);
  const a = computePlayFlow({ nodeIds, edges, startId: 1 });
  const b = computePlayFlow({ nodeIds, edges: edges.slice().reverse(), startId: 1 });
  assert.deepEqual([...a.labels].sort(), [...b.labels].sort());
  assert.equal(a.labels.get(2), "2a");
  assert.equal(a.labels.get(3), "2b");
});

test("dây có đầu ngoài lớp Chơi bị bỏ qua; chuỗi rất dài không tràn ngăn xếp", () => {
  const out = computePlayFlow({ nodeIds: [1, 2], edges: [{ id: 1, from: 1, to: 2 }, { id: 2, from: 2, to: 3 }], startId: 1 });
  assert.deepEqual([...out.labels], [[1, "1"]]);
  const n = 20000;
  const long = computePlayFlow({
    nodeIds: Array.from({ length: n }, (_, i) => i + 1),
    edges: Array.from({ length: n - 1 }, (_, i) => ({ id: i + 1, from: i + 1, to: i + 2 })),
    startId: 1
  });
  assert.equal(long.labels.get(n - 1), String(n - 1));
});

test("playLetter: a…z rồi aa, ab…", () => {
  assert.deepEqual([0, 1, 25, 26, 27, 52].map(playLetter), ["a", "b", "z", "aa", "ab", "ba"]);
});

test("playInputOf / playFlowOfBoard: chỉ lấy thẻ và dây của lớp Chơi, dây tới khung không tính", () => {
  const board = {
    playStartId: 1,
    nodes: [
      { id: 1, layers: ["work", "play"] }, { id: 2, layers: ["play"] }, { id: 3 }, { id: 4, layers: ["play"] }
    ],
    edges: [
      { id: 1, from: 1, to: 2, layers: ["play"] },
      { id: 2, from: 1, to: 3 },
      { id: 3, from: 2, to: 4, layers: ["work", "play"] },
      { id: 4, from: 2, to: 4, toKind: "group", layers: ["play"] },
      { id: 5, from: 2, to: 3, layers: ["play"] }
    ]
  };
  const input = playInputOf(board);
  assert.deepEqual(input.nodeIds, [1, 2, 4]);
  assert.deepEqual(input.edges.map((e) => e.id), [1, 3, 5]);
  const result = playFlowOfBoard(board);
  // Dây 5 trỏ tới thẻ 3 không thuộc lớp Chơi: không có nhãn.
  assert.deepEqual([...result.labels], [[1, "1"], [3, "2"]]);
  // Board cũ (không field lớp nào): không có gì để tính.
  assert.equal(playFlowOfBoard({ nodes: [{ id: 1 }], edges: [{ id: 1, from: 1, to: 1 }] }), EMPTY_PLAY_FLOW);
  assert.equal(playFlowOfBoard(null), EMPTY_PLAY_FLOW);
});

test("playSignature: kéo thẻ không đổi chữ ký, đổi cấu trúc thì đổi", () => {
  const board = {
    playStartId: 1,
    nodes: [{ id: 1, x: 0, layers: ["play"] }, { id: 2, x: 0, layers: ["play"] }],
    edges: [{ id: 1, from: 1, to: 2, layers: ["play"] }]
  };
  const base = playSignature(playInputOf(board));
  const moved = { ...board, nodes: board.nodes.map((n) => ({ ...n, x: 99, title: "khác" })) };
  assert.equal(playSignature(playInputOf(moved)), base);
  assert.notEqual(playSignature(playInputOf({ ...board, playStartId: 2 })), base);
  assert.notEqual(playSignature(playInputOf({ ...board, edges: [{ ...board.edges[0], playBack: true }] })), base);
  assert.notEqual(playSignature(playInputOf({ ...board, edges: [{ ...board.edges[0], from: 2, to: 1 }] })), base);
});
