export const DEFAULT_PUBLIC_LANDING = "/v6";
export const LEGACY_PUBLIC_LANDINGS = ["/v2", "/v3", "/v4", "/v5"] as const;

// Mantém a atribuição dos anúncios e a seção solicitada no redirecionamento.
export const publicLandingDestination = (search = "", hash = "") =>
  `${DEFAULT_PUBLIC_LANDING}${search}${hash}`;