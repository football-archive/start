// 選手ページと選手リンクで共有する照合キー。表示用の日付変換とは区別する。
export const normalizePlayerName = (s: unknown): string =>
  String(s ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

export function playerDate(s:string = '') { const m=s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/); if(!m)return ''; const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3])); return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?d.toISOString().slice(0,10):''; }

export function playerIdentity(name: unknown, birth: unknown): string {
  const d = playerDate(String(birth ?? ""));
  const n = normalizePlayerName(name);
  return d && n ? JSON.stringify([n, d]) : "";
}
