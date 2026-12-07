// @ts-ignore -- executado com bun test, fora do typecheck do app
import { expect, test } from "bun:test";
import { prayerCaptionAt, prayerCaptionFrameAt, PRAYER_IMMERSION_DELAY } from "./prayer-player";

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
test("palavras surgem em sequência dentro do tempo original da voz", () => {
  const cues = [{ start: 0, end: 8, text: "Hoje eu quero encontrar paz e viver bem." }];
  expect(prayerCaptionFrameAt(cues, 0)?.visibleWords).toBe(1);
  expect(prayerCaptionFrameAt(cues, 3)?.visibleWords).toBe(4);
  expect(prayerCaptionFrameAt(cues, 7.5)?.visibleWords).toBe(8);
  expect(prayerCaptionFrameAt(cues, 0)?.key).toBe(prayerCaptionFrameAt(cues, 3)?.key);
  expect(prayerCaptionFrameAt(cues, 8)).toBeNull();
});
test("pausa preserva palavras e retorno do áudio recompõe a sequência", () => {
  const cues = [{ start: 0, end: 6, text: "Quero estar aqui. Quero seguir adiante." }];
  expect(prayerCaptionFrameAt(cues, 2)?.visibleWords).toBe(3);
  expect(prayerCaptionFrameAt(cues, 4)?.words).toEqual(["Quero", "seguir", "adiante."]);
  expect(prayerCaptionFrameAt(cues, 1)?.visibleWords).toBe(2);
});