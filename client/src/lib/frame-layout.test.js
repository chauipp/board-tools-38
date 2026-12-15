import { test } from "node:test";
import assert from "node:assert/strict";
import { arrangeFrameCards } from "./frame-layout.js";

test("arranges frame cards by links with a separate Area row and keeps other positions intact", () => {
  const frame = { id: 1, x: 0, y: 0, w: 300, h: 260 };
  const nodes = [
    { id: 1, x: 130, y: 160, type: "gameplayLevel" },
    { id: 2, x: 20, y: 100, type: "mission" },
    { id: 3, x: 100, y: 20, type: "area" },
    { id: 4, x: 180, y: 40, type: "area" },
    { id: 5, x: 60, y: 30, locked: true },
    { id: 6, x: 900, y: 900 },
    { id: 7, x: 80, y: 140 },
    { id: 8, x: 210, y: 140, type: "puzzle" }
  ];
  const edges = [{ from: 1, to: 2 }, { from: 2, to: 8 }, { from: 2, to: 6 }, { from: 1, to: 3 }];
  const board = { groups: [frame], nodes, edges };
  const sizeOf = () => ({ w: 80, h: 50 });
  const next = arrangeFrameCards(board, 1, sizeOf);
  const [level, mission, area1, area2, locked, outside, loose, puzzle] = next.nodes;

  assert.ok(level.x < mission.x && mission.x < puzzle.x);
  assert.ok(level.y >= locked.y + 50);
  assert.equal(area1.y, area2.y);
  assert.ok(area1.y > puzzle.y && loose.y > area1.y);
  assert.equal(locked, nodes[4]);
  assert.equal(outside, nodes[5]);
  assert.equal(next.edges, edges);
  assert.ok(next.groups[0].w >= puzzle.x + 80);
  assert.ok(next.groups[0].h >= loose.y + 50);
  assert.equal(arrangeFrameCards(next, 1, sizeOf), next);
  const lockedBoard = { ...board, groups: [{ ...frame, locked: true }] };
  assert.equal(arrangeFrameCards(lockedBoard, 1, sizeOf), lockedBoard);
});
