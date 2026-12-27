import fs from "node:fs";
// Main-competition participation, independent of standings display format.
import { loadEuropeanLeaguePhaseAll, hasEuropeanLeaguePhaseClub } from "./europeanLeaguePhase";
import type { EuropeanCompetition } from "./europeanLeaguePhase";
import { loadEuropeanGroupStageAll } from "./europeanGroupStage";
import { getHistoricalEuropeanSeasons } from "./europeanSeasons";
import { dataCsvPath, readOptionalDataCsv } from "./dataCsv";
import { classifyEuropeanMatchStage } from "./europeanMatchStages";

export type EuropeanParticipant = {
  competition: EuropeanCompetition;
  season: string;
  club_key: string;
};
const competitions: EuropeanCompetition[] = ["UCL", "UEL", "ECL"];
let historicalCache: EuropeanParticipant[] | undefined;
let historicalVersion: string | undefined;
let historicalKeys = new Set<string>();
function historicalParticipants(): EuropeanParticipant[] {
  const version = import.meta.env.PROD ? "build" : ["european_group_stage.csv", "competition_summary.csv", "competition_schedule_and_results.csv"].map(file => {
    const stat = fs.statSync(dataCsvPath(file), { bigint: true, throwIfNoEntry: false });
    return stat ? `${stat.mtimeNs}:${stat.ctimeNs}:${stat.size}:${stat.ino}` : "missing";
  }).join("|");
  if (historicalCache && historicalVersion === version) return historicalCache;
  const published = new Set(competitions.flatMap(c => getHistoricalEuropeanSeasons(c).map(s => `${c}|${s}`)));

  const result = new Map<string, EuropeanParticipant>();
  function add(competition: EuropeanCompetition, season: string, club_key: string) {
    if (!club_key || !published.has(`${competition}|${season}`)) return;
    result.set(JSON.stringify([competition, season, club_key]), { competition, season, club_key });
  }
  if (published.size) {
  for (const r of loadEuropeanGroupStageAll()) add(r.competition, r.season, r.club_key);
  // Historical knockout entrants may not have played in this competition's GS.
  for (const r of readOptionalDataCsv("competition_schedule_and_results.csv")) {
    const competition = r.competition?.trim().toUpperCase() as EuropeanCompetition;
    const season = r.edition?.trim();
    if (!published.has(`${competition}|${season}`) || classifyEuropeanMatchStage(r.stage) !== "knockout") continue;
    add(competition, season, r.home_key?.trim());
    add(competition, season, r.away_key?.trim());
  }
  }
  const rows = [...result.values()];
  historicalKeys = new Set(result.keys());
  historicalCache = rows;
  historicalVersion = version;
  return rows;
}
export function loadEuropeanParticipants(): EuropeanParticipant[] {
  const rows = loadEuropeanLeaguePhaseAll().map(({ competition, season, club_key }) => ({ competition, season: String(season), club_key }));
  const seen = new Set(rows.map(r => JSON.stringify([r.competition, r.season, r.club_key])));
  return [...rows, ...historicalParticipants().filter(r => !seen.has(JSON.stringify([r.competition, r.season, r.club_key])))];
}
export function hasEuropeanParticipant(competition: EuropeanCompetition, season: string, clubKey: string): boolean {
  if (hasEuropeanLeaguePhaseClub(competition, season, clubKey)) return true;
  const s = String(season ?? "").trim(), c = String(clubKey ?? "").trim();
  if (!s || !c) return false;
  historicalParticipants();
  return historicalKeys.has(JSON.stringify([competition, s, c]));
}
