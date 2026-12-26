// Published European seasons, independent of the page rendering format.
import { getEuropeanSeasons as getLeaguePhaseSeasons } from "./europeanLeaguePhase";
import type { EuropeanCompetition } from "./europeanLeaguePhase";
import { getCompetitionSummary } from "./competitionSummary";

// Until historical format renderers are ready, retain the existing publication rule.
// A summary row alone must not publish an incomplete historical season.
export function getEuropeanSeasons(competition: EuropeanCompetition): string[] {
  return getLeaguePhaseSeasons(competition);
}

// Metadata is independent of publication. Missing metadata retains the legacy
// league-phase default only for seasons already supported by that loader.
export function getEuropeanSeasonFormat(competition: EuropeanCompetition, season: string): string | undefined {
  const format = getCompetitionSummary(competition, season)?.format_type?.trim();
  return format || (getLeaguePhaseSeasons(competition).includes(season) ? "league_phase" : undefined);
}

// Shared display order for season lists and navigation.
export function getEuropeanSeasonsDescending(competition: EuropeanCompetition): string[] {
  return getEuropeanSeasons(competition).map((s) => String(s).trim()).sort().reverse();
}
