// @ts-ignore -- executado com bun test, fora do typecheck do app
import { expect, test } from "bun:test";
import { canImmerseMeditation, MEDITATION_IMMERSION_DELAY } from "./meditation-player-state";

test("meditações aguardam cinco segundos antes da imersão", () => {
  expect(MEDITATION_IMMERSION_DELAY).toBe(5000);
});
test("imersão exige reprodução sem espera nem erro", () => {
  expect(canImmerseMeditation(true, false, "")).toBe(true);
  expect(canImmerseMeditation(false, false, "")).toBe(false);
  expect(canImmerseMeditation(true, true, "")).toBe(false);
  expect(canImmerseMeditation(true, false, "Falha no áudio")).toBe(false);
});