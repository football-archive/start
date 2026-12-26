import { readBuildDataCsv } from "./dataCsv";

export function loadCompetitionPlayerStats() {
  return readBuildDataCsv("competition_player_stats.csv", true);
}

export function getCompetitionPlayerStats(
  competition: string,
  edition: string,
  rankType: "goals" | "assists",
) {
  return loadCompetitionPlayerStats()
    .filter(
      (r: any) =>
        String(r.competition).toUpperCase() === competition.toUpperCase() &&
        String(r.edition) === String(edition) &&
        String(r.rank_type) === rankType,
    )
    .sort((a: any, b: any) => Number(a.rank || 999) - Number(b.rank || 999));
}
