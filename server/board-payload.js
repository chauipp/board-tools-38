// Giữ để các import cũ (và board-payload.test.js) không phải sửa. Code thật
// nằm ở validation/board.js và validation/game-design.js.
export { BOARD_LIMITS, validateBoardPayload } from "./validation/board.js";
export {
  normalizeGameDesignFlow,
  resolveGameDesignFields,
  withNormalizedFlow
} from "./validation/game-design.js";
