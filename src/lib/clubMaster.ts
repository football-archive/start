// src/lib/clubMaster.ts
import path from "node:path";
import { readLineCsv as readCSV } from "./csvLine";

export type ClubMasterRow = {
  club_key: string;
  league_key: string;
  league_display: string;
  club_display_ja: string;
  club_display_en: string;
  sort_ja: string;
  aliases: string;
  status: "active" | "inactive" | string;
  notes: string;
};


export function loadClubMaster(): ClubMasterRow[] {
  const csvPath = path.join(process.cwd(), "src", "data", "club_master.csv");
  const rows = readCSV(csvPath) as any[];

  return rows.map((r) => ({
    club_key: r.club_key ?? "",
    league_key: r.league_key ?? "",
    league_display: r.league_display ?? "",
    club_display_ja: r.club_display_ja ?? "",
    club_display_en: r.club_display_en ?? "",
    sort_ja: r.sort_ja ?? "",
    aliases: r.aliases ?? "",
    status: (r.status ?? "active") as any,
    notes: r.notes ?? "",
  }));
}
