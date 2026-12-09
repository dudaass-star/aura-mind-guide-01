// @ts-ignore -- executado com bun test, fora do typecheck do app
import { describe, expect, it } from "bun:test";
import { journeyReadingContinuation, journeyReadingLabel, journeyEpisodeReadable } from "./journey-reading";
const episodes = [{ id: "one", episode_number: 1 }, { id: "two", episode_number: 2 }, { id: "three", episode_number: 3 }];
describe("continuidade de leitura das Jornadas", () => {
  it("distingue concluído, em leitura e não lido", () => {
    expect(journeyReadingLabel()).toBe("Não lido");
    expect(journeyReadingLabel({ episode_id: "one", status: "in_progress", progress_percent: 50 })).toBe("Em leitura");
    expect(journeyReadingLabel({ episode_id: "one", status: "completed", progress_percent: 100 })).toBe("Concluído");
  });
  it("retoma o último episódio em leitura, não o último concluído", () => {
    expect(journeyReadingContinuation(episodes, [
      { episode_id: "two", status: "in_progress", progress_percent: 50, last_read_at: "2026-12-08T12:00:00Z" },
      { episode_id: "three", status: "completed", progress_percent: 100, last_read_at: "2026-12-08T13:00:00Z" },
    ])?.id).toBe("two");
  });
  it("começa pelo primeiro não concluído quando não há leitura iniciada", () => {
    expect(journeyReadingContinuation(episodes, [{ episode_id: "one", status: "completed", progress_percent: 100 }])?.id).toBe("two");
  });
  it("não sugere leitura pendente quando todos foram concluídos", () => {
    expect(journeyReadingContinuation(episodes, episodes.map((ep) => ({ episode_id: ep.id, status: "completed", progress_percent: 100 })))).toBeNull();
  });
});

describe("temporada completa da jornada escolhida", () => {
  it("permite qualquer episódio da jornada atual sem limite de número", () => {
    expect(journeyEpisodeReadable("trabalho", "trabalho")).toBe(true);
    expect(journeyEpisodeReadable("outra", "trabalho")).toBe(false);
  });
  it("mantém releitura das jornadas concluídas", () => {
    expect(journeyEpisodeReadable("trabalho", null, true)).toBe(true);
  });
  it("retoma um episódio fora de ordem e depois o primeiro pendente", () => {
    expect(journeyReadingContinuation(episodes, [{ episode_id: "three", status: "in_progress", progress_percent: 50, last_read_at: "2026-12-09T00:00:00Z" }])?.id).toBe("three");
    expect(journeyReadingContinuation(episodes, [{ episode_id: "three", status: "completed", progress_percent: 100 }])?.id).toBe("one");
  });
});
