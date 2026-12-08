// @ts-ignore -- executado com bun test, fora do typecheck do app
import { describe, expect, it } from "bun:test";
import { journeyEpisodePath, journeyReturnPath } from "./journey-navigation";

describe("retorno dos episódios para sua jornada", () => {
  it("retorna à jornada específica, inclusive em acesso direto ao episódio", () => {
    expect(journeyReturnPath("trabalho")).toBe("/meu-espaco?tab=jornadas&journey=trabalho");
  });
  it("preserva o contexto na ida e na volta sem usar o usuário como credencial", () => {
    const path = journeyEpisodePath("ep1", "trabalho", "leitor", "convite+teste");
    const params = new URL(path, "https://example.com").searchParams;
    expect(params.get("u")).toBe("leitor");
    const back = new URL(journeyReturnPath(params.get("journey"), params.get("t")), "https://example.com");
    expect(back.searchParams.get("journey")).toBe("trabalho");
    expect(back.searchParams.get("t")).toBe("convite+teste");
    expect(back.searchParams.has("u")).toBe(false);
  });
  it("permite voltar à vitrine quando o episódio não puder ser identificado", () => {
    expect(journeyReturnPath()).toBe("/meu-espaco?tab=jornadas");
  });
});