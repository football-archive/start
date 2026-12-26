import { norm, getTournamentClubIndex, readTournamentCsv as readCsv } from "./tournamentPageData";
import { clubUrl } from "./urls";
import { loadGroups } from "./tournamentGroups";

export function getContinentalRosterClubLinks(season: string) {
  const { aliases, squadKeySet } = getTournamentClubIndex();
  const normalizeClub = (s: unknown) => norm(s).toLowerCase();
  const resolveClub = (name: string) => aliases.get(normalizeClub(name)) ?? null;
  const clubLabel = (name: string) => resolveClub(name)?.club_display_ja || name;
  const clubHref = (name: string) => {
    const club = resolveClub(name);
    if (!club) return "";
    const hasSeason = ["summer", "winter"].some((win) =>
      squadKeySet.has(
        `${season}|||${win}|||${club.league_key}|||${club.club_key}`,
      ),
    );
    if (!hasSeason) return "";
    return clubUrl({
      leagueKey: club.league_key,
      clubKey: club.club_key,
      season: season as any,
    });
  };

  return { normalizeClub, clubLabel, clubHref };
}

type MatchRow = {
  id: string;
  slug: string;
  stage: string;
  group: string;
  datetime: string;
  home: string;
  away: string;
  homeScore: string;
  awayScore: string;
  homePk: string;
  awayPk: string;
};
export function getContinentalRosterMatches(competition: "AFC" | "EURO", year: string, countryName: string) {
  const matchRows: MatchRow[] = readCsv("competition_schedule_and_results.csv")
    .filter((r: any) => String(r.competition ?? "").toUpperCase() === competition)
    .filter((r: any) => String(r.edition ?? "").trim() === year)
    .filter(
      (r: any) => norm(r.home) === countryName || norm(r.away) === countryName,
    )
    .map((r: any) => ({
      id: String(r["match-id"] ?? "").trim(),
      slug: String(r.slug ?? "").trim(),
      stage: String(r.stage ?? "").trim(),
      group: String(r.group ?? "").trim(),
      datetime: String(r["datetime-local"] ?? "").trim(),
      home: norm(r.home),
      away: norm(r.away),
      homeScore: String(r.home_score ?? "").trim(),
      awayScore: String(r.away_score ?? "").trim(),
      homePk: String(r.home_score_pk ?? "").trim(),
      awayPk: String(r.away_score_pk ?? "").trim(),
    }))
    .sort(
      (a, b) => a.datetime.localeCompare(b.datetime) || a.id.localeCompare(b.id),
    );

  const stageLabel = (m: MatchRow) => {
    if (["Group", "Group-Phase"].includes(m.stage))
      return m.group ? `GL ${m.group}` : "GL";
    const labels: Record<string, string> = {
      Round16: "R16",
      "Round-16": "R16",
      "Round-of-16": "R16",
      "Quarter-Final": "QF",
      "Quarter-Finals": "QF",
      "Semi-Final": "SF",
      "Semi-Finals": "SF",
      Final: "決勝",
      "Third-Place": "3位決定戦",
    };
    return labels[m.stage] ?? m.stage;
  };
  const hasScore = (s: string) => s !== "" && Number.isFinite(Number(s));
  const scoreLabel = (m: MatchRow) => {
    if (!hasScore(m.homeScore) || !hasScore(m.awayScore)) return "試合前";
    const score = `${Number(m.homeScore)}-${Number(m.awayScore)}`;
    return hasScore(m.homePk) && hasScore(m.awayPk)
      ? `${score}（PK ${Number(m.homePk)}-${Number(m.awayPk)}）`
      : score;
  };
  const resultLabel = (m: MatchRow) => {
    if (!hasScore(m.homeScore) || !hasScore(m.awayScore)) return "—";
    const isHome = m.home === countryName;
    const gf = Number(isHome ? m.homeScore : m.awayScore);
    const ga = Number(isHome ? m.awayScore : m.homeScore);
    if (hasScore(m.homePk) && hasScore(m.awayPk)) {
      const pkf = Number(isHome ? m.homePk : m.awayPk);
      const pka = Number(isHome ? m.awayPk : m.homePk);
      return pkf > pka ? "○" : pkf < pka ? "●" : "△";
    }
    return gf > ga ? "○" : gf < ga ? "●" : "△";
  };
  return { matchRows, stageLabel, hasScore, scoreLabel, resultLabel };
}

export function getContinentalRosterGroup(competition: "AFC" | "EURO", year: string, countryName: string) {
  const groupRows = loadGroups(competition, year, "group");
  const ownGroup =
    groupRows.find(
      (g) =>
        norm(g.country_name_ja) === countryName ||
        norm(g.route_param) === countryName,
    )?.group ?? "";
  const groupLetters = [
    ...new Set(
      groupRows.map((g) => String(g.group ?? "").trim()).filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "en"));
  const sameGroup = groupRows
    .filter((g) => String(g.group ?? "").trim() === ownGroup)
    .map((g) => ({
      name: norm(g.country_name_ja || g.route_param),
      route: norm(g.route_param || g.country_name_ja),
      placeholder: String(g.is_placeholder ?? "") === "1",
    }))
    .filter((g) => g.name && g.name !== countryName);
  return { ownGroup, groupLetters, sameGroup };
}
