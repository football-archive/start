import { loadClubMaster } from "./clubMaster";
import raw from "../data/club_colors.csv?raw";
export type ClubColor = { primary: string; secondary: string; pattern: string };
const colors = new Map<string, ClubColor>();
for (const line of raw.split(/\r?\n/).slice(1)) {
  const [key, primary, secondary, pattern] = line.trim().split(",");
  if (!key || !/^#[0-9a-f]{6}$/i.test(primary ?? "") || !/^#[0-9a-f]{6}$/i.test(secondary ?? "")) continue;
  if (!["solid", "stripes", "halves", "sleeves"].includes(pattern)) continue;
  colors.set(key, { primary, secondary, pattern });
}
export const clubColor = (key: unknown) => colors.get(String(key ?? "").trim());

export const clubKeyFromHref = (href: unknown): string => {
  const m = String(href ?? "").match(/\/club\/([^/?#]+)/);
  if (!m) return "";
  try { return decodeURIComponent(m[1]); } catch { return ""; }
};
// Resolve names independently of page availability. Ambiguous aliases stay unresolved.
let nameIndex: Map<string, Set<string>> | undefined;
const normalizeClubName = (value: unknown) => String(value ?? "").normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
const colorAliases: Record<string, string> = {
  "ベンフィカ": "benfica",
  "セビージャ": "sevilla",
  "レッドスター・ベオグラード": "crvena-zvezda",
  "ウェスト・ブロムウィッチ・アルビオン": "west-bromwich-albion",
  "ノリッジ・シティ": "norwich-city",
  "ミドルズブラfc": "middlesbrough",
  "シェフィールド・ユナイテッドfc": "sheffield-united",
  "シャフタール・ドネツィク": "shakhtar-donetsk",
  "fcディナモ・キエフ": "dynamo-kyiv",
  "ucサンプドリア": "sampdoria",
  "ssc neapel": "napoli",
  "エンポリfc": "empoli",
  "rcdエスパニョール・バルセロナ": "espanyol",
  "ac parma": "parma",
  "parma fc": "parma",
  "asサンテティエンヌ": "saint-etienne",
  "1.fcニュルンベルク": "nurnberg",
  "fcジロンダン・ボルドー": "bordeaux",
  "us palermo": "palermo",
  "fcバーゼル1893": "basel",
  "モンペリエhsc": "montpellier",
  "チャールトン・アスレティックfc": "charlton-athletic",
  "ボルトン・ワンダラーズfc": "bolton",
  "fcフローニンゲン": "groningen",
  "fcトゥウェンテ・エンスヘデ": "twente",
  "ポーツマスfc": "portsmouth",
  "レアル・バジャドリード cf": "valladolid",
  "ヴェネツィアfc": "venezia",
  "ウィガン・アスレティックfc": "wigan-athletic",
  "マラガ cf": "malaga",
  "ウェスト・ハム・ユナイテッド": "west-ham-united",
  "ザンクトガレン": "st-gallen",
  "1fcケルン": "koln",
  "ハポエル・ベエル・シェバ": "hapoel-beer-sheva",
  "1.fcウニオン・ベルリン": "union-berlin",
  "パルマ・カルチョ1913": "parma",
  "グラナダcf": "granada",
  "バレンシアcf": "valencia",
  "レバンテud": "levante",
  "caオサスナ": "osasuna",
  "cd テネリフェ": "tenerife"
};
export function clubKeyForColor(name: unknown, href?: unknown): string {
  const linked = clubKeyFromHref(href);
  if (linked) return linked;
  const normalized = normalizeClubName(name);
  if (!normalized) return "";
  if (!nameIndex) {
    nameIndex = new Map();
    for (const row of loadClubMaster()) {
      if (!row.club_key) continue;
      for (const value of [row.club_key, row.club_display_ja, row.club_display_en, ...row.aliases.split(/[|｜,、/;]/)]) {
        const n = normalizeClubName(value);
        if (!n) continue;
        const keys = nameIndex.get(n) ?? new Set<string>();
        keys.add(row.club_key);
        nameIndex.set(n, keys);
      }
    }
  }
  const keys = nameIndex.get(normalized);
  if (keys) return keys.size === 1 ? Array.from(keys)[0] : "";
  return Object.prototype.hasOwnProperty.call(colorAliases, normalized) ? colorAliases[normalized] : "";
}
export const clubColorHtml = (key: unknown): string => {
  const c = clubColor(key);
  if (!c) return "";
  const rect = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c.secondary}"/>`;
  const marks = c.pattern === "stripes" ? [4,11,18].map(x => rect(x,2,3,20)).join("") : c.pattern === "halves" ? rect(12,2,10,20) : c.pattern === "sleeves" ? rect(2,2,4,20)+rect(18,2,4,20) : rect(2,18,20,4);
  return `<svg class="wfa-club-color" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="1" y="1" width="22" height="22" rx="2" fill="${c.primary}"/>${marks}<rect x="1" y="1" width="22" height="22" rx="2" fill="none" stroke="currentColor" stroke-opacity="0.28"/></svg>`;
};
