import { loadGroups, getGroupsList } from "./tournamentGroups";
import { getNationalPortalMatches, getNationalStandingsByGroup, getLatestCallupSnapshot, isFinalCallup } from "./nationalPortalData";
import {
  readTournamentCsv as readCsv,
  getTournamentCallupIndex,
} from "./tournamentPageData";
import {
  getGoalRanking,
  getAssistRanking,
  getEventTeamCount,
  addRank,
} from "./matchEvents";
import { getAwards } from "./competitionAwards";

export function getContinentalPortalData(competition: "AFC" | "EURO", year: string) {
  const matches = getNationalPortalMatches(competition, year);
  const groupRows = loadGroups(competition, year);
  const groups = getGroupsList(groupRows);

  // WCと同じグループ別データ構造
  const groupSets: Record<
    string,
    {
      name: string;
      is_placeholder: boolean;
    }[]
  > = {};

  const standingsByGroup = getNationalStandingsByGroup(groupRows);

  for (const r of groupRows as any[]) {
    const g = String(r.group ?? "").trim();
    if (!g) continue;

    const name = String(r.country_name_ja || r.country_key || "").trim();

    if (!groupSets[g]) groupSets[g] = [];

    if (name) {
      groupSets[g].push({
        name,
        is_placeholder: String(r.is_placeholder ?? "0") === "1",
      });
    }

  }


  const teams = groupRows
    .filter((r: any) => String(r.is_placeholder ?? "0") !== "1")
    .map((r: any) => ({
      name: String(r.country_name_ja ?? "").trim(),
      key: String(r.country_key ?? "").trim(),
      route: String(r.route_param || r.country_key || "").trim(),
      group: String(r.group ?? "").trim(),
      slot: Number(r.slot ?? 999),
    }))
    .filter((t) => t.name && t.route)
    .sort((a, b) => a.group.localeCompare(b.group) || a.slot - b.slot);

  const countryMaster = readCsv("country_master.csv");

  const metaSlugs = new Set(
    readCsv("nt_tournament_meta.csv")
      .map((r) => String(r.team_slug ?? "").trim())
      .filter(Boolean),
  );

  const callupCountries = competition === "AFC"
    ? new Set(readCsv("callups_site.csv").map((r) => String(r.country ?? "").trim()).filter(Boolean))
    : new Set(getTournamentCallupIndex("EURO").byCountry.keys());

  const ntSlugByCountryName = new Map(
    countryMaster
      .filter(
        (r) =>
          metaSlugs.has(String(r.country_key ?? "").trim()) ||
          callupCountries.has(String(r.country_name_ja ?? "").trim()),
      )
      .map((r) => [
        String(r.country_name_ja ?? "").trim(),
        String(r.country_key ?? "").trim(),
      ]),
  );

  const goalRanking = addRank(getGoalRanking(competition, String(year)), "goals");

  const assistRanking = addRank(getAssistRanking(competition, String(year)), "assists");

  const eventTeamCount = getEventTeamCount(competition, String(year));
  const awardRowsRaw = getAwards(competition, String(year));

  const normalizeAwardMatchText = (value: unknown) =>
    String(value ?? "")
      .trim()
      .replace(/　/g, " ")
      .replace(/\s+/g, " ");


  const callups = (
    getTournamentCallupIndex(competition).byEdition.get(String(year)) ?? []
  ).filter((r) => String(r.competition ?? "").trim() === competition);

  const rosterCountries = new Set(
    callups.map((r) => String(r.country ?? "").trim()).filter(Boolean),
  );

  const getCountryHref = (country: string): string | null => {
    const name = String(country ?? "").trim();

    if (rosterCountries.has(name)) {
      return `/${competition.toLowerCase()}/${year}/team/${encodeURIComponent(name)}/`;
    }

    const ntSlug = ntSlugByCountryName.get(name);

    return ntSlug ? `/nt/${encodeURIComponent(ntSlug)}/` : null;
  };

  const latestCallupSnapshot = getLatestCallupSnapshot(callups);

  const finalizedCountrySet = new Set(
    callups
      .filter(isFinalCallup)
      .map((r: any) => String(r.country ?? "").trim())
      .filter(Boolean),
  );

  const finalizedCountries = Array.from(finalizedCountrySet).sort((a, b) =>
    a.localeCompare(b, "ja"),
  );

  const makeAwardKey = (team: unknown, player: unknown) =>
    `${normalizeAwardMatchText(team)}|||${normalizeAwardMatchText(player)}`;

  const callupByAwardKey = new Map<string, any>();

  for (const r of callups) {
    const key = makeAwardKey(r.country, r.name_ja);
    if (normalizeAwardMatchText(r.name_ja)) {
      callupByAwardKey.set(key, r);
    }
  }

  const goalByAwardKey = new Map<string, number>();
  for (const r of goalRanking) {
    goalByAwardKey.set(makeAwardKey(r.team, r.player), Number(r.goals));
  }

  const assistByAwardKey = new Map<string, number>();
  for (const r of assistRanking) {
    assistByAwardKey.set(makeAwardKey(r.team, r.player), Number(r.assists));
  }

  const hasAwardStats =
    callups.some((r) => String(r.apps ?? "").trim() !== "") ||
    goalRanking.length > 0 ||
    assistRanking.length > 0;

  const awardRows = awardRowsRaw.map((award) => {
    const key = makeAwardKey(award.team, award.player);

    return {
      ...award,
      callup: callupByAwardKey.get(key) ?? null,
      goals: goalByAwardKey.get(key),
      assists: assistByAwardKey.get(key),
    };
  });

  // サマリーは既存データから生成（未確定・未収録はダッシュ）
  const topScorers = (() => {
    if (!goalRanking.length) return null;
    const value = Number(goalRanking[0].goals);
    const leaders = goalRanking.filter((r) => Number(r.goals) === value);
    return { names: leaders.slice(0, 2).map((r) => r.player), suffix: `${leaders.length > 2 ? ` ほか${leaders.length - 2}名` : ""}（${value}）` };
  })();
  const topAssists = (() => {
    if (!assistRanking.length) return null;
    const value = Number(assistRanking[0].assists);
    const leaders = assistRanking.filter((r) => Number(r.assists) === value);
    return { names: leaders.slice(0, 2).map((r) => r.player), suffix: `${leaders.length > 2 ? ` ほか${leaders.length - 2}名` : ""}（${value}）` };
  })();
  const v = (x: unknown) => String(x ?? "").trim() || "-";
  return { matches, groups, groupSets, standingsByGroup, teams, getCountryHref, latestCallupSnapshot, finalizedCountrySet, finalizedCountries, goalRanking, assistRanking, eventTeamCount, hasAwardStats, awardRows, topScorers, topAssists, v };
}
