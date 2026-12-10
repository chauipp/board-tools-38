import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addEdgeToLayer, addNodeToLayer, canAddEdgeToLayer, layerClasses, removeEdgeFromLayer, removeNodeFromLayer,
  repairLayers, setEdgePlayBack, setPlayStart, stampNewItems, workEdgesOf
} from "./board-layers.js";
import {
  BOARD_LAYERS, LAYER_PLAY, LAYER_WORK, addLayer, inLayer, isLayerList, layersOf, layersValue, otherLayer, removeLayer, withLayers
} from "../../../shared/board-layers.js";
import { normalizeBoard } from "./normalize-board.js";
import { applyStep, rebaseBoard, remapBoard } from "./rebase.js";

const PLAY = [LAYER_PLAY];
const BOTH = [LAYER_WORK, LAYER_PLAY];

// Board nhỏ: thẻ 1 (cả hai lớp), 2 (chơi), 3 (làm, kiểu cũ không field), 4 (chơi).
function sample() {
  return {
    kind: "idea",
    nodes: [{ id: 1, layers: BOTH }, { id: 2, layers: PLAY }, { id: 3 }, { id: 4, layers: PLAY }],
    edges: [
      { id: 1, from: 1, to: 2, layers: PLAY },
      { id: 2, from: 1, to: 3 },
      { id: 3, from: 2, to: 4, layers: PLAY }
    ],
    groups: [{ id: 1 }],
    nextNodeId: 5, nextEdgeId: 4, nextGroupId: 2,
    playStartId: 1
  };
}

test("shared: thiếu field là lớp Làm; layersOf/inLayer đọc được dữ liệu hỏng", () => {
  assert.deepEqual([...BOARD_LAYERS], ["work", "play"]);
  assert.deepEqual(layersOf({}), ["work"]);
  assert.deepEqual(layersOf({ layers: [] }), ["work"]);
  assert.deepEqual(layersOf({ layers: "play" }), ["work"]);
  assert.deepEqual(layersOf({ layers: ["play", "work", "x"] }), ["work", "play"]);
  assert.equal(inLayer({}, LAYER_WORK), true);
  assert.equal(inLayer({}, LAYER_PLAY), false);
  assert.equal(inLayer({ layers: PLAY }, LAYER_WORK), false);
  assert.equal(otherLayer(LAYER_PLAY), LAYER_WORK);
  assert.equal(otherLayer(LAYER_WORK), LAYER_PLAY);
});

test("shared: isLayerList chỉ nhận mảng 1–2 id lớp không lặp", () => {
  for (const ok of [["work"], ["play"], ["work", "play"], ["play", "work"]]) assert.equal(isLayerList(ok), true);
  for (const bad of [[], ["x"], ["play", "play"], ["work", "play", "work"], "play", null, [1]]) assert.equal(isLayerList(bad), false);
});

test("shared: chỉ lớp Làm thì KHÔNG ghi field (dữ liệu giữ như board cũ)", () => {
  assert.equal(layersValue(["work"]), undefined);
  assert.deepEqual(layersValue(["play", "work"]), ["work", "play"]);
  const legacy = { id: 1, title: "x" };
  assert.equal(withLayers(legacy, ["work"]), legacy);
  assert.deepEqual(addLayer(legacy, LAYER_PLAY), { id: 1, title: "x", layers: BOTH });
  assert.deepEqual(removeLayer({ id: 1, layers: BOTH }, LAYER_PLAY), { id: 1 });
  // Thẻ chỉ thuộc lớp bị bỏ thì chuyển sang lớp còn lại, không rơi vào "không lớp nào".
  assert.deepEqual(removeLayer({ id: 1, layers: PLAY }, LAYER_PLAY), { id: 1 });
  assert.deepEqual(removeLayer({ id: 1 }, LAYER_WORK), { id: 1, layers: PLAY });
  assert.equal(removeLayer(legacy, LAYER_PLAY), legacy);
});

test("board cũ (không dữ liệu lớp) đi qua repairLayers và normalizeBoard nguyên vẹn, cùng định danh", () => {
  const legacy = {
    kind: "idea",
    nodes: [{ id: 1, title: "A" }, { id: 2, title: "B" }],
    edges: [{ id: 1, from: 1, to: 2 }, { id: 2, from: 1, to: 9 }, { id: 3, from: 1, to: 1, toKind: "group" }],
    groups: [{ id: 1 }]
  };
  const before = JSON.stringify(legacy);
  assert.equal(repairLayers(legacy), legacy);
  assert.equal(normalizeBoard(legacy), legacy);
  assert.equal(JSON.stringify(legacy), before);
  assert.equal("playStartId" in repairLayers(legacy), false);
  assert.equal(repairLayers(null), null);
});

test("repairLayers: board nhất quán giữ nguyên định danh", () => {
  const board = sample();
  assert.equal(repairLayers(board), board);
});

test("repairLayers: dọn field hỏng, dây chơi có đầu ngoài lớp Chơi, điểm bắt đầu sai", () => {
  const board = {
    ...sample(),
    nodes: [{ id: 1, layers: ["play", "work"] }, { id: 2, layers: [] }, { id: 3, layers: ["work"] }, { id: 4, layers: PLAY }],
    edges: [
      { id: 1, from: 1, to: 2, layers: PLAY },                       // thẻ 2 giờ chỉ thuộc lớp Làm → dây chơi mất
      { id: 2, from: 1, to: 3, layers: BOTH, playBack: true },       // → còn lớp Làm, bỏ playBack
      { id: 3, from: 1, to: 4, layers: PLAY, playBack: "yes" },      // playBack sai kiểu → bỏ
      { id: 4, from: 4, to: 1, toKind: "group", layers: BOTH },      // dây tới khung chỉ thuộc lớp Làm
      { id: 5, from: 4, to: 99, layers: PLAY },                      // thẻ đích không còn: không phán ở đây
      { id: 6, from: 3, to: 3, playBack: false }                     // dây lớp Làm không mang playBack
    ],
    playStartId: 2
  };
  const out = repairLayers(board);
  assert.deepEqual(out.nodes, [{ id: 1, layers: BOTH }, { id: 2 }, { id: 3 }, { id: 4, layers: PLAY }]);
  assert.deepEqual(out.edges, [
    { id: 2, from: 1, to: 3 },
    { id: 3, from: 1, to: 4, layers: PLAY },
    { id: 5, from: 4, to: 99, layers: PLAY },
    { id: 6, from: 3, to: 3 }
  ]);
  // Dây 4 tới khung: thẻ 4 chỉ thuộc lớp Chơi nên dây không ở lớp Làm được, và
  // khung không thuộc lớp Chơi — dây không còn lớp nào nên mất.
  assert.equal(out.edges.some((e) => e.id === 4), false);
  assert.equal(out.playStartId, null);
  // Chạy lại lần nữa là điểm bất động.
  assert.equal(repairLayers(out), out);
});

test("repairLayers: dây tới khung từ thẻ thuộc cả hai lớp chỉ còn lớp Làm", () => {
  const board = { nodes: [{ id: 1, layers: BOTH }], groups: [{ id: 1 }], edges: [{ id: 1, from: 1, to: 1, toKind: "group", layers: BOTH }] };
  assert.deepEqual(repairLayers(board).edges, [{ id: 1, from: 1, to: 1, toKind: "group" }]);
});

test("stampNewItems: ở chế độ Chơi thẻ và dây vừa tạo chỉ thuộc lớp Chơi; chế độ Làm không gắn gì", () => {
  const prev = sample();
  const next = {
    ...prev,
    nodes: [...prev.nodes, { id: 5, title: "mới" }],
    edges: [...prev.edges, { id: 4, from: 4, to: 5, relation: "depends-on" }],
    nextNodeId: 6, nextEdgeId: 5
  };
  assert.equal(stampNewItems(next, prev, LAYER_WORK), next);
  const out = stampNewItems(next, prev, LAYER_PLAY);
  assert.deepEqual(out.nodes[4], { id: 5, title: "mới", layers: PLAY });
  // Dây chơi mới không mang relation của lớp Làm.
  assert.deepEqual(out.edges[3], { id: 4, from: 4, to: 5, layers: PLAY });
  // Thứ đã có từ trước không bị đụng.
  assert.equal(out.nodes[2], prev.nodes[2]);
  assert.equal(out.edges[1], prev.edges[1]);
  assert.equal(out.playStartId, 1);
});

test("stampNewItems: thứ mang sẵn layers (nhân bản thẻ chơi) và thứ có id cũ (nhập, dựng lại) giữ nguyên", () => {
  const prev = sample();
  const next = { ...prev, nodes: [...prev.nodes, { id: 5, layers: BOTH }, { id: 0 }], nextNodeId: 6 };
  const out = stampNewItems(next, prev, LAYER_PLAY);
  assert.equal(out, next);
});

test("luật 1: dây chơi đầu tiên từ thẻ chưa có dây chơi đi vào tự đặt điểm bắt đầu", () => {
  const prev = { nodes: [{ id: 1, layers: PLAY }, { id: 2, layers: PLAY }, { id: 3, layers: PLAY }], edges: [], nextNodeId: 4, nextEdgeId: 1, playStartId: null };
  const first = stampNewItems({ ...prev, edges: [{ id: 1, from: 1, to: 2 }], nextEdgeId: 2 }, prev, LAYER_PLAY);
  assert.equal(first.playStartId, 1);
  // Đã có điểm bắt đầu thì dây sau không đổi nó, kể cả từ một thẻ chưa có dây vào (lối vào phụ).
  const second = stampNewItems({ ...first, edges: [...first.edges, { id: 2, from: 3, to: 2 }], nextEdgeId: 3 }, first, LAYER_PLAY);
  assert.equal(second.playStartId, 1);
  // Chưa có điểm bắt đầu nhưng thẻ nguồn đã có dây chơi đi vào: không tự đặt.
  const noStart = { ...first, playStartId: null };
  const third = stampNewItems({ ...noStart, edges: [...noStart.edges, { id: 2, from: 2, to: 3 }], nextEdgeId: 3 }, noStart, LAYER_PLAY);
  assert.equal(third.playStartId, null);
});

test("addNodeToLayer: chỉ thẻ đó, không kéo theo dây nào", () => {
  const board = sample();
  const out = addNodeToLayer(board, 3, LAYER_PLAY);
  assert.deepEqual(out.nodes[2], { id: 3, layers: BOTH });
  assert.equal(out.edges, board.edges);
  assert.equal(addNodeToLayer(board, 1, LAYER_PLAY), board);
});

test("addEdgeToLayer: thêm dây KÈM hai thẻ đầu mút", () => {
  const board = sample();
  // Dây 2 (1→3) thuộc lớp Làm; thẻ 1 đã ở cả hai lớp, thẻ 3 chưa.
  const out = addEdgeToLayer(board, 2, LAYER_PLAY);
  assert.deepEqual(out.edges[1], { id: 2, from: 1, to: 3, layers: BOTH });
  assert.deepEqual(out.nodes[2], { id: 3, layers: BOTH });
  assert.equal(out.nodes[0], board.nodes[0]);
  assert.equal(repairLayers(out), out);
  // Chiều ngược lại: dây chơi 3 (2→4) vào lớp Làm kéo cả thẻ 2 và 4.
  const work = addEdgeToLayer(board, 3, LAYER_WORK);
  assert.deepEqual(work.edges[2], { id: 3, from: 2, to: 4, layers: BOTH });
  assert.deepEqual(work.nodes[1], { id: 2, layers: BOTH });
  assert.deepEqual(work.nodes[3], { id: 4, layers: BOTH });
  // Đã thuộc lớp rồi thì không đổi gì.
  assert.equal(addEdgeToLayer(board, 1, LAYER_PLAY), board);
});

test("addEdgeToLayer: dây tới khung không vào được lớp Chơi; thêm dây vào lớp Chơi áp luật điểm bắt đầu", () => {
  const board = { ...sample(), edges: [{ id: 9, from: 3, to: 1, toKind: "group" }, { id: 2, from: 3, to: 1 }], playStartId: null };
  assert.equal(canAddEdgeToLayer(board.edges[0], LAYER_PLAY), false);
  assert.equal(addEdgeToLayer(board, 9, LAYER_PLAY), board);
  assert.equal(canAddEdgeToLayer(board.edges[1], LAYER_PLAY), true);
  assert.equal(canAddEdgeToLayer(board.edges[1], LAYER_WORK), false);
  assert.equal(addEdgeToLayer(board, 2, LAYER_PLAY).playStartId, 3);
});

test("removeNodeFromLayer: dây chơi của thẻ rời theo, điểm bắt đầu bị xoá khi thẻ Bắt đầu rời lớp Chơi", () => {
  const board = { ...sample(), edges: [...sample().edges, { id: 4, from: 1, to: 4, layers: BOTH }] };
  const fixed = repairLayers({ ...board, nodes: board.nodes.map((n) => (n.id === 4 ? { id: 4, layers: BOTH } : n)) });
  const out = removeNodeFromLayer(fixed, 1, LAYER_PLAY);
  assert.deepEqual(out.nodes[0], { id: 1 });
  // Dây 1 (chỉ lớp Chơi) mất; dây 4 (cả hai lớp) còn lớp Làm; dây 2, 3 không đổi.
  assert.deepEqual(out.edges, [{ id: 2, from: 1, to: 3 }, { id: 3, from: 2, to: 4, layers: PLAY }, { id: 4, from: 1, to: 4 }]);
  assert.equal(out.playStartId, null);
  // Thẻ chỉ thuộc lớp Chơi: chuyển sang lớp Làm.
  const moved = removeNodeFromLayer(sample(), 2, LAYER_PLAY);
  assert.deepEqual(moved.nodes[1], { id: 2 });
  assert.deepEqual(moved.edges, [{ id: 2, from: 1, to: 3 }]);
  assert.equal(moved.playStartId, 1);
});

test("removeEdgeFromLayer: dây chỉ thuộc lớp đó thì xoá, dây thuộc cả hai thì còn lớp kia", () => {
  const board = { ...sample(), edges: [{ id: 1, from: 1, to: 2, layers: PLAY, playBack: true }, { id: 2, from: 1, to: 1, layers: BOTH, playBack: false }] };
  assert.deepEqual(removeEdgeFromLayer(board, 1, LAYER_PLAY).edges, [board.edges[1]]);
  assert.deepEqual(removeEdgeFromLayer(board, 2, LAYER_PLAY).edges, [board.edges[0], { id: 2, from: 1, to: 1 }]);
  assert.equal(removeEdgeFromLayer(board, 1, LAYER_WORK), board);
});

test("setPlayStart / setEdgePlayBack", () => {
  const board = sample();
  assert.equal(setPlayStart(board, 2).playStartId, 2);
  assert.equal(setPlayStart(board, 1), board);
  // Thẻ 3 chưa thuộc lớp Chơi: không đặt được.
  assert.equal(setPlayStart(board, 3), board);
  assert.equal(setPlayStart(board, null).playStartId, null);
  assert.deepEqual(setEdgePlayBack(board, 1, true).edges[0], { id: 1, from: 1, to: 2, layers: PLAY, playBack: true });
  assert.equal(setEdgePlayBack(board, 2, true), board);
});

test("workEdgesOf: bỏ dây chỉ thuộc lớp Chơi; board cũ trả đúng mảng cũ", () => {
  const board = sample();
  assert.deepEqual(workEdgesOf(board.edges).map((e) => e.id), [2]);
  const legacy = [{ id: 1, from: 1, to: 2 }];
  assert.equal(workEdgesOf(legacy), legacy);
  const both = [{ id: 1, from: 1, to: 2, layers: BOTH }];
  assert.equal(workEdgesOf(both), both);
});

test("layerClasses", () => {
  assert.equal(layerClasses({ id: 1 }), "in-work");
  assert.equal(layerClasses({ id: 1, layers: PLAY }), "in-play");
  assert.equal(layerClasses({ id: 1, layers: BOTH }), "in-work in-play");
});

// ── Gộp xung đột và hoàn tác (lib/rebase.js) ─────────────────────────────

test("rebase: mình đặt điểm bắt đầu, người kia sửa thẻ khác — cả hai cùng sống", () => {
  const base = { ...sample(), playStartId: null };
  const mine = { ...base, playStartId: 2 };
  const server = { ...base, nodes: base.nodes.map((n) => (n.id === 3 ? { ...n, title: "đổi" } : n)) };
  const out = rebaseBoard(server, base, mine);
  assert.equal(out.playStartId, 2);
  assert.equal(out.nodes[2].title, "đổi");
});

test("rebase: mình thêm thẻ vào lớp Chơi, người kia dời thẻ đó — lớp và toạ độ cùng giữ", () => {
  const base = { ...sample(), nodes: sample().nodes.map((n) => ({ ...n, x: 0 })) };
  const mine = addNodeToLayer(base, 3, LAYER_PLAY);
  const server = { ...base, nodes: base.nodes.map((n) => (n.id === 3 ? { ...n, x: 50 } : n)) };
  const out = rebaseBoard(server, base, mine);
  assert.deepEqual(out.nodes[2], { id: 3, x: 50, layers: BOTH });
});

test("rebase: mình thêm dây vào lớp Chơi đúng lúc người kia bỏ thẻ đầu mút khỏi lớp Chơi — dây rời lớp Chơi", () => {
  const base = { ...sample(), edges: [...sample().edges, { id: 4, from: 1, to: 4 }], nodes: sample().nodes.map((n) => (n.id === 4 ? { id: 4, layers: BOTH } : n)), nextEdgeId: 5 };
  const mine = addEdgeToLayer(base, 4, LAYER_PLAY);
  assert.deepEqual(mine.edges[3].layers, BOTH);
  const server = removeNodeFromLayer(base, 4, LAYER_PLAY);
  const out = rebaseBoard(server, base, mine);
  assert.deepEqual(out.edges.find((e) => e.id === 4), { id: 4, from: 1, to: 4 });
  assert.equal(out.edges.some((e) => e.id === 3), false);
  assert.equal(repairLayers(out), out);
});

test("rebase: người kia xoá thẻ Bắt đầu mình vừa đặt — điểm bắt đầu về null", () => {
  const base = { ...sample(), playStartId: null };
  const mine = { ...base, playStartId: 4 };
  const server = { ...base, nodes: base.nodes.filter((n) => n.id !== 4), edges: base.edges.filter((e) => e.id !== 3) };
  assert.equal(rebaseBoard(server, base, mine).playStartId, null);
});

test("rebase: thẻ Bắt đầu mình vừa tạo bị cấp lại id thì playStartId dời theo", () => {
  const base = { ...sample(), nodes: [{ id: 1, layers: PLAY }], edges: [], nextNodeId: 2, nextEdgeId: 1, playStartId: null };
  const mine = { ...base, nodes: [...base.nodes, { id: 2, title: "của mình", layers: PLAY }], nextNodeId: 3, playStartId: 2 };
  const server = { ...base, nodes: [...base.nodes, { id: 2, title: "của người kia" }], nextNodeId: 3 };
  const out = rebaseBoard(server, base, mine);
  const own = out.nodes.find((n) => n.title === "của mình");
  assert.equal(own.id, 3);
  assert.equal(out.playStartId, 3);
  assert.equal(remapBoard(mine, { nodes: new Map([[2, 7]]) }).playStartId, 7);
});

test("rebase: board cũ không mọc thêm khoá playStartId", () => {
  const base = { nodes: [{ id: 1, x: 0 }], edges: [], nextNodeId: 2, nextEdgeId: 1 };
  const out = rebaseBoard({ ...base }, base, { ...base, nodes: [{ id: 1, x: 5 }] });
  assert.equal("playStartId" in out, false);
});

test("hoàn tác: đặt điểm bắt đầu và thêm vào lớp đều lùi lại được", () => {
  const before = { ...sample(), playStartId: null };
  const after = addEdgeToLayer({ ...before, playStartId: 2 }, 2, LAYER_PLAY);
  const undone = applyStep(after, after, before);
  assert.equal(undone.playStartId, null);
  assert.deepEqual(undone.nodes[2], { id: 3 });
  assert.deepEqual(undone.edges[1], { id: 2, from: 1, to: 3 });
});
