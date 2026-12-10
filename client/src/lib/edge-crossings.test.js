import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bridgeArc, bridgeEntriesOf, bridgeInfo, bridgePartnersOf, bridgesFor, clearBridge, crossingsOf, DEFAULT_BRIDGE_STYLE, setBridge, setBridgeStyle,
} from './edge-crossings.js';
import { makeSoftRoute } from './edge-soft-segments.js';

const line = (x1, y1, x2, y2) => makeSoftRoute({ x: x1, y: y1 }, [{ to: { x: x2, y: y2 } }]);
const curve = () => makeSoftRoute({ x: -40, y: 0 }, [{ c1: { x: -20, y: -30 }, c2: { x: 20, y: -30 }, to: { x: 40, y: 0 } }]);

test('lists every crossing of the hovered edge, including on curves', () => {
  const routes = new Map([[1, line(-40, -10, 40, -10)], [2, line(0, -40, 0, 40)], [3, curve()], [4, line(100, 0, 200, 0)]]);
  const sites = crossingsOf(2, routes);
  assert.deepEqual(sites.map(s => s.otherId).sort(), [1, 3]);
  assert.deepEqual(crossingsOf(2, routes, new Set([2, 3])), sites.filter(({ otherId }) => otherId === 3));
  for (const { at } of sites) assert.ok(Math.abs(at.x) < 1e-6);
  assert.deepEqual(crossingsOf(4, routes), []);
  assert.deepEqual(crossingsOf(99, routes), []);
});

test('reads entries as { id, style }; legacy numbers are arcs; junk is dropped', () => {
  assert.deepEqual(bridgeEntriesOf({ bridgeOver: [2, { id: 3, style: 'cut' }, { id: 4, style: 'zigzag' }, { id: '5' }, null] }),
    [{ id: 2, style: 'arc' }, { id: 3, style: 'cut' }, { id: 4, style: DEFAULT_BRIDGE_STYLE }]);
  assert.deepEqual(bridgeEntriesOf({ bridgeOver: 'x' }), []);
  assert.equal(DEFAULT_BRIDGE_STYLE, 'cut');
});

test('arc bridges are drawn on the over edge; cut bridges knock out the under edge', () => {
  const routes = new Map([[1, line(-40, 0, 40, 0)], [2, line(-20, -40, -20, 40)], [3, line(20, -40, 20, 40)]]);
  const edges = [{ id: 1, bridgeOver: [{ id: 2, style: 'arc' }, { id: 3, style: 'cut' }] }, { id: 2 }, { id: 3 }];
  const { arcs, cuts } = bridgesFor(edges, routes);
  assert.deepEqual([...arcs.keys()], [1]);
  assert.equal(arcs.get(1).length, 1);
  assert.ok(Math.abs(arcs.get(1)[0].at.x + 20) < 1e-6);
  assert.deepEqual(arcs.get(1)[0].dir, { x: 1, y: 0 });
  assert.deepEqual([...cuts.keys()], [3]);
  assert.equal(cuts.get(3)[0].overId, 1);
  assert.ok(Math.abs(cuts.get(3)[0].at.x - 20) < 1e-6);
});

test('ignores stale ids, self references and pairs that no longer cross', () => {
  const routes = new Map([[1, line(-40, 0, 40, 0)], [2, line(100, -40, 100, 40)]]);
  const { arcs, cuts } = bridgesFor([{ id: 1, bridgeOver: [{ id: 2, style: 'cut' }, 1, 77] }, { id: 2 }], routes);
  assert.equal(arcs.size + cuts.size, 0);
});

test('setBridge swaps the owner and keeps the pair style; setBridgeStyle and clearBridge', () => {
  let edges = [{ id: 1 }, { id: 2, bridgeOver: [1, { id: 5, style: 'cut' }] }, { id: 3 }];
  assert.deepEqual(bridgeInfo(edges, 1, 2), { owner: 2, style: 'arc' });
  edges = setBridge(edges, 1, 2);
  assert.deepEqual(edges[0].bridgeOver, [{ id: 2, style: 'arc' }], 'keeps the style the pair already had');
  assert.deepEqual(edges[1].bridgeOver, [{ id: 5, style: 'cut' }]);
  assert.deepEqual(bridgeInfo(edges, 2, 1), { owner: 1, style: 'arc' });
  assert.deepEqual(setBridge(edges, 1, 2)[0].bridgeOver, [{ id: 2, style: 'arc' }], 'no duplicate entry');
  edges = setBridgeStyle(edges, 2, 1, 'cut');
  assert.deepEqual(edges[0].bridgeOver, [{ id: 2, style: 'cut' }]);
  assert.equal(setBridgeStyle(edges, 1, 3, 'arc'), edges, 'no bridge, nothing to restyle');
  const fresh = setBridge([{ id: 7 }, { id: 8 }], 8, 7);
  assert.deepEqual(fresh[1].bridgeOver, [{ id: 7, style: DEFAULT_BRIDGE_STYLE }]);
  edges = clearBridge(edges, 2, 1);
  assert.equal('bridgeOver' in edges[0], false, 'empty list removes the field');
  assert.deepEqual(edges[1].bridgeOver, [{ id: 5, style: 'cut' }]);
  assert.equal(bridgeInfo(edges, 1, 2), null);
  assert.equal(edges[2], clearBridge(edges, 1, 2)[2], 'untouched edges keep identity');
});

test('every arc bulges the same way: up, or left for vertical lines', () => {
  for (const dir of [{ x: 1, y: 0 }, { x: -1, y: 0 }]) assert.ok(bridgeArc({ at: { x: 0, y: 0 }, dir }).normal.y < 0);
  for (const dir of [{ x: 0, y: 1 }, { x: 0, y: -1 }]) assert.ok(bridgeArc({ at: { x: 0, y: 0 }, dir }).normal.x < 0);
  const arc = bridgeArc({ at: { x: 10, y: 20 }, dir: { x: 1, y: 0 } });
  assert.deepEqual(arc.start, { x: 5, y: 20 });
  assert.deepEqual(arc.end, { x: 15, y: 20 });
  assert.equal(arc.d, 'M 5 20 A 5 5 0 0 1 15 20', 'left-to-right arc turns clockwise, over the top');
  assert.equal(bridgeArc({ at: { x: 0, y: 0 }, dir: { x: -1, y: 0 } }).sweep, 0, 'right-to-left arc still over the top');
  assert.equal(bridgeArc({ at: { x: 0, y: 0 }, dir: { x: 0, y: 1 } }).sweep, 0, 'downward arc bulges left');
  assert.equal(bridgeArc({ at: { x: 0, y: 0 }, dir: { x: 0, y: -1 } }).sweep, 1, 'upward arc bulges left');
});

test('lists the partners an edge has a bridge with, in either direction', () => {
  const edges = [{ id: 1, bridgeOver: [{ id: 2, style: 'cut' }] }, { id: 2 }, { id: 3, bridgeOver: [1] }, { id: 4, bridgeOver: [{ id: 2 }] }];
  assert.deepEqual([...bridgePartnersOf(edges, 1)].sort(), ['2', '3']);
  assert.deepEqual([...bridgePartnersOf(edges, 2)].sort(), ['1', '4']);
  assert.equal(bridgePartnersOf(edges, 9).size, 0);
});
