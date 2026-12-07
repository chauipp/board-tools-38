import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEdgeRoutes } from './edge-routing.js';
import { makeReviewBoard, makeRoutingCorpus } from './edge-routing-fixtures.test-support.js';
import { drawBoardToCanvas } from './png-export.js';

function stubCanvas() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'measureText') return () => ({ width: 10 });
      return (...args) => calls.push([key, ...args.filter(arg => typeof arg === 'string')]);
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  const canvas = { getContext: () => ctx };
  globalThis.document = { createElement: () => canvas };
  globalThis.Path2D = class { rect() {} moveTo() {} arc() {} };
  return { canvas, calls };
}

const theme = { bg: '#fff', surface: '#fff', line: '#ccc', ink: '#000', inkDim: '#666', accent: '#00f', colorOf: c => c };

test('canvas covers detours that leave every card box', () => {
  const { canvas } = stubCanvas();
  const board = makeReviewBoard();
  const byId = new Map(board.nodes.map(n => [n.id, n]));
  const sizeOf = id => byId.get(id);
  drawBoardToCanvas(board, sizeOf, theme);
  const routes = buildEdgeRoutes(board.edges, board.nodes, board.groups, sizeOf);
  const maxX = Math.max(...[...routes.values()].map(r => r.bounds.maxX));
  assert.ok(maxX > 684, 'REVIEW has an outside detour');
  const minX = Math.min(30, ...[...routes.values()].map(r => r.bounds.minX));
  assert.ok(canvas.width >= Math.ceil((maxX - minX + 120) * 2));
});

test('crossings stay plain unless the board chose a bridge', () => {
  const { calls } = stubCanvas();
  const board = makeRoutingCorpus().crossing;
  const byId = new Map(board.nodes.map(n => [n.id, n]));
  drawBoardToCanvas(board, id => byId.get(id), theme);
  assert.equal(calls.filter(([name]) => name === 'clip').length, 0);
});

test('a chosen bridge clips the over edge with evenodd, restores, then strokes the arc', () => {
  const { calls } = stubCanvas();
  const plain = makeRoutingCorpus().crossing;
  const board = { ...plain, edges: plain.edges.map(e => (e.id === 1 ? { ...e, bridgeOver: [2] } : e)) };
  const byId = new Map(board.nodes.map(n => [n.id, n]));
  drawBoardToCanvas(board, id => byId.get(id), theme);
  const names = calls.map(([name]) => name);
  const clip = calls.findIndex(([name, rule]) => name === 'clip' && rule === 'evenodd');
  assert.ok(clip > 0);
  assert.equal(names[clip - 1], 'save');
  assert.equal(names[clip + 1], 'stroke');
  assert.equal(names[clip + 2], 'restore');
  assert.equal(names[clip + 3], 'stroke', 'arc drawn outside the clip');
  assert.equal(names.filter(name => name === 'clip').length, 1);
});

test('a cut bridge paints a background band along the over edge inside the crossing circle, then redraws it', () => {
  const { calls } = stubCanvas();
  const plain = makeRoutingCorpus().crossing;
  const board = { ...plain, edges: plain.edges.map(e => (e.id === 1 ? { ...e, bridgeOver: [{ id: 2, style: 'cut' }] } : e)) };
  const byId = new Map(board.nodes.map(n => [n.id, n]));
  drawBoardToCanvas(board, id => byId.get(id), theme);
  const names = calls.map(([name]) => name);
  assert.equal(calls.filter(([name, rule]) => name === 'clip' && rule === 'evenodd').length, 0, 'no arc clip');
  const clip = names.lastIndexOf('clip');
  assert.ok(clip > 0);
  assert.deepEqual(names.slice(clip - 1, clip + 4), ['save', 'clip', 'stroke', 'stroke', 'restore']);
});
