// Published European seasons, independent of the page rendering format.
import { getEuropeanSeasons as getLeaguePhaseSeasons } from "./europeanLeaguePhase";
import type { EuropeanCompetition } from "./europeanLeaguePhase";
import { loadEuropeanGroupStageAll } from "./europeanGroupStage";
import { getCompetitionSummary } from "./competitionSummary";

// Explicit publication gate: enable only after historical views are ready.
const historicalPublished: Record<EuropeanCompetition, readonly string[]> = {
  UCL: ["2023-24"],
  UEL: ["2023-24", "2022-23", "2021-22", "2020-21"],
  ECL: ["2023-24"],
};

export function getHistoricalEuropeanSeasons(
  competition: EuropeanCompetition,
): string[] {
  if (!historicalPublished[competition].length) return [];
  const rows = loadEuropeanGroupStageAll().filter(
    (r) => r.competition === competition,
  );
  return historicalPublished[competition].filter((season) => {
    const format = getEuropeanSeasonFormat(competition, season);
    const first = rows.some(
      (r) => r.season === season && r.stage === "group_stage",
    );
    const second = rows.some(
      (r) => r.season === season && r.stage === "second_group_stage",
    );
    return (
      first &&
      (format === "group_stage" || (format === "two_group_stages" && second))
    );
  });
}

export function getEuropeanSeasons(competition: EuropeanCompetition): string[] {
  return [
    ...new Set([
      ...getLeaguePhaseSeasons(competition),
      ...getHistoricalEuropeanSeasons(competition),
    ]),
  ]
    .sort()
    .reverse();
}

// Metadata is independent of publication. Missing metadata retains the legacy
// league-phase default only for seasons already supported by that loader.
export function getEuropeanSeasonFormat(
  competition: EuropeanCompetition,
  season: string,
): string | undefined {
  const format = getCompetitionSummary(
    competition,
    season,
  )?.format_type?.trim();
  return (
    format ||
    (getLeaguePhaseSeasons(competition).includes(season)
      ? "league_phase"
      : undefined)
  );
}

// Shared display order for season lists and navigation.
export function getEuropeanSeasonsDescending(
  competition: EuropeanCompetition,
): string[] {
  return getEuropeanSeasons(competition)
    .map((s) => String(s).trim())
    .sort()
    .reverse();
}
