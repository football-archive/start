import { splitEuropeanMatches } from "./europeanMatchStages";
import { europeanClubRosterUrl, domesticClubRosterUrl } from "./urls";
import { hasEuropeanBracket, getEuropeanBracketSrc } from "./europeanBrackets";
import { getEuropeanSeasonFormat } from "./europeanSeasons";
import { getEuropeanGroupStageViewRows, getEuropeanLeaguePhaseViewRows } from "./europeanStageData";
import { loadClubMaster } from "./clubMaster";
import { hasClubEuropeanMode, type EuropeanCompetition } from "./clubCompetitionMode";
import { loadCompetitionSchedule, filterMatches, mdNum } from "./competitionSchedule";
import { getCompetitionSummary } from "./competitionSummary";
import { getCompetitionPlayerStats } from "./competitionPlayerStats";
import { getAwards } from "./competitionAwards";
import { loadLeagueMaster } from "./leagueMaster";
import { loadLeagueStandings } from "./leagueStandings";
import { loadClubSquads, type ClubSquadRow } from "./clubSquads";

export function getEuropeanPortalData(competition: EuropeanCompetition, season: string) {
  const route = competition.toLowerCase() as "ucl" | "uel" | "ecl";
  const statKeys = ["apps", "starts", "goals", "assists"].map(key => `${route}_${key}`) as (keyof ClubSquadRow)[];
  const appsKey = `${route}_apps` as keyof ClubSquadRow;
  /* ===== 決勝トーナメント表 ===== */
  const hasTournamentBracket = hasEuropeanBracket(route, season);
  const tournamentBracketSrc = getEuropeanBracketSrc(route, season);

  const format = getEuropeanSeasonFormat(competition, season);
  const isGroupStage = format === "group_stage" || format === "two_group_stages";
  const firstGroupRows = isGroupStage ? getEuropeanGroupStageViewRows(competition, season) : [];
  const secondGroupRows = format === "two_group_stages" ? getEuropeanGroupStageViewRows(competition, season, "second_group_stage") : [];
  const rows = isGroupStage ? firstGroupRows : getEuropeanLeaguePhaseViewRows(competition, season);
  const groupTables = [firstGroupRows, secondGroupRows].flatMap((stageRows, index) =>
    [...new Set(stageRows.map(r => r.group))].map(group => ({ group, stage: index + 1, rows: stageRows.filter(r => r.group === group) })));


  const clubMaster = loadClubMaster();
  const clubMap = new Map(clubMaster.map((c: any) => [c.club_key, c]));

  const leagueMaster = loadLeagueMaster();

  const clubSquadRows = loadClubSquads();

  const hasDomesticClubPage = (
    leagueKey: string,
    clubKey: string,
    season: string,
  ) =>
    clubSquadRows.some(
      (r: any) =>
        String(r.league_key ?? "").trim() === leagueKey &&
        String(r.club_key ?? "").trim() === clubKey &&
        String(r.season ?? "").trim() === season,
    );

  const leagueLabelMap = new Map(
    leagueMaster
      .filter((r) => r.league_key)
      .map((r) => [
        String(r.league_key).trim(),
        String(r.league_display_ja || r.league_display_en || r.league_key).trim(),
      ]),
  );

  const leagueLabel = (leagueKey: string) => {
    const key = String(leagueKey ?? "").trim();
    return leagueLabelMap.get(key) || key || "—";
  };

  const previousSeason = (season: string) => {
    const m = String(season ?? "")
      .trim()
      .match(/^(\d{4})-(\d{2})$/);

    if (!m) return "";

    const startYear = Number(m[1]);

    return `${startYear - 1}-${String(startYear).slice(-2)}`;
  };

  const previousLeagueSeason = previousSeason(season);

  const leagueStandings = loadLeagueStandings();

  const standingByClub = new Map(
    leagueStandings
      .filter((r) => r.season === previousLeagueSeason)
      .map((r) => [`${r.league_key}|||${r.club_key}`, r]),
  );

  const getClubLeagueInfo = (r: any) => {
    const clubKey = String(r.club_key ?? "").trim();
    const c: any = clubMap.get(clubKey);

    const leagueKey = String(c?.league_key ?? "").trim();

    const overrideName = String(r.league_name_override ?? "").trim();

    const overrideRank =
      r.league_rank_override != null &&
      Number.isFinite(Number(r.league_rank_override))
        ? Number(r.league_rank_override)
        : null;

    const leagueName = overrideName || leagueLabel(leagueKey);

    const standing = leagueKey
      ? standingByClub.get(`${leagueKey}|||${clubKey}`)
      : undefined;

    const rank = overrideRank ?? (standing?.rank ? Number(standing.rank) : null);

    return {
      leagueKey,
      leagueName,
      rank,
      label: leagueName && rank ? `${leagueName} ${rank}位` : leagueName || "—",
    };
  };

  const summary = getCompetitionSummary(competition, season);

  const allMatches = loadCompetitionSchedule();

  const matches = filterMatches(allMatches, competition, season).sort(
    (a: any, b: any) => mdNum(a.md) - mdNum(b.md),
  );

  const stageMatches = splitEuropeanMatches(matches);
  if (stageMatches.unknown.length) throw new Error(`Unknown European match stage: ${competition} ${season}: ${stageMatches.unknown.map(m => m.stage).join(", ")}`);
  const leaguePhaseMatches = stageMatches.leaguePhase;

  const opponentMap = new Map<string, Set<string>>();

  const mainStageMatches = isGroupStage ? [...stageMatches.groupStage, ...stageMatches.secondGroupStage] : leaguePhaseMatches;
  for (const m of mainStageMatches) {
    const homeKey = String(m.homeKey ?? "").trim();
    const awayKey = String(m.awayKey ?? "").trim();

    if (!homeKey || !awayKey) continue;

    if (!opponentMap.has(homeKey)) {
      opponentMap.set(homeKey, new Set());
    }

    if (!opponentMap.has(awayKey)) {
      opponentMap.set(awayKey, new Set());
    }

    opponentMap.get(homeKey)!.add(awayKey);
    opponentMap.get(awayKey)!.add(homeKey);
  }

  const knockoutMatches = stageMatches.knockout;

  // Clubs joining the main competition after its group stage (not qualifiers).
  const groupClubKeys = new Set([...firstGroupRows, ...secondGroupRows].map(r => r.club_key));
  const knockoutEntrantMap = new Map<string, { club_key: string; club_name_raw: string }>();
  if (isGroupStage) {
    for (const match of knockoutMatches) {
      for (const [key, name] of [[match.homeKey, match.home], [match.awayKey, match.away]]) {
        if (key && !groupClubKeys.has(key) && !knockoutEntrantMap.has(key)) {
          knockoutEntrantMap.set(key, { club_key: key, club_name_raw: name });
        }
      }
    }
  }
  const knockoutEntrants = [...knockoutEntrantMap.values()];


  const goalRank = getCompetitionPlayerStats(competition, season, "goals");
  const assistRank = getCompetitionPlayerStats(competition, season, "assists");
  const topScorer = goalRank[0] ?? null;
  const topAssist = assistRank[0] ?? null;

  const majorLeagueOrder = [
    "プレミアリーグ",
    "ラ・リーガ",
    "セリエA",
    "ブンデスリーガ",
    "リーグ・アン",
    "エールディヴィジ",
    "プリメイラ・リーガ",
  ];

  const allLeagueNames = Array.from(
    new Set(
      rows.map((r: any) => getClubLeagueInfo(r).leagueName).filter(Boolean),
    ),
  );

  const majorLeagueNames = majorLeagueOrder.filter((name) =>
    allLeagueNames.includes(name),
  );

  const hasOtherLeagues = allLeagueNames.some(
    (name) => !majorLeagueOrder.includes(name),
  );

  const leagueNames = [
    ...majorLeagueNames,
    ...(hasOtherLeagues ? ["その他"] : []),
  ];

  const clubHrefByKey = (clubKey: string) => {
    const key = String(clubKey ?? "").trim();
    const c: any = clubMap.get(key);

    if (!c) return "";

    const leagueKey = String(c.league_key ?? "").trim();
    if (!leagueKey) return "";

    if (
      hasClubEuropeanMode({
        competition,
        season,
        leagueKey,
        clubKey: key,
      })
    ) {
      return (
        europeanClubRosterUrl(route, season, key)
      );
    }

    // 欧州大会モード未完成なら、国内ページが実在する場合のみそちらへ
    if (hasDomesticClubPage(leagueKey, key, season)) {
      return (
        domesticClubRosterUrl(leagueKey, key, season)
      );
    }

    // 欧州大会版も国内版も未整備ならリンクしない
    return "";
  };

  const clubDisplay = (clubKey: string, fallback = "") => {
    const c: any = clubMap.get(String(clubKey));
    return (
      c?.club_display_ja ||
      c?.name_ja ||
      c?.club_name_en ||
      fallback ||
      clubKey ||
      "—"
    );
  };

  // ===== UCL公式表彰＋選手成績 =====
  const awards = getAwards(competition, season);

  const normAwardName = (v: unknown) =>
    String(v ?? "")
      .trim()
      .replace(/　/g, " ")
      .replace(/\s+/g, " ");

  const awardRows = awards.map((award) => {
    const candidates = clubSquadRows.filter(
      (r: any) =>
        String(r.season ?? "").trim() === season &&
        String(r.club_key ?? "").trim() === award.team &&
        normAwardName(r.name_ja) === normAwardName(award.player),
    );

    // 夏・冬の重複がある場合は、欧州大会成績が入った
    // レコードを優先。同条件なら冬を優先。
    const squad =
      [...candidates].sort((a: any, b: any) => {
        const score = (r: any) =>
          statKeys.filter(
            (key) => String(r[key] ?? "").trim() !== "",
          ).length;

        return (
          score(b) - score(a) ||
          Number(b.window === "winter") - Number(a.window === "winter")
        );
      })[0] ?? null;

    return {
      ...award,
      squad,
      clubName: clubDisplay(award.team),
      clubHref: clubHrefByKey(award.team),
    };
  });

  const hasAwardStats = awardRows.some(
    (r) => r.squad && String(r.squad[appsKey] ?? "").trim() !== "",
  );

  const awardStat = (value: unknown) => {
    const s = String(value ?? "").trim();
    return s === "" ? "－" : s;
  };

  const fmt = (v: any) => ((v ?? v === 0) ? String(v) : "—");

  const updated = rows[0]?.updated_at
    ? String(rows[0].updated_at).replaceAll("-", "/")
    : "—";

  return { format, isGroupStage, groupTables, mainStageMatches, stageMatches, hasTournamentBracket, tournamentBracketSrc, rows, clubMap, getClubLeagueInfo, summary, leaguePhaseMatches, opponentMap, knockoutMatches, knockoutEntrants, goalRank, assistRank, topScorer, topAssist, majorLeagueOrder, leagueNames, clubHrefByKey, clubDisplay, awards, awardRows, hasAwardStats, awardStat, fmt, updated };
}
