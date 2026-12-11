import test from "node:test";
import assert from "node:assert/strict";
import { BOARD_KINDS, BOARD_TEMPLATE_IDS, BOARD_TEXT_LOCALES, isBoardTemplate } from "../shared/board-kinds.js";
import { cardTypeById, isCardType } from "../shared/card-types.js";
import { RELATION_IDS } from "../shared/game-design-limits.js";
import { validateBoardPayload } from "./board-payload.js";
import { DEFAULT_STATUSES, GAME_DESIGN_STATUSES, boardTemplate, defaultStatuses } from "./board-templates.js";

const ALL = BOARD_KINDS.flatMap((kind) => BOARD_TEMPLATE_IDS[kind].map((id) => [kind, id]));

test("bảng mẫu: mỗi loại board có ít nhất một mẫu, id không dùng chéo loại", () => {
  for (const kind of BOARD_KINDS) assert.ok(BOARD_TEMPLATE_IDS[kind].length > 0, kind);
  assert.ok(isBoardTemplate("idea", "starter"));
  assert.ok(!isBoardTemplate("idea", "combat"));
  assert.ok(!isBoardTemplate("game-design", "starter"));
  assert.ok(!isBoardTemplate("idea", ""));
  assert.ok(!isBoardTemplate("idea", undefined));
  assert.ok(!isBoardTemplate("nope", "starter"));
  // Tên thuộc tính có sẵn của object không phải là mẫu.
  assert.ok(!isBoardTemplate("constructor", "length"));
});

test("bảng mẫu: không chọn mẫu hoặc mẫu lạ thì không thêm gì vào board", () => {
  assert.deepEqual(boardTemplate("idea", ""), {});
  assert.deepEqual(boardTemplate("idea", "combat"), {});
  assert.deepEqual(boardTemplate("game-design", { $ne: "" }), {});
  assert.deepEqual(boardTemplate("nope", "starter"), {});
});

for (const [kind, id] of ALL) {
  for (const locale of BOARD_TEXT_LOCALES) {
    test(`bảng mẫu ${kind}/${id} (${locale}): dữ liệu hợp lệ với board hiện tại`, () => {
      const template = boardTemplate(kind, id, locale);
      const statuses = defaultStatuses(kind, locale);
      const { nodes, edges, groups } = template;
      assert.ok(nodes.length >= 3, "mẫu phải có vài thẻ");
      assert.ok(edges.length >= 2, "mẫu phải có dây nối");

      // Id duy nhất, bộ đếm lớn hơn mọi id đã dùng: thẻ đầu tiên người dùng
      // thêm không được trùng id với thẻ mẫu.
      for (const [list, counter] of [[nodes, "nextNodeId"], [edges, "nextEdgeId"], [groups, "nextGroupId"]]) {
        const ids = list.map((item) => item.id);
        assert.equal(new Set(ids).size, ids.length, `${counter}: id trùng`);
        assert.ok(ids.every((value) => Number.isInteger(value) && value > 0 && value < template[counter]), counter);
      }

      const nodeIds = new Set(nodes.map((node) => node.id));
      const statusIds = new Set(statuses.map((status) => status.id));
      for (const node of nodes) {
        assert.ok(node.title.trim() && node.desc.trim(), `thẻ ${node.id} phải có tiêu đề và mô tả`);
        if (node.statusId != null) assert.ok(statusIds.has(node.statusId), `thẻ ${node.id}: trạng thái không tồn tại`);
        if (kind === "idea") {
          // Bảng thường không vẽ loại thẻ.
          assert.equal(node.type, undefined);
          continue;
        }
        // Lỗi cũ: mẫu dùng loại thẻ đã bỏ (core-loop, mechanic…) nên thẻ vẽ ra
        // thành thẻ không loại.
        assert.ok(isCardType(node.type), `thẻ ${node.id}: loại "${node.type}" không còn tồn tại`);
        const keys = new Set(cardTypeById(node.type).fields.map((field) => field.key));
        for (const key of Object.keys(node.typeFields ?? {})) assert.ok(keys.has(key), `thẻ ${node.id}: trường "${key}" không thuộc loại ${node.type}`);
      }
      for (const edge of edges) {
        assert.ok(nodeIds.has(edge.from) && nodeIds.has(edge.to) && edge.from !== edge.to, `dây ${edge.id} trỏ sai thẻ`);
        if (kind === "game-design") assert.ok(RELATION_IDS.has(edge.relation), `dây ${edge.id}: quan hệ "${edge.relation}"`);
        else assert.equal(edge.relation, undefined);
      }
      if (kind === "idea") assert.ok(groups.length >= 1 && nodes.some((node) => node.statusId != null), "mẫu Bảng thường phải có khung và trạng thái");

      // Kích thước lớn nhất thẻ vẽ ra (đo trên trình duyệt, 2026-12-11): thẻ
      // thường 210×~95, thẻ có loại 215×~230, thẻ Game 280×~330.
      const sizeOf = (node) => (node.type === "game" ? { w: 280, h: 340 } : node.type ? { w: 215, h: 235 } : { w: 210, h: 130 });
      // Không thẻ nào đè lên thẻ khác, cách nhau ít nhất 20px.
      for (const a of nodes) for (const b of nodes) {
        if (a.id >= b.id) continue;
        const sa = sizeOf(a), sb = sizeOf(b), gap = 20;
        const apart = a.x + sa.w + gap <= b.x || b.x + sb.w + gap <= a.x || a.y + sa.h + gap <= b.y || b.y + sb.h + gap <= a.y;
        assert.ok(apart, `thẻ ${a.id} và ${b.id} đặt quá sát`);
      }
      // Board mới mở ở camera mặc định: mọi thẻ và khung phải nằm trong vùng
      // nhìn thấy ngay của màn 1280px, không nằm dưới thanh công cụ bên trái
      // (rộng tới 176px) hay thanh trên (cao tới 54px).
      for (const item of [...nodes.map((node) => ({ ...node, ...sizeOf(node) })), ...groups]) {
        assert.ok(item.x >= 200 && item.y >= 80, `"${item.title}" nằm dưới thanh công cụ`);
        assert.ok(item.x + item.w <= 1260, `"${item.title}" tràn khỏi màn 1280px`);
      }

      // Client sẽ PUT nguyên board này về lại server ở lần lưu đầu tiên.
      assert.equal(validateBoardPayload({ kind, statuses, ...template }), null);
    });
  }

  test(`bảng mẫu ${kind}/${id}: hai ngôn ngữ cùng cấu trúc, khác chữ; mỗi lần gọi là bản riêng`, () => {
    const vi = boardTemplate(kind, id, "vi"), en = boardTemplate(kind, id, "en");
    const shape = (template) => ({
      nodes: template.nodes.map(({ title, desc, typeFields, ...rest }) => ({ ...rest, fields: Object.keys(typeFields ?? {}) })),
      edges: template.edges.map(({ label, ...rest }) => ({ ...rest, labeled: label != null })),
      groups: template.groups.map(({ title, ...rest }) => rest)
    });
    assert.deepEqual(shape(vi), shape(en));
    assert.notEqual(vi.nodes[1].title, en.nodes[1].title);
    assert.deepEqual(boardTemplate(kind, id, "fr"), vi);
    assert.deepEqual(boardTemplate(kind, id), vi);
    // Sửa bản vừa lấy không được làm bẩn mẫu của lần tạo board sau.
    vi.nodes[0].title = "đã sửa";
    vi.nodes.push({ id: 99 });
    assert.notEqual(boardTemplate(kind, id, "vi").nodes[0].title, "đã sửa");
    assert.equal(boardTemplate(kind, id, "vi").nodes.length, en.nodes.length);
  });
}

test("trạng thái mặc định: tiếng Việt như cũ, tiếng Anh chỉ đổi tên; mỗi lần gọi là bản riêng", () => {
  assert.deepEqual(defaultStatuses("idea"), DEFAULT_STATUSES);
  assert.deepEqual(defaultStatuses("idea", "vi"), DEFAULT_STATUSES);
  assert.deepEqual(defaultStatuses("idea", "zz"), DEFAULT_STATUSES);
  const en = defaultStatuses("idea", "en");
  assert.deepEqual(en.map(({ name, ...rest }) => rest), DEFAULT_STATUSES.map(({ name, ...rest }) => rest));
  assert.ok(en.every((status, index) => status.name && status.name !== DEFAULT_STATUSES[index].name));
  assert.deepEqual(defaultStatuses("game-design", "en"), GAME_DESIGN_STATUSES);
  assert.deepEqual(defaultStatuses("game-design", "vi"), GAME_DESIGN_STATUSES);
  defaultStatuses("idea")[0].name = "đã sửa";
  assert.deepEqual(defaultStatuses("idea"), DEFAULT_STATUSES);
});
