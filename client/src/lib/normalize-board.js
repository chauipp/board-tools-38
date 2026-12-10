import {
  normalizeAcceptanceCriteria,
  normalizeGameDesignBalance,
  normalizeGameDesignBrief,
  normalizeGameDesignDetails,
  normalizeGameDesignFlow,
  normalizeTechnicalNotes
} from "./game-design.js";
import { normalizeDesignSections } from "./game-design/sections.js";
import { repairLayers } from "./board-layers.js";

// Chuẩn hoá một board vừa vào từ ngoài (GET, bản của người khác, snapshot,
// nhập JSON): dữ liệu lớp Làm / Chơi (lib/board-layers.js) rồi phần game-design.
// Board cũ không có dữ liệu lớp và không phải game-design đi qua nguyên vẹn,
// cùng định danh.
export function normalizeBoard(board) {
  return normalizeGameDesignBoard(repairLayers(board));
}

export function normalizeGameDesignBoard(board) {
  if (!board || board.kind !== "game-design") return board;
  return {
    ...board,
    gameDesignBrief: normalizeGameDesignBrief(board.gameDesignBrief),
    gameDesignFlow: normalizeGameDesignFlow(board.gameDesignFlow, board.nodes),
    gameDesignBalance: normalizeGameDesignBalance(board.gameDesignBalance, board.nodes),
    nodes: (board.nodes || []).map((node) => node?.design ? {
      ...node,
      design: {
        ...node.design,
        technicalNotes: normalizeTechnicalNotes(node.design.technicalNotes),
        acceptanceCriteria: normalizeAcceptanceCriteria(node.design.acceptanceCriteria),
        ...normalizeGameDesignDetails(node.design),
        // Danh sách section: lib/game-design/sections.js (CQ-10).
        ...normalizeDesignSections(node.design, board.nodes)
      }
    } : node)
  };
}
