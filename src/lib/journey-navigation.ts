export function journeyReturnPath(journeyId?: string | null, portalToken?: string | null) {
  const params = new URLSearchParams({ tab: "jornadas" });
  if (journeyId) params.set("journey", journeyId);
  if (portalToken) params.set("t", portalToken);
  return `/meu-espaco?${params}`;
}

export function journeyEpisodePath(episodeId: string, journeyId: string, userId: string, portalToken?: string | null) {
  const params = new URLSearchParams({ u: userId, journey: journeyId });
  if (portalToken) params.set("t", portalToken);
  return `/episodio/${encodeURIComponent(episodeId)}?${params}`;
}