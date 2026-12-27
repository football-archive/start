import { readBuildDataCsv } from "./dataCsv";
import { getEuropeanSeasonFormat } from "./europeanSeasons";
import { classifyEuropeanMatchStage } from "./europeanMatchStages";
import { getEuropeanGroupStageViewRows, getEuropeanLeaguePhaseViewClub } from "./europeanStageData";
import { loadClubSquads, sortClubRoster, applyClubStatsMode } from "./clubSquads";
import { toYMD } from "./rosterFormat";
import { loadCallups } from "./callups";
import { buildRepLabelFromCallups, buildRepHistoryLinksFromCallups, buildNtLabelFromCallups } from "./repCandidate";

type Competition = "UCL" | "UEL" | "ECL";
type Mode = "ucl" | "uel" | "ecl";

export function getEuropeanClubLeaguePhase(competition: Competition, season: string, club_key: string) {
  const leaguePhaseRow = getEuropeanLeaguePhaseViewClub(competition, season, club_key);

  const leaguePhaseRank = String(leaguePhaseRow?.rank ?? "").trim();
  const pot = String(leaguePhaseRow?.pot ?? "").trim();
  return { leaguePhaseRank, pot };
}

export function getEuropeanClubStageMeta(competition: Competition, season: string, clubKey: string) {
  const format = getEuropeanSeasonFormat(competition, season);
  if (format !== "group_stage" && format !== "two_group_stages") {
    const { leaguePhaseRank, pot } = getEuropeanClubLeaguePhase(competition, season, clubKey);
    return { rankLabels: leaguePhaseRank ? [`リーグフェーズ ${leaguePhaseRank}位`] : [], pot };
  }
  const first = getEuropeanGroupStageViewRows(competition, season).find(r => r.club_key === clubKey);
  const second = format === "two_group_stages" ? getEuropeanGroupStageViewRows(competition, season, "second_group_stage").find(r => r.club_key === clubKey) : undefined;
  const rankLabels: string[] = [];
  for (const [row, label] of [[first, format === "two_group_stages" ? "1次GS" : "GS"], [second, "2次GS"]] as const) {
    if (row) rankLabels.push(`${label} ${row.group}組${row.rank == null ? "" : ` ${row.rank}位`}`);
  }
  return { rankLabels, pot: String(first?.pot ?? "").trim() };
}

export function getEuropeanClubRoster(mode: Mode, season: string, league_key: string, club_key: string) {
  const allClubSquadRows = loadClubSquads();

  const clubSeasonRows = allClubSquadRows.filter(
    (r) =>
      String(r.league_key ?? "").trim() === league_key &&
      String(r.club_key ?? "").trim() === club_key &&
      String(r.season ?? "").trim() === season,
  );

  let latestSnapshot = "";

  for (const r of clubSeasonRows) {
    const snap = toYMD(String(r.snapshot_date ?? ""));

    if (snap && snap > latestSnapshot) {
      latestSnapshot = snap;
    }
  }

  const latestRosterRows = clubSeasonRows.filter(
    (r) => toYMD(String(r.snapshot_date ?? "")) === latestSnapshot,
  );

  const roster = applyClubStatsMode(sortClubRoster(latestRosterRows), mode);

  const hasStats = roster.some((r: any) => {
    const apps = Number(r[`${mode}_apps`] ?? 0);
    const starts = Number(r[`${mode}_starts`] ?? 0);
    const goals = Number(r[`${mode}_goals`] ?? 0);
    const assists = Number(r[`${mode}_assists`] ?? 0);

    return apps > 0 || starts > 0 || goals > 0 || assists > 0;
  });
  return { roster, hasStats };
}

export function getEuropeanClubRepData(season: string) {
  type CountryMasterRow = {
    country_key: string;
    country_name_ja: string;
    country_name_en: string;
    continent: string;
    confederation: string;
  };

  const countryMaster: CountryMasterRow[] = readBuildDataCsv("country_master.csv").map((r: any) => ({
    country_key: String(r.country_key ?? "").trim(),
    country_name_ja: String(r.country_name_ja ?? "").trim(),
    country_name_en: String(r.country_name_en ?? "").trim(),
    continent: String(r.continent ?? "").trim(),
    confederation: String(r.confederation ?? "").trim(),
  }));

  const ntCountryHref = (countryNameJa: string) => {
    const name = String(countryNameJa ?? "").trim();
    if (!name) return "";

    const hit = countryMaster.find((r) => r.country_name_ja === name);

    return hit?.country_key ? `/nt/${encodeURIComponent(hit.country_key)}/` : "";
  };

  const callups = loadCallups();

  const { repLinks } = buildRepLabelFromCallups(callups, {
    competition: "WC",
    edition: 2026,
  });

  const { ntLabel: repLabel } = buildNtLabelFromCallups(callups, {
    season,
  });

  const wcHistory = buildRepHistoryLinksFromCallups(callups, {
    competition: "WC",
    excludeEdition: 2026,
    max: 6,
  });

  const euroHistory = buildRepHistoryLinksFromCallups(callups, {
    competition: "EURO",
    max: 8,
  });

  const afcHistory = buildRepHistoryLinksFromCallups(callups, {
    competition: "AFC",
    max: 6,
  });

  const repHistoryLinks = (row: { name_en?: string; birth_date?: string }) => [
    ...wcHistory(row),
    ...euroHistory(row),
    ...afcHistory(row),
  ];
  return { ntCountryHref, repLinks, repLabel, repHistoryLinks };
}

type EuropeanMatchResultRow = {
  match_id: string;
  slug: string;
  competition: string;
  edition: string;
  md: string;
  stage: string;
  group: string;
  sec: string;
  datetime_local: string;
  home: string;
  home_key: string;
  away: string;
  away_key: string;
  home_score: string;
  away_score: string;
  home_score_pk: string;
  away_score_pk: string;
  note: string;
};

const readCsv = readBuildDataCsv;

const isScoreValue = (v: any) => {
  const s = String(v ?? "").trim();

  return s !== "" && s.toLowerCase() !== "nan" && Number.isFinite(Number(s));
};

export function getEuropeanClubMatches(competition: Competition, season: string, club_key: string) {
  const stageLabel = (stage: string, sec = "") => {
    const st = String(stage ?? "").trim();
    const s = String(sec ?? "").trim();

    if (st === "League Phase") return "LP";
    if (st === "Group Stage") return "GS";
    if (st === "First Group Stage") return "1次GS";
    if (st === "Second Group Stage") return "2次GS";
    if (st === "Round 32") return /2nd/i.test(s) ? "R32 2nd" : "R32 1st";

    if (st === "KPプレーオフ") {
      return /2nd/i.test(s) ? "PO 2nd" : "PO 1st";
    }

    if (st === "Round 16") {
      return /2nd/i.test(s) ? "R16 2nd" : "R16 1st";
    }

    if (st === "Quarter-Final") {
      return /2nd/i.test(s) ? "QF 2nd" : "QF 1st";
    }

    if (st === "Semi-Final") {
      return /2nd/i.test(s) ? "SF 2nd" : "SF 1st";
    }

    if (st === "Final") return "決勝";

    return st;
  };

  const matchScoreCore = (m: EuropeanMatchResultRow) => {
    if (!isScoreValue(m.home_score) || !isScoreValue(m.away_score)) {
      return "試合前";
    }

    return `${Number(m.home_score)}-${Number(m.away_score)}`;
  };

  const matchPkText = (m: EuropeanMatchResultRow) => {
    if (isScoreValue(m.home_score_pk) && isScoreValue(m.away_score_pk)) {
      return `PK ${Number(m.home_score_pk)}-${Number(m.away_score_pk)}`;
    }

    return "";
  };

  const matchResultClass = (m: EuropeanMatchResultRow) => {
    if (!isScoreValue(m.home_score) || !isScoreValue(m.away_score)) {
      return "is-upcoming";
    }

    const isHome = m.home_key === club_key;

    const gf = isHome ? Number(m.home_score) : Number(m.away_score);

    const ga = isHome ? Number(m.away_score) : Number(m.home_score);

    // PKがある場合はPKで勝敗判定
    if (isScoreValue(m.home_score_pk) && isScoreValue(m.away_score_pk)) {
      const pkFor = isHome ? Number(m.home_score_pk) : Number(m.away_score_pk);

      const pkAgainst = isHome
        ? Number(m.away_score_pk)
        : Number(m.home_score_pk);

      if (pkFor > pkAgainst) return "is-win";
      if (pkFor < pkAgainst) return "is-loss";
      return "is-draw";
    }

    if (gf > ga) return "is-win";
    if (gf < ga) return "is-loss";

    return "is-draw";
  };

  const matchResultLabel = (m: EuropeanMatchResultRow) => {
    const cls = matchResultClass(m);

    if (cls === "is-win") return "○";
    if (cls === "is-loss") return "●";
    if (cls === "is-draw") return "△";

    return "—";
  };

  const matchResultsAll: EuropeanMatchResultRow[] = readCsv(
    "competition_schedule_and_results.csv",
  ).map((r: any) => ({
    match_id: String(r["match-id"] ?? "").trim(),
    slug: String(r.slug ?? "").trim(),
    competition: String(r.competition ?? "").trim(),
    edition: String(r.edition ?? "").trim(),
    md: String(r.md ?? "").trim(),
    stage: String(r.stage ?? "").trim(),
    group: String(r.group ?? "").trim(),
    sec: String(r.sec ?? "").trim(),
    datetime_local: String(r["datetime-local"] ?? "").trim(),
    home: String(r.home ?? "").trim(),
    home_key: String(r.home_key ?? "").trim(),
    away: String(r.away ?? "").trim(),
    away_key: String(r.away_key ?? "").trim(),
    home_score: String(r.home_score ?? "").trim(),
    away_score: String(r.away_score ?? "").trim(),
    home_score_pk: String(r.home_score_pk ?? "").trim(),
    away_score_pk: String(r.away_score_pk ?? "").trim(),
    note: String(r.note ?? "").trim(),
  }));

  const teamMatchResults = matchResultsAll
    .filter((m) => String(m.competition ?? "").toUpperCase() === competition)
    .filter((m) => String(m.edition ?? "").trim() === season)
    .filter((m) => m.home_key === club_key || m.away_key === club_key)
    .filter((m) => {
      const stage = classifyEuropeanMatchStage(m.stage);
      return stage !== "qualifying" && stage !== "unknown";
    })
    .sort((a, b) =>
      String(a.datetime_local).localeCompare(String(b.datetime_local)),
    );
  return { stageLabel, matchScoreCore, matchPkText, matchResultClass, matchResultLabel, teamMatchResults };
}

export const clubRosterRowClass = (r: any) => {
  const note = String(r.notes ?? "")
    .trim()
    .toLowerCase();

  const lastNote = (note.split("/").pop() ?? "")
    .trim()
    .replace(/\(冬\)$/, "")
    .trim();

  const outNotes = ["移籍", "ローン移籍", "返却", "退団"];

  if (outNotes.includes(lastNote)) return "row-out";

  if (note.includes("new")) return "row-new";
  if (note.includes("out")) return "row-out";

  return "";
};
