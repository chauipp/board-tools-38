import assert from 'node:assert/strict';
import test from 'node:test';
import { makeReviewJobs } from './edge-routing-fixtures.test-support.js';
import { allocatePortBanks, facingSidePairs, portAt, preferredSides } from './edge-soft-ports.js';

const rect = (cx, cy, w = 100, h = 60) => ({ cx, cy, w, h });

test('ranks facing sides by clearance between card boundaries', () => {
  const a = rect(0, 0, 300, 40);
  assert.deepEqual(facingSidePairs({ a, b: rect(260, 160) }), [
    ['bottom', 'top'], ['right', 'left'], ['bottom', 'left'], ['right', 'top'],
  ]);
  assert.deepEqual(facingSidePairs({ a, b: rect(500, 0) }), [['right', 'left']]);
  assert.deepEqual(facingSidePairs({ a, b: rect(0, -300) }), [['top', 'bottom']]);
});

test('selects the legacy axis and reverses sides when the endpoints swap', () => {
  const center = rect(0, 0);
  const diagonal = rect(300, 380);
  const below = rect(30, 300);
  const overlapping = rect(45, 30);

  assert.deepEqual(preferredSides(center, diagonal), ['right', 'left']);
  assert.deepEqual(preferredSides(diagonal, center), ['left', 'right']);
  assert.deepEqual(preferredSides(center, below), ['bottom', 'top']);
  assert.deepEqual(preferredSides(below, center), ['top', 'bottom']);
  assert.deepEqual(preferredSides(center, overlapping), ['right', 'left']);
  assert.deepEqual(preferredSides(center, center), ['right', 'left']);
});

test('places rectangle ports on all four sides with outward normals', () => {
  const card = rect(20, 10);
  const cases = [
    ['right', { x: 70, y: 16 }, { x: 1, y: 0 }],
    ['left', { x: -30, y: 16 }, { x: -1, y: 0 }],
    ['top', { x: 26, y: -20 }, { x: 0, y: -1 }],
    ['bottom', { x: 26, y: 40 }, { x: 0, y: 1 }],
  ];

  for (const [side, point, normal] of cases) {
    assert.deepEqual(portAt(card, side, 6), { side, point, normal });
  }
});

test('clamps the tangent offset using the length of the chosen side', () => {
  const card = rect(20, 10, 100, 12);

  assert.deepEqual(portAt(card, 'right', 100).point, { x: 70, y: 13 });
  assert.deepEqual(portAt(card, 'left', -100).point, { x: -30, y: 7 });
  assert.deepEqual(portAt(card, 'top', 100).point, { x: 62, y: 4 });
});

test('uses the curved boundary and unit gradient for ellipse ports', () => {
  const ellipse = { ...rect(0, 0), shape: 'ellipse' };
  const cases = [
    ['right', 18, 40, 18, 4 / Math.sqrt(41), 5 / Math.sqrt(41)],
    ['left', 18, -40, 18, -4 / Math.sqrt(41), 5 / Math.sqrt(41)],
    ['top', -30, -30, -24, -9 / Math.sqrt(481), -20 / Math.sqrt(481)],
    ['bottom', -30, -30, 24, -9 / Math.sqrt(481), 20 / Math.sqrt(481)],
  ];

  for (const [side, offset, x, y, nx, ny] of cases) {
    const port = portAt(ellipse, side, offset);
    assert.equal(port.side, side);
    assert.ok(Math.abs(port.point.x - x) < 1e-6);
    assert.ok(Math.abs(port.point.y - y) < 1e-6);
    assert.ok(Math.abs(port.normal.x - nx) < 1e-6);
    assert.ok(Math.abs(port.normal.y - ny) < 1e-6);
  }
});

const job = (id, a, b) => ({ edge: { id, from: 1, to: 2 }, a, b, obstacles: [] });

test('orders review fan-out by target height', () => {
  const bank = allocatePortBanks(makeReviewJobs());
  assert.deepEqual([3, 4, 5].map((id) => bank.get(id).from.right.point.y), [164, 176, 188]);
});

test('orders fan-in by source height and compresses slots on a short side', () => {
  const target = rect(200, 0, 80, 4);
  const bank = allocatePortBanks([
    job(2, rect(0, 20), target),
    job(3, rect(0, -20), target),
    job(1, rect(0, 0), target),
  ]);

  assert.deepEqual([3, 1, 2].map((id) => bank.get(id).to.left.point.y), [-1, 0, 1]);
});

test('separates opposite-direction edges using string IDs to break geometry ties', () => {
  const a = rect(0, 0);
  const b = rect(200, 0);
  const jobs = [job(2, a, b), job('10', b, a)];
  const bank = allocatePortBanks(jobs);

  assert.equal(bank.get('10').to.right.point.y, -6);
  assert.equal(bank.get(2).from.right.point.y, 6);
  assert.equal(bank.get('10').from.left.point.y, -6);
  assert.equal(bank.get(2).to.left.point.y, 6);
  assert.deepEqual(allocatePortBanks(jobs.toReversed()), bank);
});

test('uses from before to when string IDs and geometry tie', () => {
  const a = rect(0, 0);
  const b = rect(200, 0);
  const jobs = [job('1', a, b), job(1, b, a)];
  const bank = allocatePortBanks(jobs);

  assert.equal(bank.get('1').from.right.point.y, -6);
  assert.equal(bank.get(1).to.right.point.y, 6);
  assert.equal(bank.get(1).from.left.point.y, -6);
  assert.equal(bank.get('1').to.left.point.y, 6);
  assert.deepEqual(allocatePortBanks(jobs.toReversed()), bank);
});

test('reserves the preferred port before placing alternate ports', () => {
  const a = rect(0, 0);
  const bank = allocatePortBanks([
    job(1, a, rect(200, 0)),
    job(2, a, rect(0, -200)),
    job(3, a, rect(0, 200)),
  ]);

  assert.equal(bank.get(1).from.right.point.y, 0);
  assert.ok(bank.get(2).from.right.point.y < 0);
  assert.ok(bank.get(3).from.right.point.y > 0);
  assert.deepEqual(Object.keys(bank.get(1).from).sort(), ['bottom', 'left', 'right', 'top']);
  assert.deepEqual(Object.keys(bank.get(1).to).sort(), ['bottom', 'left', 'right', 'top']);
});

test('keeps preferred protected ports in order outside the controls', () => {
  const a = { ...rect(0, 0, 100, 64), protectRight: true };
  const bank = allocatePortBanks([-30, -15, 0, 15, 30].map((y, id) => job(id, a, rect(200, y))));

  assert.deepEqual([0, 1, 2, 3, 4].map((id) => bank.get(id).from.right.point.y), [-24, -22, 0, 22, 24]);
});

test('preserves order when the protected side only has room for a central safe port', () => {
  const a = { ...rect(0, 0), h: 20, protectRight: true };
  const bank = allocatePortBanks([-30, 0, 30].map((y, id) => job(id, a, rect(200, y))));

  assert.deepEqual([0, 1, 2].map((id) => bank.get(id).from.right.point.y), [-5, 0, 5]);
});

test('uses a free central slot for an alternate when no outer slot is available', () => {
  const a = { ...rect(0, 0), protectRight: true };
  const bank = allocatePortBanks([
    job(1, a, rect(200, -100)),
    job(2, a, rect(0, -5)),
    job(3, a, rect(0, 5)),
    job(4, a, rect(200, 100)),
  ]);

  const offsets = [1, 2, 3, 4].map((id) => bank.get(id).from.right.point.y);
  assert.ok(offsets.includes(0));
  assert.ok(offsets.every((offset, index) => index === 0 || offset > offsets[index - 1]));
});
