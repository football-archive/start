import fs from "node:fs";
import path from "node:path";
import { parseCsv } from "./csvSimple";
import { loadCallups, type CallupRow } from "./callups";
import { loadClubMaster } from "./clubMaster";
import { loadClubSquads } from "./clubSquads";

export const norm = (v: unknown) => String(v ?? "").trim().replace(/　/g, " ").replace(/\s+/g, " ");
const csvCache = new Map<string, Record<string, string>[]>();
export function readAfcCsv(name: string) {
  const cached = import.meta.env.PROD ? csvCache.get(name) : undefined;
  if (cached) return cached;
  const rows = parseCsv(fs.readFileSync(path.join(process.cwd(), "src", "data", name), "utf-8"));
  if (import.meta.env.PROD) csvCache.set(name, rows);
  return rows;
}
function makeCallupIndex(competition = "AFC") {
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
let callupIndex: ReturnType<typeof makeCallupIndex> | undefined;
export function getAfcCallupIndex() {
  return import.meta.env.PROD ? (callupIndex ??= makeCallupIndex()) : makeCallupIndex();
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
export function getAfcClubIndex() {
  return import.meta.env.PROD ? (clubIndex ??= makeClubIndex()) : makeClubIndex();
}

let euroCallupIndex: ReturnType<typeof makeCallupIndex> | undefined;
export function getEuroCallupIndex() {
  return import.meta.env.PROD ? (euroCallupIndex ??= makeCallupIndex("EURO")) : makeCallupIndex("EURO");
}
