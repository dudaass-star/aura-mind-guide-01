import { expect, test } from "bun:test";
import { DEFAULT_PUBLIC_LANDING, LEGACY_PUBLIC_LANDINGS, publicLandingDestination } from "../src/lib/public-landing";

test("a entrada pública padrão abre a V6", () => {
  expect(DEFAULT_PUBLIC_LANDING).toBe("/v6");
  expect(publicLandingDestination()).toBe("/v6");
});

test("as quatro versões anteriores passam a usar a entrada padrão", () => {
  expect([...LEGACY_PUBLIC_LANDINGS]).toEqual(["/v2", "/v3", "/v4", "/v5"]);
});

test("o redirecionamento preserva parâmetros dos anúncios e seção", () => {
  expect(publicLandingDestination("?utm_source=meta&fbclid=teste&gclid=teste", "#planos"))
    .toBe("/v6?utm_source=meta&fbclid=teste&gclid=teste#planos");
});