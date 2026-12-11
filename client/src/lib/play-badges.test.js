import { test } from "node:test";
import assert from "node:assert/strict";
import { PLAY_BADGE_R, placePlayBadges, playBadgeScale, pointAlong } from "./play-badges.js";

test("vòng số co giãn theo zoom trong giới hạn 20–32 px màn hình", () => {
  for (const [zoom, diameter] of [[0.3, 20], [0.5, 20], [1, 24], [1.25, 30], [1.5, 32], [2.4, 32]]) {
    assert.ok(Math.abs(PLAY_BADGE_R * 2 * playBadgeScale(zoom) * zoom - diameter) < 1e-6);
  }
});

// Tuyến thẳng từ a tới b, cùng hình dạng với route của lib/edge-routing.js.
function line(a, b, steps = 20) {
  const points = Array.from({ length: steps + 1 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps }));
  return { points, length: Math.hypot(b.x - a.x, b.y - a.y), end: b, label: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
}
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

test("pointAlong: điểm theo tỉ lệ chiều dài, kẹp ở hai đầu", () => {
  const { points, length } = line({ x: 0, y: 0 }, { x: 100, y: 0 });
  assert.deepEqual(pointAlong(points, length, 0.25), { x: 25, y: 0 });
  assert.deepEqual(pointAlong(points, length, -1), { x: 0, y: 0 });
  assert.deepEqual(pointAlong(points, length, 2), { x: 100, y: 0 });
  assert.deepEqual(pointAlong([], 0, 0.5), { x: 0, y: 0 });
});

test("dây một mình: vòng số nằm đúng giữa dây", () => {
  const route = line({ x: 0, y: 0 }, { x: 300, y: 0 });
  const out = placePlayBadges([{ id: 1, route }], [route.end]);
  assert.deepEqual(out.get(1), { x: 150, y: 0 });
});

test("hai dây cắt nhau ở giữa: hai vòng số không đè lên nhau, mỗi vòng vẫn nằm trên dây của nó", () => {
  const a = line({ x: 0, y: 0 }, { x: 300, y: 300 });
  const b = line({ x: 300, y: 0 }, { x: 0, y: 300 });
  const out = placePlayBadges([{ id: 1, route: a }, { id: 2, route: b }], [a.end, b.end]);
  for (const point of out.values()) {
    assert.ok(dist(point, { x: 150, y: 150 }) >= PLAY_BADGE_R + 3);
  }
  assert.ok(dist(out.get(1), out.get(2)) >= PLAY_BADGE_R * 2, "hai vòng số phải rời nhau");
  const p = out.get(2);
  assert.ok(Math.abs(p.x + p.y - 300) < 1e-6, "vòng số của dây 2 phải nằm trên dây 2");
});

test("vòng số tránh thân dây quay lại dù dây đó không mang số", () => {
  const route = line({ x: 0, y: 0 }, { x: 100, y: 0 }, 1);
  const crossing = line({ x: 50, y: -300 }, { x: 50, y: 200 }, 1);
  const out = placePlayBadges([{ id: 1, route }], [], PLAY_BADGE_R, [{ id: 1, route }, { id: 2, route: crossing }]);
  const point = out.get(1);
  assert.equal(point.y, 0);
  assert.ok(Math.abs(point.x - 50) >= PLAY_BADGE_R + 3);
});

test("vòng số không đè lên mũi tên của dây khác", () => {
  // Dây 1 kết thúc đúng ở giữa dây 2.
  const a = line({ x: 150, y: -200 }, { x: 150, y: 0 });
  const b = line({ x: 0, y: 0 }, { x: 300, y: 0 });
  const out = placePlayBadges([{ id: 2, route: b }], [a.end, b.end]);
  assert.ok(dist(out.get(2), a.end) >= PLAY_BADGE_R + 8, "vòng số phải chừa đầu mũi tên");
});

test("nhiều dây chồng khít nhau: không cặp vòng số nào đè lên nhau khi còn chỗ", () => {
  const routes = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, route: line({ x: 0, y: 0 }, { x: 600, y: 0 }) }));
  const out = placePlayBadges(routes, []);
  const pts = [...out.values()];
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) assert.ok(dist(pts[i], pts[j]) >= PLAY_BADGE_R * 2);
  }
});

test("dây quá ngắn không còn chỗ trống: vẫn trả một vị trí trên dây, không ném lỗi", () => {
  const a = line({ x: 0, y: 0 }, { x: 20, y: 0 });
  const out = placePlayBadges([{ id: 1, route: a }, { id: 2, route: a }], [a.end]);
  assert.equal(out.size, 2);
  for (const p of out.values()) assert.ok(p.x >= 0 && p.x <= 20 && p.y === 0);
  // Tuyến hỏng bị bỏ qua.
  assert.equal(placePlayBadges([{ id: 3, route: null }]).size, 0);
});

test("vài nghìn dây vẫn nhanh (lưới băm, không so từng cặp)", () => {
  const items = Array.from({ length: 4000 }, (_, i) => ({ id: i, route: line({ x: (i % 80) * 60, y: Math.floor(i / 80) * 60 }, { x: (i % 80) * 60 + 50, y: Math.floor(i / 80) * 60 + 30 }, 8) }));
  const started = performance.now();
  placePlayBadges(items, items.map((it) => it.route.end));
  assert.ok(performance.now() - started < 200);
});
