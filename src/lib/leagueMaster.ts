// src/lib/leagueMaster.ts
import path from "node:path";
import { readLineCsv as readCSV } from "./csvLine";

export type LeagueMasterRow = {
  league: string;
  league_key: string;
  league_display_ja: string;
  league_display_en: string;
  sort_rank: number;
  is_public: boolean; // ★追加
  notes: string;
};


export function loadLeagueMaster(): LeagueMasterRow[] {
  const csvPath = path.join(process.cwd(), "src", "data", "league_master.csv");
  const rows = readCSV(csvPath) as any[];

  return rows.map((r) => {
    const n = Number(String(r.sort_rank ?? "").trim());
    const sort_rank = Number.isFinite(n) ? n : 999;
    const is_public =
      String(r.is_public ?? "")
        .trim()
        .toLowerCase() === "true";

    return {
      league: r.league ?? "",
      league_key: r.league_key ?? "",
      league_display_ja: r.league_display_ja ?? "",
      league_display_en: r.league_display_en ?? "",
      sort_rank,
      is_public, // ★追加
      notes: r.notes ?? "",
    };
  });
}
