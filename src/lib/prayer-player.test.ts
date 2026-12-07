// @ts-ignore -- executado com bun test, fora do typecheck do app
import { expect, test } from "bun:test";
import { prayerCaptionAt, PRAYER_IMMERSION_DELAY } from "./prayer-player";

test("a imersão aguarda cinco segundos", () => expect(PRAYER_IMMERSION_DELAY).toBe(5000));
test("a legenda acompanha frases curtas em vez do parágrafo", () => {
  const cues = [{ start: 0, end: 12, text: "Deus, estou aqui. Hoje quero viver com coragem e encontrar sentido em cada escolha." }];
  expect(prayerCaptionAt(cues, 0)).toBe("Deus,");
  expect(prayerCaptionAt(cues, 2)).toBe("estou aqui.");
  expect(prayerCaptionAt(cues, 10)).toBe("em cada escolha.");
});
test("silêncio entre frases não retém a legenda anterior", () => {
  expect(prayerCaptionAt([{ start: 1, end: 3, text: "Estou aqui." }], 4)).toBe("");
});