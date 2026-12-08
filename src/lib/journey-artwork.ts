import anxiety from "@/assets/journey-anxiety.webp.asset.json";
import confidence from "@/assets/journey-confidence.webp.asset.json";
import emotions from "@/assets/journey-emotions.webp.asset.json";
import work from "@/assets/journey-work.webp.asset.json";
import procrastination from "@/assets/journey-procrastination.webp.asset.json";
import grief from "@/assets/journey-grief.webp.asset.json";
import relations from "@/assets/journey-relations.webp.asset.json";
import change from "@/assets/journey-change.webp.asset.json";

const artworks: Record<string, string> = {
  "j1-ansiedade": anxiety.url,
  "j2-autoconfianca": confidence.url,
  "j8-inteligencia-emocional": emotions.url,
  "j5-estresse-trabalho": work.url,
  "j2-procrastinacao": procrastination.url,
  "j6-luto": grief.url,
  "j4-relacionamentos": relations.url,
  "j7-medo-mudanca": change.url,
};
export function journeyArtwork(id: string) {
  return artworks[id] || work.url;
}
