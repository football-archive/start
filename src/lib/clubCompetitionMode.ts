import { classifyEuropeanMatchStage } from "./europeanMatchStages";
import { domesticClubRosterUrl, europeanClubRosterUrl } from "./urls";
import { trimText as clean } from "./textFormat";
import { loadClubSquads } from "./clubSquads";
import { hasEuropeanParticipant } from "./europeanParticipants";

import fs from "node:fs";
import path from "node:path";
import { dataCsvPath, readOptionalDataCsv } from "./dataCsv";

export type EuropeanCompetition = "UCL" | "UEL" | "ECL";

type ClubModeArgs = {
  season: string;
  leagueKey: string;
  clubKey: string;
};

type EuropeanModeArgs = ClubModeArgs & {
  competition: EuropeanCompetition;
};

const EUROPEAN_COMPETITIONS: EuropeanCompetition[] = ["UCL", "UEL", "ECL"];

const modeKey = (...parts: string[]) => JSON.stringify(parts);

let squadIndex: Set<string> | null = null;
let scheduleIndex: Set<string> | null = null;
let scheduleFileVersion: string | null = null;

// 開発環境ではCSVの更新時のみインデックスを再構築する。
let squadFileVersion: string | null = null;
function hasClubSquad(args: ClubModeArgs): boolean {
  let version: string | null = null;
  if (!import.meta.env.PROD) {
    const stat = fs.statSync(path.join(process.cwd(), "src", "data", "club_squads_site.csv"), { bigint: true });
    version = `${stat.mtimeNs}:${stat.ctimeNs}:${stat.size}:${stat.ino}`;
  }
  if (!squadIndex || (!import.meta.env.PROD && version !== squadFileVersion)) {
    squadIndex = new Set(
      loadClubSquads().map((r) =>
        modeKey(clean(r.season), clean(r.league_key), clean(r.club_key)),
      ),
    );
    squadFileVersion = version;
  }
  return squadIndex.has(modeKey(args.season, args.leagueKey, args.clubKey));
}

function hasCompetitionSchedule(
  competition: EuropeanCompetition,
  season: string,
  clubKey: string,
): boolean {
  let version: string | null = null;
  if (!import.meta.env.PROD) {
    const stat = fs.statSync(dataCsvPath("competition_schedule_and_results.csv"), {
      bigint: true,
      throwIfNoEntry: false,
    });
    version = stat ? `${stat.mtimeNs}:${stat.ctimeNs}:${stat.size}:${stat.ino}` : "missing";
  }
  if (!scheduleIndex || (!import.meta.env.PROD && version !== scheduleFileVersion)) {
    scheduleIndex = new Set(
      readOptionalDataCsv("competition_schedule_and_results.csv").flatMap((r) => {
        const comp = clean(r.competition).toUpperCase();
        const ed = clean(r.edition);
        const stage = classifyEuropeanMatchStage(r.stage);
        if (stage === "qualifying" || stage === "unknown") return [];
        return [
          modeKey(comp, ed, clean(r.home_key)),
          modeKey(comp, ed, clean(r.away_key)),
        ];
      }),
    );
    scheduleFileVersion = version;
  }
  return scheduleIndex.has(modeKey(competition, season, clubKey));
}

// 指定大会のクラブモードが有効か判定
export function hasClubEuropeanMode(
  args: EuropeanModeArgs,
  hasSquad: (args: ClubModeArgs) => boolean = hasClubSquad,
): boolean {
  const competition = args.competition;
  const season = String(args.season ?? "").trim();
  const leagueKey = String(args.leagueKey ?? "").trim();
  const clubKey = String(args.clubKey ?? "").trim();

  if (
    !EUROPEAN_COMPETITIONS.includes(competition) ||
    !season ||
    !leagueKey ||
    !clubKey
  ) {
    return false;
  }

  const normalizedArgs = {
    season,
    leagueKey,
    clubKey,
  };

  // ① 国内クラブ選手データが存在
  if (!hasSquad(normalizedArgs)) {
    return false;
  }

  // ② 当該大会の本戦に参加
  if (!hasEuropeanParticipant(competition, season, clubKey)) {
    return false;
  }

  // ③ 当該大会の試合日程が1件以上存在
  return hasCompetitionSchedule(competition, season, clubKey);
}

// 利用可能な欧州大会モードを列挙
export function getClubEuropeanModes(
  args: ClubModeArgs,
): EuropeanCompetition[] {
  return EUROPEAN_COMPETITIONS.filter((competition) =>
    hasClubEuropeanMode({
      ...args,
      competition,
    }),
  );
}

// 既存UCLコードとの互換性を維持
export function hasClubUclMode(args: ClubModeArgs): boolean {
  return hasClubEuropeanMode({
    ...args,
    competition: "UCL",
  });
}

// 名鑑が生成されるモードだけを、国内→CL→EL→ECLの順で返す。
export function getClubModeLinks(args: ClubModeArgs, current: "domestic" | EuropeanCompetition) {
  const labels = { UCL: "CL", UEL: "EL", ECL: "ECL" };
  const links = getClubEuropeanModes(args)
    .filter((competition) => competition !== current)
    .map((competition) => ({
      mode: competition.toLowerCase(),
      label: labels[competition],
      href: europeanClubRosterUrl(competition.toLowerCase(), args.season, args.clubKey),
    }));
  if (current !== "domestic" && hasClubSquad(args)) {
    links.unshift({ mode: "domestic", label: "国内", href: domesticClubRosterUrl(args.leagueKey, args.clubKey, args.season) });
  }
  return links;
}
