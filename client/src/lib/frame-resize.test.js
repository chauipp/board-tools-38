import { test } from "node:test";
import assert from "node:assert/strict";
import { createFrameResize } from "./frame-resize.js";
import { arrangeLockedTrees, treeLockOwners } from "./locked-tree.js";
import { drawingBox } from "./shape.js";

const frame = { id: 1, x: 10, y: 20, w: 800, h: 150 };
const sizeOf = () => ({ w: 100, h: 70 });
const treeLayoutLock = { directions: ["down"], depth: 70, breadth: 28, leaf: 20 };

function inside(group, box) {
  assert.ok(box.x >= group.x && box.x + box.w <= group.x + group.w);
  assert.ok(box.y >= group.y && box.y + box.h <= group.y + group.h);
}

test("six Area cards wrap in reading order using the tallest card of each row", () => {
  const nodes = [4, 2, 1, 5, 3, 0].map(id => ({ id, type: "area", x: 38 + 124 * id, y: 48 }));
  const outside = { id: 6, x: 770, y: 48 };
  const board = { groups: [frame, { ...frame, id: 2 }], nodes: [...nodes, outside], edges: [{ from: 1, to: 2 }] };
  const sizes = id => ({ w: 100, h: id === 1 ? 90 : 70 });
  const resize = createFrameResize(board, 1, "e", sizes);
  const next = resize(-520, 0);
  const [group, other] = next.groups;
  assert.equal(group.w, 280);
  assert.ok(group.h > frame.h);
  const cards = next.nodes.slice(0, 6).sort((a, b) => a.y - b.y || a.x - b.x);
  assert.deepEqual(cards.map(n => n.id), [0, 1, 2, 3, 4, 5]);
  assert.equal(cards[0].y, cards[1].y);
  assert.ok(cards[2].y >= cards[1].y + 90);
  assert.equal(cards[4].y, cards[5].y);
  for (const n of cards) inside(group, { ...n, ...sizes(n.id) });
  assert.equal(other, board.groups[1]);
  assert.equal(next.edges, board.edges);
  assert.equal(resize(200, 0).nodes[6], outside);
  assert.deepEqual(resize(-520, 0), next);
  assert.equal(resize(0, 0), board);
});

test("empty frame moves only the dragged edges and respects minimum size", () => {
  const board = { groups: [frame], nodes: [] };
  for (const [dir, x, y, w, h] of [
    ["n", 10, 30, 800, 140], ["ne", 10, 30, 830, 140],
    ["e", 10, 20, 830, 150], ["se", 10, 20, 830, 160],
    ["s", 10, 20, 800, 160], ["sw", 40, 20, 770, 160],
    ["w", 40, 20, 770, 150], ["nw", 40, 30, 770, 140]
  ]) {
    const next = createFrameResize(board, 1, dir, sizeOf)(30, 10);
    assert.deepEqual(next.groups[0], { id: 1, x, y, w, h }, dir);
  }
  assert.deepEqual(createFrameResize(board, 1, "nw", sizeOf)(900, 200).groups[0],
    { id: 1, x: 650, y: 50, w: 160, h: 120 });
});

test("vertical drag uses available width before clamping height and keeps the opposite edge", () => {
  const nodes = [0, 1, 2].map(id => ({ id, x: 50, y: 60 + 100 * id }));
  const board = { groups: [{ ...frame, h: 400 }], nodes };
  const next = createFrameResize(board, 1, "n", sizeOf)(100, 350);
  const [g] = next.groups;
  assert.equal(g.y + g.h, 420);
  assert.equal(g.w, 800);
  assert.ok(g.h < 170);
  assert.equal(new Set(next.nodes.map(n => n.y)).size, 1);
  for (const n of next.nodes) inside(g, { ...n, ...sizeOf() });
});

test("one card keeps its initial size even if measurements change during the drag", () => {
  const board = { groups: [frame], nodes: [{ id: 0, x: 40, y: 40 }] };
  const size = { w: 260, h: 100 };
  const resize = createFrameResize(board, 1, "w", () => size);
  size.w = 80;
  const next = resize(900, 50);
  assert.ok(next.groups[0].w < frame.w);
  assert.equal(next.groups[0].x + next.groups[0].w, 810);
  inside(next.groups[0], { ...next.nodes[0], w: 260, h: 100 });
  assert.equal(resize(0, 50), board);
});

test("a vertical drag does not widen a snug frame to add horizontal padding", () => {
  const board = { groups: [{ ...frame, w: 260 }], nodes: [{ id: 1, x: 20, y: 50 }] };
  const size = { w: 240, h: 70 };
  const next = createFrameResize(board, 1, "s", () => size)(0, 200);
  assert.equal(next.groups[0].w, 260);
  inside(next.groups[0], { ...next.nodes[0], ...size });
});

test("locked frames ignore drag, locked cards and tree descendants stay in place", () => {
  const nodes = [
    { id: 1, x: 40, y: 50, locked: true }, { id: 2, x: 160, y: 50, treeLayoutLock },
    { id: 3, x: 280, y: 50 }, { id: 4, x: 680, y: 50 }
  ];
  const board = { groups: [frame], nodes, edges: [{ from: 2, to: 3 }] };
  const fixed = { ...board, groups: [{ ...frame, locked: true }] };
  assert.equal(createFrameResize(fixed, 1, "e", sizeOf)(-500, 0), fixed);
  const next = createFrameResize(board, 1, "e", sizeOf)(-600, 0);
  for (let i = 0; i < 3; i++) assert.equal(next.nodes[i], nodes[i]);
  for (const n of next.nodes) inside(next.groups[0], { ...n, ...sizeOf() });
  assert.ok(next.nodes[3].y >= 120);
});

test("a locked tree lets its Area frame resize and wrap its captured cards without unlocking", () => {
  const root = { id: 10, x: 350, y: -220, treeLayoutLock };
  const nodes = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, x: 38 + 124 * i, y: 48 }));
  const board = arrangeLockedTrees({
    nodes: [root, ...nodes],
    groups: [frame],
    edges: [{ from: root.id, toKind: "group", to: frame.id }],
    drawings: [{ id: 1, kind: "text", text: "Area", w: 60, h: 20, pts: [400, -45] }]
  }, sizeOf);
  const next = createFrameResize(board, 1, "se", sizeOf)(-520, 0);
  const [group] = next.groups;
  assert.equal(group.w, 280);
  assert.ok(group.h > frame.h);
  assert.deepEqual(next.nodes[0], board.nodes[0]);
  assert.equal(next.edges, board.edges);
  assert.equal(treeLockOwners(next, sizeOf).get("group:1"), "node:10");
  assert.equal(new Set(next.nodes.slice(1).map(n => n.y)).size, 3);
  for (const n of next.nodes.slice(1)) inside(group, { ...n, ...sizeOf() });
  inside(group, drawingBox(next.drawings[0]));
  assert.equal(arrangeLockedTrees(next, sizeOf), next);
});

test("a frame that anchors the locked tree can resize from the west", () => {
  const board = { groups: [{ ...frame, treeLayoutLock }], nodes: [{ id: 1, x: 40, y: 48 }], edges: [] };
  const next = createFrameResize(board, 1, "w", sizeOf)(500, 0);
  assert.equal(next.groups[0].w, 300);
  assert.equal(next.groups[0].x + next.groups[0].w, frame.x + frame.w);
  inside(next.groups[0], { ...next.nodes[0], ...sizeOf() });
  assert.deepEqual(next.groups[0].treeLayoutLock.groupMembers, { 1: [1] });
});

test("text and ink move within the resized frame without scaling or capturing outsiders", () => {
  const drawings = [
    { id: 1, kind: "text", text: "Area", w: 180, h: 20, pts: [600, 100] },
    { id: 2, kind: "pen", w: 4, pts: [500, 60, 520, 80, 570, 50] },
    { id: 3, kind: "rect", w: 4, pts: [800, 60, 880, 80] }
  ];
  const board = { groups: [frame], nodes: [], drawings };
  const resize = createFrameResize(board, 1, "se", sizeOf);
  const next = resize(-700, -60);
  const [label, line, outside] = next.drawings;
  assert.ok(next.groups[0].w < frame.w);
  assert.notDeepEqual(label.pts, drawings[0].pts);
  assert.notDeepEqual(line.pts, drawings[1].pts);
  inside(next.groups[0], drawingBox(label));
  inside(next.groups[0], drawingBox(line));
  assert.equal(label.w, 180);
  assert.equal(label.text, "Area");
  const [x, y] = line.pts;
  assert.deepEqual(line.pts, [x, y, x + 20, y + 20, x + 70, y - 10]);
  assert.equal(outside, drawings[2]);
  assert.equal(resize(200, 0).drawings[2], drawings[2]);
  assert.equal(resize(0, 0), board);
});

test("odd stroke widths stay entirely inside the right edge after rounding", () => {
  const drawings = [{ id: 1, kind: "line", w: 3, pts: [700, 60, 800, 100] }];
  const board = { groups: [frame], nodes: [], drawings };
  const next = createFrameResize(board, 1, "e", sizeOf)(-600, 0);
  inside(next.groups[0], drawingBox(next.drawings[0]));
});
