import { readDataCsv } from "./dataCsv";
import { loadCallups, type CallupRow } from "./callups";
import { loadClubMaster } from "./clubMaster";
import { loadClubSquads } from "./clubSquads";

export const norm = (v: unknown) => String(v ?? "").trim().replace(/　/g, " ").replace(/\s+/g, " ");
const csvCache = new Map<string, Record<string, string>[]>();
export function readTournamentCsv(name: string) {
  const cached = import.meta.env.PROD ? csvCache.get(name) : undefined;
  if (cached) return cached;
  const rows = readDataCsv(name);
  if (import.meta.env.PROD) csvCache.set(name, rows);
  return rows;
}
function makeCallupIndex(competition: string) {
  const byCountry = new Map<string, CallupRow[]>();
  const byEdition = new Map<string, CallupRow[]>();
  for (const row of loadCallups()) {
    const country = norm(row.country);
    const list = byCountry.get(country) ?? [];
    list.push(row); byCountry.set(country, list);
    if (String(row.competition ?? "").toUpperCase() !== competition) continue;
    const year = String(row.edition ?? "").trim();
    const edition = byEdition.get(year) ?? [];
    edition.push(row); byEdition.set(year, edition);
  }
  return { byCountry, byEdition };
}
const callupIndexes = new Map<string, ReturnType<typeof makeCallupIndex>>();
export function getTournamentCallupIndex(competition: string) {
  if (!import.meta.env.PROD) return makeCallupIndex(competition);
  let index = callupIndexes.get(competition);
  if (!index) {
    index = makeCallupIndex(competition);
    callupIndexes.set(competition, index);
  }
  return index;
}
function makeClubIndex() {
  const aliases = new Map<string, ReturnType<typeof loadClubMaster>[number]>();
  for (const club of loadClubMaster()) {
    for (const alias of [club.club_display_ja, club.club_display_en, ...String(club.aliases ?? "").split(/[|,、/]/)]) {
      const key = norm(alias).toLowerCase();
      if (key && !aliases.has(key)) aliases.set(key, club);
    }
  }
  const squadKeySet = new Set(loadClubSquads().map(r => `${r.season}|||${r.window}|||${r.league_key}|||${r.club_key}`));
  return { aliases, squadKeySet };
}
let clubIndex: ReturnType<typeof makeClubIndex> | undefined;
export function getTournamentClubIndex() {
  return import.meta.env.PROD ? (clubIndex ??= makeClubIndex()) : makeClubIndex();
}
