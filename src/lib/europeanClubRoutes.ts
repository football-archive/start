import { loadClubSquads } from "./clubSquads";
import { hasClubEuropeanMode, type EuropeanCompetition } from "./clubCompetitionMode";

type Target = { season: string; leagueKey: string; clubKey: string };
const cache = new Map<EuropeanCompetition, Target[]>();

export function getEuropeanClubTargets(competition: EuropeanCompetition): Target[] {
  const cached = cache.get(competition);
  if (import.meta.env.PROD && cached) return cached;
  const candidates = new Map<string, Target>();
  for (const r of loadClubSquads()) {
    const season = String(r.season ?? "").trim();
    const leagueKey = String(r.league_key ?? "").trim();
    const clubKey = String(r.club_key ?? "").trim();
    if (!season || !leagueKey || !clubKey) continue;
    candidates.set(JSON.stringify([season, leagueKey, clubKey]), { season, leagueKey, clubKey });
  }
  const targets = new Map<string, Target>();
  for (const target of candidates.values()) {
    if (!hasClubEuropeanMode({ competition, ...target })) continue;
    const key = JSON.stringify([target.season, target.clubKey]);
    const previous = targets.get(key);
    if (previous && previous.leagueKey !== target.leagueKey) {
      throw new Error(`Ambiguous European club route: ${competition} ${key}`);
    }
    targets.set(key, target);
  }
  const result = [...targets.values()];
  if (import.meta.env.PROD) cache.set(competition, result);
  return result;
}

export function getEuropeanClubStaticPaths(competition: EuropeanCompetition) {
  return getEuropeanClubTargets(competition).map(({ season, leagueKey, clubKey }) => ({
    params: { season, club_key: clubKey },
    props: { league_key: leagueKey },
  }));
}

export function getEuropeanClubSeasons(competition: EuropeanCompetition, clubKey: string) {
  return getEuropeanClubTargets(competition)
    .filter(r => r.clubKey === clubKey)
    .map(r => r.season)
    .sort((a, b) => b.localeCompare(a));
}
