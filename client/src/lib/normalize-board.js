import {
  normalizeAcceptanceCriteria,
  normalizeGameDesignBalance,
  normalizeGameDesignBrief,
  normalizeGameDesignDetails,
  normalizeGameDesignFlow,
  normalizeTechnicalNotes
} from "./game-design.js";
import { normalizeDesignSections } from "./game-design/sections.js";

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
