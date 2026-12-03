// @ts-check
// Trần snapshot của một board, dùng chung client và server (CQ-20). Trước đây
// số 30 và 160 được viết tay ở route, schema, hook client và panel.
// `perBoard`: số bản giữ lại, bản cũ nhất bị xoá khi vượt. `label`: độ dài tên mốc.
export const BOARD_SNAPSHOT_LIMITS = { perBoard: 30, label: 160 };
