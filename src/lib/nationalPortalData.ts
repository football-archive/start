import { loadCompetitionSchedule, filterMatches, mdNum } from "./competitionSchedule";
import { fmtJP } from "./updates";
import { toYMD } from "./rosterFormat";

export function getNationalPortalMatches(competition: string, year: string) {
  return filterMatches(loadCompetitionSchedule(), competition, String(year))
    .sort((a, b) => mdNum(a.md) - mdNum(b.md));
}

export function getNationalStandingsByGroup(groupRows: any[]) {
  const standingsByGroup = new Map<string, any[]>();
  for (const r of groupRows) {
    const g = String(r.group ?? "").trim();
    if (!g) continue;
    if (!standingsByGroup.has(g)) standingsByGroup.set(g, []);
    standingsByGroup.get(g)!.push(r);
  }
  for (const list of standingsByGroup.values()) {
    list.sort((a, b) => {
      const ra = Number(a.rank ?? 0);
      const rb = Number(b.rank ?? 0);
      if (ra && rb) return ra - rb;
      return Number(a.slot ?? 999) - Number(b.slot ?? 999);
    });
  }
  return standingsByGroup;
}

export function getLatestCallupSnapshot(rows: any[]) {
  const raw = rows.reduce((max: string, r: any) => {
    const s = toYMD(String(r.snapshot_date ?? ""));
    if (!s) return max;
    return !max || s > max ? s : max;
  }, "");
  return raw ? fmtJP(raw) : "";
}

export function isFinalCallup(r: any) {
  return [r.note, r.notes, r.memo, r.status, r.comment, r.remarks]
    .map((v) => String(v ?? ""))
    .join(" ")
    .includes("最終メンバー");
}
