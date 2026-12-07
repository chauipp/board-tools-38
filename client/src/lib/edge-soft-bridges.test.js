import assert from "node:assert/strict";
import test from "node:test";
import { routeIntersectsRect } from "./edge-routing.js";
import { addSoftBridges } from "./edge-soft-bridges.js";
import { routeConflicts } from "./edge-soft-conflicts.js";
import { makeSoftRoute } from "./edge-soft-segments.js";

const point = (x, y) => ({ x, y });
const line = (x1, y1, x2, y2) => makeSoftRoute(point(x1, y1), [{ to: point(x2, y2) }]);
const bridge = (routes, obstacles = []) => addSoftBridges(routes, obstacles, routeIntersectsRect);

test("the horizontal route gets an arc and the route below gets a gap at the new crossing", () => {
  const horizontal = line(-40, 0, 40, 0);
  const vertical = line(0, -40, 0, 40);
  const before = new Map([["B", vertical], ["A", horizontal]]);
  const after = bridge(before);
  const over = after.get("A");
  const under = after.get("B");

  assert.deepEqual([...after.keys()], ["B", "A"]);
  assert.equal(before.get("A"), horizontal);
  assert.equal(before.get("B"), vertical);
  assert.notEqual(over.d, horizontal.d);
  assert.deepEqual(over.start, horizontal.start);
  assert.deepEqual(over.end, horizontal.end);
  assert.equal(over.endAngle, horizontal.endAngle);
  assert.equal(over.bounds.minY, -4);
  assert.deepEqual(over.label, point(0, -4));
  assert.equal(under.d, vertical.d);
  assert.deepEqual(under.gaps, [{ at: point(0, -4), r: 2.75 }]);
  assert.equal(routeConflicts(over, under).crossings, 1);
});

test("tries the other side of the line beside a card", () => {
  const before = new Map([["A", line(-40, 0, 40, 0)], ["B", line(0, -40, 0, 40)]]);
  const after = bridge(before, [{ cx: 0, cy: -4, w: 4, h: 2 }]);

  assert.equal(after.get("A").bounds.maxY, 4);
  assert.deepEqual(after.get("B").gaps, [{ at: point(0, 4), r: 2.75 }]);
});

test("keeps the direct route when cards block both sides of the arc", () => {
  const before = new Map([["A", line(-40, 0, 40, 0)], ["B", line(0, -40, 0, 40)]]);
  const after = bridge(before, [{ cx: 0, cy: -4, w: 4, h: 2 }, { cx: 0, cy: 4, w: 4, h: 2 }]);

  assert.deepEqual(after, before);
});

test("uses stable ID order and leaves a nearby second crossing without a bridge", () => {
  const before = new Map([
    ["C", line(-10, -40, -10, 40)],
    ["A", line(-60, 0, 60, 0)],
    ["B", line(10, -40, 10, 40)],
  ]);
  const after = bridge(before);

  assert.deepEqual(after.get("B").gaps, [{ at: point(10, -4), r: 2.75 }]);
  assert.equal(after.get("C"), before.get("C"));
  assert.deepEqual(after.get("A"), bridge(new Map([...before].reverse())).get("A"));
});

test("uses the straight route if the more horizontal route is curved at the crossing", () => {
  const curved = makeSoftRoute(point(-40, 0), [{ c1: point(-20, -8), c2: point(20, -8), to: point(40, 0) }]);
  const vertical = line(0, -40, 0, 40);
  const after = bridge(new Map([["A", curved], ["B", vertical]]));

  assert.equal(after.get("A").d, curved.d);
  const [{ at, r }] = after.get("A").gaps;
  assert.ok(at.x > 3.9 && at.x <= 4);
  assert.ok(at.y > -6 && at.y < -5.8);
  assert.equal(r, 2.75);
  assert.notEqual(after.get("B").d, vertical.d);
});

test("leaves a crossing alone when the only straight route has too little room", () => {
  const curved = makeSoftRoute(point(-40, 0), [{ c1: point(-20, -8), c2: point(20, -8), to: point(40, 0) }]);
  const before = new Map([["A", curved], ["B", line(0, -20, 0, 40)]]);

  assert.deepEqual(bridge(before), before);
});

test("rejects the side of an arc that would cross a third route", () => {
  const before = new Map([
    ["A", line(-40, 0, 40, 0)],
    ["B", line(0, -40, 0, 40)],
    ["C", line(1, -3, 6, -3)],
  ]);
  const after = bridge(before);

  assert.equal(after.get("A").bounds.maxY, 4);
  assert.equal(routeConflicts(after.get("A"), after.get("C")).crossings, 0);
});

test("preserves a route's earlier gap when that route later gets an arc", () => {
  const before = new Map([
    ["A", line(-40, -30, 40, -30)],
    ["B", line(-20, -60, 20, 60)],
    ["C", line(8, -8, 8, 60)],
  ]);
  const after = bridge(before);

  assert.equal(after.get("B").gaps.length, 1);
  assert.ok(after.get("B").gaps[0].at.y < -33);
  assert.notEqual(after.get("B").d, before.get("B").d);
  assert.equal(after.get("C").gaps.length, 1);
});

test("leaves a crossing alone when it is too close to a corner", () => {
  const corner = makeSoftRoute(point(-40, 0), [{ to: point(12, 0) }, { to: point(12, 50) }]);
  const before = new Map([["A", corner], ["B", line(0, -40, 0, 40)]]);

  assert.deepEqual(bridge(before), before);
});

test("skips crossings with a legacy route", () => {
  const { segments: _segments, ...legacy } = line(0, -40, 0, 40);
  const before = new Map([["A", line(-40, 0, 40, 0)], ["B", legacy]]);

  assert.deepEqual(bridge(before), before);
});

test("uses the smaller ID when the two lines are equally horizontal", () => {
  const before = new Map([[2, line(-40, -40, 40, 40)], [10, line(-40, 40, 40, -40)]]);
  const after = bridge(before);

  assert.notEqual(after.get(10).d, before.get(10).d);
  assert.equal(after.get(2).gaps.length, 1);
});

test("keeps two bridges 24 px apart and skips a third on the same route", () => {
  const before = new Map([
    ["A", line(-80, 0, 80, 0)],
    ["B", line(-24, -40, -24, 40)],
    ["C", line(0, -40, 0, 40)],
    ["D", line(24, -40, 24, 40)],
  ]);
  const after = bridge(before);

  assert.equal(after.get("B").gaps.length, 1);
  assert.equal(after.get("C").gaps.length, 1);
  assert.equal(after.get("D"), before.get("D"));
});

test("stops at forty bridges per board", () => {
  const before = new Map();
  for (let i = 0; i < 45; i++) {
    const x = i * 100;
    before.set(`A${i}`, line(x - 40, 0, x + 40, 0));
    before.set(`B${i}`, line(x, -40, x, 40));
  }
  const after = bridge(before);

  assert.equal([...after.values()].filter(route => route.gaps?.length).length, 40);
});
