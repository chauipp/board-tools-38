import { GAME_DESIGN_BRIEF_LIMITS } from "../../../../shared/game-design-limits.js";

export function emptyGameDesignBrief() {
  return { genre: "", targetAudience: "", playerFantasy: "", playerJourney: [] };
}

// Chữ và số giai đoạn cắt về trần server (U-1): vượt trần thì server trả 400
// cho cả board, và hàng đợi lưu coi đó là lỗi "rejected" nên mọi cú lưu sau
// đều hỏng theo. Ô nhập của panel đã có maxLength; đây là chốt cho dữ liệu
// dán/nhập JSON/bản cũ.
const clip = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";

export function normalizeGameDesignBrief(value) {
  const brief = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const text = (key) => clip(brief[key], GAME_DESIGN_BRIEF_LIMITS.text);
  return {
    genre: text("genre"),
    targetAudience: text("targetAudience"),
    playerFantasy: text("playerFantasy"),
    playerJourney: Array.isArray(brief.playerJourney) ? brief.playerJourney
      .filter((stage) => stage && typeof stage === "object" && !Array.isArray(stage))
      .map((stage, index) => ({
        id: typeof stage.id === "string" && stage.id.trim() ? stage.id.trim() : `journey-${index + 1}`,
        title: clip(stage.title, GAME_DESIGN_BRIEF_LIMITS.stageText),
        experience: clip(stage.experience, GAME_DESIGN_BRIEF_LIMITS.stageText),
        emotion: clip(stage.emotion, GAME_DESIGN_BRIEF_LIMITS.stageText)
      }))
      .filter((stage) => stage.title)
      .slice(0, GAME_DESIGN_BRIEF_LIMITS.stages)
      : []
  };
}

export function hasGameDesignBrief(brief) {
  const normalized = normalizeGameDesignBrief(brief);
  return Boolean(normalized.genre || normalized.targetAudience || normalized.playerFantasy || normalized.playerJourney.length);
}
