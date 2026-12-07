// @ts-ignore -- executado com bun test, fora do typecheck do app
import { expect, test } from "bun:test";
import { prayerCaptionAt, prayerCaptionFrameAt, prayerCaptionSegments, PRAYER_IMMERSION_DELAY, PRAYER_CAPTION_HOLD_SECONDS } from "./prayer-player";
// @ts-ignore -- leitura do catálogo executada apenas pelo bun test
import { readdirSync, readFileSync } from "node:fs";

test("a imersão aguarda cinco segundos", () => expect(PRAYER_IMMERSION_DELAY).toBe(5000));
test("expressões curtas permanecem inteiras sem teletipo", () => {
  const cues = [{ start: 0, end: 4, text: "Deus, estou aqui." }];
  for (const time of [0, 1, 2, 3.9]) {
    expect(prayerCaptionAt(cues, time)).toBe(cues[0].text);
    expect(prayerCaptionFrameAt(cues, time)?.visibleWords).toBe(3);
  }
  expect(prayerCaptionSegments("Amém.")).toEqual([["Amém."]]);
});
test("a frase não desaparece na pausa natural e cede à próxima fala", () => {
  const cues = [{ start: 1, end: 3, text: "Estou aqui." }, { start: 4, end: 6, text: "Quero seguir adiante." }];
  expect(prayerCaptionAt(cues, 0)).toBe("");
  expect(prayerCaptionAt(cues, 3.8)).toBe("Estou aqui.");
  expect(prayerCaptionAt(cues, 4)).toBe("Quero seguir adiante.");
  expect(prayerCaptionAt(cues, 6 + PRAYER_CAPTION_HOLD_SECONDS)).toBe("");
});
test("silêncio prolongado e entrada inválida não exibem texto antigo", () => {
  const cues = [{ start: 1, end: 3, text: "Estou aqui." }, { start: 8, end: 10, text: "Amém." }];
  expect(prayerCaptionFrameAt(cues, 5)).toBeNull();
  expect(prayerCaptionFrameAt(cues, NaN)).toBeNull();
  expect(prayerCaptionFrameAt(cues, -1)).toBeNull();
  expect(prayerCaptionFrameAt([{ start: 1, end: 1, text: "Amém." }], 1)).toBeNull();
});
test("o catálogo inteiro preserva palavras, não deixa sobras e mostra blocos completos", () => {
  const files = readdirSync(new URL(".", import.meta.url)).filter((file) => /^prayer-.*-cues\.json$/.test(file));
  expect(files.length).toBe(16);
  for (const file of files) {
    const cues = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
    for (const cue of cues) {
      const segments = prayerCaptionSegments(cue.text, cue.end - cue.start);
      expect(segments.flat().join(" ")).toBe(cue.text.trim().replace(/\s+/g, " "));
      const totalWords = cue.text.trim().split(/\s+/).length;
      let offset = 0;
      for (const segment of segments) {
        expect(segment.length).toBeLessThanOrEqual(10);
        if (totalWords > 1) expect(segment.length).toBeGreaterThanOrEqual(Math.min(3, totalWords));
        const time = cue.start + (cue.end - cue.start) * (offset + 0.01) / totalWords;
        const frame = prayerCaptionFrameAt(cues, time);
        expect(frame?.words).toEqual(segment);
        expect(frame?.visibleWords).toBe(segment.length);
        offset += segment.length;
      }
    }
  }
});
test("uma frase média não troca de bloco várias vezes", () => {
  const cues = [{ start: 0, end: 6, text: "Cuida delas onde meu carinho não consegue chegar." }];
  expect(prayerCaptionSegments(cues[0].text, 6)).toHaveLength(1);
  expect(prayerCaptionFrameAt(cues, 0)?.key).toBe(prayerCaptionFrameAt(cues, 5.9)?.key);
});
test("a frase da imagem termina na vírgula sem puxar pelo do abraço", () => {
  const text = "Obrigado pela vida dessas pessoas, pelo riso que reconheço, pelo abraço que faz falta, pelas pequenas coisas que tornam cada uma insubstituível.";
  const segments = prayerCaptionSegments(text, 32.34 - 21.36).map((part) => part.join(" "));
  expect(segments).toContain("pelo riso que reconheço,");
  expect(segments.some((part) => part.endsWith("reconheço, pelo"))).toBe(false);
  expect(segments.join(" ")).toBe(text);
});
test("vocativos e frases completas depois de vírgula não são mutilados", () => {
  for (const text of ["Olá, Deus.", "Renova minhas forças, Deus.", "O Teu cuidado, não."]) {
    expect(prayerCaptionSegments(text, 4).map((part) => part.join(" "))).toEqual([text]);
  }
});
test("nenhuma oração deixa artigo, conectivo ou palavra incompleta após a vírgula no fim do bloco", () => {
  const dependents = new Set("a o as os um uma uns umas de do da dos das em no na nos nas pelo pela pelos pelas por para pra com sem sobre sob entre até e ou nem mas que se meu minha meus minhas seu sua seus suas".split(" "));
  const files = readdirSync(new URL(".", import.meta.url)).filter((file) => /^prayer-.*-cues\.json$/.test(file));
  let checked = 0;
  for (const file of files) {
    const cues = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
    for (const cue of cues) {
      const segments = prayerCaptionSegments(cue.text, cue.end - cue.start);
      for (const part of segments.slice(0, -1)) {
        const last = part[part.length - 1];
        if (/[.!?,;:]$/.test(last)) continue;
        expect(dependents.has(last.toLowerCase())).toBe(false);
        expect(/[.!?,;:]$/.test(part[part.length - 2])).toBe(false);
        checked++;
      }
    }
  }
  expect(checked).toBeGreaterThan(50);
});
test("pausa, avanço e retorno usam apenas a posição do áudio", () => {
  const cues = [{ start: 0, end: 6, text: "Quero estar aqui. Quero seguir adiante." }, { start: 7, end: 9, text: "Amém." }];
  expect(prayerCaptionFrameAt(cues, 2)?.words).toEqual(["Quero", "estar", "aqui.", "Quero", "seguir", "adiante."]);
  expect(prayerCaptionAt(cues, 7.5)).toBe("Amém.");
  expect(prayerCaptionAt(cues, 1)).toBe(cues[0].text);
});

test("as pausas curtas de todo o catálogo preservam o último bloco sem invadir a próxima fala", () => {
  const files = readdirSync(new URL(".", import.meta.url)).filter((file) => /^prayer-.*-cues\.json$/.test(file));
  let gaps = 0;
  for (const file of files) {
    const cues = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
    for (let index = 0; index < cues.length - 1; index++) {
      const cue = cues[index], next = cues[index + 1];
      if (next.start <= cue.end || next.start - cue.end > PRAYER_CAPTION_HOLD_SECONDS) continue;
      const segments = prayerCaptionSegments(cue.text, cue.end - cue.start);
      expect(prayerCaptionAt(cues, (cue.end + next.start) / 2)).toBe(segments[segments.length - 1].join(" "));
      expect(prayerCaptionAt(cues, next.start)).toBe(prayerCaptionSegments(next.text, next.end - next.start)[0].join(" "));
      gaps++;
    }
  }
  expect(gaps).toBeGreaterThan(200);
});
