// @ts-ignore -- executado com bun test, fora do typecheck do app
import { expect, test } from "bun:test";
import { prayerCaptionAt, prayerCaptionFrameAt, prayerCaptionSegments, PRAYER_IMMERSION_DELAY } from "./prayer-player";
// @ts-ignore -- leitura do catálogo executada apenas pelo bun test
import { readdirSync, readFileSync } from "node:fs";

test("a imersão aguarda cinco segundos", () => expect(PRAYER_IMMERSION_DELAY).toBe(5000));
test("a legenda acompanha frases curtas em vez do parágrafo", () => {
  const cues = [{ start: 0, end: 12, text: "Deus, estou aqui. Hoje quero viver com coragem e encontrar sentido em cada escolha." }];
  expect(prayerCaptionAt(cues, 0)).toBe("Deus, estou aqui.");
  expect(prayerCaptionAt(cues, 2)).toBe("Deus, estou aqui.");
  expect(prayerCaptionSegments(cues[0].text).flat().join(" ")).toBe(cues[0].text);
});
test("silêncio entre frases não retém a legenda anterior", () => {
  expect(prayerCaptionAt([{ start: 1, end: 3, text: "Estou aqui." }], 4)).toBe("");
});
test("palavras surgem em sequência dentro do tempo original da voz", () => {
  const cues = [{ start: 0, end: 8, text: "Hoje eu quero encontrar paz e viver bem." }];
  expect(prayerCaptionFrameAt(cues, 0)?.visibleWords).toBe(1);
  expect(prayerCaptionFrameAt(cues, 3)?.visibleWords).toBe(4);
  expect(prayerCaptionFrameAt(cues, 7.5)?.visibleWords).toBe(4);
  expect(prayerCaptionFrameAt(cues, 0)?.key).toBe(prayerCaptionFrameAt(cues, 3)?.key);
  expect(prayerCaptionFrameAt(cues, 8)).toBeNull();
});
test("vírgulas não isolam vocativos e o fechamento preserva Amém", () => {
  expect(prayerCaptionSegments("Deus, estou aqui.")).toEqual([["Deus,", "estou", "aqui."]]);
  expect(prayerCaptionSegments("Amém.")).toEqual([["Amém."]]);
  expect(prayerCaptionSegments("O Teu cuidado, não.")).toEqual([["O", "Teu", "cuidado,", "não."]]);
});
test("o catálogo inteiro preserva palavras, blocos curtos e não cria sobras isoladas", () => {
  const files = readdirSync(new URL(".", import.meta.url)).filter((file) => /^prayer-.*-cues\.json$/.test(file));
  expect(files.length).toBe(16);
  for (const file of files) {
    const cues = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
    for (const cue of cues) {
      const segments = prayerCaptionSegments(cue.text);
      expect(segments.flat().join(" ")).toBe(cue.text.trim().replace(/\s+/g, " "));
      for (const segment of segments) {
        expect(segment.length).toBeLessThanOrEqual(5);
        const totalWords = cue.text.trim().split(/\s+/).length;
        if (totalWords > 1) expect(segment.length).toBeGreaterThanOrEqual(Math.min(3, totalWords));
      }
    }
  }
});
test("pausa preserva palavras e retorno do áudio recompõe a sequência", () => {
  const cues = [{ start: 0, end: 6, text: "Quero estar aqui. Quero seguir adiante." }];
  expect(prayerCaptionFrameAt(cues, 2)?.visibleWords).toBe(3);
  expect(prayerCaptionFrameAt(cues, 4)?.words).toEqual(["Quero", "seguir", "adiante."]);
  expect(prayerCaptionFrameAt(cues, 1)?.visibleWords).toBe(2);
});