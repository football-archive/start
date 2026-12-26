import { readBuildDataCsv } from "./dataCsv";

export function loadCompetitionSummary() {
  return readBuildDataCsv("competition_summary.csv", true);
}

export function getCompetitionSummary(competition: string, edition: string) {
  return loadCompetitionSummary().find(
    (r: any) =>
      String(r.competition).toUpperCase() === competition.toUpperCase() &&
      String(r.edition) === String(edition),
  );
}
