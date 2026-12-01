export function portalPlanIntent(status: string | null | undefined, native: boolean) {
  if (!status || status === "demo") return null;
  if (native) return "external";
  if (status === "degustacao") return "session_soon";
  if (["canceled", "inactive", "expired"].includes(status)) return "reactivate";
  return "change";
}