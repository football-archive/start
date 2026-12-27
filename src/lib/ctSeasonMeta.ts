// src/lib/ctSeasonMeta.ts
import fs from "node:fs";
import path from "node:path";
import { parseCsv } from "./csvSimple";

export type CtSeasonMetaRow = {
  season: string;
  league_key: string;
  club_key: string;
  rank_ja: string;
  coach_ja: string;
  comment_ja: string;
  cup1: string;
  cup1_rank: string;
  cup2: string;
  cup2_rank: string;
  uefa_cup: string;
  uefa_cup_rank: string;
  uefa_cup2: string;
  uefa_cup2_rank: string;
  uefa_cup3: string;
  uefa_cup3_rank: string;
  note: string;
  update_date: string;
};

// ビルド中の読込結果を保持
let ctSeasonMetaCache: CtSeasonMetaRow[] | null = null;

// ct_season_meta.csv を読み込む（クラブ“あゆみ”の子ページ/メタ表示で共通利用）
export function loadCtSeasonMeta(): CtSeasonMetaRow[] {
  if (ctSeasonMetaCache !== null) {
    return ctSeasonMetaCache;
  }

  const csvPath = path.join(process.cwd(), "src", "data", "ct_season_meta.csv");

  const raw = fs.readFileSync(csvPath, "utf-8");
  const rows = parseCsv(raw);

  ctSeasonMetaCache = rows.map((r) => ({
    season: String(r.season ?? "").trim(),
    league_key: String(r.league_key ?? "").trim(),
    club_key: String(r.club_key ?? "").trim(),
    rank_ja: String(r.rank_ja ?? r.result_ja ?? "").trim(),
    coach_ja: String(r.coach_ja ?? "").trim(),
    comment_ja: String(r.comment_ja ?? "").trim(),

    cup1: String(r.cup1 ?? "").trim(),
    cup1_rank: String(r.cup1_rank ?? "").trim(),
    cup2: String(r.cup2 ?? "").trim(),
    cup2_rank: String(r.cup2_rank ?? "").trim(),
    uefa_cup: String(r.uefa_cup ?? "").trim(),
    uefa_cup_rank: String(r.uefa_cup_rank ?? "").trim(),
    uefa_cup2: String(r.uefa_cup2 ?? "").trim(),
    uefa_cup2_rank: String(r.uefa_cup2_rank ?? "").trim(),
    uefa_cup3: String(r.uefa_cup3 ?? "").trim(),
    uefa_cup3_rank: String(r.uefa_cup3_rank ?? "").trim(),
    note: String(r.note ?? "").trim(),
    update_date: String(r.update_date ?? "").trim(),
  }));

  return ctSeasonMetaCache;
}

// 1クラブ×1シーズンのメタを引く（見つからなければ null）
export function findCtSeasonMeta(
  all: CtSeasonMetaRow[],
  args: { season: string; league_key: string; club_key: string },
): CtSeasonMetaRow | null {
  const season = String(args.season ?? "").trim();
  const league_key = String(args.league_key ?? "").trim();
  const club_key = String(args.club_key ?? "").trim();

  // league_key も一致させる（同名クラブの誤ヒットを防ぐ）
  return (
    all.find(
      (r) =>
        r.season === season &&
        r.club_key === club_key &&
        (!r.league_key || r.league_key === league_key),
    ) ?? null
  );
}

type EuropeanMeta = Partial<Record<"uefa_cup" | "uefa_cup_rank" | "uefa_cup2" | "uefa_cup2_rank" | "uefa_cup3" | "uefa_cup3_rank", string>>;
export function getEuropeanMetaResults(row: EuropeanMeta | null | undefined) {
  return [
    [row?.uefa_cup, row?.uefa_cup_rank],
    [row?.uefa_cup2, row?.uefa_cup2_rank],
    [row?.uefa_cup3, row?.uefa_cup3_rank],
  ].map(([name, result]) => ({name: String(name ?? "").trim(), result: String(result ?? "").trim()}))
    .filter(r => r.name || r.result);
}
export function getEuropeanMetaResult(row: EuropeanMeta | null | undefined, competition: string) {
  const names = ({UCL: ["CL"], UEL: ["EL", "UEFAカップ"], ECL: ["ECL"]} as Record<string,string[]>)[competition] ?? [];
  return getEuropeanMetaResults(row).find(r => names.includes(r.name));
}
export function isCtSeasonMetaUcl(row: CtSeasonMetaRow | null | undefined): boolean {
  return !!getEuropeanMetaResult(row, "UCL");
}
