// Main-competition participation, independent of the standings display format.
import { loadEuropeanLeaguePhaseAll, hasEuropeanLeaguePhaseClub } from "./europeanLeaguePhase";
import type { EuropeanCompetition } from "./europeanLeaguePhase";

export type EuropeanParticipant = {
  competition: EuropeanCompetition;
  season: string;
  club_key: string;
};

// Only league-phase seasons are supported today. Historical main-stage
// sources will be added here when their publication/rendering is implemented.
export function loadEuropeanParticipants(): EuropeanParticipant[] {
  return loadEuropeanLeaguePhaseAll().map(({ competition, season, club_key }) => ({
    competition, season: String(season), club_key,
  }));
}

export function hasEuropeanParticipant(
  competition: EuropeanCompetition,
  season: string,
  clubKey: string,
): boolean {
  // Preserve the existing normalization and cache behavior.
  return hasEuropeanLeaguePhaseClub(competition, season, clubKey);
}
