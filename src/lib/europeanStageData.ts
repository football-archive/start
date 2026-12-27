// Format boundary for European competition views. Publication remains separate.
import { getEuropeanSeasonFormat } from "./europeanSeasons";
import { loadEuropeanLeaguePhaseAll, loadEuropeanLeaguePhaseBySeason } from "./europeanLeaguePhase";
import type { EuropeanCompetition } from "./europeanLeaguePhase";

export type EuropeanMainStage = "league_phase" | "group_stage" | "second_group_stage";

export function getEuropeanMainStages(format: string | undefined): readonly EuropeanMainStage[] {
  switch (format) {
    case "league_phase": return ["league_phase"];
    case "group_stage": return ["group_stage"];
    case "two_group_stages": return ["group_stage", "second_group_stage"];
    default: return [];
  }
}

// Keep LP-specific views explicit: do not silently render historical GS as LP.
function assertLeaguePhase(competition: EuropeanCompetition, season: string): void {
  const format = getEuropeanSeasonFormat(competition, season);
  if (format !== undefined && format !== "league_phase") {
    throw new Error(`Unsupported league-phase view: ${competition} ${season} (${format})`);
  }
}

export function getEuropeanLeaguePhaseViewRows(competition: EuropeanCompetition, season: string) {
  assertLeaguePhase(competition, season);
  return loadEuropeanLeaguePhaseBySeason(competition, season);
}

export function getEuropeanLeaguePhaseViewClub(competition: EuropeanCompetition, season: string, clubKey: string) {
  assertLeaguePhase(competition, season);
  // Preserve original source order and first-match behavior for club metadata.
  return loadEuropeanLeaguePhaseAll().find(r =>
    r.competition === competition &&
    String(r.season ?? "").trim() === season &&
    String(r.club_key ?? "").trim() === clubKey,
  );
}

// Historical data access only; does not publish historical routes.
import { loadEuropeanGroupStageBySeason } from "./europeanGroupStage";

export function getEuropeanGroupStageViewRows(competition: EuropeanCompetition, season: string, stage: "group_stage" | "second_group_stage" = "group_stage") {
  const format = getEuropeanSeasonFormat(competition, season);
  if (format !== undefined && !getEuropeanMainStages(format).includes(stage)) {
    throw new Error(`Unsupported group-stage view: ${competition} ${season} (${format}, ${stage})`);
  }
  return loadEuropeanGroupStageBySeason(competition, season, stage);
}
