// Compatibility exports for older callers. All caches live in tournamentPageData.
import { getTournamentCallupIndex } from "./tournamentPageData";
export { norm, readTournamentCsv as readAfcCsv, getTournamentClubIndex as getAfcClubIndex } from "./tournamentPageData";
export function getAfcCallupIndex() { return getTournamentCallupIndex("AFC"); }
export function getEuroCallupIndex() { return getTournamentCallupIndex("EURO"); }
