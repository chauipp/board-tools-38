function makeNode([id, x, y, w, h, title = `Thẻ ${id}`, shape]) {
  return { id, x, y, w, h, title, desc: "", ...(shape && { shape }) };
}

function makeBoard(name, nodeSpecs, pairs, groups = []) {
  const nodes = nodeSpecs.map(makeNode);
  const edges = pairs.map(([from, to, fromKind, toKind], index) => ({
    id: index + 1,
    from,
    to,
    ...(fromKind && { fromKind }),
    ...(toKind && { toKind })
  }));
  return {
    id: name,
    title: name,
    nodes,
    edges,
    groups,
    role: "owner",
    view: { panX: 0, panY: 0, scale: 1 },
    nextNodeId: Math.max(0, ...nodes.map(({ id }) => id)) + 1,
    nextEdgeId: edges.length + 1,
    nextGroupId: Math.max(0, ...groups.map(({ id }) => id)) + 1,
    nextStatusId: 1,
    nextDrawingId: 1
  };
}

export function makeReviewBoard() {
  return makeBoard("review", [
    [1, 30, 193, 164, 56, "KẾ HOẠCH"],
    [2, 238, 140, 180, 72, "REVIEW"],
    [3, 238, 359, 180, 54, "NHÁNH SONG SONG"],
    [4, 520, 36, 164, 50, "READY FOR DEV"],
    [5, 520, 151, 164, 50, "GÓP Ý"],
    [6, 520, 245, 164, 60, "CẦN CHỈNH SỬA"],
    [7, 520, 359, 164, 54, "Thẻ dùng chung"]
  ], [[1, 2], [1, 3], [2, 4], [2, 5], [2, 6], [4, 7], [3, 7]]);
}

export function makeReviewJobs() {
  const { nodes, edges } = makeReviewBoard();
  const rects = new Map(nodes.map(({ id, x, y, w, h }) => [
    id, { cx: x + w / 2, cy: y + h / 2, w, h }
  ]));
  return edges.map((edge) => {
    const a = rects.get(edge.from);
    const b = rects.get(edge.to);
    return { edge, a, b, obstacles: [...rects.values()].filter((r) => r !== a && r !== b) };
  });
}

function makeGrid(name, columns, rows, layout) {
  const nodes = [];
  const pairs = [];
  const { dx, dy, w, h } = layout;
  for (let row = 0; row < rows; row++) {
    const first = row * columns + 1;
    for (let col = 0; col < columns; col++) {
      const id = first + col;
      nodes.push([id, col * dx, row * dy, w, h]);
      if (col < columns - 1) pairs.push([id, id + 1]);
      if (row < rows - 1) pairs.push([id, id + columns]);
    }
    pairs.push([first, first + columns - 1]);
  }
  return makeBoard(name, nodes, pairs);
}

export function makeRoutingCorpus() {
  const grid = { dx: 220, dy: 120, w: 164, h: 56 };
  return {
    review: makeReviewBoard(),
    "grid-240": makeGrid("grid-240", 20, 12, grid),
    "grid-1000": makeGrid("grid-1000", 40, 25, grid),
    "dense-80": makeGrid("dense-80", 10, 8, { dx: 148, dy: 110, w: 118, h: 60 }),
    loop: makeBoard("loop", [[1, 0, 0, 100, 60], [2, 230, 0, 100, 60], [3, 115, 160, 100, 60]],
      [[1, 2], [2, 3], [3, 1], [1, 1]]),
    bidirectional: makeBoard("bidirectional", [[1, 0, 0, 100, 60], [2, 240, 0, 100, 60]],
      [[1, 2], [2, 1]]),
    "group-endpoint": makeBoard("group-endpoint", [[1, 20, 20, 100, 60], [2, 340, 30, 100, 60]],
      [[1, 2, "group"]], [{ id: 1, x: 0, y: 0, w: 180, h: 125, title: "Nhóm" }]),
    ellipse: makeBoard("ellipse", [[1, 0, 0, 100, 60, "Ellipse", "ellipse"], [2, 240, 40, 100, 60]],
      [[1, 2], [2, 1]]),
    crossing: makeBoard("crossing", [
      [1, 0, 130, 100, 60],
      [2, 300, 130, 100, 60],
      [3, 150, 0, 100, 60],
      [4, 150, 260, 100, 60]
    ], [[1, 2], [3, 4]])
  };
}
export function makeDeepCJob(blocked = false) {
  const card = (cx, cy, w = 200, h = 100) => ({ cx, cy, w, h });
  const a = card(100, 800);
  const b = card(2300, 0);
  const obstacles = [card(340, 800), card(580, 800), card(2050, 0), card(2300, 230),
    card(850, 230), card(1090, 230), card(1250, 0)];
  if (blocked) obstacles.push(card(1500, 105, 200, 100));
  return { edge: { id: 'deepc-corridor' }, a, b, obstacles };
}
