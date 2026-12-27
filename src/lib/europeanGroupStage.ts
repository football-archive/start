import { readBuildDataCsv } from './dataCsv';
import type { EuropeanCompetition, EuropeanLeaguePhaseRow } from './europeanLeaguePhase';

export type EuropeanGroupStage = 'group_stage' | 'second_group_stage';
export type EuropeanGroupStageRow = EuropeanLeaguePhaseRow & {
  stage: EuropeanGroupStage;
  group: string;
};

const optionalNumber = (v: string | undefined): number | null => {
  if (!v?.trim()) return null;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`Invalid European GS number: ${v}`);
  return n;
};

export function loadEuropeanGroupStageAll(): EuropeanGroupStageRow[] {
  const seen = new Set<string>();
  return readBuildDataCsv('european_group_stage.csv', true).map((r, i) => {
    const competition = r.competition?.toUpperCase();
    const { season, stage, group, club_key } = r;
    if (!['UCL', 'UEL', 'ECL'].includes(competition) || !season || !group || !club_key ||
        !['group_stage', 'second_group_stage'].includes(stage)) {
      throw new Error(`Invalid European GS identity at CSV row ${i + 2}`);
    }
    const key = JSON.stringify([competition, season, stage, club_key]);
    if (seen.has(key)) throw new Error(`Duplicate European GS club: ${key}`);
    seen.add(key);
    const num = (v: string | undefined) => optionalNumber(v) ?? 0;
    return {
      competition: competition as EuropeanCompetition, season, stage: stage as EuropeanGroupStage,
      group, club_key, rank: optionalNumber(r.rank), played: num(r.played),
      won: num(r.won), draw: num(r.draw), lost: num(r.lost), gf: num(r.gf), ga: num(r.ga),
      gd: num(r.gd), pts: num(r.pts), qualified: r.qualified ?? '', updated_at: r.updated_at ?? '',
      club_name_raw: r.club_name_raw || undefined, pot: optionalNumber(r.pot),
      league_name_override: r.league_name_override || undefined,
      league_rank_override: optionalNumber(r.league_rank_override),
    };
  });
}

export function loadEuropeanGroupStageBySeason(competition: EuropeanCompetition, season: string, stage: EuropeanGroupStage = 'group_stage'): EuropeanGroupStageRow[] {
  return loadEuropeanGroupStageAll().filter(r => r.competition === competition && r.season === season && r.stage === stage)
    .sort((a, b) => a.group.localeCompare(b.group) || (a.rank ?? 999) - (b.rank ?? 999));
}

export function getEuropeanGroupStageSeasons(competition: EuropeanCompetition): string[] {
  return [...new Set(loadEuropeanGroupStageAll().filter(r => r.competition === competition).map(r => String(r.season)))].sort().reverse();
}
