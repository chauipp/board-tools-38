// `key` React của thẻ trên canvas (R4-5 b). Mặc định là id, nhưng id của thẻ
// mình vừa tạo có thể bị đổi khi ghép với bản của người khác (hai người cùng
// tạo thẻ số 2: thẻ mình thành số 3). Đặt `key` theo id thì React tháo thẻ cũ,
// dựng thẻ mới, và chữ đang gõ dở trong ô sửa (state của IdeaCard) mất. Bộ này
// giữ `key` đi theo thẻ qua mỗi lần đổi id; id cũ, giờ thuộc thẻ người kia,
// nhận một `key` mới để hai thẻ không trùng `key`.
export function createCardKeys() {
  return { map: new Map(), seq: 0 };
}

export function cardKeyOf(keys, id) {
  return keys?.map.get(id) ?? String(id);
}

// `plan`: bản đồ đổi id của lib/rebase.js ({ nodes: Map<cũ, mới>, … }).
export function remapCardKeys(keys, plan) {
  const m = plan?.nodes;
  if (!m || !m.size) return;
  const moved = [...m].map(([from, to]) => [from, to, cardKeyOf(keys, from)]);
  for (const [from] of moved) keys.map.delete(from);
  for (const [, to, key] of moved) keys.map.set(to, key);
  const targets = new Set(moved.map(([, to]) => to));
  for (const [from] of moved) if (!targets.has(from)) keys.map.set(from, `r${++keys.seq}:${from}`);
}
