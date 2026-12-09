import { describe, expect, it } from "bun:test";
import { pendingJourneyProgress } from "./journey-continuation";
const rows = [8, 3, 1, 2].map((n) => ({ episode_id: `ep${n}`, journey_id: "work", episode_number: n, status: "released" }));
describe("continuidade da temporada em Hoje", () => {
  it("escolhe o primeiro pendente, não um episódio recém-liberado arbitrário", () => {
    expect(pendingJourneyProgress(rows, "work")?.episode_id).toBe("ep1");
  });
  it("retoma a última leitura fora de ordem", () => {
    expect(pendingJourneyProgress([...rows, { episode_id: "ep5", journey_id: "work", episode_number: 5, status: "in_progress", last_read_at: "2026-12-09T00:00:00Z" }], "work")?.episode_id).toBe("ep5");
  });
  it("ignora outras jornadas, concluídos e jornada pausada", () => {
    expect(pendingJourneyProgress(rows, "other")).toBeNull();
    expect(pendingJourneyProgress(rows, "work", true)).toBeNull();
    expect(pendingJourneyProgress(rows.map((row) => ({ ...row, status: "completed" })), "work")).toBeNull();
  });
});
